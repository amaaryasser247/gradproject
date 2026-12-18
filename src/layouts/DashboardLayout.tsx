import { Suspense, useState } from "react"
import { NavLink, Outlet, useNavigate } from "react-router-dom"
import {
  BookOpen,
  FolderKanban,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Sparkles,
  UploadCloud,
  X,
  type LucideIcon,
} from "lucide-react"
import BrandLogo from "@/components/BrandLogo"
import ContentSkeleton from "@/components/ContentSkeleton"
import { useAuth } from "@/auth/useAuth"
import { getInitials } from "@/utils/user"
import {
  prefetchCatalogsRoute,
  prefetchProductsRoute,
  prefetchProjectsRoute,
  prefetchStoreRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch"

export default function DashboardLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)

  const displayName = user?.fullName || user?.email || "Designer"
  const initials = getInitials(displayName, "D")
  const isVendor = user?.role === "vendor"
  const roleLabel = isVendor ? "Vendor" : "Designer"

  const handleLogout = () => {
    setMobileOpen(false)
    logout()
    navigate("/login", { replace: true })
  }

  const sidebarContent = (
    <>
      <div className="flex items-center justify-between mb-6">
        <BrandLogo onClick={() => setMobileOpen(false)} />

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-xl text-muted-foreground hover:bg-muted"
          aria-label="Close navigation menu"
        >
          <X size={20} />
        </button>
      </div>

      <div className="mb-4 px-3 py-2 rounded-xl bg-accent/10 text-accent flex items-center gap-2 text-xs font-semibold">
        <Sparkles size={14} aria-hidden="true" />
        <span>AI Studio · 2D → 3D Room</span>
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
        <SidebarLink
          to="/vendor/store"
          label="Furniture Store"
          icon={ShoppingBag}
          onPrefetch={prefetchStoreRoute}
          onNavigate={() => setMobileOpen(false)}
        />
        {isVendor && (
          <SidebarLink
            to="/vendor/products"
            label="Vendor Portal"
            icon={Package}
            onPrefetch={prefetchProductsRoute}
            onNavigate={() => setMobileOpen(false)}
          />
        )}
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
      {/* Sticky Mobile Header + Always-Visible AI Studio Navigation Tabs */}
      <div className="no-print lg:hidden sticky top-0 z-40 bg-card/95 backdrop-blur-md border-b border-border">
        <header className="flex items-center justify-between px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <BrandLogo size="sm" />
            <span className="inline-flex items-center gap-1 rounded-full bg-accent/10 text-accent px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap">
              <Sparkles size={11} aria-hidden="true" />
              AI Studio
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center text-xs font-bold shrink-0"
              title={displayName}
            >
              {initials}
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="w-9 h-9 flex items-center justify-center rounded-xl border border-border text-foreground hover:bg-muted"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={18} />
            </button>
          </div>
        </header>

        {/* Always-Visible Mobile AI Studio Quick Menu (same items as laptop sidebar) */}
        <nav
          aria-label="Mobile AI Studio navigation"
          className="flex items-center gap-1.5 px-3 pb-2.5 overflow-x-auto"
        >
          <MobileTabLink
            to="/dashboard/upload"
            label="New Project"
            icon={UploadCloud}
            onPrefetch={prefetchUploadRoute}
          />
          <MobileTabLink
            to="/dashboard/projects"
            label="My Projects"
            icon={FolderKanban}
            onPrefetch={prefetchProjectsRoute}
          />
          <MobileTabLink
            to="/dashboard/catalogs"
            label="My Catalogs"
            icon={BookOpen}
            onPrefetch={prefetchCatalogsRoute}
          />
          <MobileTabLink
            to="/vendor/store"
            label="Store"
            icon={ShoppingBag}
            onPrefetch={prefetchStoreRoute}
          />
        </nav>
      </div>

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

      <main className="min-w-0 w-full flex-1 max-w-none px-3.5 py-5 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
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
      onTouchStart={onPrefetch}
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

function MobileTabLink({
  to,
  label,
  icon: Icon,
  onPrefetch,
}: Omit<SidebarLinkProps, "onNavigate">) {
  return (
    <NavLink
      to={to}
      onTouchStart={onPrefetch}
      onFocus={onPrefetch}
      className={({ isActive }) =>
        `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors shrink-0 ${
          isActive
            ? "bg-accent text-white shadow-xs"
            : "bg-muted text-muted-foreground hover:text-foreground"
        }`
      }
    >
      <Icon size={14} aria-hidden="true" />
      {label}
    </NavLink>
  )
}
