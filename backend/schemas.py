from datetime import date
from pydantic import BaseModel, Field, ConfigDict

# Pydantic schemas act as FastAPI's data gatekeepers:
# 1. "Create / Update" schemas validate incoming JSON from React before touching PostgreSQL.
# 2. "Response" schemas convert SQLAlchemy database objects into clean JSON sent back to React.


# --- Forms for Incoming Movie Requests ---

class MovieCreate(BaseModel):
    """Expected JSON body when saving a movie for the first time (`POST /movies`)."""
    title: str
    tmdb_id: int
    release_year: int | None = None
    poster_path: str | None = None
    backdrop_path: str | None = None
    overview: str | None = None
    genres: str | None = None
    runtime: int | None = None
    director: str | None = None
    cast_members: str | None = None
    in_watchlist: bool = False
    is_favorite: bool = False


class MovieUpdate(BaseModel):
    """
    Expected JSON body when updating a saved movie (`PATCH /movies/{movie_id}`).
    Every field defaults to None so React can send partial updates (like `{ "is_favorite": true }`).
    """
    in_watchlist: bool | None = None
    is_favorite: bool | None = None
    poster_path: str | None = None
    backdrop_path: str | None = None
    overview: str | None = None
    genres: str | None = None
    runtime: int | None = None
    director: str | None = None
    cast_members: str | None = None


# --- Forms for Incoming Journal (Diary) Requests ---

class JournalCreate(BaseModel):
    """
    Expected JSON body when logging a watch (`POST /movies/{movie_id}/journal`).
    `ge=0.0, le=10.0` rejects any rating below 0 or above 10 automatically with HTTP 422.
    """
    rating: float | None = Field(default=None, ge=0.0, le=10.0)
    review: str | None = None
    watched_date: date | None = None
    is_rewatch: bool = False


class JournalUpdate(BaseModel):
    """Expected JSON body when editing an existing diary entry (`PUT /journal/{entry_id}`)."""
    rating: float | None = Field(default=None, ge=0.0, le=10.0)
    review: str | None = None
    watched_date: date | None = None
    is_rewatch: bool | None = None


# --- Shapes for Outgoing Responses ---

class JournalEntryBrief(BaseModel):
    """
    Compact diary entry embedded inside `MovieResponse`.
    `from_attributes=True` tells Pydantic it can read attributes directly off SQLAlchemy models.
    """
    model_config = ConfigDict(from_attributes=True)

    id: int
    movie_id: int
    rating: float | None = None
    review: str | None = None
    watched_date: date
    is_rewatch: bool


class MovieSummary(BaseModel):
    """Basic movie info nested inside `JournalResponse` so diary pages have titles & posters."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    release_year: int | None = None
    tmdb_id: int
    poster_path: str | None = None
    is_favorite: bool


class JournalResponse(JournalEntryBrief):
    """Full diary entry returned by `/journal` endpoints, including its parent `movie` summary."""
    movie: MovieSummary


class MovieResponse(BaseModel):
    """Full movie record returned from PostgreSQL, including all of its past `journal_entries`."""
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    release_year: int | None = None
    tmdb_id: int
    poster_path: str | None = None
    backdrop_path: str | None = None
    overview: str | None = None
    genres: str | None = None
    runtime: int | None = None
    director: str | None = None
    cast_members: str | None = None
    in_watchlist: bool
    is_favorite: bool
    journal_entries: list[JournalEntryBrief] = []


# --- Shapes for Gemini AI Recommendations ---
# Passed to Gemini's `response_schema` so the AI is forced to return valid, structured JSON
# matching these exact field names and types (never free-form chat text).

class GeminiMoviePick(BaseModel):
    title: str = Field(description="Exact official movie title")
    release_year: int = Field(description="4-digit theatrical release year")
    reason: str = Field(
        description="1-sentence personalized explanation connecting this pick to the user's journal reviews, ratings, genres, or favorite directors/actors"
    )


class GeminiRecommendationResult(BaseModel):
    taste_summary: str = Field(
        description="2-sentence summary of the movie characteristics, moods, genres, and filmmakers this user loves (and dislikes) based on their journal"
    )
    picks: list[GeminiMoviePick] = Field(
        description="List of 8 recommended movies the user has not watched yet"
    )

class DashboardStatsResponse(BaseModel):
    total_watched: int
    average_rating: float | None = None    # None when 0 rated entries exist
    watchlist_count: int
    favorite_movies: list[MovieResponse] = []
    watchlist_movies: list[MovieResponse] = []
    recent_entries: list[JournalResponse] = []