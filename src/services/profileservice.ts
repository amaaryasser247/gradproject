import api from "./api"

export interface UpdateProfilePayload {
  vendorName?: string
  location?: string
  phoneNumber?: string
  bio?: string
  logoImageUrl?: string
}

export interface ProfileData {
  vendorName?: string
  location?: string
  phoneNumber?: string
  phone?: string
  bio?: string
  email?: string
  logoImageUrl?: string
}

// GET /api/Profile
export async function getProfile(): Promise<{ success: true; data: ProfileData }> {
  const { data } = await api.get<ProfileData>("/Profile")
  return { success: true, data }
}

// PUT /api/Profile
export async function updateProfile(
  profileData: UpdateProfilePayload
): Promise<{ success: true; data: unknown }> {
  const payload = {
    vendorName: profileData.vendorName || "",
    location: profileData.location || "",
    phoneNumber: profileData.phoneNumber || "",
    bio: profileData.bio || "",
    logoImageUrl: profileData.logoImageUrl || "",
  }

  const { data } = await api.put<unknown>("/Profile", payload)
  return { success: true, data }
}
