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
      <div className="flex items-center gap-2.5 sm:gap-5">
        <Link
          to="/login"
          className="text-xs sm:text-sm text-foreground font-medium hover:text-accent transition whitespace-nowrap"
        >
          Login
        </Link>
        <Link
          to="/signup"
          className="bg-accent text-white text-xs sm:text-sm font-semibold px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full shadow-sm hover:opacity-90 transition inline-block whitespace-nowrap"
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
    <div className="flex items-center gap-2 sm:gap-3">
      <Link
        to={dashboardPath}
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        onTouchStart={handlePrefetch}
        className="flex items-center gap-2 rounded-full bg-muted/80 hover:bg-muted p-1 sm:px-3 sm:py-1.5 sm:pr-4 transition"
        title={`Go to ${roleLabel} Dashboard`}
      >
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-accent text-white flex items-center justify-center text-xs sm:text-sm font-bold shrink-0">
          {initials}
        </div>
        <div className="hidden md:block text-left leading-tight">
          <p className="text-sm font-semibold text-foreground max-w-[130px] truncate">
            {displayName}
          </p>
          <p className="text-[11px] text-muted-foreground">{roleLabel}</p>
        </div>
      </Link>

      <button
        type="button"
        onClick={handleLogout}
        className="flex items-center gap-1.5 rounded-full border border-border p-2 sm:px-3.5 sm:py-2 text-sm font-medium text-muted-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
        aria-label="Logout"
      >
        <LogOut size={16} />
        <span className="hidden sm:inline">Logout</span>
      </button>
    </div>
  )
}
