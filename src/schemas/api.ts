import { z } from "zod"

const DEFAULT_PRODUCT_IMAGE =
  "https://images.unsplash.com/photo-1586023492125-27b2c045efd7"
const DEFAULT_STORE_IMAGE =
  "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&q=80"
const DEFAULT_MATCHED_IMAGE =
  "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=400&q=80"

function toNumber(val: unknown, fallback = 0): number {
  if (typeof val === "number" && Number.isFinite(val)) return val
  if (typeof val === "string" && val.trim() !== "") {
    const cleaned = val.replace(/[^0-9.-]+/g, "")
    const n = Number(cleaned)
    if (Number.isFinite(n)) return n
  }
  return fallback
}

function toStr(val: unknown, fallback = ""): string {
  if (typeof val === "string") return val
  if (typeof val === "number") return String(val)
  return fallback
}

function firstNonEmptyString(...values: unknown[]): string {
  for (const v of values) {
    if (typeof v === "string" && v.trim().length > 0) return v
    if (typeof v === "number") return String(v)
  }
  return ""
}

export function parseApiLenient<T>(
  schema: z.ZodType<T>,
  data: unknown,
  fallback: T,
  label: string
): T {
  const result = schema.safeParse(data)
  if (result.success) return result.data
  if (import.meta.env.DEV) {
    console.warn(`[api:${label}] Validation warning:\n`, z.prettifyError(result.error))
  }
  return fallback
}

export function unwrapListSchema<T extends z.ZodType>(itemSchema: T) {
  return z.preprocess((raw) => {
    if (Array.isArray(raw)) return raw
    if (raw && typeof raw === "object") {
      const obj = raw as Record<string, unknown>
      for (const key of [
        "data",
        "items",
        "$values",
        "products",
        "projects",
        "categories",
      ]) {
        if (Array.isArray(obj[key])) return obj[key]
      }
    }
    return []
  }, z.array(itemSchema).catch([]))
}

/* =========================== Auth =========================== */

export const authResponseSchema = z
  .looseObject({
    token: z.string().optional(),
    jwt: z.string().optional(),
    accessToken: z.string().optional(),
    access_token: z.string().optional(),
    role: z.string().optional(),
    fullName: z.string().optional(),
    email: z.string().optional(),
    data: z.looseObject({ token: z.string().optional() }).optional(),
  })
  .transform((raw) => ({
    token:
      raw.token ??
      raw.jwt ??
      raw.accessToken ??
      raw.access_token ??
      raw.data?.token ??
      null,
    role: raw.role ?? null,
    fullName: raw.fullName ?? null,
    email: raw.email ?? null,
  }))

export type AuthResponse = z.infer<typeof authResponseSchema>

/* =========================== Products =========================== */

