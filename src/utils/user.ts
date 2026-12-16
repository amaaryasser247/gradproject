export function getInitials(name: string | null | undefined, fallback = "U"): string {
  const cleaned = (name ?? "").trim()
  if (!cleaned) return fallback
  const parts = cleaned.split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? ""
  const second = parts.length > 1 ? parts[parts.length - 1]?.[0] ?? "" : parts[0]?.[1] ?? ""
  const initials = `${first}${second}`.toUpperCase()
  return initials || fallback
}

export function getFirstName(name: string | null | undefined, fallback = "there"): string {
  const cleaned = (name ?? "").trim()
  if (!cleaned) return fallback
  return cleaned.split(/\s+/)[0] || fallback
}
