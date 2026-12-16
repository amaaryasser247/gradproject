import { z } from "zod"
import {
  proposalSchema,
  type BoundingBox,
  type CatalogRecord,
  type DetectedObjectItem,
  type MatchedProduct,
  type Product,
  type ProjectDetail,
  type ProjectSummary,
  type Proposal,
} from "@/schemas/api"

const TAX_RATE = 0.14
const SERVICE_FEE = 500

const LOCAL_PROJECTS_KEY = "casaMoodLocalProjects"
const LOCAL_PROPOSALS_KEY = "casaMoodLocalProposals"
const MAX_IMAGE_WIDTH = 960
const JPEG_QUALITY = 0.78

export const LOCAL_PROJECT_PREFIX = "local-"
export const LOCAL_PROPOSAL_PREFIX = "local-prop-"

export function isLocalProjectId(id: string | undefined): boolean {
  return Boolean(id && id.startsWith(LOCAL_PROJECT_PREFIX))
}

export function isLocalProposalId(id: string | undefined): boolean {
  return Boolean(id && id.startsWith(LOCAL_PROPOSAL_PREFIX))
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

async function fileToDataUrl(file: File | null | undefined): Promise<string> {
  if (!file) return ""
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 800
        const naturalH = img.naturalHeight || 600
        const scale = naturalW > MAX_IMAGE_WIDTH ? MAX_IMAGE_WIDTH / naturalW : 1
        const w = Math.max(1, Math.round(naturalW * scale))
        const h = Math.max(1, Math.round(naturalH * scale))
        const canvas = document.createElement("canvas")
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve("")
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY))
      } catch {
        resolve("")
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve("")
    }
    img.src = objectUrl
  })
}

const matchedProductStoredSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number(),
  vendor: z.string(),
  category: z.string(),
  material: z.string(),
  dimensions: z.string(),
  description: z.string(),
  imageUrl: z.string(),
  image: z.string(),
  similarity: z.number(),
})

const boundingBoxStoredSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
})

const detectedObjectStoredSchema = z.object({
  id: z.string(),
  label: z.string(),
  category: z.string(),
  cropUrl: z.string(),
  boundingBox: boundingBoxStoredSchema.optional(),
  matchedProducts: z.array(matchedProductStoredSchema),
})

const selectedProductStoredSchema = matchedProductStoredSchema.extend({
  quantity: z.number(),
  mapKey: z.string(),
  sku: z.string(),
})

const localProjectStoredSchema = z.object({
  id: z.string(),
  name: z.string(),
  roomType: z.string(),
  imageUrl: z.string(),
  detection_Image_Url: z.string(),
  status: z.number(),
  customerBudget: z.number(),
  createdAt: z.string(),
  detectedObjects: z.array(detectedObjectStoredSchema),
  selectedProducts: z.array(selectedProductStoredSchema),
})

const storedProjectsSchema = z.array(localProjectStoredSchema).catch([])
const storedProposalsSchema = z.record(z.string(), proposalSchema).catch({})

export function getLocalProjects(): ProjectDetail[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROJECTS_KEY)
    if (!raw) return []
    const parsed = storedProjectsSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

function writeLocalProjects(list: ProjectDetail[]): void {
  // Keep the most recent 10 local projects to stay safely within localStorage quota
  const trimmed = list.slice(0, 10)
  try {
    localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(trimmed))
  } catch {
    // If quota is tight (large images), keep only the 3 newest projects
    try {
      localStorage.setItem(LOCAL_PROJECTS_KEY, JSON.stringify(trimmed.slice(0, 3)))
    } catch {
      // ignore storage failure
    }
  }
}

export function getLocalProjectSummaries(): ProjectSummary[] {
  return getLocalProjects().map((p) => ({
    id: p.id,
    name: p.name,
    roomType: p.roomType,
    imageUrl: p.imageUrl,
    status: p.status,
    customerBudget: p.customerBudget,
    createdAt: p.createdAt,
  }))
}

