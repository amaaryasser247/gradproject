import type { UserRole } from "@/schemas/api"
import { queryClient } from "./queryClient"
import { projectsQueryOptions, projectQueryOptions } from "./projects"
import { productsQueryOptions } from "./products"
import { categoriesQueryOptions } from "./categories"
import { proposalQueryOptions } from "./proposals"
import { profileQueryOptions } from "./profile"

export function prefetchUploadRoute(): void {
  void import("../Upload")
}

export function prefetchProjectsRoute(): void {
  void import("../MyProjects")
  void queryClient.prefetchQuery(projectsQueryOptions())
}

export function prefetchProjectDetailRoute(id: string): void {
  void import("../ProjectDetails")
  if (id) {
    void queryClient.prefetchQuery(projectQueryOptions(id))
  }
}

export function prefetchCatalogsRoute(): void {
  void import("../MyCatalogs")
}

export function prefetchCatalogDetailRoute(id: string): void {
  void import("../Catalog")
  if (id) {
    void queryClient.prefetchQuery(proposalQueryOptions(id))
  }
}

export function prefetchProductsRoute(): void {
  void import("../Products")
  void queryClient.prefetchQuery(productsQueryOptions())
}

export function prefetchAddProductRoute(): void {
  void import("../AddProduct")
}

export function prefetchCategoriesRoute(): void {
  void import("../Categories")
  void queryClient.prefetchQuery(categoriesQueryOptions())
}

export function prefetchAnalyticsRoute(): void {
  void import("../Analytics")
}

export function prefetchInventoryRoute(): void {
  void import("../Inventory")
}

export function prefetchProfileRoute(): void {
  void import("../VendorProfile")
  void queryClient.prefetchQuery(profileQueryOptions())
}

export function prefetchStoreRoute(): void {
  void import("../Store")
  void queryClient.prefetchQuery(productsQueryOptions())
  void queryClient.prefetchQuery(categoriesQueryOptions())
}

export function prefetchForRole(role: UserRole | null | undefined): void {
  if (role === "vendor") {
    prefetchProductsRoute()
  } else {
    prefetchProjectsRoute()
  }
}
