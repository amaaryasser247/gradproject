import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import {
  AuthContext,
  type AuthUser,
  type LoginSessionInput,
} from "./AuthContext"
import {
  decodeJwt,
  getTokenRemainingMs,
  isTokenExpired,
  normalizeUserRole,
} from "./jwt"
import {
  clearAuthStorage,
  getStoredUser,
  getToken,
  setRefreshToken,
  setStoredUser,
  setToken,
  TOKEN_KEY,
  USER_KEY,
} from "./tokenStorage"
import type { UserRole } from "@/schemas/api"

const MAX_TIMEOUT_MS = 2_147_483_647

function resolveUser(
  token: string | null,
  override?: {
    role?: string | null
    fullName?: string | null
    email?: string | null
  }
): AuthUser | null {
  if (!token) return null
  const claims = decodeJwt(token)
  const stored = getStoredUser()

  // Fall back to "designer" for authenticated tokens that omit a role claim
  // (e.g. sessions persisted before role storage was added) so designers are
  // never locked out of /dashboard/upload.
  const role: UserRole =
    normalizeUserRole(override?.role) ??
    claims?.role ??
    stored?.role ??
    "designer"

  const fullName =
    (override?.fullName?.trim() || null) ??
    (claims?.fullName?.trim() || null) ??
    (stored?.fullName?.trim() || null) ??
    ""

  const email =
    (override?.email?.trim() || null) ??
    (claims?.email?.trim() || null) ??
    (stored?.email?.trim() || null) ??
    ""

  return { fullName, email, role }
}

interface SessionState {
  token: string | null
  user: AuthUser | null
}

function readInitialSession(): SessionState {
  const token = getToken()
  if (!token) {
    return { token: null, user: null }
  }
  if (isTokenExpired(token)) {
    clearAuthStorage()
    return { token: null, user: null }
  }
  return {
    token,
    user: resolveUser(token),
  }
}

interface AuthProviderProps {
  children: ReactNode
  onLogout?: () => void
}

export function AuthProvider({ children, onLogout }: AuthProviderProps) {
  const [session, setSession] = useState<SessionState>(readInitialSession)

  const logout = useCallback(() => {
    clearAuthStorage()
    setSession({ token: null, user: null })
    onLogout?.()
  }, [onLogout])

  const login = useCallback((input: LoginSessionInput): AuthUser | null => {
    const nextToken = input.token ?? getToken()
    if (nextToken) {
      setToken(nextToken)
    }
    if (input.refreshToken) {
      setRefreshToken(input.refreshToken)
    }

    const nextUser = resolveUser(nextToken, {
      role: input.role,
      fullName: input.fullName,
      email: input.email,
    })

    if (nextUser) {
      setStoredUser(nextUser)
    }

    setSession({
      token: nextToken,
      user: nextUser,
    })

    return nextUser
  }, [])

  // Auto-logout when JWT `exp` elapses
  useEffect(() => {
    if (!session.token) return
    const remainingMs = getTokenRemainingMs(session.token)
    if (remainingMs === null) return

    if (remainingMs <= 0) {
      const id = window.setTimeout(() => logout(), 0)
      return () => window.clearTimeout(id)
    }

    const delay = Math.min(remainingMs, MAX_TIMEOUT_MS)
    const id = window.setTimeout(() => {
      if (isTokenExpired(session.token)) {
        logout()
      }
    }, delay)
    return () => window.clearTimeout(id)
  }, [session.token, logout])

  // Sync auth state across browser tabs
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key !== null &&
        event.key !== TOKEN_KEY &&
        event.key !== USER_KEY
      ) {
        return
      }
      const next = readInitialSession()
      setSession(next)
      if (!next.token) {
        onLogout?.()
      }
    }

    window.addEventListener("storage", handleStorage)
    return () => window.removeEventListener("storage", handleStorage)
  }, [onLogout])

  const value = useMemo(
    () => ({
      user: session.user,
      token: session.token,
      isAuthenticated: Boolean(session.token),
      isLoading: false,
      login,
      logout,
    }),
    [session.user, session.token, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
