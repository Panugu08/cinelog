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

models.Base.metadata.create_all(bind=engine)

load_dotenv()

TMDB_ACCESS_TOKEN = os.getenv("TMDB_ACCESS_TOKEN")

app = FastAPI(title="CineLog API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {"message": "Welcome to CineLog!"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.get("/test-tmdb")
async def test_tmdb():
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

@app.get("/search")
async def search_movies(query: str):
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

@app.get("/db-test")
def db_test(db: Session = Depends(get_db)):
    movie = db.query(models.Movie).first()

    if movie is None:
        return {"message": "No movies found"}

    return {
        "id": movie.id,
        "title": movie.title,
        "release_year": movie.release_year,
        "tmdb_id": movie.tmdb_id
    }
    
# --- Movie Endpoints ---

@app.post("/movies")
def create_movie(movie: schemas.MovieCreate, db: Session = Depends(get_db)):
    existing_movie = db.query(models.Movie).filter(
        models.Movie.tmdb_id == movie.tmdb_id
    ).first()

    if existing_movie:
        raise HTTPException(
            status_code=400,
            detail="Movie already exists in your collection"
        )

    new_movie = models.Movie(**movie.model_dump())

    db.add(new_movie)
    db.commit()
    db.refresh(new_movie)

    return {
        "message": "Movie saved successfully!",
        "movie": schemas.MovieResponse.model_validate(new_movie)
    }


@app.get("/movies", response_model=list[schemas.MovieResponse])
def get_movies(db: Session = Depends(get_db)):
    return db.query(models.Movie).all()


@app.get("/movies/{movie_id}", response_model=schemas.MovieResponse)
def get_movie(movie_id: int, db: Session = Depends(get_db)):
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
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")

    # exclude_unset=True grabs ONLY the fields you actually sent in the request
    update_data = updates.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(movie, field, value)

    db.commit()
    db.refresh(movie)

    return movie


@app.delete("/movies/{movie_id}")
def delete_movie(movie_id: int, db: Session = Depends(get_db)):
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found")

    db.delete(movie)
    db.commit()

    return {"message": "Movie deleted successfully!"}


# --- Journal (Diary) Endpoints ---

@app.post("/movies/{movie_id}/journal", response_model=schemas.JournalResponse)
def create_journal_entry(
    movie_id: int,
    entry: schemas.JournalCreate,
    db: Session = Depends(get_db)
):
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

    # Nice touch: if you log watching a movie, take it off your "to-watch" list!
    if movie.in_watchlist:
        movie.in_watchlist = False

    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)

    return new_entry


@app.get("/journal", response_model=list[schemas.JournalResponse])
def get_journal_entries(db: Session = Depends(get_db)):
    # Newest watched movies appear first!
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
    entry = db.query(models.JournalEntry).filter(
        models.JournalEntry.id == entry_id
    ).first()

    if entry is None:
        raise HTTPException(status_code=404, detail="Journal entry not found")

    db.delete(entry)
    db.commit()

    return {"message": "Journal entry deleted successfully!"}