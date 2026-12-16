import { z } from "zod"
import type { UserRole } from "@/schemas/api"

const ASPNET_ROLE_CLAIM =
  "http://schemas.microsoft.com/ws/2008/06/identity/claims/role"
const ASPNET_NAME_CLAIM =
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"
const ASPNET_EMAIL_CLAIM =
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"

const jwtPayloadSchema = z.looseObject({
  role: z.union([z.string(), z.array(z.string())]).optional(),
  Role: z.union([z.string(), z.array(z.string())]).optional(),
  roles: z.union([z.string(), z.array(z.string())]).optional(),
  name: z.string().optional(),
  fullName: z.string().optional(),
  FullName: z.string().optional(),
  unique_name: z.string().optional(),
  given_name: z.string().optional(),
  email: z.string().optional(),
  exp: z.coerce.number().optional(),
  [ASPNET_ROLE_CLAIM]: z.union([z.string(), z.array(z.string())]).optional(),
  [ASPNET_NAME_CLAIM]: z.string().optional(),
  [ASPNET_EMAIL_CLAIM]: z.string().optional(),
})

export interface DecodedJwtClaims {
  fullName: string | null
  email: string | null
  role: UserRole | null
  exp: number | null
}

function base64UrlToUtf8(segment: string): string {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/")
  const padLen = (4 - (normalized.length % 4)) % 4
  const padded = normalized + "=".repeat(padLen)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder("utf-8").decode(bytes)
}

export function normalizeUserRole(
  raw: string | string[] | null | undefined
): UserRole | null {
  const candidate = Array.isArray(raw) ? raw[0] : raw
  if (!candidate) return null
  const lower = candidate.trim().toLowerCase()
  if (lower.includes("vendor")) return "vendor"
  if (lower.includes("designer") || lower === "user" || lower === "customer") {
    return "designer"
  }
  return null
}

export function decodeJwt(token: string | null | undefined): DecodedJwtClaims | null {
  if (!token) return null
  try {
    const parts = token.split(".")
    const payloadSegment = parts[1]
    if (!payloadSegment) return null

    const json = base64UrlToUtf8(payloadSegment)
    const parsed = jwtPayloadSchema.safeParse(JSON.parse(json))
    if (!parsed.success) return null

    const claims = parsed.data
    const role = normalizeUserRole(
      claims.role ?? claims.Role ?? claims.roles ?? claims[ASPNET_ROLE_CLAIM]
    )
    const fullName =
      claims.fullName ??
      claims.FullName ??
      claims.name ??
      claims[ASPNET_NAME_CLAIM] ??
      claims.unique_name ??
      claims.given_name ??
      null
    const email = claims.email ?? claims[ASPNET_EMAIL_CLAIM] ?? null
    const exp =
      typeof claims.exp === "number" && Number.isFinite(claims.exp)
        ? claims.exp
        : null

    return { fullName, email, role, exp }
  } catch {
    return null
  }
}

export function isTokenExpired(token: string | null | undefined): boolean {
  const decoded = decodeJwt(token)
  if (!decoded || decoded.exp === null) return false
  return decoded.exp * 1000 <= Date.now()
}

export function getTokenRemainingMs(token: string | null | undefined): number | null {
  const decoded = decodeJwt(token)
  if (!decoded || decoded.exp === null) return null
  return decoded.exp * 1000 - Date.now()
}
