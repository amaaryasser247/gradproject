export interface PhotoRoomPalette {
  wallColor: number
  accentWallColor: number
  floorColor: number
  upholsteryColor: number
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
      rSum += data[idx] ?? 200
      gSum += data[idx + 1] ?? 192
      bSum += data[idx + 2] ?? 182
      count++
    }
  }

  if (count === 0) return { r: 230, g: 222, b: 210 }
  return { r: rSum / count, g: gSum / count, b: bSum / count }
}

/**
 * Extracts an architectural color & lighting palette from the user's uploaded
 * room photo so the Blender-style 3D room automatically inherits the real wall,
 * accent, floor, rug, and upholstery tones of their uploaded design.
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

        const wallRaw = sampleRegionRgb(pixels, w, 4, 20, 4, 60)
        const accentRaw = sampleRegionRgb(pixels, w, 12, 28, 16, 48)
        const upholsteryRaw = sampleRegionRgb(pixels, w, 24, 38, 16, 48)
        const floorRaw = sampleRegionRgb(pixels, w, 36, 46, 4, 60)

        // Lift slightly toward clean architectural plaster so shadows remain crisp
        const wall = blendRgb(wallRaw, { r: 238, g: 231, b: 222 }, 0.35)
        const accent = blendRgb(accentRaw, { r: 196, g: 178, b: 158 }, 0.25)
        const upholstery = blendRgb(upholsteryRaw, { r: 232, g: 225, b: 215 }, 0.3)
        const rug = blendRgb(floorRaw, { r: 225, g: 218, b: 208 }, 0.45)

        const isWarmMood = wallRaw.r >= wallRaw.b - 6

        resolve({
          wallColor: rgbToHex(wall.r, wall.g, wall.b),
          accentWallColor: rgbToHex(accent.r, accent.g, accent.b),
          floorColor: rgbToHex(floorRaw.r, floorRaw.g, floorRaw.b),
          upholsteryColor: rgbToHex(upholstery.r, upholstery.g, upholstery.b),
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
