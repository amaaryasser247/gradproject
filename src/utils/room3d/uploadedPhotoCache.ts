const memoryCache = new Map<string, string>()
const STORAGE_PREFIX = "casamood_room_photo_"
const MAX_WIDTH = 1024
const JPEG_QUALITY = 0.82

function fileToCompactDataUrl(file: File): Promise<string | null> {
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
 * Caches a compact JPEG data URL of the designer's uploaded room image keyed by
 * projectId. Because data URLs are same-origin, the Three.js 3D Room Viewer can
 * always render the user's exact uploaded photo in production (HTTPS / Vercel)
 * even if the backend's static image host lacks CORS headers.
 */
export async function cacheProjectPhoto(
  projectId: string,
  file: File
): Promise<void> {
  if (!projectId) return
  const dataUrl = await fileToCompactDataUrl(file)
  if (!dataUrl) return

  memoryCache.set(projectId, dataUrl)
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${projectId}`, dataUrl)
  } catch {
    // sessionStorage quota exceeded or unavailable; memoryCache still works
  }
}

export function getCachedProjectPhoto(
  projectId: string | undefined
): string | undefined {
  if (!projectId) return undefined
  const mem = memoryCache.get(projectId)
  if (mem) return mem

  try {
    const stored = sessionStorage.getItem(`${STORAGE_PREFIX}${projectId}`)
    if (stored) {
      memoryCache.set(projectId, stored)
      return stored
    }
  } catch {
    // ignore storage errors
  }

  return undefined
}
