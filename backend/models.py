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
    __tablename__ = "movies"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    release_year = Column(Integer, nullable=True)
    tmdb_id = Column(Integer, unique=True, nullable=False)
    
    poster_path = Column(String, nullable=True)
    backdrop_path = Column(String, nullable=True)
    overview = Column(Text, nullable=True)
    genres = Column(String, nullable=True)
    runtime = Column(Integer, nullable=True)
    director = Column(String, nullable=True)
    cast_members = Column(String, nullable=True)

    in_watchlist = Column(Boolean, default=False, nullable=False)
    is_favorite = Column(Boolean, default=False, nullable=False)
    
    journal_entries = relationship(
        "JournalEntry",
        back_populates="movie",
        cascade="all, delete-orphan",
    )
    
class JournalEntry(Base):
    __tablename__ = "journal_entries"
    
    id = Column(Integer, primary_key=True, index=True)
    movie_id = Column(
        Integer,
        ForeignKey("movies.id", ondelete="CASCADE"),
        nullable=False,
    )
    rating = Column(Float, nullable=True)  # e.g. 1.0 to 5.0 (supports half-stars like 4.5)
    review = Column(Text, nullable=True)
    watched_date = Column(Date, default=date.today, nullable=False)
    is_rewatch = Column(Boolean, default=False, nullable=False)

    movie = relationship("Movie", back_populates="journal_entries")
    
    
    