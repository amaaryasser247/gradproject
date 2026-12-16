import type { UserRole } from "@/schemas/api"
import { queryClient } from "./queryClient"
import { projectsQueryOptions, projectQueryOptions } from "./projects"
import { productsQueryOptions } from "./products"
import { categoriesQueryOptions } from "./categories"
import { proposalQueryOptions } from "./proposals"
import { profileQueryOptions } from "./profile"

export function prefetchUploadRoute(): void {
  void import("@/pages/designer/Upload")
}

export function prefetchProjectsRoute(): void {
  void import("@/pages/designer/MyProjects")
  void queryClient.prefetchQuery(projectsQueryOptions())
}

export function prefetchProjectDetailRoute(id: string): void {
  void import("@/pages/designer/ProjectDetails")
  if (id) {
    void queryClient.prefetchQuery(projectQueryOptions(id))
  }
}

export function prefetchCatalogsRoute(): void {
  void import("@/pages/designer/MyCatalogs")
}

export function prefetchCatalogDetailRoute(id: string): void {
  void import("@/pages/designer/Catalog")
  if (id) {
    void queryClient.prefetchQuery(proposalQueryOptions(id))
  }
}

export function prefetchProductsRoute(): void {
  void import("@/pages/vendor/Products")
  void queryClient.prefetchQuery(productsQueryOptions())
}

export function prefetchAddProductRoute(): void {
  void import("@/pages/vendor/AddProduct")
}

export function prefetchCategoriesRoute(): void {
  void import("@/pages/vendor/Categories")
  void queryClient.prefetchQuery(categoriesQueryOptions())
}

export function prefetchAnalyticsRoute(): void {
  void import("@/pages/vendor/Analytics")
}

export function prefetchInventoryRoute(): void {
  void import("@/pages/vendor/Inventory")
}

export function prefetchProfileRoute(): void {
  void import("@/pages/vendor/VendorProfile")
  void queryClient.prefetchQuery(profileQueryOptions())
}

export function prefetchStoreRoute(): void {
  void import("@/pages/public/Store")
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
