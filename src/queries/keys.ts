export const queryKeys = {
  projects: {
    all: ["projects"] as const,
    detail: (id: string) => ["projects", id] as const,
  },
  products: {
    all: ["products"] as const,
    detail: (id: string) => ["products", id] as const,
  },
  categories: {
    all: ["categories"] as const,
  },
  proposals: {
    detail: (id: string) => ["proposals", id] as const,
  },
  profile: {
    current: ["profile"] as const,
  },
} as const
