function Dashboard() {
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