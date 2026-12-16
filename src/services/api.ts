import axios from "axios"
import { env } from "@/config/env"

const api = axios.create({
  baseURL: env.VITE_API_URL,
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token")
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error: unknown) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      localStorage.removeItem("token")
      localStorage.removeItem("refreshToken")
      window.location.href = "/login"
    }
    return Promise.reject(error)
  }
)

interface ApiErrorPayload {
  message?: string
  title?: string
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong"
): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const data = error.response?.data
    if (data && typeof data === "object") {
      if (typeof data.message === "string" && data.message) return data.message
      if (typeof data.title === "string" && data.title) return data.title
    }
    if (error.message) return error.message
  } else if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

export default api
