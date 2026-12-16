import { z } from "zod"

const MAX_LOGO_SIZE = 5 * 1024 * 1024

export const loginSchema = z.object({
  email: z.email({ error: "Please enter a valid email address." }),
  password: z.string().min(1, { error: "Please enter your password." }),
})

export type LoginInput = z.input<typeof loginSchema>
export type LoginValues = z.output<typeof loginSchema>

const passwordField = z
  .string()
  .min(6, { error: "Password must be at least 6 characters" })
  .refine(
    (v) =>
      /[A-Z]/.test(v) &&
      /[a-z]/.test(v) &&
      /[0-9]/.test(v) &&
      /[^A-Za-z0-9]/.test(v),
    {
      error:
        "Password must include an uppercase letter, a lowercase letter, a number and a symbol (e.g. Casa@2026)",
    }
  )

const baseRegisterFields = {
  fullName: z
    .string()
    .trim()
    .min(2, { error: "Full name must be at least 2 characters" }),
  email: z.email({ error: "Please enter a valid email address" }),
  password: passwordField,
  confirmPassword: z
    .string()
    .min(1, { error: "Please confirm your password" }),
  agreed: z.literal(true, {
    error: "Please agree to the Terms of Service and Privacy Policy to continue.",
  }),
}

const designerRegisterSchema = z.object({
  ...baseRegisterFields,
  role: z.literal("designer"),
  phone: z.string().optional().default(""),
})

const optionalHttpsUrl = z
  .string()
  .optional()
  .default("")
  .transform((v) => v.trim())
  .refine(
    (v) => v === "" || (/^https:\/\//i.test(v) && z.url().safeParse(v).success),
    { error: "Please enter a valid https URL (e.g. https://wa.me/20100000000)" }
  )

const vendorLogoSchema = z
  .instanceof(File, { error: "Logo Image is required for Vendors" })
  .refine((file) => file.type.startsWith("image/"), {
    error: "Logo must be an image file",
  })
  .refine((file) => file.size <= MAX_LOGO_SIZE, {
    error: "Logo image must be 5MB or smaller",
  })

const vendorRegisterSchema = z.object({
  ...baseRegisterFields,
  role: z.literal("vendor"),
  phone: z.string().trim().min(1, { error: "Phone number is required" }),
  companyName: z.string().optional().default(""),
  whatsAppLink: optionalHttpsUrl,
  location: z.string().optional().default(""),
  bio: z.string().optional().default(""),
  logo: vendorLogoSchema,
})

export const registerSchema = z
  .discriminatedUnion("role", [designerRegisterSchema, vendorRegisterSchema])
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match",
    path: ["confirmPassword"],
  })

export type RegisterInput = z.input<typeof registerSchema>
export type RegisterValues = z.output<typeof registerSchema>

export function buildRegisterFormData(values: RegisterValues): FormData {
  const formData = new FormData()
  formData.append("FullName", values.fullName)
  formData.append("Email", values.email)
  formData.append("Password", values.password)
  formData.append("ConfirmPassword", values.confirmPassword)

  if (values.role === "vendor") {
    formData.append("Role", "Vendor")
    formData.append("Phone", values.phone)
    if (values.companyName) formData.append("CompanyName", values.companyName)
    if (values.whatsAppLink) formData.append("WhatsAppLink", values.whatsAppLink)
    if (values.location) formData.append("Location", values.location)
    if (values.bio) formData.append("Bio", values.bio)
    formData.append("LogoImage", values.logo)
  } else {
    formData.append("Role", "Designer")
    formData.append("Phone", values.phone.trim() || "0000000000")
    // Dummy values for fields required by the API but not present in the Designer form
    formData.append("CompanyName", "Designer Studio")
    formData.append("WhatsAppLink", "https://wa.me/201000000000")
    formData.append("Location", "Cairo, Egypt")
    formData.append("Bio", "Professional Interior Designer")
  }

  return formData
}
