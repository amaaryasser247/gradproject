const memoryCache = new Map<string, string>()
const preparedByFile = new WeakMap<File, string>()
const STORAGE_PREFIX = "casamood_room_photo_"
const LRU_INDEX_KEY = "casamood_room_photo_lru"
const MAX_PERSISTED_PHOTOS = 5
const MAX_WIDTH = 1024
const JPEG_QUALITY = 0.82

export function fileToCompactDataUrl(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 800
        const naturalH = img.naturalHeight || 600
        const scale = naturalW > MAX_WIDTH ? MAX_WIDTH / naturalW : 1
        const w = Math.max(1, Math.round(naturalW * scale))
        const h = Math.max(1, Math.round(naturalH * scale))

        const canvas = document.createElement("canvas")
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY))
      } catch {
        resolve(null)
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(null)
    }

    img.src = objectUrl
  })
}

/**
 * Persists an already-encoded compact JPEG data URL for a projectId.
 */
export function cacheProjectPhotoDataUrl(
  projectId: string,
  dataUrl: string
): void {
  if (!projectId || !dataUrl) return

  memoryCache.set(projectId, dataUrl)
  const key = `${STORAGE_PREFIX}${projectId}`
  try {
    sessionStorage.setItem(key, dataUrl)
  } catch {
    // sessionStorage quota exceeded or unavailable; memoryCache still works
  }

  // Also persist in localStorage (LRU of last 5 photos) so refresh / reopening keeps CORS-free image
  try {
    const rawIdx = localStorage.getItem(LRU_INDEX_KEY)
    const parsed: unknown = rawIdx ? JSON.parse(rawIdx) : []
    const ids = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string" && x !== projectId)
      : []
    ids.unshift(projectId)
    while (ids.length > MAX_PERSISTED_PHOTOS) {
      const evicted = ids.pop()
      if (evicted) localStorage.removeItem(`${STORAGE_PREFIX}${evicted}`)
    }
    localStorage.setItem(key, dataUrl)
    localStorage.setItem(LRU_INDEX_KEY, JSON.stringify(ids))
  } catch {
    // ignore localStorage quota errors
  }
}

export function getPreparedProjectPhoto(file: File): string | undefined {
  return preparedByFile.get(file)
}

export async function prepareProjectPhoto(file: File): Promise<string | null> {
  const existing = preparedByFile.get(file)
  if (existing) return existing
  const dataUrl = await fileToCompactDataUrl(file)
  if (dataUrl) preparedByFile.set(file, dataUrl)
  return dataUrl
}

/**
 * Caches a compact JPEG data URL of the designer's uploaded room image keyed by
 * projectId. Because data URLs are same-origin, the Three.js 3D Room Viewer can
 * always render the user's exact uploaded photo in production (HTTPS / Vercel)
 * even if the backend's static image host lacks CORS headers.
 */
export async function cacheProjectPhoto(
  projectId: string,
  file: File
): Promise<string | null> {
  if (!projectId) return null
  const dataUrl = preparedByFile.get(file) ?? (await fileToCompactDataUrl(file))
  if (!dataUrl) return null
  cacheProjectPhotoDataUrl(projectId, dataUrl)
  return dataUrl
}

export function getCachedProjectPhoto(
  projectId: string | undefined
): string | undefined {
  if (!projectId) return undefined
  const mem = memoryCache.get(projectId)
  if (mem) return mem

  const key = `${STORAGE_PREFIX}${projectId}`
  try {
    const stored = sessionStorage.getItem(key) ?? localStorage.getItem(key)
    if (stored) {
      memoryCache.set(projectId, stored)
      return stored
    }
  } catch {
    // ignore storage errors
  }

  return undefined
}
