export interface PhotoRoomPalette {
  wallColor: number
  accentWallColor: number
  floorColor: number
  upholsteryColor: number
  pillowAccentColor: number
  rugColor: number
  isWarmMood: boolean
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)))
}

function rgbToHex(r: number, g: number, b: number): number {
  return (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b)
}

function blendRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): { r: number; g: number; b: number } {
  return {
    r: a.r * (1 - t) + b.r * t,
    g: a.g * (1 - t) + b.g * t,
    b: a.b * (1 - t) + b.b * t,
  }
}

function sampleRegionRgb(
  data: Uint8ClampedArray,
  width: number,
  yStart: number,
  yEnd: number,
  xStart: number,
  xEnd: number
): { r: number; g: number; b: number } {
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let count = 0

  for (let y = yStart; y < yEnd; y++) {
    for (let x = xStart; x < xEnd; x++) {
      const idx = (y * width + x) * 4
      rSum += data[idx] ?? 185
      gSum += data[idx + 1] ?? 172
      bSum += data[idx + 2] ?? 158
      count++
    }
  }

  if (count === 0) return { r: 210, g: 198, b: 184 }
  return { r: rSum / count, g: gSum / count, b: bSum / count }
}

/**
 * Extracts rich, faithful architectural tones from the uploaded room photo
 * without washing them out to flat white.
 */
export async function extractPhotoRoomPalette(
  imageUrl: string
): Promise<PhotoRoomPalette | null> {
  if (!imageUrl) return null

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      try {
        const w = 64
        const h = 48
        const canvas = document.createElement("canvas")
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        const pixels = ctx.getImageData(0, 0, w, h).data

        const wallRaw = sampleRegionRgb(pixels, w, 6, 20, 4, 60)
        const accentRaw = sampleRegionRgb(pixels, w, 12, 26, 18, 46)
        const upholsteryRaw = sampleRegionRgb(pixels, w, 24, 38, 18, 46)
        const floorRaw = sampleRegionRgb(pixels, w, 37, 46, 4, 60)

        // Keep true wall warmth and richness (only a gentle lift if very dark)
        const wallLuma =
          0.299 * wallRaw.r + 0.587 * wallRaw.g + 0.114 * wallRaw.b
        const lift = wallLuma < 110 ? 0.24 : 0.1
        const wall = blendRgb(wallRaw, { r: 224, g: 213, b: 199 }, lift)
        const accent = blendRgb(accentRaw, { r: 175, g: 158, b: 140 }, 0.15)
        const upholstery = blendRgb(upholsteryRaw, { r: 228, g: 219, b: 207 }, 0.2)
        const rug = blendRgb(floorRaw, { r: 212, g: 201, b: 188 }, 0.35)

        // Derive a deep contrasting accent for throw pillows & runner
        const pillowAccent = {
          r: Math.max(48, accent.r * 0.48),
          g: Math.max(40, accent.g * 0.44),
          b: Math.max(35, accent.b * 0.4),
        }

        const isWarmMood = wallRaw.r >= wallRaw.b - 6

        resolve({
          wallColor: rgbToHex(wall.r, wall.g, wall.b),
          accentWallColor: rgbToHex(accent.r, accent.g, accent.b),
          floorColor: rgbToHex(floorRaw.r, floorRaw.g, floorRaw.b),
          upholsteryColor: rgbToHex(upholstery.r, upholstery.g, upholstery.b),
          pillowAccentColor: rgbToHex(
            pillowAccent.r,
            pillowAccent.g,
            pillowAccent.b
          ),
          rugColor: rgbToHex(rug.r, rug.g, rug.b),
          isWarmMood,
        })
      } catch {
        resolve(null)
      }
    }

    img.onerror = () => resolve(null)
    img.src = imageUrl
  })
}
