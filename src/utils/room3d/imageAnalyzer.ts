import * as THREE from "three"

export interface AnalyzedRoomImage {
  texture: THREE.CanvasTexture
  depthData: Float32Array
  depthWidth: number
  depthHeight: number
  wallColor: number
  floorColor: number
  ambientColor: number
  aspect: number
}

function rgbToHex(r: number, g: number, b: number): number {
  const cr = Math.max(0, Math.min(255, Math.round(r)))
  const cg = Math.max(0, Math.min(255, Math.round(g)))
  const cb = Math.max(0, Math.min(255, Math.round(b)))
  return (cr << 16) | (cg << 8) | cb
}

function averageRegionColor(
  data: Uint8ClampedArray,
  width: number,
  yStart: number,
  yEnd: number,
  xStart = 0,
  xEnd = width
): { r: number; g: number; b: number } {
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let count = 0

  for (let y = yStart; y < yEnd; y += 2) {
    for (let x = xStart; x < xEnd; x += 2) {
      const idx = (y * width + x) * 4
      const r = data[idx] ?? 200
      const g = data[idx + 1] ?? 195
      const b = data[idx + 2] ?? 190
      rSum += r
      gSum += g
      bSum += b
      count++
    }
  }

  if (count === 0) return { r: 240, g: 235, b: 228 }
  return {
    r: rSum / count,
    g: gSum / count,
    b: bSum / count,
  }
}

/**
 * Loads the user's uploaded room image on an offscreen canvas, extracts
 * dominant wall/floor/ambient tones, and generates a smooth synthetic depth
 * map (combining interior perspective cues + luminance relief) so the photo
 * pops into 3D parallax depth inside the Three.js room.
 */
export async function analyzeUploadedRoomImage(
  imageUrl: string
): Promise<AnalyzedRoomImage | null> {
  if (!imageUrl) return null

  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 800
        const naturalH = img.naturalHeight || 600
        const aspect = naturalW / naturalH

        // High-res texture canvas for crisp display on the 3D room backdrop
        const texCanvas = document.createElement("canvas")
        const maxTexW = 1024
        const texW = Math.min(maxTexW, naturalW)
        const texH = Math.max(1, Math.round(texW / aspect))
        texCanvas.width = texW
        texCanvas.height = texH
        const texCtx = texCanvas.getContext("2d")
        if (!texCtx) {
          resolve(null)
          return
        }
        texCtx.drawImage(img, 0, 0, texW, texH)

        const texture = new THREE.CanvasTexture(texCanvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 4

        // Smaller analysis canvas for fast color extraction & smooth depth map
        const depthWidth = 65
        const depthHeight = 45
        const sampleCanvas = document.createElement("canvas")
        sampleCanvas.width = depthWidth
        sampleCanvas.height = depthHeight
        const sampleCtx = sampleCanvas.getContext("2d")
        if (!sampleCtx) {
          texture.dispose()
          resolve(null)
          return
        }
        sampleCtx.drawImage(img, 0, 0, depthWidth, depthHeight)
        const pixels = sampleCtx.getImageData(0, 0, depthWidth, depthHeight).data

        // Extract dominant wall tone (upper 35%), floor tone (bottom 25%), and mid ambient
        const wallRgb = averageRegionColor(
          pixels,
          depthWidth,
          Math.floor(depthHeight * 0.08),
          Math.floor(depthHeight * 0.4)
        )
        const floorRgb = averageRegionColor(
          pixels,
          depthWidth,
          Math.floor(depthHeight * 0.72),
          Math.floor(depthHeight * 0.96)
        )
        const midRgb = averageRegionColor(
          pixels,
          depthWidth,
          Math.floor(depthHeight * 0.35),
          Math.floor(depthHeight * 0.7)
        )

        // Blend wall slightly toward warm neutral so lighting stays natural
        const wallColor = rgbToHex(
          wallRgb.r * 0.8 + 48,
          wallRgb.g * 0.8 + 46,
          wallRgb.b * 0.8 + 44
        )
        const floorColor = rgbToHex(floorRgb.r, floorRgb.g, floorRgb.b)
        const ambientColor = rgbToHex(
          Math.min(255, midRgb.r * 0.4 + 165),
          Math.min(255, midRgb.g * 0.4 + 160),
          Math.min(255, midRgb.b * 0.4 + 155)
        )

        // Synthetic 2.5D depth field:
        // - Edges (left/right side walls & lower foreground) project forward
        // - Center back wall recedes gently
        // - Subtle luminance micro-relief gives furniture silhouettes in the photo 3D depth
        const rawDepth = new Float32Array(depthWidth * depthHeight)
        for (let y = 0; y < depthHeight; y++) {
          const ny = y / (depthHeight - 1) // 0 = top, 1 = bottom
          for (let x = 0; x < depthWidth; x++) {
            const nx = (x / (depthWidth - 1)) * 2 - 1 // -1..1
            const idx = (y * depthWidth + x) * 4
            const r = (pixels[idx] ?? 128) / 255
            const g = (pixels[idx + 1] ?? 128) / 255
            const b = (pixels[idx + 2] ?? 128) / 255
            const luma = 0.299 * r + 0.587 * g + 0.114 * b

            // Concave room-perspective curvature + foreground floor lift + subtle contrast relief
            const sideCurve = nx * nx * 0.42
            const floorLift = Math.max(0, ny - 0.55) * 0.65
            const ceilingSlope = Math.max(0, 0.22 - ny) * 0.35
            const relief = (0.5 - luma) * 0.24

            rawDepth[y * depthWidth + x] =
              sideCurve + floorLift + ceilingSlope + relief
          }
        }

        // 3x3 box blur pass to keep the 3D surface silky smooth without jagged spikes
        const depthData = new Float32Array(depthWidth * depthHeight)
        for (let y = 0; y < depthHeight; y++) {
          for (let x = 0; x < depthWidth; x++) {
            let sum = 0
            let cnt = 0
            for (let dy = -1; dy <= 1; dy++) {
              const yy = y + dy
              if (yy < 0 || yy >= depthHeight) continue
              for (let dx = -1; dx <= 1; dx++) {
                const xx = x + dx
                if (xx < 0 || xx >= depthWidth) continue
                sum += rawDepth[yy * depthWidth + xx] ?? 0
                cnt++
              }
            }
            depthData[y * depthWidth + x] = cnt > 0 ? sum / cnt : 0
          }
        }

        resolve({
          texture,
          depthData,
          depthWidth,
          depthHeight,
          wallColor,
          floorColor,
          ambientColor,
          aspect,
        })
      } catch {
        // Canvas tainted by CORS or decode issue -> gracefully fall back
        resolve(null)
      }
    }

    img.onerror = () => resolve(null)
    img.src = imageUrl
  })
}
