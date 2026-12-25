import { useState, useEffect } from "react"

function Dashboard() {
  const [query, setQuery] = useState("")
  const [movies, setMovies] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [savedMovies, setSavedMovies] = useState([])
  const [saveMessage, setSaveMessage] = useState("")

  useEffect(() => {
    async function fetchMovies() {
      try {
        const response = await fetch("http://127.0.0.1:8000/movies")
        const data = await response.json()

        setSavedMovies(data)
      } catch (error) {
        console.error("Error fetching saved movies:", error)
      }
    }

    fetchMovies()
  }, [])

  async function saveMovie(movie) {
    try {
      const response = await fetch("http://127.0.0.1:8000/movies", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          title: movie.title,
          release_year: movie.release_date
            ? Number(movie.release_date.slice(0, 4))
            : null,
          tmdb_id: movie.id
        })
      })

      if (response.status === 400) {
        throw new Error("This movie is already in your collection.")
      }

      if (!response.ok) {
        throw new Error("Could not save movie.")
      }

      const data = await response.json()

      setSavedMovies((currentMovies) => [
        ...currentMovies,
        data.movie
      ])

      showNotification("Movie added successfully!")

    } catch (error) {
      showNotification(error.message)
    }
  }
  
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

  function showNotification(message) {
    setSaveMessage(message)

    setTimeout(() => {
      setSaveMessage("")
    }, 3000)
  }

  return (
    <div>
      {saveMessage && (
        <div className="fixed bottom-6 right-6 bg-gray-800 border border-gray-700 text-white px-6 py-4 rounded-xl shadow-lg z-50">
          {saveMessage}
        </div>
      )}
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

            <button
              onClick={() => saveMovie(movie)}
              className="mt-4 w-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg p-3"
            >
              Add to Collection
            </button>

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
      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6">
          Movies from PostgreSQL
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {savedMovies.map((movie) => (
            <div key={movie.id} className="bg-gray-800 rounded-xl p-4">
              <h3 className="text-lg font-bold">{movie.title}</h3>

              <p className="text-gray-400 text-sm mt-2">
                {movie.release_year || "Release year unavailable"}
              </p>
            </div>
          ))}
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