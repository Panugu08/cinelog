import asyncio
from google import genai
from google.genai import types

from datetime import date
from fastapi import FastAPI, HTTPException, Depends, status
import httpx
import os
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import models
import schemas
from database import get_db, engine

# Automatically create the `movies` and `journal_entries` tables in PostgreSQL if they don't exist yet
models.Base.metadata.create_all(bind=engine)

# Load API keys (TMDB & Gemini) from backend/.env so they are never exposed to the browser
load_dotenv()

TMDB_ACCESS_TOKEN = os.getenv("TMDB_ACCESS_TOKEN")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

# In-memory cache storing a "fingerprint" (signature) of the user's journal + collection.
# If nothing changed since the last visit to Discover, we return `data` immediately without
# re-billing or waiting on Gemini!
_recommendations_cache = {
    "signature": None,
    "data": None,
}

app = FastAPI(title="CineLog API")

# CORS (Cross-Origin Resource Sharing): browsers block a frontend on port 5173 from calling
# a backend on port 8000 unless the backend explicitly whitelists that frontend origin here.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Health & Diagnostic Endpoints ---

@app.get("/")
def home():
    return {"message": "Welcome to CineLog!"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.get("/test-tmdb")
async def test_tmdb():
    """Quick sanity-check route verifying our TMDB Bearer token works."""
    url = "https://api.themoviedb.org/3/search/movie"

    headers = {
        "Authorization": f"Bearer {TMDB_ACCESS_TOKEN}",
        "accept": "application/json"
    }

    params = {
        "query": "Interstellar"
    }

    async with httpx.AsyncClient() as client:
        response = await client.get(url, headers=headers, params=params)

    return response.json()


# --- TMDB Proxy Endpoints (Search, Details & Trending) ---

@app.get("/search")
async def search_movies(query: str):
    """Proxies a title search to TMDB and trims each result down to the fields our UI needs."""
    if not query.strip():
        raise HTTPException(status_code=400, detail="Search query cannot be empty")

    url = "https://api.themoviedb.org/3/search/movie"

    headers = {
        "Authorization": f"Bearer {TMDB_ACCESS_TOKEN}",
        "accept": "application/json"
    }

    params = {
        "query": query
    }

    try:
        # `httpx.AsyncClient` performs non-blocking HTTP requests so FastAPI stays fast
        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers, params=params)

        response.raise_for_status()

    except httpx.HTTPStatusError:
        raise HTTPException(status_code=502, detail="TMDB returned an error")

    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Could not connect to TMDB")

    data = response.json()

    movies = []

    for movie in data["results"]:
        movies.append({
            "id": movie["id"],
            "title": movie["title"],
            "overview": movie["overview"],
            "release_date": movie["release_date"],
            "poster_path": movie["poster_path"],
            "vote_average": movie["vote_average"]
        })

    return movies


