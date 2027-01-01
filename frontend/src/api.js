// Base URL for all FastAPI calls:
// - Uses `VITE_API_URL` when deployed to Vercel/Netlify on Day 15
// - Falls back to local FastAPI (`http://127.0.0.1:8000`) during local development
export const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

// TMDB hosts all movie images on its CDN; database records only store the trailing path (e.g. "/abc.jpg")
export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p"

// Builds a portrait poster URL (default width 500px), or returns null so components can show a fallback icon
export function getPosterUrl(posterPath, size = "w500") {
  if (!posterPath) return null
  return `${TMDB_IMAGE_BASE}/${size}${posterPath}`
}

// Builds a widescreen 16:9 backdrop banner URL (default width 1280px) for MovieDetails
export function getBackdropUrl(backdropPath, size = "w1280") {
  if (!backdropPath) return null
  return `${TMDB_IMAGE_BASE}/${size}${backdropPath}`
}