export const productSchema = z
  .looseObject({})
  .transform((raw) => {
    const r = raw as Record<string, unknown>
    const rawId = r.id ?? r.Id ?? r.productId ?? r.ProductId
    const id = typeof rawId === "string" || typeof rawId === "number" ? String(rawId) : ""

    const rawPrice =
      r.price ?? r.salePrice ?? r.SalePrice ?? r.priceEgp ?? r.unitPrice ?? 0
    const price = toNumber(rawPrice, 0)

    const catObj = r.category as Record<string, unknown> | string | undefined
    const upperCatObj = r.Category as Record<string, unknown> | undefined
    const category =
      firstNonEmptyString(
        typeof catObj === "object" && catObj !== null ? catObj.name : undefined,
        upperCatObj?.Name,
        r.categoryName,
        r.CategoryName,
        typeof catObj === "string" ? catObj : undefined
      ) || "Uncategorized"

    const dimParts = [r.length, r.width, r.height]
      .filter((v) => v !== undefined && v !== null && v !== "" && v !== 0)
      .map(String)
    const size =
      firstNonEmptyString(r.size, r.dimensions, r.Dimensions) ||
      (dimParts.length > 0 ? dimParts.join("x") : "N/A")

    const stock = Math.max(
      0,
      Math.trunc(toNumber(r.stock ?? r.quantity ?? r.stockQuantity, 0))
    )

    const image =
      firstNonEmptyString(r.image, r.Image, r.imageUrl, r.ImageUrl, r.photoUrl) ||
      DEFAULT_PRODUCT_IMAGE

    const storeImage =
      firstNonEmptyString(r.image, r.Image, r.imageUrl, r.ImageUrl, r.photoUrl) ||
      DEFAULT_STORE_IMAGE

    const badgeRaw = r.badge ?? r.Badge
    const badge = typeof badgeRaw === "string" && badgeRaw.trim() ? badgeRaw : null

    return {
      id,
      name: firstNonEmptyString(r.name, r.Name, r.productName) || "Untitled Product",
      price,
      priceLabel: typeof rawPrice === "string" && rawPrice.includes("$")
        ? rawPrice
        : `${price} EGP`,
      category,
      size,
      stock,
      image,
      storeImage,
      rating: toNumber(r.rating ?? r.Rating, 0),
      votes: toNumber(r.votes ?? r.Votes ?? r.reviewCount, 0),
      badge,
      material: toStr(r.material ?? r.Material),
      dimensions: toStr(r.dimensions ?? r.Dimensions ?? size),
      description: toStr(r.description ?? r.Description),
      vendor: firstNonEmptyString(r.vendor, r.brand, r.Brand) || "CASA MOOD",
    }
  })

export type Product = z.infer<typeof productSchema>
export const productsListSchema = unwrapListSchema(productSchema)

/* =========================== Categories =========================== */

export const categorySchema = z
  .looseObject({})
  .transform((raw) => {
    const r = raw as Record<string, unknown>
    const rawId = r.id ?? r.categoryId
    const id =
      typeof rawId === "string" || typeof rawId === "number"
        ? rawId
        : Date.now()
    return {
      id,
      name: firstNonEmptyString(r.name, r.categoryName) || "Untitled Category",
      products: toNumber(r.productsCount ?? r.productCount ?? r.products, 0),
      growth: toNumber(r.growth, 0),
    }
  })

export type Category = z.infer<typeof categorySchema>
export const categoriesListSchema = unwrapListSchema(categorySchema)

/* =========================== Profile =========================== */

export const profileSchema = z
  .looseObject({
    vendorName: z.string().optional().catch(undefined),
    location: z.string().optional().catch(undefined),
    phoneNumber: z.string().optional().catch(undefined),
    phone: z.string().optional().catch(undefined),
    bio: z.string().optional().catch(undefined),
    email: z.string().optional().catch(undefined),
    logoImageUrl: z.string().optional().catch(undefined),
  })
  .transform((raw) => ({
    vendorName: raw.vendorName ?? "",
    location: raw.location ?? "",
    phoneNumber: raw.phoneNumber ?? raw.phone ?? "",
    bio: raw.bio ?? "",
    email: raw.email ?? "",
    logoImageUrl: raw.logoImageUrl ?? "",
  }))

export type Profile = z.infer<typeof profileSchema>

/* =========================== Projects =========================== */

export const projectSummarySchema = z
  .looseObject({})
  .transform((raw) => {
    const r = raw as Record<string, unknown>
    return {
      id: firstNonEmptyString(r.id, r.projectId),
      name: firstNonEmptyString(r.name, r.Name) || "Untitled Project",
      roomType: firstNonEmptyString(r.roomType, r.RoomType),
      imageUrl: firstNonEmptyString(r.imageUrl, r.ImageUrl, r.image),
      status: toNumber(r.status, 0),
      customerBudget: toNumber(r.customerBudget ?? r.budget, 0),
      createdAt: toStr(r.createdAt),
    }
  })

export type ProjectSummary = z.infer<typeof projectSummarySchema>
export const projectsListSchema = unwrapListSchema(projectSummarySchema)

