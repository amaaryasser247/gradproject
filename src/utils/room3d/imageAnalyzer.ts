import * as THREE from "three"
import type { SceneFurnitureSpec } from "./roomLayout"

export interface AnalyzedRoomImage {
  texture: THREE.CanvasTexture
  reliefData: Float32Array
  gridWidth: number
  gridHeight: number
  wallColor: number
  floorColor: number
  ambientColor: number
  aspect: number
}

const PHOTO_FOV_DEG = 48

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
  yEnd: number
): { r: number; g: number; b: number } {
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let count = 0

  for (let y = yStart; y < yEnd; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const idx = (y * width + x) * 4
      rSum += data[idx] ?? 200
      gSum += data[idx + 1] ?? 195
      bSum += data[idx + 2] ?? 190
      count++
    }
  }

  if (count === 0) return { r: 240, g: 235, b: 228 }
  return { r: rSum / count, g: gSum / count, b: bSum / count }
}

function boxBlur(
  src: Float32Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const dst = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let cnt = 0
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= height) continue
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx
          if (xx < 0 || xx >= width) continue
          sum += src[yy * width + xx] ?? 0
          cnt++
        }
      }
      dst[y * width + x] = cnt > 0 ? sum / cnt : 0
    }
  }
  return dst
}

function smoothMin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

/**
 * Loads the user's uploaded room image on an offscreen canvas, creates a crisp
 * high-res sRGB texture, extracts dominant room colors, and computes a smooth
 * edge-aware relief map used to unproject the photo into a real 3D room shell.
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
        const naturalW = img.naturalWidth || 1280
        const naturalH = img.naturalHeight || 720
        const aspect = naturalW / naturalH

        // High-res texture canvas for photorealistic 3D room projection
        const texCanvas = document.createElement("canvas")
        const maxTexW = 1920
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
        texture.anisotropy = 8
        texture.minFilter = THREE.LinearMipmapLinearFilter
        texture.magFilter = THREE.LinearFilter

        // High-resolution 3D mesh grid (121 x 85 vertices)
        const gridWidth = 121
        const gridHeight = 85
        const sampleCanvas = document.createElement("canvas")
        sampleCanvas.width = gridWidth
        sampleCanvas.height = gridHeight
        const sampleCtx = sampleCanvas.getContext("2d")
        if (!sampleCtx) {
          texture.dispose()
          resolve(null)
          return
        }
        sampleCtx.drawImage(img, 0, 0, gridWidth, gridHeight)
        const pixels = sampleCtx.getImageData(0, 0, gridWidth, gridHeight).data

        const wallRgb = averageRegionColor(
          pixels,
          gridWidth,
          Math.floor(gridHeight * 0.08),
          Math.floor(gridHeight * 0.4)
        )
        const floorRgb = averageRegionColor(
          pixels,
          gridWidth,
          Math.floor(gridHeight * 0.72),
          Math.floor(gridHeight * 0.96)
        )
        const midRgb = averageRegionColor(
          pixels,
          gridWidth,
          Math.floor(gridHeight * 0.35),
          Math.floor(gridHeight * 0.7)
        )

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

        // Compute luminance + foreground object relief
        const luma = new Float32Array(gridWidth * gridHeight)
        for (let i = 0; i < gridWidth * gridHeight; i++) {
          const p = i * 4
          luma[i] =
            (0.299 * (pixels[p] ?? 128) +
              0.587 * (pixels[p + 1] ?? 128) +
              0.114 * (pixels[p + 2] ?? 128)) /
            255
        }

        const rawRelief = new Float32Array(gridWidth * gridHeight)
        for (let y = 0; y < gridHeight; y++) {
          const ny = y / (gridHeight - 1) // 0 = ceiling, 1 = floor
          // Foreground furniture band typically sits in the lower-middle 40%..88% of interior photos
          const furnitureBand =
            ny > 0.38 && ny < 0.92
              ? Math.sin(((ny - 0.38) / 0.54) * Math.PI)
              : 0

          for (let x = 0; x < gridWidth; x++) {
            const idx = y * gridWidth + x
            const c = luma[idx] ?? 0.5
            const l = luma[y * gridWidth + Math.max(0, x - 1)] ?? c
            const r = luma[y * gridWidth + Math.min(gridWidth - 1, x + 1)] ?? c
            const u = luma[Math.max(0, y - 1) * gridWidth + x] ?? c
            const d = luma[Math.min(gridHeight - 1, y + 1) * gridWidth + x] ?? c
            const edge = Math.min(1, Math.hypot(r - l, d - u) * 2.5)

            // Combine warm-lit furniture prominence + subtle contrast relief
            rawRelief[idx] = furnitureBand * (0.32 + edge * 0.28) + (0.5 - c) * 0.12
          }
        }

        // Two blur passes produce silky-smooth 3D geometry without jagged spikes
        const pass1 = boxBlur(rawRelief, gridWidth, gridHeight, 2)
        const reliefData = boxBlur(pass1, gridWidth, gridHeight, 2)

        resolve({
          texture,
          reliefData,
          gridWidth,
          gridHeight,
          wallColor,
          floorColor,
          ambientColor,
          aspect,
        })
      } catch {
        resolve(null)
      }
    }

    img.onerror = () => resolve(null)
    img.src = imageUrl
  })
}

function populateFrustumPositions(
  geo: THREE.BufferGeometry,
  analyzed: AnalyzedRoomImage,
  depthStrength: number
): void {
  const { gridWidth, gridHeight, reliefData, aspect } = analyzed
  const clampedAspect = Math.max(1.15, Math.min(2.2, aspect))
  const tanHalfY = Math.tan(THREE.MathUtils.degToRad(PHOTO_FOV_DEG * 0.5))
  const tanHalfX = tanHalfY * clampedAspect

  // Virtual interior room shell dimensions (in meters) around the camera at (0,0,0)
  const backZ = 4.4
  const halfW = 2.75 * (clampedAspect / 1.65)
  const floorY = 1.42
  const ceilY = 1.58
  const cornerSmooth = 0.42

  const posAttr = geo.attributes.position as THREE.BufferAttribute
  for (let y = 0; y < gridHeight; y++) {
    const v = y / (gridHeight - 1) // 0 = top, 1 = bottom
    const ndcY = 1 - v * 2 // +1 (top) .. -1 (bottom)
    for (let x = 0; x < gridWidth; x++) {
      const u = x / (gridWidth - 1) // 0 = left, 1 = right
      const ndcX = u * 2 - 1 // -1 (left) .. +1 (right)

      const rx = ndcX * tanHalfX
      const ry = ndcY * tanHalfY
      const rz = -1

      // Intersect camera ray with 5-sided interior room box (back, left, right, floor, ceiling)
      const tSide = Math.abs(rx) > 0.001 ? halfW / Math.abs(rx) : 20
      const tFloor = ry < -0.001 ? floorY / -ry : 20
      const tCeil = ry > 0.001 ? ceilY / ry : 20

      let t = smoothMin(backZ, tSide, cornerSmooth)
      t = smoothMin(t, tFloor, cornerSmooth)
      t = smoothMin(t, tCeil, cornerSmooth)

      // Pull foreground furniture forward along its camera ray for true 3D volume
      const idx = y * gridWidth + x
      const relief = reliefData[idx] ?? 0
      const displacedT = Math.max(1.05, t - relief * 0.65 * depthStrength)

      posAttr.setXYZ(idx, rx * displacedT, ry * displacedT, rz * displacedT)
    }
  }

  posAttr.needsUpdate = true
  geo.computeBoundingSphere()
}

/**
 * Builds an immersive 3D camera-frustum room mesh from the user's exact photo.
 * From the initial eye-level viewpoint at (0,0,0), every pixel aligns 1:1 with
 * the uploaded image; as the user drags or zooms, the walls, floor, ceiling,
 * and furniture separate in genuine 3D interior perspective.
 */