export function getLocalProjectById(projectId: string): ProjectDetail | null {
  return getLocalProjects().find((p) => p.id === projectId) ?? null
}

interface RoomSlotBlueprint {
  label: string
  category: string
  keywords: string[]
  boundingBox: BoundingBox
}

function getRoomBlueprints(roomType: string): RoomSlotBlueprint[] {
  const lower = roomType.toLowerCase()
  if (lower.includes("bedroom")) {
    return [
      {
        label: "Bed",
        category: "Seating",
        keywords: ["bed", "mattress", "headboard"],
        boundingBox: { x: 0.3, y: 0.42, width: 0.4, height: 0.36 },
      },
      {
        label: "Side Table",
        category: "Tables",
        keywords: ["table", "nightstand", "console"],
        boundingBox: { x: 0.72, y: 0.52, width: 0.14, height: 0.18 },
      },
      {
        label: "Vanity Desk",
        category: "Tables",
        keywords: ["desk", "vanity", "console", "dresser"],
        boundingBox: { x: 0.08, y: 0.44, width: 0.2, height: 0.26 },
      },
      {
        label: "Lamp",
        category: "Lighting",
        keywords: ["lamp", "light", "lighting"],
        boundingBox: { x: 0.16, y: 0.36, width: 0.1, height: 0.24 },
      },
      {
        label: "Decor",
        category: "Decor",
        keywords: ["rug", "decor", "vase", "mirror", "plant"],
        boundingBox: { x: 0.84, y: 0.46, width: 0.12, height: 0.26 },
      },
    ]
  }
  if (lower.includes("office")) {
    return [
      {
        label: "Desk",
        category: "Tables",
        keywords: ["desk", "table", "work"],
        boundingBox: { x: 0.32, y: 0.44, width: 0.36, height: 0.24 },
      },
      {
        label: "Chair",
        category: "Seating",
        keywords: ["chair", "armchair", "seating"],
        boundingBox: { x: 0.42, y: 0.56, width: 0.16, height: 0.24 },
      },
      {
        label: "Lamp",
        category: "Lighting",
        keywords: ["lamp", "light", "lighting"],
        boundingBox: { x: 0.14, y: 0.35, width: 0.1, height: 0.32 },
      },
      {
        label: "Storage",
        category: "Decor",
        keywords: ["console", "shelf", "cabinet", "decor"],
        boundingBox: { x: 0.78, y: 0.4, width: 0.18, height: 0.34 },
      },
    ]
  }
  if (lower.includes("kitchen")) {
    return [
      {
        label: "Dining Table",
        category: "Tables",
        keywords: ["dining", "table"],
        boundingBox: { x: 0.32, y: 0.48, width: 0.36, height: 0.26 },
      },
      {
        label: "Chair",
        category: "Seating",
        keywords: ["chair", "stool", "seating"],
        boundingBox: { x: 0.2, y: 0.54, width: 0.14, height: 0.22 },
      },
      {
        label: "Lighting",
        category: "Lighting",
        keywords: ["lamp", "pendant", "light"],
        boundingBox: { x: 0.44, y: 0.18, width: 0.12, height: 0.18 },
      },
      {
        label: "Decor",
        category: "Decor",
        keywords: ["decor", "vase", "console"],
        boundingBox: { x: 0.8, y: 0.45, width: 0.14, height: 0.26 },
      },
    ]
  }
  return [
    {
      label: "Sofa",
      category: "Seating",
      keywords: ["sofa", "lounge", "couch", "seating"],
      boundingBox: { x: 0.26, y: 0.42, width: 0.46, height: 0.26 },
    },
    {
      label: "Coffee Table",
      category: "Tables",
      keywords: ["table", "coffee", "console"],
      boundingBox: { x: 0.36, y: 0.62, width: 0.28, height: 0.16 },
    },
    {
      label: "Floor Lamp",
      category: "Lighting",
      keywords: ["lamp", "light", "lighting"],
      boundingBox: { x: 0.12, y: 0.34, width: 0.1, height: 0.36 },
    },
    {
      label: "Area Rug",
      category: "Decor",
      keywords: ["rug", "decor", "vase", "plant"],
      boundingBox: { x: 0.8, y: 0.5, width: 0.14, height: 0.26 },
    },
  ]
}

