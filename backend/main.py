from fastapi import FastAPI, HTTPException
import httpx
import os
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware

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