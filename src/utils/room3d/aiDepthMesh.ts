import * as THREE from "three"

export interface AiDepthMapResult {
  depthData: Float32Array
  width: number
  height: number
  imageAspect: number
}

export interface AiDepthStage {
  group: THREE.Group
  mesh: THREE.Mesh
  points: THREE.Points
  texture: THREE.CanvasTexture
  depthData: Float32Array
  gridW: number
  gridH: number
  aspect: number
  centroidZ: number
  updateDepthScale: (scale: number) => void
  setRenderStyle: (style: "mesh" | "points") => void
  dispose: () => void
}

const PHOTO_FOV_DEG = 48
const GRID_W = 220
const GRID_H = 160

/**
 * Edge-preserving bilateral filter: smooths flat walls & floors while keeping
 * sharp 3D silhouettes around furniture (bed, chandelier, vanity, nightstands).
 */
function bilateralSmooth(
  src: Float32Array,
  w: number,
  h: number,
  radius = 2,
  sigmaRange = 0.08
): Float32Array {
  const dst = new Float32Array(w * h)
  const twoSigmaRangeSq = 2 * sigmaRange * sigmaRange

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const center = src[y * w + x] ?? 0
      let sum = 0
      let weightSum = 0

      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy
        if (yy < 0 || yy >= h) continue
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx
          if (xx < 0 || xx >= w) continue
          const val = src[yy * w + xx] ?? center
          const diff = val - center
          const spatialW = 1 / (1 + dx * dx + dy * dy)
          const rangeW = Math.exp(-(diff * diff) / twoSigmaRangeSq)
          const wgt = spatialW * rangeW
          sum += val * wgt
          weightSum += wgt
        }
      }

      dst[y * w + x] = weightSum > 0 ? sum / weightSum : center
    }
  }
  return dst
}

function sampleBilinear(
  data: Float32Array,
  w: number,
  h: number,
  u: number,
  v: number
): number {
  const fx = Math.max(0, Math.min(w - 1, u * (w - 1)))
  const fy = Math.max(0, Math.min(h - 1, v * (h - 1)))
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const x1 = Math.min(w - 1, x0 + 1)
  const y1 = Math.min(h - 1, y0 + 1)
  const tx = fx - x0
  const ty = fy - y0

  const d00 = data[y0 * w + x0] ?? 0
  const d10 = data[y0 * w + x1] ?? 0
  const d01 = data[y1 * w + x0] ?? 0
  const d11 = data[y1 * w + x1] ?? 0

  const top = d00 * (1 - tx) + d10 * tx
  const bot = d01 * (1 - tx) + d11 * tx
  return top * (1 - ty) + bot * ty
}

function loadHighResTextureAndColors(imageUrl: string): Promise<{
  texture: THREE.CanvasTexture
  colors: Float32Array
  aspect: number
}> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 1280
        const naturalH = img.naturalHeight || 720
        const aspect = naturalW / naturalH

        // Crisp high-res texture for the 3D mesh
        const maxTexW = 1920
        const texW = Math.min(maxTexW, naturalW)
        const texH = Math.max(1, Math.round(texW / aspect))
        const texCanvas = document.createElement("canvas")
        texCanvas.width = texW
        texCanvas.height = texH
        const texCtx = texCanvas.getContext("2d")
        if (!texCtx) {
          reject(new Error("Canvas 2D context unavailable"))
          return
        }
        texCtx.drawImage(img, 0, 0, texW, texH)

        const texture = new THREE.CanvasTexture(texCanvas)
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = 8
        texture.minFilter = THREE.LinearMipmapLinearFilter
        texture.magFilter = THREE.LinearFilter

        // Sample RGB vertex colors for the 3D LiDAR point cloud
        const colorCanvas = document.createElement("canvas")
        colorCanvas.width = GRID_W
        colorCanvas.height = GRID_H
        const colorCtx = colorCanvas.getContext("2d")
        const colors = new Float32Array(GRID_W * GRID_H * 3)
        if (colorCtx) {
          colorCtx.drawImage(img, 0, 0, GRID_W, GRID_H)
          const pixels = colorCtx.getImageData(0, 0, GRID_W, GRID_H).data
          for (let i = 0; i < GRID_W * GRID_H; i++) {
            colors[i * 3] = (pixels[i * 4] ?? 200) / 255
            colors[i * 3 + 1] = (pixels[i * 4 + 1] ?? 200) / 255
            colors[i * 3 + 2] = (pixels[i * 4 + 2] ?? 200) / 255
          }
        }

        resolve({ texture, colors, aspect })
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to decode image"))
      }
    }

    img.onerror = () => reject(new Error("Failed to load image for 3D texture"))
    img.src = imageUrl
  })
}

