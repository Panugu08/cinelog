import {
  LayoutDashboard,
  Compass,
  BookOpen,
  ChartNoAxesCombined,
} from "lucide-react"

function Sidebar() {
  return (
    <aside className="w-64 min-h-screen bg-gray-950 border-r border-gray-800 p-6">

      <h1 className="text-2xl font-bold text-yellow-500 mb-10">
        CineLog
      </h1>

      <nav className="space-y-3">

        <div className="flex items-center gap-3 bg-gray-800 text-yellow-500 p-3 rounded-lg">
          <LayoutDashboard size={20} />
          <span>Dashboard</span>
        </div>

        <div className="flex items-center gap-3 text-gray-400 p-3">
          <Compass size={20} />
          <span>Discover</span>
        </div>

        <div className="flex items-center gap-3 text-gray-400 p-3">
          <BookOpen size={20} />
          <span>My Journal</span>
        </div>

        <div className="flex items-center gap-3 text-gray-400 p-3">
          <ChartNoAxesCombined size={20} />
          <span>Taste Profile</span>
        </div>

      </nav>
    </aside>
  )
}

export default Sidebar