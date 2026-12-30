// Uses your cloud URL when deployed on Day 15, or your local FastAPI server today
export const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"

export const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p"

export function getPosterUrl(posterPath, size = "w500") {
  if (!posterPath) return null
  return `${TMDB_IMAGE_BASE}/${size}${posterPath}`
}

export function getBackdropUrl(backdropPath, size = "w1280") {
  if (!backdropPath) return null
  return `${TMDB_IMAGE_BASE}/${size}${backdropPath}`
}