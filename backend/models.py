from datetime import date
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    Float,
    Text,
    Date,
    ForeignKey,
)
from sqlalchemy.orm import relationship
from database import Base


class Movie(Base):
    """
    Represents a unique film stored in PostgreSQL (`movies` table).
    A movie only lives here if the user has watched it, favorited it, or watchlisted it.
    """
    __tablename__ = "movies"

    # Internal PostgreSQL primary key (e.g. 1, 2, 3...)
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    release_year = Column(Integer, nullable=True)

    # Official TMDB ID (marked `unique=True` so the same film can never be saved twice)
    tmdb_id = Column(Integer, unique=True, nullable=False)

    # Rich TMDB metadata cached locally for cards, AI prompts, and Taste Profile charts
    poster_path = Column(String, nullable=True)
    backdrop_path = Column(String, nullable=True)
    overview = Column(Text, nullable=True)
    genres = Column(String, nullable=True)        # Comma-separated, e.g. "Drama, Sci-Fi"
    runtime = Column(Integer, nullable=True)      # Length in minutes, e.g. 169
    director = Column(String, nullable=True)      # Comma-separated director name(s)
    cast_members = Column(String, nullable=True)  # Top 5 billed actors, comma-separated

    # User collection flags
    in_watchlist = Column(Boolean, default=False, nullable=False)
    is_favorite = Column(Boolean, default=False, nullable=False)

    # One-to-many link: one Movie can have multiple JournalEntry logs (first watch + rewatches).
    # `cascade="all, delete-orphan"` automatically deletes a movie's journal entries if the movie is deleted.
    journal_entries = relationship(
        "JournalEntry",
        back_populates="movie",
        cascade="all, delete-orphan",
    )


class JournalEntry(Base):
    """
    Represents a single viewing/diary log in PostgreSQL (`journal_entries` table).
    Separated from `Movie` so you can rewatch and review the same film on multiple dates!
    """
    __tablename__ = "journal_entries"

    id = Column(Integer, primary_key=True, index=True)

    # ForeignKey links each diary entry back to its parent row in the `movies` table
    movie_id = Column(
        Integer,
        ForeignKey("movies.id", ondelete="CASCADE"),
        nullable=False,
    )

    # Rating on a 0.0 to 10.0 scale (Float supports decimals like 8.5 or 9.9; nullable for unrated watches)
    rating = Column(Float, nullable=True)
    review = Column(Text, nullable=True)
    watched_date = Column(Date, default=date.today, nullable=False)
    is_rewatch = Column(Boolean, default=False, nullable=False)

    # Lets Python access `entry.movie.title`, `entry.movie.poster_path`, etc. directly
    movie = relationship("Movie", back_populates="journal_entries")
