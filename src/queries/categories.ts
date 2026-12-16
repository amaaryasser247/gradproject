import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { createCategory, getCategories } from "@/services/categoryService"
import type { Category } from "@/schemas/api"
import { queryKeys } from "./keys"

export function categoriesQueryOptions() {
  return queryOptions<Category[]>({
    queryKey: queryKeys.categories.all,
    queryFn: async ({ signal }) => {
      const { data } = await getCategories(signal)
      return data
    },
  })
}

export function useCategoriesQuery() {
  return useQuery(categoriesQueryOptions())
}

export function useCreateCategoryMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => createCategory(name),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.categories.all })
    },
  })
}
