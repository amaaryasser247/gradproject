import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
} from "@/services/productService"
import type { Product } from "@/schemas/api"
import { queryKeys } from "./keys"

export function productsQueryOptions() {
  return queryOptions<Product[]>({
    queryKey: queryKeys.products.all,
    queryFn: ({ signal }) => getProducts(signal),
  })
}

export function useProductsQuery() {
  return useQuery(productsQueryOptions())
}

export function useCreateProductMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (formData: FormData) => createProduct(formData),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.products.all })
    },
  })
}

export function useUpdateProductMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, formData }: { id: string | number; formData: FormData }) =>
      updateProduct(id, formData),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.products.all })
    },
  })
}

export function useDeleteProductMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteProduct(id),
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: queryKeys.products.all })
      const previous = qc.getQueryData<Product[]>(queryKeys.products.all)
      qc.setQueryData<Product[]>(queryKeys.products.all, (curr) =>
        curr ? curr.filter((p) => p.id !== id) : []
      )
      return { previous }
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        qc.setQueryData(queryKeys.products.all, context.previous)
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.products.all })
    },
  })
}
