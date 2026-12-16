import { z } from "zod"
import { storedUserSchema, type StoredUser } from "@/schemas/api"

export const TOKEN_KEY = "token"
export const REFRESH_TOKEN_KEY = "refreshToken"
export const USER_KEY = "casamood_user"

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setRefreshToken(token: string): void {
  localStorage.setItem(REFRESH_TOKEN_KEY, token)
}

export function getStoredUser(): StoredUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    const parsed = storedUserSchema.safeParse(JSON.parse(raw))
    if (parsed.success) return parsed.data
    if (import.meta.env.DEV) {
      console.warn(
        "[storage:casamood_user] Invalid stored user:\n",
        z.prettifyError(parsed.error)
      )
    }
    return null
  } catch {
    return null
  }
}

export function setStoredUser(user: StoredUser): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuthStorage(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}