@app.get("/tmdb/movie/{tmdb_id}")
async def get_tmdb_movie_details(tmdb_id: int, db: Session = Depends(get_db)):
    """
    Fetches full details + cast/crew for one movie from TMDB (`append_to_response=credits`),
    AND checks PostgreSQL to attach `saved_movie` (watchlist/favorite/journal status) in one trip!
    """
    url = f"https://api.themoviedb.org/3/movie/{tmdb_id}"
    headers = {
        "Authorization": f"Bearer {TMDB_ACCESS_TOKEN}",
        "accept": "application/json",
    }
    # `append_to_response=credits` bundles cast & director into the same TMDB call (1 request instead of 2)
    params = {"append_to_response": "credits"}

    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers, params=params)

        if response.status_code == 404:
            raise HTTPException(status_code=404, detail="Movie not found on TMDB")

        response.raise_for_status()
    except httpx.HTTPStatusError:
        raise HTTPException(status_code=502, detail="TMDB returned an error")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Could not connect to TMDB")

    data = response.json()
    credits = data.get("credits", {})

    # Extract director(s) from TMDB's crew list
    directors = [
        person["name"]
        for person in credits.get("crew", [])
        if person.get("job") == "Director"
    ]
    # Grab the top 5 billed actors
    top_cast = [actor["name"] for actor in credits.get("cast", [])[:5]]
    genres = [g["name"] for g in data.get("genres", [])]
    release_date = data.get("release_date") or ""

    # Check if this movie is already saved in our local PostgreSQL database
    saved_movie = db.query(models.Movie).filter(
        models.Movie.tmdb_id == tmdb_id
    ).first()

    return {
        "tmdb_id": data["id"],
        "title": data["title"],
        "release_date": release_date or None,
        "release_year": int(release_date[:4]) if len(release_date) >= 4 else None,
        "overview": data.get("overview"),
        "poster_path": data.get("poster_path"),
        "backdrop_path": data.get("backdrop_path"),
        "runtime": data.get("runtime"),
        "vote_average": data.get("vote_average"),
        "genres": ", ".join(genres) if genres else None,
        "director": ", ".join(directors) if directors else None,
        "cast_members": ", ".join(top_cast) if top_cast else None,
        "saved_movie": (
            schemas.MovieResponse.model_validate(saved_movie)
            if saved_movie
            else None
        ),
    }


@app.get("/tmdb/trending")
async def get_trending_movies():
    """Returns TMDB's top 12 trending movies of the week for the Discover page."""
    url = "https://api.themoviedb.org/3/trending/movie/week"
    headers = {
        "Authorization": f"Bearer {TMDB_ACCESS_TOKEN}",
        "accept": "application/json",
    }

    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(url, headers=headers)

        response.raise_for_status()
    except httpx.HTTPStatusError:
        raise HTTPException(status_code=502, detail="TMDB returned an error")
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Could not connect to TMDB")

    data = response.json()

    return [
        {
            "id": movie["id"],
            "title": movie["title"],
            "overview": movie.get("overview"),
            "release_date": movie.get("release_date"),
            "poster_path": movie.get("poster_path"),
            "vote_average": movie.get("vote_average"),
        }
        for movie in data.get("results", [])[:12]
    ]


@app.get("/db-test")
def db_test(db: Session = Depends(get_db)):
    """Simple test route checking PostgreSQL connectivity."""
    movie = db.query(models.Movie).first()

    if movie is None:
        return {"message": "No movies found"}

    return {
        "id": movie.id,
        "title": movie.title,
        "release_year": movie.release_year,
        "tmdb_id": movie.tmdb_id
    }


# --- Movie CRUD Endpoints (PostgreSQL) ---

@app.post("/movies")
def create_movie(movie: schemas.MovieCreate, db: Session = Depends(get_db)):
    """Saves a movie into PostgreSQL (preventing duplicate `tmdb_id` entries)."""
    existing_movie = db.query(models.Movie).filter(
        models.Movie.tmdb_id == movie.tmdb_id
    ).first()

    if existing_movie:
        raise HTTPException(
            status_code=400,
            detail="Movie already exists in your collection"
        )

    # `**movie.model_dump()` unpacks the validated Pydantic fields directly into SQLAlchemy's Movie model
    new_movie = models.Movie(**movie.model_dump())

    db.add(new_movie)
    db.commit()
    db.refresh(new_movie)  # Reloads `new_movie` so auto-generated fields like `id` are populated

    return {
        "message": "Movie saved successfully!",
        "movie": schemas.MovieResponse.model_validate(new_movie)
    }


@app.get("/movies", response_model=list[schemas.MovieResponse])
def get_movies(db: Session = Depends(get_db)):
    """Returns every movie saved in PostgreSQL (along with its nested `journal_entries`)."""
    return db.query(models.Movie).all()


@app.get("/movies/{movie_id}", response_model=schemas.MovieResponse)
def get_movie(movie_id: int, db: Session = Depends(get_db)):
    """Fetches a single PostgreSQL movie by its internal database `id`."""
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")

    return movie


