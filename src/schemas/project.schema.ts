import { z } from "zod"

export const ROOM_TYPES = ["Living Room", "Bedroom", "Office", "Kitchen"] as const
export type RoomType = (typeof ROOM_TYPES)[number]

const ALLOWED_PROJECT_IMAGE_TYPES = new Set(["image/png", "image/jpeg"])
const MAX_PROJECT_IMAGE_SIZE = 10 * 1024 * 1024

export const createProjectSchema = z.object({
  name: z
    .string()
    .optional()
    .default("")
    .transform((v) => v.trim() || "Untitled Project"),
  roomType: z.enum(ROOM_TYPES),
  budget: z.coerce
    .number({ error: "Budget must be a valid number" })
    .min(0, { error: "Budget must be 0 or greater" }),
  image: z
    .instanceof(File, { error: "Please upload an image first." })
    .refine((file) => ALLOWED_PROJECT_IMAGE_TYPES.has(file.type), {
      error: "Supports: JPG, PNG only.",
    })
    .refine((file) => file.size <= MAX_PROJECT_IMAGE_SIZE, {
      error: "Image must be 10MB or smaller.",
    }),
})

export type CreateProjectInput = z.input<typeof createProjectSchema>
export type CreateProjectValues = z.output<typeof createProjectSchema>
