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
  Calendar,
  RotateCcw,
  BookOpen,
  Pencil,
  Trash2,
} from "lucide-react"
import { API_URL, getPosterUrl, getBackdropUrl } from "../api"
import RatingInput from "../components/RatingInput"

// Converts total minutes (e.g. 169) into human-friendly "2h 49m"
function formatRuntime(minutes) {
  if (!minutes || minutes <= 0) return null
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `${mins}m`
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
}

// Builds "YYYY-MM-DD" using the user's LOCAL calendar date (avoiding `.toISOString()` UTC date-shift bugs)
function getLocalToday() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

// Parses "YYYY-MM-DD" as local midnight `(year, month - 1, day)` so US timezones never shift back 1 day
function formatWatchedDate(dateString) {
  if (!dateString) return ""
  const [year, month, day] = dateString.split("-").map(Number)
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

function MovieDetails() {
  // Reads `:tmdbId` out of `/movie/:tmdbId`
  const { tmdbId } = useParams()
  const navigate = useNavigate()

  // `movie` holds live TMDB details; `savedMovie` holds our PostgreSQL record (or null if unsaved)
  const [movie, setMovie] = useState(null)
  const [savedMovie, setSavedMovie] = useState(null)
  const [loadedId, setLoadedId] = useState(null)
  const [error, setError] = useState("")
  const [actionLoading, setActionLoading] = useState(false)
  const [toastMessage, setToastMessage] = useState("")

  // New Watch Log Form state
  const [rating, setRating] = useState("")
  const [watchedDate, setWatchedDate] = useState(getLocalToday)
  const [isRewatch, setIsRewatch] = useState(false)
  const [review, setReview] = useState("")
  const [submittingEntry, setSubmittingEntry] = useState(false)

  // Inline Edit state for updating an existing journal entry in-place
  const [editingEntryId, setEditingEntryId] = useState(null)
  const [editRating, setEditRating] = useState("")
  const [editWatchedDate, setEditWatchedDate] = useState("")
  const [editIsRewatch, setEditIsRewatch] = useState(false)
  const [editReview, setEditReview] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)

  // Derived loading state: automatically `true` whenever `tmdbId` changes until its fetch finishes
  const loading = loadedId !== tmdbId

  useEffect(() => {
    // `cancelled` guards against race conditions if the user clicks Back/Forward before fetch resolves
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

  /**
   * Central helper synchronizing this movie with PostgreSQL:
   * - Branch 1 (`!savedMovie`): Creates the movie via `POST /movies` with full TMDB metadata + flags.
   * - Branch 2 (`savedMovie` exists):
   *   - If toggling off the last remaining flag on an unwatched film, deletes the empty row (`DELETE /movies/{id}`).
   *   - Otherwise updates flags via `PATCH /movies/{id}` AND backfills any missing metadata (genres, director, cast, runtime).
   */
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
        const isFlagToggle = Object.keys(flagUpdates).length > 0
        const nextIsFavorite = flagUpdates.is_favorite ?? savedMovie.is_favorite
        const nextInWatchlist =
          flagUpdates.in_watchlist ?? savedMovie.in_watchlist
        const hasEntries = (savedMovie.journal_entries?.length || 0) > 0

        // Clean up the database row if the user un-checks all flags and has 0 journal entries
        if (isFlagToggle && !nextIsFavorite && !nextInWatchlist && !hasEntries) {
          const response = await fetch(`${API_URL}/movies/${savedMovie.id}`, {
            method: "DELETE",
          })
          if (!response.ok) {
            throw new Error("Could not remove movie.")
          }
          setSavedMovie(null)
          return null
        }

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

  // Submits a new watch/rewatch entry (`POST /movies/{id}/journal`)
  async function handleLogWatch(event) {
    event.preventDefault()

    const numericRating = rating === "" ? null : Number(rating)
    if (
      numericRating !== null &&
      (Number.isNaN(numericRating) || numericRating < 0 || numericRating > 10)
    ) {
      showToast("Rating must be between 0 and 10.")
      return
    }

    setSubmittingEntry(true)
    try {
      // Auto-save the movie first (or hydrate missing metadata if it was quick-added from Discover)
      let dbMovie = savedMovie
      if (
        !dbMovie ||
        !dbMovie.genres ||
        !dbMovie.director ||
        !dbMovie.runtime
      ) {
        dbMovie = await saveOrUpdateMovie({})
      }

      const response = await fetch(
        `${API_URL}/movies/${dbMovie.id}/journal`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating: numericRating,
            review: review.trim() || null,
            watched_date: watchedDate || getLocalToday(),
            is_rewatch: isRewatch,
          }),
        }
      )

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || "Could not save journal entry.")
      }

      // Mirror backend behavior locally: remove from Watchlist and prepend the new journal entry
      setSavedMovie((current) => {
        const base = current || dbMovie
        return {
          ...base,
          in_watchlist: false,
          journal_entries: [data, ...(base.journal_entries || [])],
        }
      })

      setRating("")
      setReview("")
      setWatchedDate(getLocalToday())
      setIsRewatch(false)
      showToast(`Logged "${movie.title}" in your journal!`)
    } catch (err) {
      showToast(err.message)
    } finally {
      setSubmittingEntry(false)
    }
  }

  // Populates inline edit inputs with the clicked entry's existing values
  function startEditingEntry(entry) {
    setEditingEntryId(entry.id)
    setEditRating(
      entry.rating !== null && entry.rating !== undefined
        ? String(entry.rating)
        : ""
    )
    setEditWatchedDate(entry.watched_date || getLocalToday())
    setEditIsRewatch(Boolean(entry.is_rewatch))
    setEditReview(entry.review || "")
  }

  function cancelEditingEntry() {
    setEditingEntryId(null)
  }

  // Saves edits to an existing diary entry (`PUT /journal/{entry_id}`)
  async function handleUpdateEntry(event, entryId) {
    event.preventDefault()

    const numericRating = editRating === "" ? null : Number(editRating)
    if (
      numericRating !== null &&
      (Number.isNaN(numericRating) || numericRating < 0 || numericRating > 10)
    ) {
      showToast("Rating must be between 0 and 10.")
      return
    }

    setSavingEdit(true)
    try {
      const response = await fetch(`${API_URL}/journal/${entryId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating: numericRating,
          review: editReview.trim() || null,
          watched_date: editWatchedDate || getLocalToday(),
          is_rewatch: editIsRewatch,
        }),
      })

      const updatedEntry = await response.json()
      if (!response.ok) {
        throw new Error(updatedEntry.detail || "Could not update journal entry.")
      }

      setSavedMovie((current) => {
        if (!current) return current
        return {
          ...current,
          journal_entries: (current.journal_entries || []).map((entry) =>
            entry.id === entryId ? updatedEntry : entry
          ),
        }
      })

      setEditingEntryId(null)
      showToast("Journal entry updated!")
    } catch (err) {
      showToast(err.message)
    } finally {
      setSavingEdit(false)
    }
  }

  // Deletes a diary entry (`DELETE /journal/{entry_id}`) and syncs empty-movie cleanup if needed
  async function handleDeleteEntry(entryId) {
    try {
      const response = await fetch(`${API_URL}/journal/${entryId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Could not delete journal entry.")
      }

      const data = await response.json()

      if (data.movie_deleted) {
        setSavedMovie(null)
      } else {
        setSavedMovie((current) => {
          if (!current) return current
          return {
            ...current,
            journal_entries: (current.journal_entries || []).filter(
              (entry) => entry.id !== entryId
            ),
          }
        })
      }
      showToast("Journal entry deleted.")
    } catch (err) {
      showToast(err.message)
    }
  }

  if (loading) {
    return <div className="py-12 text-gray-400">Loading movie details...</div>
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

  // Format display values and split comma-separated strings into arrays for pill badges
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
  // Sort watch history newest-first (`watched_date` desc, with `id` desc as tie-breaker)
  const sortedEntries = [...(savedMovie?.journal_entries || [])].sort(
    (a, b) =>
      b.watched_date.localeCompare(a.watched_date) || b.id - a.id
  )
  const watchCount = sortedEntries.length

  return (
    <div className="max-w-6xl mx-auto pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-gray-800 border border-gray-700 text-white px-5 py-3.5 rounded-xl shadow-lg z-50">
          {toastMessage}
        </div>
      )}

      {/* Back Button (`navigate(-1)` returns to whichever page you came from) */}
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-400 hover:text-white mb-5 transition-colors cursor-pointer"
      >
        <ArrowLeft size={18} />
        <span>Back</span>
      </button>

      {/* Widescreen Backdrop Hero Banner with bottom gradient fade */}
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

      {/* Main Details Layout (`-mt-20` overlaps the poster cleanly onto the backdrop banner) */}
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

      {/* Bottom Two-Column Section: Watch Log Form (left) + Past Watch History (right) */}
      <div className="mt-12 px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Log a Watch Form */}
        <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-6 self-start">
          <div className="flex items-center gap-2.5 mb-5">
            <BookOpen size={20} className="text-yellow-400" />
            <h2 className="text-xl font-bold text-white">
              {watchCount > 0 ? "Log Another Watch" : "Log This Movie"}
            </h2>
          </div>

          <form onSubmit={handleLogWatch} className="space-y-5">
            {/* Rating out of 10 */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Your Rating{" "}
                <span className="text-gray-500 font-normal">(optional)</span>
              </label>
              <RatingInput value={rating} onChange={setRating} />
            </div>

            {/* Date Watched + Rewatch Checkbox */}
            <div className="flex flex-wrap items-end gap-6">
              <div>
                <label
                  htmlFor="watched-date"
                  className="block text-sm font-medium text-gray-300 mb-2"
                >
                  Date Watched
                </label>
                <input
                  id="watched-date"
                  type="date"
                  value={watchedDate}
                  onChange={(event) => setWatchedDate(event.target.value)}
                  className="bg-gray-900 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl px-3.5 py-2 text-white text-sm"
                />
              </div>

              <label className="flex items-center gap-2.5 py-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isRewatch}
                  onChange={(event) => setIsRewatch(event.target.checked)}
                  className="w-4 h-4 accent-yellow-500 rounded cursor-pointer"
                />
                <span className="flex items-center gap-1.5 text-sm text-gray-200">
                  <RotateCcw size={15} className="text-gray-400" />
                  This was a rewatch
                </span>
              </label>
            </div>

            {/* Review Textarea */}
            <div>
              <label
                htmlFor="movie-review"
                className="block text-sm font-medium text-gray-300 mb-2"
              >
                Review / Notes{" "}
                <span className="text-gray-500 font-normal">(optional)</span>
              </label>
              <textarea
                id="movie-review"
                rows={4}
                placeholder="What stood out to you? Pacing, cinematography, favorite scenes..."
                value={review}
                onChange={(event) => setReview(event.target.value)}
                className="w-full bg-gray-900 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl p-3.5 text-white placeholder-gray-500 text-sm leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={submittingEntry || actionLoading}
              className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-gray-950 font-semibold py-3 rounded-xl transition-colors cursor-pointer"
            >
              {submittingEntry ? "Saving Entry..." : "Save to Journal"}
            </button>
          </form>
        </div>

        {/* Right: Past Journal Entries for This Movie */}
        <div>
          <h2 className="text-xl font-bold text-white mb-5">
            Your Watch History{" "}
            <span className="text-gray-400 font-normal text-base">
              ({watchCount})
            </span>
          </h2>

          {sortedEntries.length === 0 ? (
            <div className="bg-gray-800/40 border border-gray-800 rounded-2xl p-8 text-gray-400 text-sm">
              You haven&apos;t logged watching{" "}
              <span className="text-gray-200 font-medium">{movie.title}</span>{" "}
              yet. Use the form on the left to record your rating and thoughts!
            </div>
          ) : (
            <div className="space-y-4">
              {sortedEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-5"
                >
                  {/* Switch between Inline Edit Form and Read-Only Card */}
                  {editingEntryId === entry.id ? (
                    <form
                      onSubmit={(event) => handleUpdateEntry(event, entry.id)}
                      className="space-y-4"
                    >
                      <div>
                        <label className="block text-xs font-medium text-gray-400 mb-1.5">
                          Rating
                        </label>
                        <RatingInput
                          value={editRating}
                          onChange={setEditRating}
                        />
                      </div>

                      <div className="flex flex-wrap items-end gap-5">
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1.5">
                            Date Watched
                          </label>
                          <input
                            type="date"
                            value={editWatchedDate}
                            onChange={(event) =>
                              setEditWatchedDate(event.target.value)
                            }
                            className="bg-gray-900 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl px-3 py-1.5 text-white text-sm"
                          />
                        </div>

                        <label className="flex items-center gap-2 py-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editIsRewatch}
                            onChange={(event) =>
                              setEditIsRewatch(event.target.checked)
                            }
                            className="w-4 h-4 accent-yellow-500 rounded cursor-pointer"
                          />
                          <span className="text-sm text-gray-200">Rewatch</span>
                        </label>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-400 mb-1.5">
                          Review / Notes
                        </label>
                        <textarea
                          rows={3}
                          value={editReview}
                          onChange={(event) =>
                            setEditReview(event.target.value)
                          }
                          placeholder="Update your thoughts..."
                          className="w-full bg-gray-900 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl p-3 text-white placeholder-gray-500 text-sm leading-relaxed"
                        />
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          type="submit"
                          disabled={savingEdit}
                          className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-gray-950 font-semibold text-sm px-4 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          {savingEdit ? "Saving..." : "Save Changes"}
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditingEntry}
                          className="bg-gray-700 hover:bg-gray-600 text-gray-200 text-sm px-4 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="flex items-center gap-1.5 text-sm text-gray-300 font-medium">
                            <Calendar size={15} className="text-gray-400" />
                            {formatWatchedDate(entry.watched_date)}
                          </span>

                          {entry.rating !== null &&
                          entry.rating !== undefined ? (
                            <span className="flex items-center gap-1 bg-yellow-500/15 border border-yellow-500/30 text-yellow-400 text-xs font-semibold px-2.5 py-1 rounded-lg">
                              <Star size={12} className="fill-yellow-400" />
                              {entry.rating} / 10
                            </span>
                          ) : (
                            <span className="text-xs text-gray-500 bg-gray-900/70 px-2.5 py-1 rounded-lg">
                              Unrated
                            </span>
                          )}

                          {entry.is_rewatch && (
                            <span className="flex items-center gap-1 bg-purple-500/15 border border-purple-500/30 text-purple-300 text-xs font-medium px-2.5 py-1 rounded-lg">
                              <RotateCcw size={11} />
                              Rewatch
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditingEntry(entry)}
                            aria-label="Edit journal entry"
                            className="text-gray-500 hover:text-yellow-400 p-1.5 rounded-lg hover:bg-gray-900/60 transition-colors cursor-pointer"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(entry.id)}
                            aria-label="Delete journal entry"
                            className="text-gray-500 hover:text-red-400 p-1.5 rounded-lg hover:bg-gray-900/60 transition-colors cursor-pointer"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      {entry.review && (
                        <p className="mt-3.5 text-gray-200 text-sm leading-relaxed whitespace-pre-line">
                          {entry.review}
                        </p>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default MovieDetails