function productToMatched(p: Product, similarity: number): MatchedProduct {
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    vendor: p.vendor || "Verified Vendor",
    category: p.category || "Furniture",
    material: p.material || "Wood & Fabric",
    dimensions: p.dimensions || p.size || "",
    description: p.description || "",
    imageUrl: p.image,
    image: p.image,
    similarity,
  }
}

function fallbackPool(): Product[] {
  return [
    {
      id: "sofa-grey",
      name: "Modern 3-Seater Sofa - Grey",
      category: "Seating",
      price: 18500,
      priceLabel: "18,500 EGP",
      stock: 10,
      image: "https://images.unsplash.com/photo-1519710164239-da123dc03ef4?w=900&q=80",
      storeImage: "https://images.unsplash.com/photo-1519710164239-da123dc03ef4?w=900&q=80",
      size: "220 x 90 x 85 cm",
      dimensions: "220 x 90 x 85 cm",
      material: "Fabric, Wood",
      description: "",
      vendor: "Mobilia",
      rating: 4.6,
      votes: 18,
      badge: null,
    },
    {
      id: "coffee-marble",
      name: "Marble Top Coffee Table",
      category: "Tables",
      price: 4200,
      priceLabel: "4,200 EGP",
      stock: 10,
      image: "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=900&q=80",
      storeImage: "https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=900&q=80",
      size: "120 x 60 x 45 cm",
      dimensions: "120 x 60 x 45 cm",
      material: "Marble, Metal",
      description: "",
      vendor: "Home Center",
      rating: 4.6,
      votes: 15,
      badge: null,
    },
    {
      id: "arc-lamp",
      name: "Designer Arc Floor Lamp",
      category: "Lighting",
      price: 2800,
      priceLabel: "2,800 EGP",
      stock: 10,
      image: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=900&q=80",
      storeImage: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=900&q=80",
      size: "180 x 40 cm",
      dimensions: "180 x 40 cm",
      material: "Metal, Fabric",
      description: "",
      vendor: "Design Hub",
      rating: 4.7,
      votes: 22,
      badge: null,
    },
    {
      id: "persian-rug",
      name: "Persian Style Area Rug",
      category: "Decor",
      price: 5500,
      priceLabel: "5,500 EGP",
      stock: 10,
      image: "https://images.unsplash.com/photo-1600166898405-da9535204843?w=900&q=80",
      storeImage: "https://images.unsplash.com/photo-1600166898405-da9535204843?w=900&q=80",
      size: "200 x 300 cm",
      dimensions: "200 x 300 cm",
      material: "Wool",
      description: "",
      vendor: "Furniture Egypt",
      rating: 4.5,
      votes: 12,
      badge: null,
    },
  ]
}

