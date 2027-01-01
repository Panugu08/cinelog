import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import { Compass } from "lucide-react"
import { API_URL } from "../api"
import MovieCard from "../components/MovieCard"

function Dashboard() {
  // Stores all movies currently saved in PostgreSQL (`GET /movies`)
  const [savedMovies, setSavedMovies] = useState([])

  // Fetch saved movies once when Dashboard mounts
  useEffect(() => {
    async function fetchMovies() {
      try {
        const response = await fetch(`${API_URL}/movies`)
        if (response.ok) {
          const data = await response.json()
          setSavedMovies(data)
        }
      } catch (error) {
        console.error("Error fetching saved movies:", error)
      }
    }

    fetchMovies()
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

      {/* Summary Statistics (wired to live `GET /stats/dashboard` on Day 10) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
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

      {/* Temporary Saved Movies Shelf (replaced by Favorites & Recently Watched on Day 10) */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6">Movies from PostgreSQL</h2>

        {savedMovies.length === 0 ? (
          <div className="bg-gray-800/60 border border-gray-700/60 rounded-xl p-8 text-gray-400">
            No saved movies yet. Head over to{" "}
            <Link to="/discover" className="text-yellow-500 hover:underline">
              Discover
            </Link>{" "}
            to add your first film!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {savedMovies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} savedMovie={movie} />
            ))}
          </div>
        )}
      </div>

      {/* Recent Movies (wired on Day 10) */}
      <div className="bg-gray-800 p-6 rounded-xl">
        <h2 className="text-xl font-semibold mb-4">Recently Watched</h2>
        <p className="text-gray-400">Your movie history will appear here.</p>
      </div>
    </div>
  )
}

export default Dashboard
