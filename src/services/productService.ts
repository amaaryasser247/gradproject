import api from "./api"
import {
  parseApiLenient,
  productsListSchema,
  type Product,
} from "@/schemas/api"

export async function getProducts(signal?: AbortSignal): Promise<Product[]> {
  const { data } = await api.get<unknown>("/Products/all", { signal })
  return parseApiLenient(productsListSchema, data, [], "products.list")
}

export const getAllProducts = getProducts

export async function createProduct(productData: FormData): Promise<unknown> {
  const { data } = await api.post<unknown>("/Products", productData)
  return data
}

export async function updateProduct(
  id: string | number,
  productData: FormData
): Promise<unknown> {
  const { data } = await api.put<unknown>(`/Products/${id}`, productData)
  return data
}

export async function deleteProduct(id: string | number): Promise<unknown> {
  const { data } = await api.delete<unknown>(`/Products/${id}`)
  return data
}
