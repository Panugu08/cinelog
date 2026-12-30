import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  Star,
  Clock,
  Heart,
  Bookmark,
  BookmarkCheck,
  Film,
  Users,
  Clapperboard,
  Eye,
} from "lucide-react"
import { API_URL, getPosterUrl, getBackdropUrl } from "../api"

function formatRuntime(minutes) {
  if (!minutes || minutes <= 0) return null
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `${mins}m`
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

function MovieDetails() {
  const { tmdbId } = useParams()
  const navigate = useNavigate()

  const [movie, setMovie] = useState(null)
  const [savedMovie, setSavedMovie] = useState(null)
  const [loadedId, setLoadedId] = useState(null)
  const [error, setError] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [toastMessage, setToastMessage] = useState("")

  const loading = loadedId !== tmdbId

  useEffect(() => {
    let cancelled = false

    async function fetchMovieDetails() {
      try {
        const response = await fetch(`${API_URL}/tmdb/movie/${tmdbId}`)
        const data = await response.json()

        if (cancelled) return

        if (!response.ok) {
          throw new Error(data.detail || "Could not load movie details.")
        }

        setError("")
        setMovie(data)
        setSavedMovie(data.saved_movie || null)
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoadedId(tmdbId)
        }
      }
    }

    fetchMovieDetails()

    return () => {
      cancelled = true
    }
  }, [tmdbId])

  function showToast(message) {
    setToastMessage(message)
    setTimeout(() => {
      setToastMessage("")
    }, 3000)
  }

  // Creates the movie in PostgreSQL if needed, or updates flags + fills missing metadata
  async function saveOrUpdateMovie(flagUpdates) {
    setActionLoading(true)
    try {
      if (!savedMovie) {
        const response = await fetch(`${API_URL}/movies`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: movie.title,
            tmdb_id: movie.tmdb_id,
            release_year: movie.release_year,
            poster_path: movie.poster_path,
            backdrop_path: movie.backdrop_path,
            overview: movie.overview,
            genres: movie.genres,
            runtime: movie.runtime,
            director: movie.director,
            cast_members: movie.cast_members,
            in_watchlist: false,
            is_favorite: false,
            ...flagUpdates,
          }),
        })

        if (!response.ok) {
          throw new Error("Could not save movie.")
        }

        const data = await response.json()
        setSavedMovie(data.movie)
        return data.movie
      } else {
        const response = await fetch(`${API_URL}/movies/${savedMovie.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            poster_path: savedMovie.poster_path || movie.poster_path,
            backdrop_path: savedMovie.backdrop_path || movie.backdrop_path,
            overview: savedMovie.overview || movie.overview,
            genres: savedMovie.genres || movie.genres,
            runtime: savedMovie.runtime || movie.runtime,
            director: savedMovie.director || movie.director,
            cast_members: savedMovie.cast_members || movie.cast_members,
            ...flagUpdates,
          }),
        })

        if (!response.ok) {
          throw new Error("Could not update movie.")
        }

        const updated = await response.json()
        setSavedMovie(updated)
        return updated
      }
    } finally {
      setActionLoading(false)
    }
  }

  async function handleToggleFavorite() {
    const nextValue = !savedMovie?.is_favorite
    try {
      await saveOrUpdateMovie({ is_favorite: nextValue })
      showToast(
        nextValue
          ? `Added "${movie.title}" to Favorites!`
          : `Removed "${movie.title}" from Favorites.`
      )
    } catch (err) {
      showToast(err.message)
    }
  }

  async function handleToggleWatchlist() {
    const nextValue = !savedMovie?.in_watchlist
    try {
      await saveOrUpdateMovie({ in_watchlist: nextValue })
      showToast(
        nextValue
          ? `Added "${movie.title}" to Watchlist!`
          : `Removed "${movie.title}" from Watchlist.`
      )
    } catch (err) {
      showToast(err.message)
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-gray-400">
        Loading movie details...
      </div>
    )
  }

  if (error || !movie) {
    return (
      <div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-400 hover:text-white mb-6 cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>

        <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-5 py-4 rounded-xl">
          {error || "Movie not found."}
        </div>
      </div>
    )
  }

  const posterUrl = getPosterUrl(movie.poster_path)
  const backdropUrl = getBackdropUrl(movie.backdrop_path)
  const runtimeText = formatRuntime(movie.runtime)
  const ratingText =
    movie.vote_average && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : null
  const genreList = movie.genres ? movie.genres.split(", ") : []
  const castList = movie.cast_members ? movie.cast_members.split(", ") : []

  const isFavorite = Boolean(savedMovie?.is_favorite)
  const inWatchlist = Boolean(savedMovie?.in_watchlist)
  const watchCount = savedMovie?.journal_entries?.length || 0

  return (
    <div className="max-w-6xl mx-auto">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-gray-800 border border-gray-700 text-white px-5 py-3.5 rounded-xl shadow-lg z-50">
          {toastMessage}
        </div>
      )}

      {/* Back Button */}
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-400 hover:text-white mb-5 transition-colors cursor-pointer"
      >
        <ArrowLeft size={18} />
        <span>Back</span>
      </button>

      {/* Backdrop Banner */}
      <div className="relative h-56 sm:h-72 md:h-96 rounded-2xl overflow-hidden bg-gray-800 border border-gray-800">
        {backdropUrl ? (
          <img
            src={backdropUrl}
            alt={movie.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-gray-800 via-gray-900 to-gray-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-gray-900/55 to-transparent" />
      </div>

      {/* Main Details Layout (overlaps bottom of backdrop on desktop) */}
      <div className="relative -mt-20 sm:-mt-28 px-4 sm:px-8 flex flex-col md:flex-row gap-8">
        {/* Poster Column */}
        <div className="w-44 sm:w-56 md:w-64 shrink-0">
          <div className="aspect-[2/3] rounded-xl overflow-hidden bg-gray-800 border-2 border-gray-700/80 shadow-2xl">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={movie.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-gray-500 p-4 text-center">
                <Film size={44} className="mb-2 opacity-60" />
                <span className="text-xs">No Poster Available</span>
              </div>
            )}
          </div>
        </div>

        {/* Film Info & Actions Column */}
        <div className="flex-1 pt-2 md:pt-16">
          <h1 className="text-3xl sm:text-4xl font-bold text-white">
            {movie.title}
          </h1>

          {/* Year, Runtime, TMDB Rating & Director */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-300 mt-3">
            {movie.release_year && (
              <span className="font-medium text-gray-200">
                {movie.release_year}
              </span>
            )}

            {runtimeText && (
              <span className="flex items-center gap-1.5 text-gray-400">
                <Clock size={15} />
                {runtimeText}
              </span>
            )}

            {ratingText && (
              <span className="flex items-center gap-1.5 text-yellow-400 font-semibold">
                <Star size={15} className="fill-yellow-400" />
                {ratingText} / 10{" "}
                <span className="text-gray-500 font-normal text-xs">TMDB</span>
              </span>
            )}

            {movie.director && (
              <span className="flex items-center gap-1.5 text-gray-300">
                <Clapperboard size={15} className="text-gray-400" />
                <span>
                  Directed by{" "}
                  <strong className="text-white font-medium">
                    {movie.director}
                  </strong>
                </span>
              </span>
            )}
          </div>

          {/* Genre Pills */}
          {genreList.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {genreList.map((genre) => (
                <span
                  key={genre}
                  className="bg-gray-800 border border-gray-700 text-gray-200 text-xs font-medium px-3 py-1 rounded-full"
                >
                  {genre}
                </span>
              ))}
            </div>
          )}

          {/* Action Buttons: Favorite + Watchlist + Watched Badge */}
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <button
              type="button"
              disabled={actionLoading}
              onClick={handleToggleFavorite}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm border transition-colors cursor-pointer disabled:opacity-50 ${
                isFavorite
                  ? "bg-pink-600/20 border-pink-500/50 text-pink-400 hover:bg-pink-600/30"
                  : "bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700"
              }`}
            >
              <Heart
                size={17}
                className={isFavorite ? "fill-pink-500 text-pink-500" : ""}
              />
              <span>{isFavorite ? "Favorited" : "Favorite"}</span>
            </button>

            <button
              type="button"
              disabled={actionLoading}
              onClick={handleToggleWatchlist}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm border transition-colors cursor-pointer disabled:opacity-50 ${
                inWatchlist
                  ? "bg-blue-600/20 border-blue-500/50 text-blue-400 hover:bg-blue-600/30"
                  : "bg-gray-800 border-gray-700 text-gray-200 hover:bg-gray-700"
              }`}
            >
              {inWatchlist ? (
                <BookmarkCheck size={17} className="text-blue-400" />
              ) : (
                <Bookmark size={17} />
              )}
              <span>{inWatchlist ? "In Watchlist" : "Add to Watchlist"}</span>
            </button>

            {watchCount > 0 && (
              <span className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600/15 border border-emerald-500/30 text-emerald-400 text-sm font-medium">
                <Eye size={16} />
                <span>
                  Watched{watchCount > 1 ? ` (${watchCount}×)` : ""}
                </span>
              </span>
            )}
          </div>

          {/* Overview */}
          <div className="mt-8">
            <h2 className="text-lg font-semibold text-white mb-2">Overview</h2>
            <p className="text-gray-300 leading-relaxed">
              {movie.overview || "No overview available for this film."}
            </p>
          </div>

          {/* Top Cast */}
          {castList.length > 0 && (
            <div className="mt-7">
              <div className="flex items-center gap-2 text-white font-semibold mb-3">
                <Users size={18} className="text-yellow-400" />
                <h2 className="text-lg">Top Cast</h2>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {castList.map((actor) => (
                  <span
                    key={actor}
                    className="bg-gray-800/80 border border-gray-700/70 text-gray-200 text-sm px-3.5 py-1.5 rounded-lg"
                  >
                    {actor}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MovieDetails