import { Suspense, useState } from "react"
import { Link, Outlet, useLocation } from "react-router-dom"
import { Menu } from "lucide-react"
import ContentSkeleton from "@/components/ContentSkeleton"
import Sidebar from "@/components/Sidebar"

export default function VendorLayout() {
  const location = useLocation()
  const hideSidebar = location.pathname === "/vendor/store"
  const [mobileOpen, setMobileOpen] = useState(false)

  if (hideSidebar) {
    return (
      <Suspense fallback={<ContentSkeleton />}>
        <Outlet />
      </Suspense>
    )
  }

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-card/90 backdrop-blur-md border-b border-border px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center font-bold">
            ✦
          </div>
          <span className="font-serif font-bold text-base text-foreground">
            CASA MOOD
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="w-11 h-11 flex items-center justify-center rounded-xl border border-border text-foreground hover:bg-muted"
          aria-label="Open vendor menu"
          aria-expanded={mobileOpen}
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="w-64 max-w-[85vw] h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar onClose={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen w-64 shrink-0 bg-card border-r border-border">
        <Sidebar />
      </aside>

      <main className="min-w-0 flex-1 bg-background text-foreground">
        <Suspense fallback={<ContentSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
