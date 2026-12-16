import { Suspense, useState } from "react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import {
  BookOpen,
  FolderKanban,
  LogOut,
  Menu,
  UploadCloud,
  X,
  type LucideIcon,
} from "lucide-react"
import ContentSkeleton from "@/components/ContentSkeleton"
import { useAuth } from "@/auth/useAuth"
import { getInitials } from "@/utils/user"
import {
  prefetchCatalogsRoute,
  prefetchProjectsRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch"

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const displayName = user?.fullName || user?.email || "Designer"
  const initials = getInitials(displayName, "D")
  const roleLabel = user?.role === "vendor" ? "Vendor" : "Designer"

  const handleLogout = () => {
    setMobileOpen(false)
    logout()
    navigate("/login", { replace: true })
  }

  const sidebarContent = (
    <>
      <div className="flex items-center justify-between mb-8">
        <NavLink
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-full bg-accent flex items-center justify-center text-white font-bold shadow-xs">
            ✦
          </div>
          <span className="font-serif font-bold text-lg tracking-wide text-foreground">
            CASA MOOD
          </span>
        </NavLink>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-xl text-muted-foreground hover:bg-muted"
          aria-label="Close navigation menu"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="space-y-2 flex-1" aria-label="Designer navigation">
        <SidebarLink
          to="/dashboard/upload"
          label="New Project"
          icon={UploadCloud}
          onPrefetch={prefetchUploadRoute}
          onNavigate={() => setMobileOpen(false)}
        />
        <SidebarLink
          to="/dashboard/projects"
          label="My Projects"
          icon={FolderKanban}
          onPrefetch={prefetchProjectsRoute}
          onNavigate={() => setMobileOpen(false)}
        />
        <SidebarLink
          to="/dashboard/catalogs"
          label="My Catalogs"
          icon={BookOpen}
          onPrefetch={prefetchCatalogsRoute}
          onNavigate={() => setMobileOpen(false)}
        />
      </nav>

      <div className="mt-auto pt-6 border-t border-border space-y-3">
        <div className="bg-muted/80 rounded-2xl p-3.5 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-accent flex items-center justify-center text-white font-semibold shrink-0 shadow-xs">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="font-semibold text-foreground text-sm truncate">
              {displayName}
            </p>
            <p className="text-xs text-muted-foreground">{roleLabel}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium text-muted-foreground transition hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={18} aria-hidden="true" />
          Logout
        </button>
      </div>
    </>
  )

  return (
    <div className="dashboard-soft-ui min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[18rem_minmax(0,1fr)]">
      {/* Mobile Header */}
      <header className="no-print lg:hidden sticky top-0 z-40 flex items-center justify-between bg-card/90 backdrop-blur-md border-b border-border px-4 py-3">
        <NavLink to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-white font-bold">
            ✦
          </div>
          <span className="font-serif font-bold text-base text-foreground">
            CASA MOOD
          </span>
        </NavLink>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="w-11 h-11 flex items-center justify-center rounded-xl border border-border text-foreground hover:bg-muted"
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
        >
          <Menu size={20} />
        </button>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-50 bg-black/40 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-card p-6 flex flex-col border-r border-border shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Sidebar */}
      <aside className="no-print hidden lg:flex sticky top-0 h-screen w-72 bg-card p-6 flex-col border-r border-border shadow-xs">
        {sidebarContent}
      </aside>

      <main className="min-w-0 w-full flex-1 max-w-none px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <Suspense fallback={<ContentSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

interface SidebarLinkProps {
  to: string
  label: string
  icon: LucideIcon
  onPrefetch?: () => void
  onNavigate?: () => void
}

function SidebarLink({
  to,
  label,
  icon: Icon,
  onPrefetch,
  onNavigate,
}: SidebarLinkProps) {
  return (
    <NavLink
      to={to}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      onClick={onNavigate}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
          isActive
            ? "bg-accent text-white shadow-sm"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`
      }
    >
      <Icon size={18} aria-hidden="true" />
      {label}
    </NavLink>
  )
}
