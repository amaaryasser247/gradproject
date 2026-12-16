import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import {
  getProfile,
  updateProfile,
  type UpdateProfilePayload,
} from "@/services/profileservice"
import type { Profile } from "@/schemas/api"
import { queryKeys } from "./keys"

export function profileQueryOptions() {
  return queryOptions<Profile>({
    queryKey: queryKeys.profile.current,
    queryFn: async ({ signal }) => {
      const { data } = await getProfile(signal)
      return data
    },
  })
}

export function useProfileQuery() {
  return useQuery(profileQueryOptions())
}

export function useUpdateProfileMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      const { data } = await updateProfile(payload)
      return data
    },
    onSuccess: (updated) => {
      qc.setQueryData<Profile>(queryKeys.profile.current, updated)
    },
  })
}
