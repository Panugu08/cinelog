import { useState, useEffect } from "react"
import { Link } from "react-router-dom"
import {
  BookOpen,
  Star,
  Heart,
  RotateCcw,
  Calendar,
  Film,
  Pencil,
  Trash2,
} from "lucide-react"
import { API_URL, getPosterUrl } from "../api"
import RatingInput from "../components/RatingInput"

// Builds "YYYY-MM-DD" using the user's LOCAL calendar date (avoiding `.toISOString()` UTC date-shift bugs)
function getLocalToday() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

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

function Journal() {
  // Core data & request status state (`useState` persists values across renders and updates the UI)
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  // Filter & Sort control state (kept separate so `entries` remains our untouched source of truth)
  const [sortBy, setSortBy] = useState("date-desc")
  const [minRating, setMinRating] = useState("")
  const [favoritesOnly, setFavoritesOnly] = useState(false)

  // Toast feedback & Inline Edit draft state (`editingEntryId` points to whichever single card is in edit mode)
  const [toastMessage, setToastMessage] = useState("")
  const [editingEntryId, setEditingEntryId] = useState(null)
  const [editRating, setEditRating] = useState("")
  const [editWatchedDate, setEditWatchedDate] = useState("")
  const [editIsRewatch, setEditIsRewatch] = useState(false)
  const [editReview, setEditReview] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)

  // `useEffect` with `[]` runs once when Journal first mounts to load `GET /journal` from FastAPI
  useEffect(() => {
    async function loadJournal() {
      try {
        const response = await fetch(`${API_URL}/journal`)
        if (!response.ok) {
          throw new Error("Could not load your journal.")
        }
        setEntries(await response.json())
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    loadJournal()
  }, [])

  function showToast(message) {
    setToastMessage(message)
    setTimeout(() => setToastMessage(""), 3000)
  }

  // Copies the clicked entry's fields into draft state so canceling never mutates `entries`
  function startEditingEntry(entry) {
    setEditingEntryId(entry.id)
    setEditRating(entry.rating != null ? String(entry.rating) : "")
    setEditWatchedDate(entry.watched_date || getLocalToday())
    setEditIsRewatch(Boolean(entry.is_rewatch))
    setEditReview(entry.review || "")
  }

  function cancelEditingEntry() {
    setEditingEntryId(null)
  }

  // Sends `PUT /journal/{entry_id}` and swaps the updated entry into `entries` in-place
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

      // Functional updater `(current) => ...` guarantees we map over the freshest state after `await`
      setEntries((current) =>
        current.map((item) => (item.id === entryId ? updatedEntry : item))
      )
      setEditingEntryId(null)
      showToast("Journal entry updated!")
    } catch (err) {
      showToast(err.message)
    } finally {
      setSavingEdit(false)
    }
  }

  // Sends `DELETE /journal/{entry_id}` (backend auto-cleans orphaned Movie rows) and removes it locally
  async function handleDeleteEntry(entryId) {
    try {
      const response = await fetch(`${API_URL}/journal/${entryId}`, {
        method: "DELETE",
      })
      if (!response.ok) {
        throw new Error("Could not delete journal entry.")
      }

      setEntries((current) => current.filter((item) => item.id !== entryId))
      if (editingEntryId === entryId) {
        setEditingEntryId(null)
      }
      showToast("Journal entry deleted.")
    } catch (err) {
      showToast(err.message)
    }
  }

  // Derived state: `.filter()` creates a fresh array copy first, so `.sort()` never mutates `entries`.
  // Comparator rules: negative -> `a` before `b`, positive -> `b` before `a`, 0 -> tie.
  const displayedEntries = entries
    .filter((entry) => {
      if (favoritesOnly && !entry.movie.is_favorite) {
        return false
      }
      if (minRating !== "") {
        if (entry.rating == null || entry.rating < Number(minRating)) {
          return false
        }
      }
      return true
    })
    .sort((a, b) => {
      if (sortBy === "date-desc") {
        return b.watched_date.localeCompare(a.watched_date) || b.id - a.id
      }
      if (sortBy === "date-asc") {
        return a.watched_date.localeCompare(b.watched_date) || a.id - b.id
      }

      // Keep unrated (`null`) entries parked at the bottom for both Highest & Lowest rating sorts
      if (a.rating == null && b.rating == null) return 0
      if (a.rating == null) return 1
      if (b.rating == null) return -1

      if (sortBy === "rating-desc") return b.rating - a.rating
      if (sortBy === "rating-asc") return a.rating - b.rating
      return 0
    })

  return (
    <div className="max-w-4xl pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 bg-gray-800 border border-gray-700 text-white px-5 py-3.5 rounded-xl shadow-lg z-50">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold">My Journal</h1>
        <p className="text-gray-400 mt-2">
          Your chronological viewing history, ratings, and reviews.
        </p>
      </div>

      {/* Loading State */}
      {loading && <p className="text-gray-400">Loading your journal...</p>}

      {/* Error State */}
      {!loading && error && (
        <div className="bg-red-950/40 border border-red-800/60 text-red-300 px-5 py-4 rounded-xl">
          Error: {error}
        </div>
      )}

      {/* Empty Journal State (0 watches logged yet) */}
      {!loading && !error && entries.length === 0 && (
        <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-10 text-center">
          <BookOpen size={36} className="mx-auto text-yellow-400 mb-3" />
          <h2 className="text-xl font-semibold text-white">
            Your journal is empty
          </h2>
          <p className="text-gray-400 mt-2">
            Search for a film or browse trending picks to log your first watch.
          </p>
          <Link
            to="/discover"
            className="inline-block mt-5 bg-yellow-500 hover:bg-yellow-400 text-gray-950 font-semibold px-5 py-2.5 rounded-xl transition-colors"
          >
            Explore Movies
          </Link>
        </div>
      )}

      {/* Populated Journal State: Controls Toolbar + Diary Feed */}
      {!loading && !error && entries.length > 0 && (
        <div>
          {/* Filter & Sort Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort journal entries"
                className="bg-gray-800 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl px-3.5 py-2 text-sm text-gray-200 cursor-pointer"
              >
                <option value="date-desc">Newest Watched</option>
                <option value="date-asc">Oldest Watched</option>
                <option value="rating-desc">Highest Rated</option>
                <option value="rating-asc">Lowest Rated</option>
              </select>

              <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 focus-within:border-yellow-500 rounded-xl px-3.5 py-1.5 text-sm">
                  <Star size={14} className="fill-yellow-400 text-yellow-400" />
                  <span className="text-gray-400">Rating &ge;</span>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    step="0.1"
                    placeholder="1–10"
                    value={minRating}
                    onChange={(e) => {
                      const raw = e.target.value
                      if (raw === "") {
                         setMinRating("") 
                         return
                      }
                      const parsed = Number(raw)
                      // Only allow numbers between 0 and 10 (just like RatingInput.jsx!)
                      if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 10) {
                        setMinRating(raw)
                      }
                    }}
                    className="w-14 bg-transparent focus:outline-none text-white placeholder-gray-500"
                  />
                  {minRating !== "" && (
                    <button
                      type="button"
                      onClick={() => setMinRating("")}
                      className="text-xs text-gray-400 hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>

              <button
                type="button"
                onClick={() => setFavoritesOnly(!favoritesOnly)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
                  favoritesOnly
                    ? "bg-pink-600/20 border-pink-500/50 text-pink-400 hover:bg-pink-600/30"
                    : "bg-gray-800 border-gray-700 text-gray-300 hover:text-white"
                }`}
              >
                <Heart
                  size={15}
                  className={favoritesOnly ? "fill-pink-500 text-pink-500" : ""}
                />
                <span>Favorites</span>
              </button>
            </div>

            <span className="text-sm text-gray-400">
              Showing {displayedEntries.length} of {entries.length}{" "}
              {entries.length === 1 ? "watch" : "watches"}
            </span>
          </div>

          {/* Empty Filter Match State vs. Diary Cards List */}
          {displayedEntries.length === 0 ? (
            <div className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-8 text-center">
              <p className="text-gray-300">
                No journal entries match your current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMinRating("")
                  setFavoritesOnly(false)
                }}
                className="mt-4 bg-gray-700 hover:bg-gray-600 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {displayedEntries.map((entry) => {
                const posterUrl = getPosterUrl(entry.movie.poster_path, "w185")

                return (
                  <div
                    key={entry.id}
                    className="bg-gray-800/60 border border-gray-700/70 rounded-2xl p-4 sm:p-5 flex gap-4 sm:gap-5"
                  >
                    {/* Left Column: Clickable Poster Thumbnail */}
                    <Link
                      to={`/movie/${entry.movie.tmdb_id}`}
                      className="self-start w-20 sm:w-24 aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-gray-900 border border-gray-700/80 block"
                    >
                      {posterUrl ? (
                        <img
                          src={posterUrl}
                          alt={entry.movie.title}
                          className="w-full h-full object-cover hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-600">
                          <Film size={24} />
                        </div>
                      )}
                    </Link>

                    {/* Right Column: Title, Badges/Review, or Inline Edit Form */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            to={`/movie/${entry.movie.tmdb_id}`}
                            className="text-lg sm:text-xl font-bold text-white hover:text-yellow-400 transition-colors"
                          >
                            {entry.movie.title}
                          </Link>
                          {entry.movie.release_year && (
                            <span className="text-sm text-gray-400">
                              ({entry.movie.release_year})
                            </span>
                          )}
                          {entry.movie.is_favorite && (
                            <Heart
                              size={16}
                              className="fill-pink-500 text-pink-500"
                            />
                          )}
                        </div>

                        {/* Hide Pencil/Trash icons while this card is already open for editing */}
                        {editingEntryId !== entry.id && (
                          <div className="flex items-center gap-1 shrink-0">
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
                        )}
                      </div>

                      {/* Swap between Inline Edit Form and Read-Only View */}
                      {editingEntryId === entry.id ? (
                        <form
                          onSubmit={(e) => handleUpdateEntry(e, entry.id)}
                          className="mt-4 space-y-4"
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
                                onChange={(e) =>
                                  setEditWatchedDate(e.target.value)
                                }
                                className="bg-gray-900 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-xl px-3 py-1.5 text-white text-sm"
                              />
                            </div>

                            <label className="flex items-center gap-2 py-1.5 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={editIsRewatch}
                                onChange={(e) =>
                                  setEditIsRewatch(e.target.checked)
                                }
                                className="w-4 h-4 accent-yellow-500 rounded cursor-pointer"
                              />
                              <span className="text-sm text-gray-200">
                                Rewatch
                              </span>
                            </label>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-400 mb-1.5">
                              Review / Notes
                            </label>
                            <textarea
                              rows={3}
                              value={editReview}
                              onChange={(e) => setEditReview(e.target.value)}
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
                        /* React Fragment `<>...</>` groups the badges row & review paragraph as a single parent */
                        <>
                          <div className="flex items-center gap-3 flex-wrap mt-2">
                            <span className="flex items-center gap-1.5 text-sm text-gray-300">
                              <Calendar size={14} className="text-gray-400" />
                              {formatWatchedDate(entry.watched_date)}
                            </span>

                            {/* Note: `!= null` checks null/undefined while still allowing `0 / 10` ratings */}
                            {entry.rating != null ? (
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

                          {entry.review && (
                            <p className="mt-3 text-gray-200 text-sm leading-relaxed whitespace-pre-line">
                              {entry.review}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default Journal