@app.patch("/movies/{movie_id}", response_model=schemas.MovieResponse)
def update_movie(
    movie_id: int,
    updates: schemas.MovieUpdate,
    db: Session = Depends(get_db)
    ):
    """Partially updates a movie (e.g., toggling `is_favorite` or backfilling missing metadata)."""
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")

    # `exclude_unset=True` grabs ONLY the fields React actually included in the JSON body,
    # so omitted fields aren't accidentally overwritten with None!
    update_data = updates.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(movie, field, value)

    db.commit()
    db.refresh(movie)

    return movie


@app.delete("/movies/{movie_id}")
def delete_movie(movie_id: int, db: Session = Depends(get_db)):
    """Deletes a movie (and cascades to delete its journal entries) from PostgreSQL."""
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")

    db.delete(movie)
    db.commit()

    return {"message": "Movie deleted successfully!"}


# --- Journal (Diary) CRUD Endpoints ---

@app.post("/movies/{movie_id}/journal", response_model=schemas.JournalResponse)
def create_journal_entry(
    movie_id: int,
    entry: schemas.JournalCreate,
    db: Session = Depends(get_db)
):
    """Logs a new viewing (rating, review, date, rewatch flag) for a saved movie."""
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")

    new_entry = models.JournalEntry(
        movie_id=movie_id,
        rating=entry.rating,
        review=entry.review,
        watched_date=entry.watched_date or date.today(),
        is_rewatch=entry.is_rewatch,
    )

    # Smart UX touch: once you watch a movie, automatically take it off your "to-watch" list!
    if movie.in_watchlist:
        movie.in_watchlist = False

    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)

    return new_entry


@app.get("/journal", response_model=list[schemas.JournalResponse])
def get_journal_entries(db: Session = Depends(get_db)):
    """Returns the user's complete watch diary ordered newest-first."""
    return (
        db.query(models.JournalEntry)
        .order_by(
            models.JournalEntry.watched_date.desc(),
            models.JournalEntry.id.desc()
        )
        .all()
    )


@app.put("/journal/{entry_id}", response_model=schemas.JournalResponse)
def update_journal_entry(
    entry_id: int,
    updates: schemas.JournalUpdate,
    db: Session = Depends(get_db)
):
    """Edits an existing journal entry's rating, review, watched date, or rewatch flag."""
    entry = db.query(models.JournalEntry).filter(
        models.JournalEntry.id == entry_id
    ).first()

    if entry is None:
        raise HTTPException(status_code=404, detail="Journal entry not found")

    update_data = updates.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(entry, field, value)

    db.commit()
    db.refresh(entry)

    return entry


@app.delete("/journal/{entry_id}")
def delete_journal_entry(entry_id: int, db: Session = Depends(get_db)):
    """
    Deletes a journal entry—and if that was the movie's last watch AND the movie isn't
    Favorited or Watchlisted, removes the empty Movie row too so no ghost card remains.
    """
    entry = db.query(models.JournalEntry).filter(
        models.JournalEntry.id == entry_id
    ).first()

    if entry is None:
        raise HTTPException(status_code=404, detail="Journal entry not found")

    movie = entry.movie
    db.delete(entry)
    db.flush()  # Sends the DELETE to PostgreSQL before counting remaining watches

    remaining_watches = (
        db.query(models.JournalEntry)
        .filter(models.JournalEntry.movie_id == movie.id)
        .count()
    )
    movie_deleted = False
    if remaining_watches == 0 and not movie.is_favorite and not movie.in_watchlist:
        db.delete(movie)
        movie_deleted = True

    db.commit()

    return {
        "message": "Journal entry deleted successfully!",
        "movie_deleted": movie_deleted,
    }


# --- Gemini AI + TMDB Recommendation Engine ---