export const createProjectResponseSchema = z.union([
  z.string().transform((id) => ({ id })),
  z.number().transform((id) => ({ id: String(id) })),
  z
    .looseObject({
      id: z.union([z.string(), z.number()]).optional(),
      Id: z.union([z.string(), z.number()]).optional(),
      projectId: z.union([z.string(), z.number()]).optional(),
      ProjectId: z.union([z.string(), z.number()]).optional(),
      data: z
        .looseObject({
          id: z.union([z.string(), z.number()]).optional(),
          Id: z.union([z.string(), z.number()]).optional(),
          projectId: z.union([z.string(), z.number()]).optional(),
          ProjectId: z.union([z.string(), z.number()]).optional(),
        })
        .optional(),
    })
    .transform((raw) => ({
      id: String(
        raw.id ??
          raw.Id ??
          raw.projectId ??
          raw.ProjectId ??
          raw.data?.id ??
          raw.data?.Id ??
          raw.data?.projectId ??
          raw.data?.ProjectId ??
          ""
      ),
    })),
])

export interface MatchedProduct {
  id: string
  name: string
  price: number
  vendor: string
  category: string
  material: string
  dimensions: string
  description: string
  imageUrl: string
  image: string
  similarity: number
}

export interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

export interface DetectedObjectItem {
  id: string
  label: string
  category: string
  cropUrl: string
  boundingBox?: BoundingBox
  matchedProducts: MatchedProduct[]
}

function clampUnit(n: number): number {
  return Math.max(0, Math.min(1, n))
}

function parseOptionalBoundingBox(
  raw: unknown,
  imgW?: number,
  imgH?: number
): BoundingBox | undefined {
  if (!raw) return undefined

  let x: number | null = null
  let y: number | null = null
  let width: number | null = null
  let height: number | null = null

  if (Array.isArray(raw) && raw.length >= 4) {
    const [a, b, c, d] = raw.map((v) => Number(v))
    if (
      a !== undefined &&
      b !== undefined &&
      c !== undefined &&
      d !== undefined &&
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      Number.isFinite(c) &&
      Number.isFinite(d)
    ) {
      x = a
      y = b
      width = c
      height = d
    }
  } else if (typeof raw === "object") {
    const b = raw as Record<string, unknown>
    const rx = b.x ?? b.X ?? b.left ?? b.xmin ?? b.xMin ?? b.x1
    const ry = b.y ?? b.Y ?? b.top ?? b.ymin ?? b.yMin ?? b.y1
    const rw = b.width ?? b.Width ?? b.w
    const rh = b.height ?? b.Height ?? b.h
    const rx2 = b.xmax ?? b.xMax ?? b.x2 ?? b.right
    const ry2 = b.ymax ?? b.yMax ?? b.y2 ?? b.bottom

    const nx = rx !== undefined ? Number(rx) : NaN
    const ny = ry !== undefined ? Number(ry) : NaN
    const nw =
      rw !== undefined
        ? Number(rw)
        : rx2 !== undefined
          ? Number(rx2) - nx
          : NaN
    const nh =
      rh !== undefined
        ? Number(rh)
        : ry2 !== undefined
          ? Number(ry2) - ny
          : NaN

    if (
      Number.isFinite(nx) &&
      Number.isFinite(ny) &&
      Number.isFinite(nw) &&
      Number.isFinite(nh)
    ) {
      x = nx
      y = ny
      width = nw
      height = nh
    }
  }

  if (x === null || y === null || width === null || height === null) {
    return undefined
  }
  if (width <= 0 || height <= 0) return undefined

  // Normalize pixel coordinates if backend sends values > 1
  if (x > 1 || y > 1 || width > 1 || height > 1) {
    const refW = imgW && imgW > 1 ? imgW : Math.max(x + width, 1000)
    const refH = imgH && imgH > 1 ? imgH : Math.max(y + height, 1000)
    x = x / refW
    y = y / refH
    width = width / refW
    height = height / refH
  }

  return {
    x: clampUnit(x),
    y: clampUnit(y),
    width: clampUnit(width),
    height: clampUnit(height),
  }
}

