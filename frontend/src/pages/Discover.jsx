import { useState, useEffect } from "react"
import { Search, X } from "lucide-react"
import { API_URL } from "../api"
import MovieCard from "../components/MovieCard"

function Discover() {
  const [query, setQuery] = useState("")
  const [searchResults, setSearchResults] = useState([])
  const [hasSearched, setHasSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [savedMovies, setSavedMovies] = useState([])
  const [toastMessage, setToastMessage] = useState("")

  // Fetch movies already in PostgreSQL so search cards can show status badges
  useEffect(() => {
    async function fetchSavedMovies() {
      try {
        const response = await fetch(`${API_URL}/movies`)
        if (response.ok) {
          const data = await response.json()
          setSavedMovies(data)
        }
      } catch (err) {
        console.error("Error fetching saved movies:", err)
      }
    }

    fetchSavedMovies()
  }, [])

  // Instant lookup: tmdb_id -> saved PostgreSQL movie object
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

  function clearSearch() {
    setQuery("")
    setSearchResults([])
    setHasSearched(false)
    setError("")
  }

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
      setSavedMovies((current) => [...current, data.movie])
      showToast(`Added "${movie.title}" to your watchlist!`)
    } catch (err) {
      showToast(err.message)
    }
  }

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
          Search any film on TMDB, add to your watchlist, or click a poster for full details.
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="mb-10 flex gap-3">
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

      {/* Error State */}
      {error && (
        <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-4 py-3 rounded-xl mb-8">
          {error}
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <p className="text-gray-400">Searching TMDB...</p>
      )}

      {/* Search Results Grid */}
      {!loading && hasSearched && (
        <div>
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl font-semibold">
              Search Results{" "}
              <span className="text-gray-400 font-normal text-base">
                ({searchResults.length})
              </span>
            </h2>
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

      {/* Idle Prompt (Day 6 will replace this with AI Recommendations & Trending!) */}
      {!loading && !hasSearched && !error && (
        <div className="bg-gray-800/40 border border-gray-800 rounded-xl p-10 text-center text-gray-400">
          Start typing above to search millions of movies on TMDB.
        </div>
      )}
    </div>
  )
}

export default Discover