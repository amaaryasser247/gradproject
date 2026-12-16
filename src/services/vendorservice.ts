import api from "./api"

// GET /api/Vendors
export async function getVendors(): Promise<{ success: true; data: unknown }> {
  const { data } = await api.get<unknown>("/Vendors")
  return { success: true, data }
}