async def _lookup_tmdb_pick(
    client: httpx.AsyncClient,
    pick: schemas.GeminiMoviePick,
    excluded_tmdb_ids: set[int],
):
    """
    Verifies a single Gemini movie suggestion against TMDB so we get real poster paths and IDs.
    Checks ONLY `results[0]` (the top match): if that movie is already in `excluded_tmdb_ids`,
    we drop it (`return None`) rather than falling back to a lookalike documentary or remake.
    """
    url = "https://api.themoviedb.org/3/search/movie"
    headers = {
        "Authorization": f"Bearer {TMDB_ACCESS_TOKEN}",
        "accept": "application/json",
    }

    # Try matching title + exact year first; fall back to title-only if Gemini's year was off by 1
    for params in (
        {"query": pick.title, "primary_release_year": pick.release_year},
        {"query": pick.title},
    ):
        response = await client.get(url, headers=headers, params=params)
        if response.status_code != 200:
            continue

        results = response.json().get("results", [])
        if not results:
            continue

        top_match = results[0]
        if top_match["id"] in excluded_tmdb_ids:
            return None

        return {
            "id": top_match["id"],
            "title": top_match["title"],
            "overview": top_match.get("overview"),
            "release_date": top_match.get("release_date"),
            "poster_path": top_match.get("poster_path"),
            "vote_average": top_match.get("vote_average"),
            "reason": pick.reason,
        }

    return None


@app.get("/recommendations")
async def get_recommendations(
    refresh: bool = False,
    db: Session = Depends(get_db),
):
    """
    Analyzes the user's journal entries + favorites with Gemini AI to suggest 8 new films,
    then verifies all 8 picks against TMDB concurrently via `asyncio.gather`.
    """
    if not GEMINI_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="GEMINI_API_KEY is not configured in backend/.env",
        )

    entries = (
        db.query(models.JournalEntry)
        .order_by(models.JournalEntry.watched_date.desc())
        .all()
    )
    all_movies = db.query(models.Movie).all()
    favorite_movies = [m for m in all_movies if m.is_favorite]

    # Gate: require at least 5 DIFFERENT watched movies (using a `set` of `movie_id`s so rewatches
    # of the same film count once) so Gemini has genuine taste patterns to work with.
    MIN_WATCHED_MOVIES = 5
    watched_movie_count = len({e.movie_id for e in entries})

    if watched_movie_count < MIN_WATCHED_MOVIES:
        remaining = MIN_WATCHED_MOVIES - watched_movie_count
        movie_word = "movie" if remaining == 1 else "movies"
        return {
            "unlocked": False,
            "watched_movie_count": watched_movie_count,
            "required_movie_count": MIN_WATCHED_MOVIES,
            "taste_summary": (
                f"Watch and log {remaining} more different {movie_word} in your journal "
                f"({watched_movie_count}/{MIN_WATCHED_MOVIES} logged) to unlock personalized AI recommendations!"
            ),
            "recommendations": [],
        }

    # Build a tuple "fingerprint" of the user's current taste so we know if anything changed
    signature = (
        tuple(
            (e.id, e.rating, e.review, e.is_rewatch, e.movie.is_favorite)
            for e in entries
        ),
        tuple((m.id, m.tmdb_id, m.is_favorite, m.in_watchlist) for m in all_movies),
    )

    # Return cached recommendations immediately unless the user's log changed or they clicked Refresh
    if not refresh and _recommendations_cache["signature"] == signature:
        return _recommendations_cache["data"]

    # Format every logged watch into rich text context for Gemini
    log_lines = []
    for e in entries:
        m = e.movie
        log_lines.append(
            f"- {m.title} ({m.release_year or 'Unknown'}) | "
            f"Genres: {m.genres or 'Unknown'} | "
            f"Director: {m.director or 'Unknown'} | "
            f"Cast: {m.cast_members or 'Unknown'} | "
            f"Runtime: {m.runtime or 'Unknown'}m | "
            f"User Rating: {e.rating if e.rating is not None else 'Unrated'}/10.0 | "
            f"Favorite: {m.is_favorite} | Rewatch: {e.is_rewatch} | "
            f"User Review: {e.review or 'No written review'}"
        )

    already_saved_titles = [f"{m.title} ({m.release_year})" for m in all_movies]
    excluded_tmdb_ids = {m.tmdb_id for m in all_movies}

    prompt = f"""You are CineLog's film recommendation engine.
Analyze the user's movie journal below—paying close attention to star ratings (out of 10.0),
written review nuances, favorite flags, rewatches, genres, directors, actors, eras, and runtimes.
Treat ratings <= 4.0 or negative reviews as traits to AVOID.

User's Journal Entries:
{chr(10).join(log_lines) if log_lines else "No journal reviews yet."}

User's Favorite Movies:
{", ".join(m.title for m in favorite_movies) if favorite_movies else "None marked yet."}

Movies ALREADY in the user's collection/watchlist (DO NOT recommend any of these):
{", ".join(already_saved_titles)}

Recommend 8 distinct, real films tailored to this user's learned preferences."""

    try:
        gemini_client = genai.Client(api_key=GEMINI_API_KEY)
        ai_response = await gemini_client.aio.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                # Forces Gemini to output JSON matching `GeminiRecommendationResult`
                response_mime_type="application/json",
                response_schema=schemas.GeminiRecommendationResult,
                temperature=0.7,
            ),
        )
        parsed = schemas.GeminiRecommendationResult.model_validate_json(
            ai_response.text
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini recommendation error: {exc}",
        )

    # Look up all 8 suggested titles on TMDB in parallel (`asyncio.gather`) instead of one-by-one
    try:
        async with httpx.AsyncClient() as http_client:
            verified = await asyncio.gather(
                *[
                    _lookup_tmdb_pick(http_client, pick, excluded_tmdb_ids)
                    for pick in parsed.picks
                ]
            )
    except httpx.RequestError:
        raise HTTPException(status_code=503, detail="Could not connect to TMDB")

    # Deduplicate in case two picks resolved to the same TMDB ID
    seen_ids = set()
    recommendations = []
    for item in verified:
        if item and item["id"] not in seen_ids:
            seen_ids.add(item["id"])
            recommendations.append(item)

    result = {
        "unlocked": True,
        "watched_movie_count": watched_movie_count,
        "required_movie_count": MIN_WATCHED_MOVIES,
        "taste_summary": parsed.taste_summary,
        "recommendations": recommendations,
    }

    _recommendations_cache["signature"] = signature
    _recommendations_cache["data"] = result

    return result

