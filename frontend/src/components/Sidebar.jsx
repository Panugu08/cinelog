import { NavLink } from "react-router-dom"
import {
  LayoutDashboard,
  Compass,
  BookOpen,
  ChartNoAxesCombined,
} from "lucide-react"

// Central config list for sidebar links so adding/reordering tabs only touches one array
const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/journal", label: "My Journal", icon: BookOpen },
  { to: "/taste-profile", label: "Taste Profile", icon: ChartNoAxesCombined },
]

function Sidebar() {
  return (
    <aside className="w-64 min-h-screen bg-gray-950 border-r border-gray-800 p-6">
      <h1 className="text-2xl font-bold text-yellow-500 mb-10">
        CineLog
      </h1>

      <nav className="space-y-3">
        {navItems.map(({ to, label, icon: Icon }) => (
          // `<NavLink>` automatically passes `{ isActive }` to `className` when the URL matches `to`.
          // `end={to === "/"}` ensures "/" only highlights on the exact home route, not every route!
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 p-3 rounded-lg transition-colors ${
                isActive
                  ? "bg-gray-800 text-yellow-500 font-medium"
                  : "text-gray-400 hover:bg-gray-900 hover:text-gray-200"
              }`
            }
          >
            <Icon size={20} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

export default Sidebar
