import { createContext } from "react"
import type { UserRole } from "@/schemas/api"

export interface AuthUser {
  fullName: string
  email: string
  role: UserRole
}

export interface LoginSessionInput {
  token: string | null
  refreshToken?: string | null
  role?: string | null
  fullName?: string | null
  email?: string | null
}

export interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (input: LoginSessionInput) => AuthUser | null
  logout: () => void
}

export function getRoleHomePath(role: UserRole | null | undefined): string {
  return role === "vendor" ? "/vendor/products" : "/"
}

export const AuthContext = createContext<AuthContextValue | null>(null)
