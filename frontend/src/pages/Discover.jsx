import { useState, useEffect } from "react"
import { Search, X, Sparkles, Flame, RefreshCw, Lock } from "lucide-react"
import { API_URL } from "../api"
import MovieCard from "../components/MovieCard"

function Discover() {
  // Controls which browse view is visible when not actively searching ("trending" | "recommendations")
  const [activeTab, setActiveTab] = useState("trending")

  // TMDB Search state
  const [query, setQuery] = useState("")
  const [searchResults, setSearchResults] = useState([])
  const [hasSearched, setHasSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  // Saved PostgreSQL movies + TMDB Trending state
  const [savedMovies, setSavedMovies] = useState([])
  const [trendingMovies, setTrendingMovies] = useState([])
  const [trendingLoading, setTrendingLoading] = useState(true)

  // Gemini AI Recommendations + 5-movie unlock gate state
  const [recsUnlocked, setRecsUnlocked] = useState(false)
  const [watchedCount, setWatchedCount] = useState(0)
  const [requiredCount, setRequiredCount] = useState(5)
  const [recommendations, setRecommendations] = useState([])
  const [tasteSummary, setTasteSummary] = useState("")
  const [recsLoading, setRecsLoading] = useState(true)
  const [recsError, setRecsError] = useState("")

  const [toastMessage, setToastMessage] = useState("")

  // Effect 1 (Fast ~150ms load): fetch saved PostgreSQL movies & TMDB Trending concurrently
  // via `Promise.all` so the default Trending tab renders right away.
  useEffect(() => {
    async function loadInitialData() {
      try {
        const [moviesRes, trendingRes] = await Promise.all([
          fetch(`${API_URL}/movies`),
          fetch(`${API_URL}/tmdb/trending`),
        ])

        if (moviesRes.ok) {
          const moviesData = await moviesRes.json()
          setSavedMovies(moviesData)
        }

        if (trendingRes.ok) {
          const trendingData = await trendingRes.json()
          setTrendingMovies(trendingData)
        }
      } catch (err) {
        console.error("Error loading Discover data:", err)
      } finally {
        setTrendingLoading(false)
      }
    }

    loadInitialData()
  }, [])

  // Effect 2 (Independent AI load): runs separately so a slower uncached Gemini call
  // never blocks Trending This Week or Search from appearing!
  useEffect(() => {
    async function loadRecommendations() {
      try {
        const response = await fetch(`${API_URL}/recommendations`)
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.detail || "Could not load AI recommendations.")
        }

        setRecsUnlocked(Boolean(data.unlocked))
        setWatchedCount(data.watched_movie_count ?? 0)
        setRequiredCount(data.required_movie_count ?? 5)
        setTasteSummary(data.taste_summary || "")
        setRecommendations(data.recommendations || [])
      } catch (err) {
        setRecsError(err.message)
      } finally {
        setRecsLoading(false)
      }
    }

    loadRecommendations()
  }, [])

  // Forces the backend (`?refresh=true`) to bypass its memory cache and ask Gemini for 8 fresh picks
  async function handleRefreshRecommendations() {
    setRecsLoading(true)
    setRecsError("")

    try {
      const response = await fetch(`${API_URL}/recommendations?refresh=true`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || "Could not refresh recommendations.")
      }

      setRecsUnlocked(Boolean(data.unlocked))
      setWatchedCount(data.watched_movie_count ?? 0)
      setRequiredCount(data.required_movie_count ?? 5)
      setTasteSummary(data.taste_summary || "")
      setRecommendations(data.recommendations || [])
    } catch (err) {
      setRecsError(err.message)
    } finally {
      setRecsLoading(false)
    }
  }

  // Build an O(1) lookup Map (`tmdb_id -> movie`) so every MovieCard can check if it's already saved
  // without scanning the entire `savedMovies` array on each card render.
  const savedByTmdbId = new Map(
    savedMovies.map((movie) => [movie.tmdb_id, movie])
  )

  function showToast(message) {
    setToastMessage(message)
    setTimeout(() => {
      setToastMessage("")
    }, 3000)
  }

  async function handleSearch(event) {
    event.preventDefault()

    if (!query.trim()) {
      return
    }

    setLoading(true)
    setError("")
    setHasSearched(true)

    try {
      const response = await fetch(
        `${API_URL}/search?query=${encodeURIComponent(query.trim())}`
      )

      if (!response.ok) {
        throw new Error("Something went wrong with the search.")
      }

      const data = await response.json()
      setSearchResults(data)
    } catch (err) {
      setError(err.message)
      setSearchResults([])
    } finally {
      setLoading(false)
    }
  }

  // Resets search state so the active Trending / Recommended tab reappears underneath
  function clearSearch() {
    setQuery("")
    setSearchResults([])
    setHasSearched(false)
    setError("")
  }

  // Quick-saves a TMDB card directly into PostgreSQL with `in_watchlist: true`
  async function handleAddToWatchlist(movie) {
    try {
      const response = await fetch(`${API_URL}/movies`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: movie.title,
          tmdb_id: movie.id,
          release_year: movie.release_date
            ? Number(movie.release_date.slice(0, 4))
            : null,
          poster_path: movie.poster_path,
          overview: movie.overview,
          in_watchlist: true,
        }),
      })

      if (response.status === 400) {
        throw new Error("This movie is already in your collection.")
      }

      if (!response.ok) {
        throw new Error("Could not add movie to watchlist.")
      }

      const data = await response.json()
      // Append the newly created movie to local state so its card badge flips to "Watchlist" immediately
      setSavedMovies((current) => [...current, data.movie])
      showToast(`Added "${movie.title}" to your watchlist!`)
    } catch (err) {
      showToast(err.message)
    }
  }

  // Percentage width (0–100%) for the 5-movie unlock progress bar
  const progressPercent = Math.min(
    100,
    Math.round((watchedCount / requiredCount) * 100)
  )

  return (
    <div>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-gray-800 border border-gray-700 text-white px-5 py-3.5 rounded-xl shadow-lg z-50">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Discover</h1>
        <p className="text-gray-400 mt-2">
          Browse trending films, unlock personalized AI picks, or search any movie on TMDB.
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="mb-8 flex gap-3">
        <div className="relative flex-1">
          <Search
            size={20}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            placeholder="Search by movie title (e.g., Interstellar, Parasite, Dune)..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full bg-gray-800 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl py-3.5 pl-12 pr-10 text-white placeholder-gray-500 transition-colors"
          />
          {(query || hasSearched) && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-200 p-1 cursor-pointer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed text-gray-950 font-semibold px-6 py-3.5 rounded-xl transition-colors cursor-pointer"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      {/* Search Error State */}
      {error && (
        <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-4 py-3 rounded-xl mb-8">
          {error}
        </div>
      )}

      {/* Search Loading State */}
      {loading && <p className="text-gray-400">Searching TMDB...</p>}

      {/* Search Results Grid (replaces browse tabs while a search is active) */}
      {!loading && hasSearched && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold">
              Search Results{" "}
              <span className="text-gray-400 font-normal text-base">
                ({searchResults.length})
              </span>
            </h2>
            <button
              type="button"
              onClick={clearSearch}
              className="text-sm text-yellow-400 hover:text-yellow-300 cursor-pointer"
            >
              &larr; Back to Discover
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="bg-gray-800/60 border border-gray-700/60 rounded-xl p-10 text-center text-gray-400">
              No movies found matching &ldquo;{query}&rdquo;. Try another title!
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {searchResults.map((movie) => (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  savedMovie={savedByTmdbId.get(movie.id)}
                  onAddToWatchlist={handleAddToWatchlist}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Default Browse Mode: Segmented Tab Toggle + Active View */}
      {!loading && !hasSearched && (
        <div>
          {/* Toggle Buttons: Trending This Week vs. Recommended For You */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div className="inline-flex bg-gray-800 p-1.5 rounded-xl border border-gray-700/70">
              <button
                type="button"
                onClick={() => setActiveTab("trending")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === "trending"
                    ? "bg-yellow-500 text-gray-950"
                    : "text-gray-300 hover:text-white"
                }`}
              >
                <Flame size={17} />
                <span>Trending This Week</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("recommendations")}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === "recommendations"
                    ? "bg-yellow-500 text-gray-950"
                    : "text-gray-300 hover:text-white"
                }`}
              >
                <Sparkles size={17} />
                <span>Recommended For You</span>
              </button>
            </div>

            {/* Only show "Refresh Picks" when on the Recommendations tab and unlocked */}
            {activeTab === "recommendations" &&
              recsUnlocked &&
              (recommendations.length > 0 || recsError) && (
                <button
                  type="button"
                  onClick={handleRefreshRecommendations}
                  disabled={recsLoading}
                  className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 border border-gray-700 text-gray-200 text-sm font-medium px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <RefreshCw
                    size={15}
                    className={recsLoading ? "animate-spin" : ""}
                  />
                  <span>{recsLoading ? "Refreshing..." : "Refresh Picks"}</span>
                </button>
              )}
          </div>

          {/* Tab 1: Trending This Week */}
          {activeTab === "trending" && (
            <section>
              {trendingLoading ? (
                <p className="text-gray-400">Loading trending movies...</p>
              ) : trendingMovies.length === 0 ? (
                <p className="text-gray-400">
                  Could not load trending movies right now.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                  {trendingMovies.map((movie) => (
                    <MovieCard
                      key={movie.id}
                      movie={movie}
                      savedMovie={savedByTmdbId.get(movie.id)}
                      onAddToWatchlist={handleAddToWatchlist}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Tab 2: Recommended For You (Locked until 5 distinct movies are logged) */}
          {activeTab === "recommendations" && (
            <section>
              {recsLoading ? (
                <div className="bg-gray-800/50 border border-gray-700/60 rounded-xl p-8 flex items-center gap-3 text-gray-300">
                  <RefreshCw
                    size={20}
                    className="animate-spin text-yellow-400 shrink-0"
                  />
                  <span>
                    Gemini is analyzing your ratings, reviews, and favorites to curate personalized picks...
                  </span>
                </div>
              ) : recsError ? (
                <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-5 py-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
                  <span>{recsError}</span>
                  <button
                    type="button"
                    onClick={handleRefreshRecommendations}
                    className="bg-red-900/60 hover:bg-red-800/60 text-white text-sm px-3.5 py-1.5 rounded-lg cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              ) : !recsUnlocked ? (
                <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-8 max-w-2xl">
                  <div className="w-12 h-12 rounded-xl bg-yellow-500/15 border border-yellow-500/30 flex items-center justify-center text-yellow-400 mb-4">
                    <Lock size={22} />
                  </div>

                  <h3 className="text-xl font-bold text-white">
                    Watch at least {requiredCount} movies to unlock AI Recommendations
                  </h3>

                  <p className="text-gray-300 mt-2.5 leading-relaxed">
                    You need to watch and log at least{" "}
                    <span className="text-white font-semibold">
                      {requiredCount} different movies
                    </span>{" "}
                    in your journal before personalized recommendations kick in—and the more movies you watch and review, the smarter and more accurate your recommendations will get!
                  </p>

                  {/* Progress Bar */}
                  <div className="mt-6">
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-gray-400">Journal progress</span>
                      <span className="text-yellow-400 font-semibold">
                        {watchedCount} / {requiredCount} movies logged
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-gray-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-yellow-500 rounded-full transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveTab("trending")}
                    className="mt-6 bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                  >
                    Browse Trending Movies
                  </button>
                </div>
              ) : (
                <div>
                  {tasteSummary && (
                    <div className="bg-yellow-500/10 border border-yellow-500/25 rounded-xl p-4 mb-6 text-sm text-gray-200 leading-relaxed">
                      <span className="font-semibold text-yellow-400">
                        Your Taste Snapshot:{" "}
                      </span>
                      {tasteSummary}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {recommendations.map((movie) => (
                      <MovieCard
                        key={movie.id}
                        movie={movie}
                        savedMovie={savedByTmdbId.get(movie.id)}
                        onAddToWatchlist={handleAddToWatchlist}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  )
}

export default Discover