export function buildImmersivePhotoRoomMesh(
  analyzed: AnalyzedRoomImage,
  depthStrength = 1
): THREE.Mesh {
  const segX = analyzed.gridWidth - 1
  const segY = analyzed.gridHeight - 1
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY)
  populateFrustumPositions(geo, analyzed, depthStrength)

  const mat = new THREE.MeshBasicMaterial({
    map: analyzed.texture,
    side: THREE.FrontSide,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = "immersive-photo-room"
  return mesh
}

export function updatePhotoRoomDepth(
  mesh: THREE.Mesh,
  analyzed: AnalyzedRoomImage,
  depthStrength: number
): void {
  populateFrustumPositions(mesh.geometry, analyzed, depthStrength)
}

/**
 * Places subtle interactive 3D product pins inside the photo room so users can
 * hover or click detected items right on top of their 3D room.
 */
export function buildPhotoHotspotPins(
  items: SceneFurnitureSpec[],
  roomType: string | undefined
): THREE.Group {
  const group = new THREE.Group()
  group.name = "photo-hotspot-pins"

  const lower = (roomType ?? "").toLowerCase()
  const pinSlots: Array<[number, number, number]> = lower.includes("bedroom")
    ? [
        [0.15, -0.42, -2.55], // Bed center
        [1.15, -0.48, -2.45], // Side table
        [1.22, -0.18, -2.55], // Lamp
        [-0.95, -0.18, -2.75], // Vanity / Decor
        [-0.2, 0.55, -2.6], // Chandelier / Lighting
      ]
    : lower.includes("office")
      ? [
          [0.0, -0.35, -2.55],
          [0.2, -0.58, -2.15],
          [-0.95, -0.1, -2.65],
          [1.05, -0.25, -2.65],
        ]
      : [
          [0.0, -0.38, -2.6], // Sofa / Main seating
          [0.05, -0.72, -2.05], // Coffee table
          [-1.08, -0.05, -2.65], // Lamp
          [1.05, -0.45, -2.45], // Chair / Decor
        ]

  const coreGeo = new THREE.SphereGeometry(0.055, 20, 20)
  const ringGeo = new THREE.RingGeometry(0.075, 0.105, 32)

  items.slice(0, 6).forEach((spec, idx) => {
    const slot = pinSlots[idx] ?? [
      ((idx % 3) - 1) * 0.9,
      -0.35 + Math.floor(idx / 3) * 0.35,
      -2.45,
    ]
    const pinGroup = new THREE.Group()
    pinGroup.position.set(slot[0], slot[1], slot[2])

    const coreMat = new THREE.MeshBasicMaterial({ color: 0xd97757 })
    const core = new THREE.Mesh(coreGeo.clone(), coreMat)
    pinGroup.add(core)

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    })
    const ring = new THREE.Mesh(ringGeo.clone(), ringMat)
    pinGroup.add(ring)

    pinGroup.userData = {
      isFurnitureRoot: true,
      isPhotoPin: true,
      furnitureId: spec.instanceId,
      meta: {
        instanceId: spec.instanceId,
        product: spec.product,
        kind: spec.kind,
        dimensions: spec.dimensions,
        isPreviewOnly: spec.isPreviewOnly,
      },
    }

    group.add(pinGroup)
  })

  coreGeo.dispose()
  ringGeo.dispose()
  return group
}
