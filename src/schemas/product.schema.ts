import { z } from "zod"

export const PRODUCT_CATEGORIES = ["Seating", "Tables", "Lighting", "Decor"] as const
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]

export const CATEGORY_IDS: Record<ProductCategory, number> = {
  Seating: 1,
  Tables: 2,
  Lighting: 3,
  Decor: 4,
}

export function getCategoryId(category: string): number {
  if (category in CATEGORY_IDS) {
    return CATEGORY_IDS[category as ProductCategory]
  }
  return 1
}

const ALLOWED_PRODUCT_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
])
const MAX_PRODUCT_IMAGE_SIZE = 5 * 1024 * 1024

const productImageFileSchema = z
  .instanceof(File, { error: "Please select a product image." })
  .refine((file) => ALLOWED_PRODUCT_IMAGE_TYPES.has(file.type), {
    error: "Image must be JPEG, PNG, or WebP.",
  })
  .refine((file) => file.size <= MAX_PRODUCT_IMAGE_SIZE, {
    error: "Image must be 5MB or smaller.",
  })

const optionalNonNegativeNumber = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? undefined : val),
  z.coerce
    .number({ error: "Must be a valid number" })
    .min(0, { error: "Must be 0 or greater" })
    .optional()
)

export const addProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Product name must be at least 2 characters" }),
  category: z.enum(PRODUCT_CATEGORIES),
  price: z.coerce
    .number({ error: "Price must be a valid number" })
    .min(0, { error: "Price must be 0 or greater" }),
  material: z.string().optional().default(""),
  length: optionalNonNegativeNumber,
  width: optionalNonNegativeNumber,
  height: optionalNonNegativeNumber,
  stock: z.coerce
    .number({ error: "Stock must be a valid number" })
    .int({ error: "Stock must be a whole number" })
    .min(0, { error: "Stock must be 0 or greater" }),
  description: z.string().optional().default(""),
  image: productImageFileSchema,
})

export type AddProductInput = z.input<typeof addProductSchema>
export type AddProductValues = z.output<typeof addProductSchema>

export const editProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: "Product name must be at least 2 characters" }),
  price: z.coerce
    .number({ error: "Price must be a valid number" })
    .min(0, { error: "Price must be 0 or greater" }),
  category: z.string().trim().min(1, { error: "Category is required" }),
  size: z.string().optional().default(""),
  stock: z.coerce
    .number({ error: "Stock must be a valid number" })
    .int({ error: "Stock must be a whole number" })
    .min(0, { error: "Stock must be 0 or greater" }),
  image: productImageFileSchema.optional(),
})

export type EditProductInput = z.input<typeof editProductSchema>
export type EditProductValues = z.output<typeof editProductSchema>
