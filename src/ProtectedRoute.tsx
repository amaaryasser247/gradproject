import type { ReactNode } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { getRoleHomePath } from "@/auth/AuthContext"
import { useAuth } from "@/auth/useAuth"
import type { UserRole } from "@/schemas/api"

// UX guard only — real authorization must be enforced by the .NET API.
interface ProtectedRouteProps {
  children: ReactNode
  allowedRoles?: UserRole[]
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (allowedRoles && allowedRoles.length > 0) {
    if (!user?.role || !allowedRoles.includes(user.role)) {
      return <Navigate to={getRoleHomePath(user?.role)} replace />
    }
  }

  return children
}
