import { useParams } from "react-router-dom"

function MovieDetails() {
  // Grabs the ":tmdbId" number right out of the browser URL (e.g. /movie/157336)
  const { tmdbId } = useParams()

  return (
    <div>
      <h1 className="text-3xl font-bold">Movie Details</h1>
      <p className="text-gray-400 mt-2">
        Viewing TMDB movie #{tmdbId} — full details and review form coming in Days 7–8.
      </p>
    </div>
  )
}

export default MovieDetails