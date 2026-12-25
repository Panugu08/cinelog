from fastapi import FastAPI, HTTPException, Depends, status
import httpx
import os
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import models
from database import get_db
from pydantic import BaseModel

class MovieCreate(BaseModel):
    title: str
    release_year: int | None = None
    tmdb_id: int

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
    
@app.post("/movies")
def create_movie(movie: MovieCreate, db: Session = Depends(get_db)):
    existing_movie = db.query(models.Movie).filter(
        models.Movie.tmdb_id == movie.tmdb_id
    ).first()

    if existing_movie:
        raise HTTPException(
            status_code=400,
            detail="Movie already exists in your collection"
        )
        
    new_movie = models.Movie(
        title=movie.title,
        release_year=movie.release_year,
        tmdb_id=movie.tmdb_id
    )

    db.add(new_movie)
    db.commit()
    db.refresh(new_movie)

    return {
        "message": "Movie saved successfully!",
        "movie": {
            "id": new_movie.id,
            "title": new_movie.title,
            "release_year": new_movie.release_year,
            "tmdb_id": new_movie.tmdb_id
        }
    }
    
@app.get("/movies")
def get_movies(db: Session = Depends(get_db)):
    movies = db.query(models.Movie).all()

    return movies

@app.get("/movies/{movie_id}")
def get_movie(movie_id: int, db: Session = Depends(get_db)):
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(
            status_code=404,
            detail="Movie not found"
        )

    return movie

@app.delete("/movies/{movie_id}")
def delete_movie(movie_id: int, db: Session = Depends(get_db)):
    movie = db.query(models.Movie).filter(
        models.Movie.id == movie_id
    ).first()

    if movie is None:
        raise HTTPException(
            status_code=404,
            detail="Movie not found"
        )

    db.delete(movie)
    db.commit()

    return {"message": "Movie deleted successfully!"}