export interface ProjectSelectedProduct extends MatchedProduct {
  quantity: number
  mapKey: string
  sku: string
}

export const projectDetailSchema = z
  .looseObject({})
  .transform((raw) => {
    const r = raw as Record<string, unknown>
    const rawDetected = Array.isArray(r.detectedObjects)
      ? (r.detectedObjects as Record<string, unknown>[])
      : []

    // Run global dedupe (lowercased name + price) and similarity >= 0.5 ONCE here
    const seenRecKeys = new Set<string>()
    const detectedObjects: DetectedObjectItem[] = rawDetected.map((obj, idx) => {
      const typeStr = firstNonEmptyString(obj.type) || "item"
      const rawRecs = Array.isArray(obj.recommendations)
        ? (obj.recommendations as Record<string, unknown>[])
        : []

      const matchedProducts: MatchedProduct[] = []
      for (const rec of rawRecs) {
        const product = rec.product as Record<string, unknown> | undefined
        if (!product || typeof product !== "object") continue

        const productId = firstNonEmptyString(
          product.id,
          product.productId,
          product.ProductId,
          product.Id
        )
        const name = firstNonEmptyString(product.name, product.Name)
          .trim()
          .toLowerCase()
        const price = toNumber(product.price ?? product.Price, 0)
        const score = toNumber(rec.similarity_Score, 0)
        const dedupeKey = `${name}-${price}`

        if (score >= 0.5 && !seenRecKeys.has(dedupeKey)) {
          seenRecKeys.add(dedupeKey)
          const imgUrl =
            firstNonEmptyString(product.imageUrl, product.image) ||
            DEFAULT_MATCHED_IMAGE
          matchedProducts.push({
            id: productId || dedupeKey,
            name,
            price,
            vendor:
              firstNonEmptyString(product.brand, product.Brand, product.vendor) ||
              "CASA MOOD",
            category: firstNonEmptyString(product.category) || "General",
            material: toStr(product.material),
            dimensions: toStr(product.dimensions),
            description: toStr(product.description),
            imageUrl: imgUrl,
            image: imgUrl,
            similarity: score,
          })
        }
      }

      const boundingBox = parseOptionalBoundingBox(
        obj.boundingBox ?? obj.BoundingBox ?? obj.bbox ?? obj.box ?? obj.bounds,
        toNumber(r.imageWidth ?? r.width, 0) || undefined,
        toNumber(r.imageHeight ?? r.height, 0) || undefined
      )

      return {
        id: firstNonEmptyString(obj.id) || String(idx),
        label: typeStr.charAt(0).toUpperCase() + typeStr.slice(1),
        category: typeStr,
        cropUrl: firstNonEmptyString(obj.crop_Url),
        ...(boundingBox ? { boundingBox } : {}),
        matchedProducts,
      }
    })

    const rawSelected = Array.isArray(r.selectedProducts)
      ? (r.selectedProducts as Record<string, unknown>[])
      : []
    const seenSelKeys = new Set<string>()
    const selectedProducts: ProjectSelectedProduct[] = []

    for (const sp of rawSelected) {
      const product = (
        sp.product && typeof sp.product === "object" ? sp.product : sp
      ) as Record<string, unknown>

      const productId = firstNonEmptyString(
        product.id,
        product.productId,
        product.ProductId,
        product.Id
      )
      const name = firstNonEmptyString(product.name, product.Name)
        .trim()
        .toLowerCase()
      const price = toNumber(product.price ?? product.Price, 0)
      const dedupeKey = `${name}-${price}`

      if (!seenSelKeys.has(dedupeKey)) {
        seenSelKeys.add(dedupeKey)
        const id = productId || dedupeKey
        const mapKey = `${firstNonEmptyString(sp.id, sp.productId) || "item"}-${id}`
        const imgUrl =
          firstNonEmptyString(product.imageUrl, product.image) ||
          DEFAULT_MATCHED_IMAGE
        selectedProducts.push({
          id,
          name,
          price,
          vendor:
            firstNonEmptyString(product.brand, product.Brand, product.vendor) ||
            "CASA MOOD",
          category: firstNonEmptyString(product.category) || "General",
          material: toStr(product.material),
          dimensions: toStr(product.dimensions),
          description: toStr(product.description),
          imageUrl: imgUrl,
          image: imgUrl,
          similarity: 1,
          quantity: Math.max(1, Math.trunc(toNumber(sp.quantity, 1))),
          mapKey,
          sku: `MAT-${id}`,
        })
      }
    }

    return {
      id: firstNonEmptyString(r.id, r.projectId),
      name: firstNonEmptyString(r.name, r.Name) || "Modern Living Room",
      roomType: firstNonEmptyString(r.roomType, r.RoomType),
      imageUrl: firstNonEmptyString(r.imageUrl, r.image),
      detection_Image_Url: firstNonEmptyString(
        r.detection_Image_Url,
        r.imageUrl,
        r.image
      ),
      status: toNumber(r.status, 0),
      customerBudget: toNumber(r.customerBudget ?? r.budget, 0),
      createdAt: toStr(r.createdAt),
      detectedObjects,
      selectedProducts,
    }
  })

