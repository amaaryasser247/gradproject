import api from "./api"

// Temporary minimal auth types — replaced by Zod-inferred types in Phase 2.
export interface AuthResponseData {
  token?: string
  jwt?: string
  accessToken?: string
  access_token?: string
  role?: string
  fullName?: string
  email?: string
  data?: { token?: string }
}

export interface AuthServiceResult {
  success: true
  data: AuthResponseData
}

export interface LoginCredentials {
  email: string
  password: string
}

function extractToken(data: AuthResponseData | undefined): string | null {
  return (
    data?.token ||
    data?.jwt ||
    data?.accessToken ||
    data?.access_token ||
    data?.data?.token ||
    null
  )
}

export async function registerUser(
  payload: FormData
): Promise<AuthServiceResult> {
  // Axios automatically appends the boundary for multipart/form-data in the browser.
  const { data } = await api.post<AuthResponseData>("/Auth/register", payload)

  const token = extractToken(data)
  if (token) {
    localStorage.setItem("token", token)
  }

  return { success: true, data }
}

export async function loginUser(
  credentials: LoginCredentials
): Promise<AuthServiceResult> {
  const { data } = await api.post<AuthResponseData>("/Auth/login", {
    email: credentials.email,
    password: credentials.password,
  })

  const token = extractToken(data)
  if (token) {
    localStorage.setItem("token", token)
  }

  return { success: true, data }
}

export function logoutUser(): void {
  localStorage.removeItem("token")
  localStorage.removeItem("refreshToken")
}

export function getToken(): string | null {
  return localStorage.getItem("token")
}

export function isAuthenticated(): boolean {
  return !!getToken()
}
