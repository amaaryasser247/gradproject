import { z } from "zod"

export const categoryModalSchema = z.object({
  name: z.string().trim().min(1, { error: "Category name is required" }),
})

export type CategoryModalInput = z.input<typeof categoryModalSchema>
export type CategoryModalValues = z.output<typeof categoryModalSchema>

export const vendorProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, { error: "Full name must be at least 2 characters" }),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || z.email().safeParse(v).success, {
      error: "Please enter a valid email address",
    })
    .optional()
    .default(""),
  phone: z.string().trim().optional().default(""),
  location: z.string().trim().optional().default(""),
  bio: z.string().trim().optional().default(""),
})

export type VendorProfileInput = z.input<typeof vendorProfileSchema>
export type VendorProfileValues = z.output<typeof vendorProfileSchema>

export const catalogQuantitySchema = z.coerce.number().int().min(1)
export const catalogBudgetSchema = z.coerce.number().min(0)
export const catalogEmailSchema = z.email({
  error: "Enter a valid email address before sending.",
})