function unprojectGrid(
  posAttr: THREE.BufferAttribute,
  resampledDepth: Float32Array,
  gridW: number,
  gridH: number,
  aspect: number,
  depthScale: number
): number {
  const clampedAspect = Math.max(1.0, Math.min(2.2, aspect))
  const tanHalfY = Math.tan(THREE.MathUtils.degToRad(PHOTO_FOV_DEG * 0.5))
  const tanHalfX = tanHalfY * clampedAspect

  const zNear = 1.65
  const zSpan = 3.1 * depthScale
  let zSum = 0

  for (let y = 0; y < gridH; y++) {
    const v = y / (gridH - 1)
    const ndcY = 1 - v * 2
    for (let x = 0; x < gridW; x++) {
      const u = x / (gridW - 1)
      const ndcX = u * 2 - 1

      const idx = y * gridW + x
      // Depth Anything V2 outputs relative disparity (1 = closest, 0 = farthest)
      const disp = resampledDepth[idx] ?? 0.5
      const z = zNear + Math.pow(1 - disp, 1.2) * zSpan

      const rx = ndcX * tanHalfX
      const ry = ndcY * tanHalfY
      posAttr.setXYZ(idx, rx * z, ry * z, -z)
      zSum += -z
    }
  }

  posAttr.needsUpdate = true
  return zSum / (gridW * gridH)
}

/**
 * Builds a true AI Depth-Reconstructed 3D Room stage (both photorealistic solid
 * 3D mesh and LiDAR-style 3D point cloud) from Depth Anything V2's pixel-accurate
 * depth prediction of the user's exact uploaded photo.
 */
export async function buildAiDepth3DStage(
  imageUrl: string,
  depthResult: AiDepthMapResult,
  initialDepthScale = 1.0
): Promise<AiDepthStage> {
  const { texture, colors, aspect } = await loadHighResTextureAndColors(imageUrl)

  // Resample AI depth map onto our 220x160 3D vertex grid + bilateral smooth
  const rawGrid = new Float32Array(GRID_W * GRID_H)
  for (let y = 0; y < GRID_H; y++) {
    const v = y / (GRID_H - 1)
    for (let x = 0; x < GRID_W; x++) {
      const u = x / (GRID_W - 1)
      rawGrid[y * GRID_W + x] = sampleBilinear(
        depthResult.depthData,
        depthResult.width,
        depthResult.height,
        u,
        v
      )
    }
  }
  const smoothedGrid = bilateralSmooth(rawGrid, GRID_W, GRID_H, 2, 0.09)

  // 1. Photorealistic Solid 3D Mesh
  const meshGeo = new THREE.PlaneGeometry(1, 1, GRID_W - 1, GRID_H - 1)
  const meshPos = meshGeo.attributes.position as THREE.BufferAttribute
  const centroidZ = unprojectGrid(
    meshPos,
    smoothedGrid,
    GRID_W,
    GRID_H,
    aspect,
    initialDepthScale
  )
  meshGeo.computeBoundingSphere()

  const meshMat = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
  })
  const mesh = new THREE.Mesh(meshGeo, meshMat)
  mesh.name = "ai-depth-3d-mesh"

  // 2. LiDAR-Style 3D Point Cloud (shares exact 3D vertex coordinates)
  const pointsGeo = new THREE.BufferGeometry()
  const pointsPos = new THREE.BufferAttribute(
    new Float32Array(meshPos.array.length),
    3
  )
  pointsPos.copy(meshPos)
  pointsGeo.setAttribute("position", pointsPos)
  pointsGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3))
  pointsGeo.computeBoundingSphere()

  const pointsMat = new THREE.PointsMaterial({
    size: 0.032,
    vertexColors: true,
    sizeAttenuation: true,
  })
  const points = new THREE.Points(pointsGeo, pointsMat)
  points.name = "ai-depth-3d-points"
  points.visible = false

  const group = new THREE.Group()
  group.name = "ai-depth-stage"
  group.add(mesh)
  group.add(points)

  const updateDepthScale = (scale: number) => {
    unprojectGrid(meshPos, smoothedGrid, GRID_W, GRID_H, aspect, scale)
    meshGeo.computeBoundingSphere()
    pointsPos.copy(meshPos)
    pointsPos.needsUpdate = true
    pointsGeo.computeBoundingSphere()
  }

  const setRenderStyle = (style: "mesh" | "points") => {
    mesh.visible = style === "mesh"
    points.visible = style === "points"
  }

  const dispose = () => {
    meshGeo.dispose()
    meshMat.dispose()
    pointsGeo.dispose()
    pointsMat.dispose()
    texture.dispose()
  }

  return {
    group,
    mesh,
    points,
    texture,
    depthData: smoothedGrid,
    gridW: GRID_W,
    gridH: GRID_H,
    aspect,
    centroidZ,
    updateDepthScale,
    setRenderStyle,
    dispose,
  }
}