@app.get("/stats/dashboard", response_model = schemas.DashboardStatsResponse)
def get_dashboard_stats(db: Session = Depends(get_db)):
    # 1. Fetch all journal entries newest-first (watched_date DESC, then id DESC as tiebreaker)
    entries = (
        db.query(models.JournalEntry)
        .order_by(models.JournalEntry.watched_date.desc(), models.JournalEntry.id.desc()).all()
    )
    
    # 2. Fetch all saved movies (newest-saved first: id DESC)
    all_movies = db.query(models.Movie).order_by(models.Movie.id.desc()).all()
    
    # 3. Count distinct watched movies using a Python set of movie_ids
    total_watched = len({ entry.movie_id for entry in entries })
    
    # 4. Calculate average rating across rated entries (safe when list is empty!)
    rated_scores = [entry.rating for entry in entries if entry.rating is not None]
    if (len(rated_scores) > 0):
        average_rating = round(sum(rated_scores)/len(rated_scores), 1) 
    else:
        average_rating = None
        
     # 5. Filter favorite_movies and watchlist_movies from all_movies
    favorite_movies = [m for m in all_movies if m.is_favorite]
    watchlist_movies = [m for m in all_movies if m.in_watchlist]
    
    # 6. Slice the 5 most recent watches from `entries`
    recent_entries = entries[:5]
    
    return {
    "total_watched": total_watched,
    "average_rating": average_rating,
    "watchlist_count": len(watchlist_movies),
    "favorite_movies": favorite_movies,
    "watchlist_movies": watchlist_movies,
    "recent_entries": recent_entries,
    }

