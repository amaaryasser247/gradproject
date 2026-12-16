import api from "./api"

export interface ServiceResult<T = unknown> {
  success: true
  data: T
}

// GET /api/Categories
export async function getCategories(): Promise<ServiceResult<unknown>> {
  const { data } = await api.get<unknown>("/Categories")
  return { success: true, data }
}

// POST /api/Categories
export async function createCategory(name: string): Promise<ServiceResult<unknown>> {
  const { data } = await api.post<unknown>("/Categories", { name })
  return { success: true, data }
}
