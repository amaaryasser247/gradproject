import api from "./api"

export async function getProducts(): Promise<unknown> {
  const { data } = await api.get<unknown>("/Products/all")
  return data
}

export async function getAllProducts(): Promise<unknown> {
  const { data } = await api.get<unknown>("/Products/all")
  return data
}

export async function getProductById(id: string | number): Promise<unknown> {
  const { data } = await api.get<unknown>(`/Products/${id}`)
  return data
}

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