export type ProjectDetail = z.infer<typeof projectDetailSchema>

/* =========================== Proposals =========================== */

export const proposalItemSchema = z
  .looseObject({})
  .transform((raw) => {
    const p = raw as Record<string, unknown>
    const pInfo = (
      p.product && typeof p.product === "object"
        ? p.product
        : p.Product && typeof p.Product === "object"
          ? p.Product
          : {}
    ) as Record<string, unknown>

    const itemId = firstNonEmptyString(p.productId, p.ProductId, p.id, p.Id).trim()
    const resolvedPrice =
      toNumber(p.unitPrice ?? p.UnitPrice) ||
      toNumber(p.price ?? p.Price) ||
      toNumber(p.estimatedPrice ?? p.EstimatedPrice) ||
      toNumber(pInfo.price ?? pInfo.Price) ||
      toNumber(p.totalPrice ?? p.TotalPrice) ||
      0

    return {
      id: itemId,
      name:
        firstNonEmptyString(
          p.productName,
          p.ProductName,
          pInfo.name,
          pInfo.Name
        ) || "Unknown Product",
      image: firstNonEmptyString(
        p.imageUrl,
        p.ImageUrl,
        pInfo.imageUrl,
        pInfo.image
      ),
      price: resolvedPrice,
      quantity: Math.max(1, Math.trunc(toNumber(p.quantity ?? p.Quantity, 1))),
      sku: firstNonEmptyString(p.sku, p.Sku, pInfo.sku) || "N/A",
      material: firstNonEmptyString(p.material, p.Material, pInfo.material),
      dimensions: firstNonEmptyString(
        p.dimensions,
        p.Dimensions,
        pInfo.dimensions
      ),
      unit: firstNonEmptyString(p.unit, p.Unit) || "unit",
      vendor:
        firstNonEmptyString(
          p.vendorName,
          p.VendorName,
          p.vendor,
          p.Vendor,
          pInfo.vendor,
          pInfo.brand
        ) || "Vendor",
      matchScore: toNumber(p.matchScore ?? p.MatchScore, 0),
      category: firstNonEmptyString(
        p.category,
        p.Category,
        p.categoryName,
        pInfo.category,
        pInfo.Category
      ),
      matchedName: firstNonEmptyString(p.matchedName, p.MatchedName),
    }
  })

export type ProposalItem = z.infer<typeof proposalItemSchema>

