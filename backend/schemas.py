from datetime import date
from pydantic import BaseModel, Field, ConfigDict


# --- Forms for Incoming Movie Requests ---

class MovieCreate(BaseModel):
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
    # All optional so you can update just one thing (like toggling Favorite!)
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
    rating: float | None = Field(default=None, ge=0.0, le=10.0)
    review: str | None = None
    watched_date: date | None = None
    is_rewatch: bool = False


class JournalUpdate(BaseModel):
    rating: float | None = Field(default=None, ge=0.0, le=10.0)
    review: str | None = None
    watched_date: date | None = None
    is_rewatch: bool | None = None


# --- Shapes for Outgoing Responses ---

class JournalEntryBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    movie_id: int
    rating: float | None = None
    review: str | None = None
    watched_date: date
    is_rewatch: bool


class MovieSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    release_year: int | None = None
    tmdb_id: int
    poster_path: str | None = None
    is_favorite: bool


class JournalResponse(JournalEntryBrief):
    # Includes basic movie info so "My Journal" knows the title & poster for each review!
    movie: MovieSummary


class MovieResponse(BaseModel):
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