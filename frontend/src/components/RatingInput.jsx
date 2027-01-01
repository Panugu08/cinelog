import { useState } from "react"
import { Star } from "lucide-react"

/**
 * Controlled 0–10 rating input combining:
 * 1. Ten interactive hover/click stars for quick whole-number ratings (1–10)
 * 2. A synced decimal `<input type="number" step="0.1">` for exact scores like 8.5 or 9.9
 *
 * `value` is stored as a string (e.g. "9.5" or "") so typing decimals feels natural.
 */
function RatingInput({ value, onChange }) {
  // Tracks which star the mouse is currently hovering over (null when not hovering)
  const [hoveredStar, setHoveredStar] = useState(null)

  const numericValue = value === "" || value === null ? null : Number(value)
  // While hovering, preview the hovered star count; otherwise show the committed rating
  const displayRating = hoveredStar ?? numericValue ?? 0

  function handleNumberChange(event) {
    const raw = event.target.value
    if (raw === "") {
      onChange("")
      return
    }

    // Only accept valid numbers between 0 and 10
    const parsed = Number(raw)
    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 10) {
      onChange(raw)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {/* 10 Interactive Stars */}
        <div
          className="flex items-center gap-1"
          onMouseLeave={() => setHoveredStar(null)}
        >
          {Array.from({ length: 10 }, (_, index) => {
            const starNumber = index + 1
            const isFilled = displayRating >= starNumber

            return (
              <button
                key={starNumber}
                type="button"
                onMouseEnter={() => setHoveredStar(starNumber)}
                onClick={() => onChange(String(starNumber))}
                aria-label={`Rate ${starNumber} out of 10`}
                className="p-0.5 transition-transform hover:scale-110 cursor-pointer"
              >
                <Star
                  size={22}
                  className={
                    isFilled
                      ? "fill-yellow-400 text-yellow-400"
                      : "text-gray-600 hover:text-gray-400"
                  }
                />
              </button>
            )
          })}
        </div>

        {/* Exact Decimal Input (for 9.9, 8.5, etc.) */}
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min="0"
            max="10"
            step="0.1"
            placeholder="—"
            value={value}
            onChange={handleNumberChange}
            className="w-20 bg-gray-900 border border-gray-700 focus:border-yellow-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-center text-white font-semibold text-sm"
          />
          <span className="text-gray-400 text-sm">/ 10</span>
        </div>

        {/* Optional reset button so a watch can be logged unrated */}
        {value !== "" && value !== null && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-xs text-gray-400 hover:text-gray-200 underline cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  )
}

export default RatingInput
