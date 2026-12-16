import api from "./api"
import {
  parseApiLenient,
  profileSchema,
  updateProfileRequestSchema,
  type Profile,
} from "@/schemas/api"

export interface UpdateProfilePayload {
  vendorName?: string
  location?: string
  phoneNumber?: string
  bio?: string
  logoImageUrl?: string
}

const EMPTY_PROFILE: Profile = {
  vendorName: "",
  location: "",
  phoneNumber: "",
  bio: "",
  email: "",
  logoImageUrl: "",
}

// GET /api/Profile
export async function getProfile(
  signal?: AbortSignal
): Promise<{ success: true; data: Profile }> {
  const { data } = await api.get<unknown>("/Profile", { signal })
  const parsed = parseApiLenient(profileSchema, data, EMPTY_PROFILE, "profile.get")
  return { success: true, data: parsed }
}

// PUT /api/Profile
export async function updateProfile(
  profileData: UpdateProfilePayload
): Promise<{ success: true; data: Profile }> {
  const payload = updateProfileRequestSchema.parse({
    vendorName: profileData.vendorName ?? "",
    location: profileData.location ?? "",
    phoneNumber: profileData.phoneNumber ?? "",
    bio: profileData.bio ?? "",
    logoImageUrl: profileData.logoImageUrl ?? "",
  })

  const { data } = await api.put<unknown>("/Profile", payload)
  const parsed = parseApiLenient(
    profileSchema,
    data,
    { ...EMPTY_PROFILE, ...payload },
    "profile.update"
  )
  return { success: true, data: parsed }
}
