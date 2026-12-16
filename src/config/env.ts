import { z } from "zod"

const envSchema = z.object({
  VITE_API_URL: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : "/api")),
})

const parsed = envSchema.safeParse(import.meta.env)

if (!parsed.success && import.meta.env.DEV) {
  console.warn("[env] Invalid environment variables:\n", z.prettifyError(parsed.error))
}

export const env = parsed.success ? parsed.data : { VITE_API_URL: "/api" }
