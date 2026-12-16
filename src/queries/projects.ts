import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import api from "@/services/api"
import { saveCatalog } from "@/services/catalogService"
import {
  createProject,
  getProjectById,
  getProjects,
  type CreateProjectInput,
} from "@/services/projectservice"
import {
  createProposalRequestSchema,
  type ProjectDetail,
  type ProjectSummary,
} from "@/schemas/api"
import {
  createLocalFallbackProposal,
  getLocalProjectById,
  isLocalProjectId,
} from "@/utils/localProjects"
import { queryKeys } from "./keys"

export function projectsQueryOptions() {
  return queryOptions<ProjectSummary[]>({
    queryKey: queryKeys.projects.all,
    queryFn: async ({ signal }) => {
      const { data } = await getProjects(signal)
      return data
    },
  })
}

export function projectQueryOptions(projectId: string) {
  return queryOptions<ProjectDetail>({
    queryKey: queryKeys.projects.detail(projectId),
    queryFn: async ({ signal }) => {
      const { data } = await getProjectById(projectId, signal)
      return data
    },
    enabled: Boolean(projectId),
  })
}

export function useProjectsQuery() {
  return useQuery(projectsQueryOptions())
}

export function useProjectQuery(projectId: string, enabled = true) {
  return useQuery({
    ...projectQueryOptions(projectId),
    enabled: Boolean(projectId) && enabled,
  })
}

export function useCreateProjectMutation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: CreateProjectInput) => {
      const { data } = await createProject(input)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.projects.all })
    },
  })
}

export interface CreateProposalInput {
  projectId: string
  products: Array<{ id: string; quantity: number }>
}

export function useCreateProposalMutation() {
  return useMutation({
    mutationFn: async ({ projectId, products }: CreateProposalInput) => {
      if (isLocalProjectId(projectId)) {
        const localProject = getLocalProjectById(projectId)
        if (localProject) {
          const { proposalId, catalogRecord } = createLocalFallbackProposal(
            localProject,
            products
          )
          saveCatalog(catalogRecord)
          return proposalId
        }
      }

      const validated = createProposalRequestSchema.safeParse({
        projectId,
        selectedProducts: products.map((p) => ({
          productId: p.id,
          quantity: p.quantity,
        })),
      })

      if (!validated.success && import.meta.env.DEV) {
        console.warn("[proposal] Request payload warning:", validated.error)
      }

      const productList = products.map((p) => ({
        productId: p.id,
        ProductId: p.id,
        quantity: p.quantity,
        Quantity: p.quantity,
      }))

      const payload = {
        projectId,
        ProjectId: projectId,
        products: productList,
        selectedProducts: productList,
        items: productList,
        Items: productList,
      }

      const { data } = await api.post<
        string | { id?: string; proposalId?: string; ProposalId?: string }
      >("/Proposals", payload)

      return typeof data === "string"
        ? data
        : data.id || data.proposalId || data.ProposalId || ""
    },
  })
}
