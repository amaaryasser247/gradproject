import api from "./api"
import {
  categoriesListSchema,
  createCategoryRequestSchema,
  parseApiLenient,
  type Category,
} from "@/schemas/api"

// GET /api/Categories
export async function getCategories(
  signal?: AbortSignal
): Promise<{ success: true; data: Category[] }> {
  const { data } = await api.get<unknown>("/Categories", { signal })
  const parsed = parseApiLenient(
    categoriesListSchema,
    data,
    [],
    "categories.getAll"
  )
  return { success: true, data: parsed }
}

// POST /api/Categories
export async function createCategory(
  name: string
): Promise<{ success: true; data: unknown }> {
  const payload = createCategoryRequestSchema.parse({ name })
  const { data } = await api.post<unknown>("/Categories", payload)
  return { success: true, data }
}
