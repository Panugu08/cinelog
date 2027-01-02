import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { Compass, Eye, Star, Bookmark, Heart, Clock, Calendar, RotateCcw, Film, ArrowRight} from "lucide-react"
import { API_URL, getPosterUrl} from "../api"
import MovieCard from "../components/MovieCard"

function Dashboard() {
  // Stores all movies currently saved in PostgreSQL (`GET /movies`)
  const [stats, setStats] = useState({
    total_watched: 0,
    average_rating: null,
    watchlist_count: 0,
    favorite_movies: [],
    watchlist_movies: [],
    recent_entries: [],
  })
  const [error, setError] = useState("")
  const[loading, setLoading] = useState(true)



  // Parses "YYYY-MM-DD" into local midnight `(year, month - 1, day)`.
  // Note: JS Date months are 0-indexed (0 = Jan, 11 = Dec), so we subtract 1 from `month`.
  function formatWatchedDate(dateString) {
    if (!dateString) {
      return ""
    }
    const [year, month, day] = dateString.split("-").map(Number)
    const date = new Date(year, month - 1, day)
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })
  }

  // Fetch saved movies once when Dashboard mounts
  useEffect(() => {
    async function loadDashboard() {
      try {
        const response = await fetch(`${API_URL}/stats/dashboard`)
        if (!response.ok) {
          throw new Error("Could not load dashboard stats")
        }
        const data = await response.json()
        setStats(data)
      } catch (error) {
        setError(error.message)
      } finally {
        setLoading(false)
      }
    }
    loadDashboard()
  }, [])

  return (
    <div>
      {/* Header + Shortcut to Discover */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Your Dashboard</h1>
          <p className="text-gray-400 mt-2">Your personal movie space.</p>
        </div>

        <Link
          to="/discover"
          className="bg-yellow-500 hover:bg-yellow-400 text-gray-950 font-semibold px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors"
        >
          <Compass size={18} />
          <span>Discover Movies</span>
        </Link>
      </div>

      {loading && (
        <p className="text-gray-400">Loading your dashboard...</p>
      )}

      {!loading && error && (
        <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-5 py-4 rounded-xl">
          Error: {error}
        </div>
      )}

      {!loading && !error && (
        <div>
          {/* Top Row: 3 Live Stat Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">

            {/* Card 1: Movies Watched */}
            <div className="bg-gray-800/60 border border-gray-700/70 p-6 rounded-2xl">
              <div className="flex items-center gap-2 text-gray-400 text-sm font-medium">
                <Eye size={18} className="text-emerald-400" />
                <span>Movies Watched</span>
              </div>
              <h2 className="text-3xl font-bold text-white mt-2">
                {stats.total_watched}
              </h2>
            </div>

            {/* Card 2: Average Rating */}
            <div className="bg-gray-800/60 border border-gray-700/70 p-6 rounded-2xl">
              <div className="flex items-center gap-2 text-gray-400 text-sm font-medium">
                <Star size={18} className="text-yellow-400 fill-yellow-400" />
                <span>Average Rating</span>
              </div>
              <h2 className="text-3xl font-bold text-white mt-2">
                {stats.average_rating != null ? `${stats.average_rating} / 10` : "—"}
              </h2>
            </div>

            {/* Card 3: Watchlist */}
            <div className="bg-gray-800/60 border border-gray-700/70 p-6 rounded-2xl">
              <div className="flex items-center gap-2 text-gray-400 text-sm font-medium">
                <Bookmark size={18} className="text-blue-400" />
                <span>Watchlist</span>
              </div>
              <h2 className="text-3xl font-bold text-white mt-2">
                {stats.watchlist_count}
              </h2>
            </div>

          </div>

          {/* Shelf 1: Favorite Films */}
          <section className="mb-12">
            <div className="flex items-center gap-2.5 mb-5">
              <Heart size={20} className="text-pink-500 fill-pink-500" />
              <h2 className="text-2xl font-bold text-white">
                Favorite Films{" "}
                <span className="text-gray-400 font-normal text-base">
                  ({stats.favorite_movies.length})
                </span>
              </h2>
            </div>

            {stats.favorite_movies.length === 0 ? (
              <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-8 text-gray-400 text-sm">
                No favorite films yet. Click the Heart button on any movie&apos;s page to pin your all-time favorites here!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                  {stats.favorite_movies.map((movie) => (
                    <MovieCard key={movie.id} movie={movie} savedMovie={movie} />
                  ))}
              </div>
            )}
          </section>

          {/* Shelf 2: Your Watchlist */}
          <section className="mb-12">
            <div className="flex items-center gap-2.5 mb-5">
              <Bookmark size={20} className="text-blue-400" />
              <h2 className="text-2xl font-bold text-white">
                Your Watchlist{" "}
                <span className="text-gray-400 font-normal text-base">
                  ({stats.watchlist_movies.length})
                </span>
              </h2>
            </div>

            {stats.watchlist_movies.length === 0 ? (
              <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-8 text-gray-400 text-sm">
                Your watchlist is empty. Head to{" "}
                <Link to="/discover" className="text-yellow-400 hover:underline">
                  Discover
                </Link>{" "}
                to save movies you want to watch next!
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                  {stats.watchlist_movies.map((movie) => (
                    <MovieCard key={movie.id} movie={movie} savedMovie={movie} />
                  ))}
              </div>
            )}
          </section>

          
          <section className="pb-12">
            {/* Header Row: Title on left + Link to /journal on right */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2.5">
                <Clock size={20} className="text-yellow-400" />
                <h2 className="text-2xl font-bold text-white">Recently Watched</h2>
              </div>
              {stats.recent_entries.length > 0 && (
                <Link
                  to="/journal"
                  className="flex items-center gap-1.5 text-sm font-medium text-yellow-400 hover:text-yellow-300 transition-colors"
                >
                  <span>View Full Journal</span>
                  <ArrowRight size={16} />
                </Link>
              )}
            </div>

            {stats.recent_entries.length === 0 ? (
              <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-8 text-gray-400 text-sm">
                You haven't logged any watches yet. Head to{" "}
                <Link to="/discover" className="text-yellow-400 hover:underline">
                  Discover
                </Link>{" "}
                to log your first film!
              </div>
            ) : (
              <div className="space-y-3">
                {stats.recent_entries.map((entry) => {
                  const posterUrl = getPosterUrl(entry.movie.poster_path, "w185")
                  return (
                    <div
                      key={entry.id}
                      className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-4 flex gap-4"
                    >
                      {/* Compact Poster Thumbnail (with `self-start` so it never stretches!) */}
                      <Link
                        to={`/movie/${entry.movie.tmdb_id}`}
                        className="self-start w-14 sm:w-16 aspect-[2/3] shrink-0 rounded-lg overflow-hidden bg-gray-900 border border-gray-700/80 block"
                      >
                        {posterUrl ? (
                          <img src={posterUrl} alt={entry.movie.title} className="w-full h-full object-cover hover:scale-105 transition-transform" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-gray-600">
                            <Film size={20} />
                          </div>
                        )}
                      </Link>

                      {/* Right Column: Title, Date/Rating/Rewatch, & 2-Line Review Preview */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/movie/${entry.movie.tmdb_id}`}
                            className="text-base sm:text-lg font-bold text-white hover:text-yellow-400 transition-colors"
                          >
                            {entry.movie.title}
                          </Link>

                          {entry.movie.release_year && (
                            <span className="text-sm text-gray-400">({entry.movie.release_year})</span>
                          )}
                          {entry.movie.is_favorite && (
                            <Heart size={14} className="fill-pink-500 text-pink-500" />
                          )}
                        </div>

                        <div className="flex items-center gap-3 flex-wrap mt-1.5">
                          <span className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-300">
                            <Calendar size={13} className="text-gray-400" />
                            {formatWatchedDate(entry.watched_date)}
                          </span>

                          {entry.rating != null ? (
                            <span className="flex items-center gap-1 bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 text-xs font-semibold px-2 py-0.5 rounded-lg">
                              <Star size={11} className="fill-yellow-400" />
                              {entry.rating} / 10
                            </span>
                          ) : (
                            <span className="text-xs text-gray-500 bg-gray-900/70 px-2 py-0.5 rounded-lg">
                              Unrated
                            </span>
                          )}
                          {entry.is_rewatch && (
                            <span className="flex items-center gap-1 bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-medium px-2 py-0.5 rounded-lg">
                              <RotateCcw size={11} />
                              Rewatch
                            </span>
                          )}
                        </div>
                          {entry.review && (
                            <p className="mt-2 text-gray-300 text-sm leading-relaxed line-clamp-2">
                              {entry.review}
                            </p>
                          )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

export default Dashboard
