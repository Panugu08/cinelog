import { Link } from "react-router-dom"
import { Film, Star, BookmarkCheck, Eye, Heart, Plus, Sparkles } from "lucide-react"
import { getPosterUrl } from "../api"

/**
 * Reusable poster card used across Search, Trending, AI Recommendations, and Dashboard.
 * - `movie`: movie data from either TMDB (`id`, `release_date`) or PostgreSQL (`tmdb_id`, `release_year`)
 * - `savedMovie`: matching PostgreSQL record (if already saved) to display Favorite/Watched/Watchlist badges
 * - `onAddToWatchlist`: optional callback; when provided, renders the quick "+ Watchlist" footer button
 */
function MovieCard({ movie, savedMovie, onAddToWatchlist }) {
  // Prefer `tmdb_id` first so PostgreSQL objects don't accidentally link using their local DB `id`
  const tmdbId = movie.tmdb_id || movie.id
  const posterUrl = getPosterUrl(movie.poster_path)
  const releaseYear =
    movie.release_year ||
    (movie.release_date ? movie.release_date.slice(0, 4) : "TBA")
  const rating =
    movie.vote_average && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : null

  // Derive user status flags from the saved PostgreSQL record (if one exists)
  const isWatched = savedMovie?.journal_entries?.length > 0
  const isFavorite = savedMovie?.is_favorite
  const inWatchlist = savedMovie?.in_watchlist

  return (
    <div className="bg-gray-800 border border-gray-700/60 rounded-xl overflow-hidden flex flex-col hover:border-gray-600 transition-colors group">
      {/* Main clickable area -> navigates to `/movie/:tmdbId` */}
      <Link to={`/movie/${tmdbId}`} className="block flex-1">
        {/* `aspect-[2/3]` locks a standard movie-poster shape even if the image is missing */}
        <div className="relative aspect-[2/3] bg-gray-900 overflow-hidden">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={movie.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-gray-500 p-4 text-center">
              <Film size={40} className="mb-2 opacity-60" />
              <span className="text-xs">No Poster Available</span>
            </div>
          )}

          {/* TMDB Rating Pill (top-right) */}
          {rating && (
            <div className="absolute top-2.5 right-2.5 bg-gray-950/85 backdrop-blur-sm text-yellow-400 text-xs font-semibold px-2 py-1 rounded-md flex items-center gap-1">
              <Star size={12} className="fill-yellow-400" />
              <span>{rating}</span>
            </div>
          )}

          {/* Collection / Watchlist Status Badges (top-left) */}
          {savedMovie && (
            <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
              {isFavorite && (
                <span className="bg-pink-600/90 backdrop-blur-sm text-white text-xs font-medium px-2 py-1 rounded-md flex items-center gap-1">
                  <Heart size={11} className="fill-white" />
                  Favorite
                </span>
              )}
              {isWatched && (
                <span className="bg-emerald-600/90 backdrop-blur-sm text-white text-xs font-medium px-2 py-1 rounded-md flex items-center gap-1">
                  <Eye size={11} />
                  Watched
                </span>
              )}
              {inWatchlist && (
                <span className="bg-blue-600/90 backdrop-blur-sm text-white text-xs font-medium px-2 py-1 rounded-md flex items-center gap-1">
                  <BookmarkCheck size={11} />
                  Watchlist
                </span>
              )}
              {!isFavorite && !isWatched && !inWatchlist && (
                <span className="bg-gray-900/90 backdrop-blur-sm text-gray-200 text-xs font-medium px-2 py-1 rounded-md">
                  In Collection
                </span>
              )}
            </div>
          )}
        </div>

        {/* Title, Release Year & Optional Gemini AI Recommendation Reason */}
        <div className="p-4">
          <h3 className="font-semibold text-gray-100 group-hover:text-yellow-500 transition-colors line-clamp-1">
            {movie.title}
          </h3>
          <p className="text-gray-400 text-sm mt-1">{releaseYear}</p>

          {/* Present only on movies returned by `GET /recommendations` */}
          {movie.reason && (
            <p className="mt-2.5 text-xs text-gray-300 bg-gray-900/60 border border-gray-700/50 rounded-lg p-2.5 leading-relaxed">
              <Sparkles
                size={12}
                className="inline text-yellow-400 mr-1 -mt-0.5"
              />
              {movie.reason}
            </p>
          )}
        </div>
      </Link>

      {/* Quick Action Footer: kept outside `<Link>` so clicking "+ Watchlist" doesn't navigate away */}
      {onAddToWatchlist && (
        <div className="px-4 pb-4">
          {savedMovie ? (
            <Link
              to={`/movie/${tmdbId}`}
              className="w-full py-2 px-3 rounded-lg bg-gray-700/60 hover:bg-gray-700 text-gray-300 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              View in CineLog
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onAddToWatchlist(movie)}
              className="w-full py-2 px-3 rounded-lg bg-yellow-500/15 hover:bg-yellow-500/25 text-yellow-400 border border-yellow-500/30 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus size={16} />
              <span>Watchlist</span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default MovieCard
