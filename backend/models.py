from sqlalchemy import Column, Integer, String
from database import Base


class Movie(Base):
    __tablename__ = "movies"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    release_year = Column(Integer, nullable=True)
    tmdb_id = Column(Integer, unique=True, nullable=False)
    
    
    