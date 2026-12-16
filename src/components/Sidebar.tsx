import { Link, useLocation, useNavigate } from "react-router-dom"
import { useAuth } from "@/auth/useAuth"
import { getInitials } from "@/utils/user"
import {
  prefetchAddProductRoute,
  prefetchAnalyticsRoute,
  prefetchCategoriesRoute,
  prefetchInventoryRoute,
  prefetchProductsRoute,
  prefetchProfileRoute,
} from "@/queries/prefetch"
import {
  Package,
  PlusCircle,
  Layers,
  BarChart3,
  Boxes,
  User,
  LogOut,
  X,
  type LucideIcon,
} from "lucide-react"

interface MenuItem {
  name: string
  icon: LucideIcon
  path: string
  onPrefetch: () => void
}

interface SidebarProps {
  onClose?: () => void
}

export default function Sidebar({ onClose }: SidebarProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const displayName = user?.fullName || user?.email || "Vendor"
  const initials = getInitials(displayName, "V")
  const roleLabel = user?.role === "designer" ? "Designer" : "Vendor"

  const handleLogout = () => {
    onClose?.()
    logout()
    navigate("/login", { replace: true })
  }

  const menu: MenuItem[] = [
    { name: "Products", icon: Package, path: "/vendor/products", onPrefetch: prefetchProductsRoute },
    { name: "Add Product", icon: PlusCircle, path: "/vendor/add-product", onPrefetch: prefetchAddProductRoute },
    { name: "Categories", icon: Layers, path: "/vendor/categories", onPrefetch: prefetchCategoriesRoute },
    { name: "Analytics", icon: BarChart3, path: "/vendor/analytics", onPrefetch: prefetchAnalyticsRoute },
    { name: "Inventory", icon: Boxes, path: "/vendor/inventory", onPrefetch: prefetchInventoryRoute },
    { name: "Profile", icon: User, path: "/vendor/profile", onPrefetch: prefetchProfileRoute },
  ]

  return (
    <div className="w-64 h-full bg-card flex flex-col border-r border-border shadow-xs">
      <div className="flex items-center justify-between p-6">
        <Link to="/" onClick={onClose} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center font-bold shadow-xs">
            ✦
          </div>
          <span className="font-serif font-bold text-lg tracking-wide text-foreground">
            CASA MOOD
          </span>
        </Link>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-2 rounded-xl text-muted-foreground hover:bg-muted"
            aria-label="Close vendor menu"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <nav className="px-4 flex flex-col gap-1.5" aria-label="Vendor navigation">
        {menu.map((item) => {
          const Icon = item.icon
          const active = location.pathname.startsWith(item.path)

          return (
            <Link
              key={item.name}
              to={item.path}
              onClick={onClose}
              onMouseEnter={item.onPrefetch}
              onFocus={item.onPrefetch}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition ${
                active
                  ? "bg-accent text-white shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              {item.name}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto p-4 border-t border-border">
        <div className="flex items-center gap-3 bg-muted/80 p-3 rounded-xl mb-3">
          <div className="w-10 h-10 rounded-full bg-accent text-white flex items-center justify-center font-bold shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">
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
    </div>
  )
}