export async function createLocalFallbackProject(input: {
  name: string
  roomType: string
  budget: number | string
  image?: File | null
  liveProducts: Product[]
}): Promise<ProjectDetail> {
  const pool = input.liveProducts.length > 0 ? input.liveProducts : fallbackPool()
  const imageDataUrl = await fileToDataUrl(input.image)
  const roomType = input.roomType || "Living Room"
  const blueprints = getRoomBlueprints(roomType)
  const similarities = [0.92, 0.81, 0.68]

  const detectedObjects: DetectedObjectItem[] = blueprints.map((bp, bpIdx) => {
    const scored = pool
      .map((p) => {
        const hay = `${p.name} ${p.category} ${p.description}`.toLowerCase()
        const hit = bp.keywords.some((kw) => hay.includes(kw))
        return { p, score: hit ? 2 : 0 }
      })
      .sort((a, b) => b.score - a.score)

    const picked: Product[] = []
    for (const item of scored) {
      if (picked.length >= 3) break
      picked.push(item.p)
    }
    // Rotate fallback selection slightly across slots so each detected item has distinct matches
    if (picked.length === 0) {
      const start = (bpIdx * 2) % pool.length
      for (let i = 0; i < Math.min(3, pool.length); i++) {
        const item = pool[(start + i) % pool.length]
        if (item) picked.push(item)
      }
    }

    const matchedProducts = picked.map((p, idx) =>
      productToMatched(p, similarities[idx] ?? 0.62)
    )

    return {
      id: `det-${bpIdx + 1}-${makeUuid().slice(0, 8)}`,
      label: bp.label,
      category: bp.category,
      cropUrl: matchedProducts[0]?.imageUrl || imageDataUrl,
      boundingBox: bp.boundingBox,
      matchedProducts,
    }
  })

  const project: ProjectDetail = {
    id: `${LOCAL_PROJECT_PREFIX}${makeUuid()}`,
    name: input.name || "Untitled Project",
    roomType,
    imageUrl: imageDataUrl,
    detection_Image_Url: imageDataUrl,
    status: 3,
    customerBudget: Number(input.budget) || 0,
    createdAt: new Date().toISOString(),
    detectedObjects,
    selectedProducts: [],
  }

  writeLocalProjects([project, ...getLocalProjects()])
  return project
}

export function createLocalFallbackProposal(
  project: ProjectDetail,
  selected: Array<{ id: string; quantity: number }>
): { proposalId: string; catalogRecord: CatalogRecord } {
  const allMatched = new Map<string, MatchedProduct>()
  for (const obj of project.detectedObjects) {
    for (const mp of obj.matchedProducts) {
      allMatched.set(mp.id, mp)
    }
  }

  const items = selected
    .map((sp, idx) => {
      const mp = allMatched.get(sp.id)
      if (!mp) return null
      return {
        id: mp.id,
        name: mp.name,
        category: mp.category || "Furniture",
        vendor: mp.vendor || "Verified Vendor",
        sku: `MAT-${idx + 1}`,
        material: mp.material || "Wood & Fabric",
        dimensions: mp.dimensions || "",
        unit: "unit",
        price: mp.price,
        quantity: Math.max(1, sp.quantity),
        image: mp.imageUrl || mp.image,
        matchScore: Math.round((mp.similarity || 0.85) * 100),
        matchedName: mp.name,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const tax = Math.round(subtotal * TAX_RATE)
  const fees = SERVICE_FEE
  const total = subtotal + tax + fees
  const proposalId = `${LOCAL_PROPOSAL_PREFIX}${makeUuid()}`
  const now = new Date().toISOString()

  const proposal: Proposal = {
    name: project.name,
    roomType: project.roomType,
    projectId: project.id,
    createdAt: now,
    subtotal,
    tax,
    fees,
    total,
    budget: project.customerBudget,
    items,
  }

  try {
    const raw = localStorage.getItem(LOCAL_PROPOSALS_KEY)
    const parsed = raw ? storedProposalsSchema.safeParse(JSON.parse(raw)) : null
    const existing = parsed?.success ? parsed.data : {}
    existing[proposalId] = proposal
    localStorage.setItem(LOCAL_PROPOSALS_KEY, JSON.stringify(existing))
  } catch {
    // ignore storage errors
  }

  const catalogRecord: CatalogRecord = {
    id: proposalId,
    name: project.name,
    roomType: project.roomType,
    clientName: "Interior Design Client",
    budget: project.customerBudget,
    createdAt: now,
    updatedAt: now,
    products: items,
  }

  return { proposalId, catalogRecord }
}

export function getLocalProposalById(proposalId: string): Proposal | null {
  try {
    const raw = localStorage.getItem(LOCAL_PROPOSALS_KEY)
    if (!raw) return null
    const parsed = storedProposalsSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) return null
    return parsed.data[proposalId] ?? null
  } catch {
    return null
  }
}
