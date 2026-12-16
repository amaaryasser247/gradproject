import { Link, useNavigate } from "react-router-dom"
import { LogOut } from "lucide-react"
import { useAuth } from "@/auth/useAuth"
import { getInitials } from "@/utils/user"
import {
  prefetchProductsRoute,
  prefetchUploadRoute,
} from "@/queries/prefetch"

export default function NavbarUserMenu() {
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()

  if (!isAuthenticated) {
    return (
      <div className="flex items-center gap-6">
        <Link
          to="/login"
          className="text-foreground font-medium hover:text-accent transition"
        >
          Login
        </Link>
        <Link
          to="/signup"
          className="bg-accent text-white px-6 py-2 rounded-full shadow-md hover:opacity-90 transition inline-block"
        >
          Get Started
        </Link>
      </div>
    )
  }

  const isVendor = user?.role === "vendor"
  const dashboardPath = isVendor ? "/vendor/products" : "/dashboard/upload"
  const displayName = user?.fullName || user?.email || (isVendor ? "Vendor" : "Designer")
  const initials = getInitials(displayName, isVendor ? "V" : "D")
  const roleLabel = isVendor ? "Vendor" : "Designer"

  const handlePrefetch = () => {
    if (isVendor) {
      prefetchProductsRoute()
    } else {
      prefetchUploadRoute()
    }
  }

  const handleLogout = () => {
    logout()
    navigate("/login", { replace: true })
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        to={dashboardPath}
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        className="flex items-center gap-2.5 rounded-full bg-muted/80 hover:bg-muted px-3 py-1.5 pr-4 transition"
        title={`Go to ${roleLabel} Dashboard`}
      >
        <div className="w-9 h-9 rounded-full bg-accent text-white flex items-center justify-center text-sm font-bold shrink-0">
          {initials}
        </div>
        <div className="hidden sm:block text-left leading-tight">
          <p className="text-sm font-semibold text-foreground max-w-[140px] truncate">
            {displayName}
          </p>
          <p className="text-[11px] text-muted-foreground">{roleLabel}</p>
        </div>
      </Link>

      <button
        type="button"
        onClick={handleLogout}
        className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
        aria-label="Logout"
      >
        <LogOut size={16} />
        <span className="hidden sm:inline">Logout</span>
      </button>
    </div>
  )
}
