import { queryOptions, useQuery } from "@tanstack/react-query"
import { getProposalById } from "@/services/catalogService"
import type { Proposal } from "@/schemas/api"
import { queryKeys } from "./keys"

export function proposalQueryOptions(proposalId: string) {
  return queryOptions<Proposal>({
    queryKey: queryKeys.proposals.detail(proposalId),
    queryFn: ({ signal }) => getProposalById(proposalId, signal),
    enabled: Boolean(proposalId),
  })
}

export function useProposalQuery(proposalId: string) {
  return useQuery(proposalQueryOptions(proposalId))
}
