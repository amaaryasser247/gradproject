import api from "./api"
import {
  clearAuthStorage,
  getToken as readStoredToken,
} from "@/auth/tokenStorage"
import {
  authResponseSchema,
  loginRequestSchema,
  parseApiLenient,
  type AuthResponse,
} from "@/schemas/api"
import type { LoginValues } from "@/schemas/auth.schema"

export interface AuthServiceResult {
  success: true
  data: AuthResponse
}

const EMPTY_AUTH: AuthResponse = {
  token: null,
  role: null,
  fullName: null,
  email: null,
}

export async function registerUser(
  payload: FormData
): Promise<AuthServiceResult> {
  // Axios automatically appends the boundary for multipart/form-data in the browser.
  const { data } = await api.post<unknown>("/Auth/register", payload)
  const parsed = parseApiLenient(
    authResponseSchema,
    data,
    EMPTY_AUTH,
    "auth.register"
  )

  return { success: true, data: parsed }
}

export async function loginUser(
  credentials: LoginValues
): Promise<AuthServiceResult> {
  const validPayload = loginRequestSchema.parse(credentials)
  const { data } = await api.post<unknown>("/Auth/login", validPayload)
  const parsed = parseApiLenient(
    authResponseSchema,
    data,
    EMPTY_AUTH,
    "auth.login"
  )

  return { success: true, data: parsed }
}

export function logoutUser(): void {
  clearAuthStorage()
}

export function getToken(): string | null {
  return readStoredToken()
}

export function isAuthenticated(): boolean {
  return !!readStoredToken()
}