export const proposalSchema = z
  .looseObject({})
  .transform((raw) => {
    const data = raw as Record<string, unknown>
    const subtotal = toNumber(data.subTotal ?? data.SubTotal ?? data.subtotal, 0)
    const vat = toNumber(data.vat ?? data.Vat ?? data.tax, 0)
    const fees = toNumber(
      data.deliveryFee ?? data.DeliveryFee ?? data.delivery,
      500
    )
    const total = toNumber(
      data.totalCost ?? data.TotalCost ?? data.total,
      subtotal + vat + fees
    )
    const budget = toNumber(data.budget ?? data.customerBudget, 0)

    const rawItems = Array.isArray(data.propertyItems)
      ? data.propertyItems
      : Array.isArray(data.items)
        ? data.items
        : Array.isArray(data.selectedProducts)
          ? data.selectedProducts
          : Array.isArray(data.products)
            ? data.products
            : []

    const items = rawItems
      .map((item, idx) => {
        const parsed = proposalItemSchema.parse(item)
        return {
          ...parsed,
          id: parsed.id || `item-${idx}`,
        }
      })
      .sort((a, b) => b.matchScore - a.matchScore)

    return {
      name: firstNonEmptyString(data.name) || "Interior Proposal",
      roomType: firstNonEmptyString(data.roomType) || "Living Room",
      projectId: firstNonEmptyString(data.projectId),
      createdAt: firstNonEmptyString(data.createdAt) || new Date().toISOString(),
      subtotal,
      tax: vat,
      fees,
      total,
      budget,
      items,
    }
  })

export type Proposal = z.infer<typeof proposalSchema>

/* =========================== Request Payload Schemas =========================== */

export const createProposalRequestSchema = z.object({
  projectId: z.string().min(1),
  selectedProducts: z.array(
    z.object({
      productId: z.uuid(),
      quantity: z.number().int().min(1),
    })
  ),
})

export type CreateProposalRequest = z.infer<typeof createProposalRequestSchema>

export const loginRequestSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
})

export const updateProfileRequestSchema = z.object({
  vendorName: z.string(),
  location: z.string(),
  phoneNumber: z.string(),
  bio: z.string(),
  logoImageUrl: z.string(),
})

export const createCategoryRequestSchema = z.object({
  name: z.string().trim().min(1),
})

/* =========================== localStorage Schemas =========================== */

export const storedCatalogProductSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  category: z.string().optional().default(""),
  vendor: z.string().optional().default("Vendor"),
  sku: z.string().optional().default("N/A"),
  material: z.string().optional().default(""),
  dimensions: z.string().optional().default(""),
  unit: z.string().optional().default("unit"),
  price: z.coerce.number().catch(0),
  quantity: z.coerce.number().int().min(1).catch(1),
  image: z.string().optional().default(""),
  matchScore: z.coerce.number().optional().default(0),
  matchedName: z.string().optional().default(""),
})

export type CatalogProduct = z.infer<typeof storedCatalogProductSchema>

export const storedCatalogSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  projectId: z.string().optional(),
  roomType: z.string().optional(),
  style: z.string().optional(),
  budget: z.coerce.number().catch(0),
  createdAt: z.string().catch(() => new Date().toISOString()),
  updatedAt: z.string().optional(),
  products: z.array(storedCatalogProductSchema).catch([]),
})

export type CatalogRecord = z.infer<typeof storedCatalogSchema>

export const storedCatalogsSchema = z.array(storedCatalogSchema)
export const deletedCatalogIdsSchema = z.array(z.string())

export const userRoleSchema = z.enum(["vendor", "designer"])
export type UserRole = z.infer<typeof userRoleSchema>

export const storedUserSchema = z.object({
  fullName: z.string().catch(""),
  email: z.string().catch(""),
  role: z
    .string()
    .transform((v) => v.toLowerCase())
    .pipe(userRoleSchema),
})

export type StoredUser = z.infer<typeof storedUserSchema>
