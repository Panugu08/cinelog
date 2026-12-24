import { useState } from "react"

function Dashboard() {
  const [query, setQuery] = useState("")
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  
  async function handleSearch(event) {
    event.preventDefault()

    if (!query.trim()) {
      return
    }

    setLoading(true)
    setError("")
    setMovies([])

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/search?query=${encodeURIComponent(query)}`
      )

      if (!response.ok) {
        throw new Error("Something went wrong with the search.")
      }

      const data = await response.json()

      setMovies(data)

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold">
          Your Dashboard
        </h1>
        <p className="text-gray-400 mt-2">
          Your personal movie space.
        </p>
      </div>

      {/* Movie Search */}
      <form onSubmit={handleSearch} className="mb-8">
        <input
          type="text"
          placeholder="Search for a movie..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full bg-gray-800 border border-gray-700 rounded-lg p-4 text-white"
        />
      </form>

      {/* Movie Search Results */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">

        {loading && (
          <p className="text-gray-400 mb-6">
            Searching for movies...
          </p>
        )}

        {error && (
          <p className="text-red-400 mb-6">
            {error}
          </p>
        )}

        {movies.map((movie) => (
          <div key={movie.id} className="bg-gray-800 rounded-xl p-4">

            {movie.poster_path && (
              <img
                src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                alt={movie.title}
                className="w-full rounded-lg mb-4"
              />
            )}

            <h2 className="text-lg font-bold">
              {movie.title}
            </h2>

            <p className="text-gray-400 text-sm mt-2">
              {movie.release_date || "Release date unavailable"}
            </p>

            <p className="text-gray-300 mt-3 text-sm">
              {movie.overview}
            </p>

          </div>
        ))}

      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">

        <div className="bg-gray-800 p-6 rounded-xl">
          <p className="text-gray-400">Movies Watched</p>
          <h2 className="text-3xl font-bold mt-2">0</h2>
        </div>

        <div className="bg-gray-800 p-6 rounded-xl">
          <p className="text-gray-400">Average Rating</p>
          <h2 className="text-3xl font-bold mt-2">—</h2>
        </div>

        <div className="bg-gray-800 p-6 rounded-xl">
          <p className="text-gray-400">Watchlist</p>
          <h2 className="text-3xl font-bold mt-2">0</h2>
        </div>

      </div>

      {/* Recent Movies */}
      <div className="bg-gray-800 p-6 rounded-xl">
        <h2 className="text-xl font-semibold mb-4">
          Recently Watched
        </h2>

        <p className="text-gray-400">
          Your movie history will appear here.
        </p>
      </div>

    </div>
  )
}

export default Dashboard