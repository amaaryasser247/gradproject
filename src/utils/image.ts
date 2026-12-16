const UNSPLASH_HOST = "images.unsplash.com"
const MAX_UPLOAD_DIMENSION = 1600
const COMPRESS_THRESHOLD_BYTES = 1024 * 1024

export function optimizeImage(url: string | null | undefined, width: number): string {
  if (!url) return ""
  if (url.startsWith("blob:") || url.startsWith("data:")) return url

  try {
    const parsed = new URL(url)
    if (parsed.hostname !== UNSPLASH_HOST) return url
    parsed.searchParams.set("w", String(width))
    parsed.searchParams.set("q", "70")
    parsed.searchParams.set("auto", "format")
    parsed.searchParams.set("fit", "crop")
    return parsed.toString()
  } catch {
    return url
  }
}

export async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size <= COMPRESS_THRESHOLD_BYTES) {
    return file
  }

  let objectUrl: string | null = null
  try {
    objectUrl = URL.createObjectURL(file)
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("Image decode failed"))
      el.src = objectUrl as string
    })

    const { naturalWidth: width, naturalHeight: height } = img
    if (!width || !height) return file

    const longest = Math.max(width, height)
    const scale = longest > MAX_UPLOAD_DIMENSION ? MAX_UPLOAD_DIMENSION / longest : 1
    const targetW = Math.max(1, Math.round(width * scale))
    const targetH = Math.max(1, Math.round(height * scale))

    const canvas = document.createElement("canvas")
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext("2d")
    if (!ctx) return file

    ctx.drawImage(img, 0, 0, targetW, targetH)

    const outputType = file.type || "image/jpeg"
    const quality = outputType === "image/jpeg" || outputType === "image/webp" ? 0.85 : undefined

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), outputType, quality)
    )
    if (!blob || blob.size >= file.size) return file

    return new File([blob], file.name, {
      type: blob.type || file.type,
      lastModified: file.lastModified,
    })
  } catch {
    return file
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }
}
