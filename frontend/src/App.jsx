import { BrowserRouter, Routes, Route } from "react-router-dom"
import Sidebar from "./components/Sidebar"
import Dashboard from "./pages/Dashboard"
import Discover from "./pages/Discover"
import Journal from "./pages/Journal"
import TasteProfile from "./pages/TasteProfile"
import MovieDetails from "./pages/MovieDetails"

// Root application layout:
// `<BrowserRouter>` watches the browser URL so clicking links swaps page components inside `<main>`
// instantly (Single-Page Application) while keeping `<Sidebar />` mounted on the left.
function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-900 text-gray-50 flex">
        <Sidebar />

        <main className="flex-1 p-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/discover" element={<Discover />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/taste-profile" element={<TasteProfile />} />
            {/* `:tmdbId` is a dynamic URL parameter read inside MovieDetails via `useParams()` */}
            <Route path="/movie/:tmdbId" element={<MovieDetails />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}

export default App
