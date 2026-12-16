import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { MatchedProduct } from "@/schemas/api"
import {
  createFabricTexture,
  createMarbleTexture,
  createWovenRugTexture,
} from "./textures"

export type FurnitureKind =
  | "sofa"
  | "chair"
  | "table"
  | "desk"
  | "bed"
  | "lamp"
  | "rug"
  | "storage"
  | "decor"
  | "fallback"

export interface DimensionsMeters {
  width: number
  depth: number
  height: number
}

export interface FurnitureMetadata {
  instanceId: string
  product: MatchedProduct
  kind: FurnitureKind
  dimensions: DimensionsMeters
  isPreviewOnly: boolean
}

const DEFAULT_DIMENSIONS: Record<FurnitureKind, DimensionsMeters> = {
  sofa: { width: 2.2, depth: 0.96, height: 0.84 },
  chair: { width: 0.8, depth: 0.82, height: 0.82 },
  table: { width: 1.18, depth: 0.68, height: 0.44 },
  desk: { width: 1.38, depth: 0.58, height: 0.76 },
  bed: { width: 1.95, depth: 2.15, height: 1.18 },
  lamp: { width: 0.42, depth: 0.42, height: 1.65 },
  rug: { width: 2.8, depth: 2.1, height: 0.018 },
  storage: { width: 1.55, depth: 0.45, height: 0.74 },
  decor: { width: 0.55, depth: 0.55, height: 1.35 },
  fallback: { width: 0.75, depth: 0.75, height: 0.75 },
}

const DIMENSION_BOUNDS: Record<
  FurnitureKind,
  { min: DimensionsMeters; max: DimensionsMeters }
> = {
  sofa: {
    min: { width: 1.4, depth: 0.76, height: 0.68 },
    max: { width: 2.8, depth: 1.15, height: 1.05 },
  },
  chair: {
    min: { width: 0.52, depth: 0.52, height: 0.68 },
    max: { width: 1.05, depth: 1.0, height: 1.05 },
  },
  table: {
    min: { width: 0.48, depth: 0.42, height: 0.36 },
    max: { width: 2.0, depth: 1.15, height: 0.82 },
  },
  desk: {
    min: { width: 0.95, depth: 0.48, height: 0.68 },
    max: { width: 1.85, depth: 0.85, height: 0.84 },
  },
  bed: {
    min: { width: 1.5, depth: 1.95, height: 0.95 },
    max: { width: 2.3, depth: 2.3, height: 1.45 },
  },
  lamp: {
    min: { width: 0.26, depth: 0.26, height: 0.48 },
    max: { width: 0.62, depth: 0.62, height: 2.0 },
  },
  rug: {
    min: { width: 1.4, depth: 1.0, height: 0.014 },
    max: { width: 3.6, depth: 2.8, height: 0.024 },
  },
  storage: {
    min: { width: 0.65, depth: 0.34, height: 0.5 },
    max: { width: 2.2, depth: 0.62, height: 1.65 },
  },
  decor: {
    min: { width: 0.35, depth: 0.35, height: 0.75 },
    max: { width: 0.85, depth: 0.85, height: 1.85 },
  },
  fallback: {
    min: { width: 0.45, depth: 0.45, height: 0.45 },
    max: { width: 1.3, depth: 1.1, height: 1.3 },
  },
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

function hashString(input: string): number {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

export function inferFurnitureKind(
  category?: string,
  name?: string
): FurnitureKind {
  const text = `${category ?? ""} ${name ?? ""}`.toLowerCase()

  if (/\b(beds?|mattress|bunk|cot|headboard)\b/.test(text)) return "bed"
  if (/\b(sofas?|couch|sectional|loveseat|settee)\b/.test(text)) return "sofa"
  if (/\b(desks?|vanity|dressing|workstation|study table)\b/.test(text)) {
    return "desk"
  }
  if (/\b(lamps?|lighting|chandelier|sconce|pendant|lantern)\b/.test(text)) {
    return "lamp"
  }
  if (/\b(rugs?|carpets?|mat|runner)\b/.test(text)) return "rug"
  if (
    /\b(consoles?|cabinets?|shel(f|ves)|bookshel(f|ves)|bookcase|wardrobe|dresser|sideboard|credenza|tv unit|media|storage|drawers?)\b/.test(
      text
    )
  ) {
    return "storage"
  }
  if (/\b(tables?|nightstands?|island)\b/.test(text)) return "table"
  if (
    /\b(chairs?|armchairs?|stools?|pouf|ottoman|bench|recliner|seating)\b/.test(
      text
    )
  ) {
    return "chair"
  }
  if (/\b(vases?|plants?|mirrors?|decor|artwork|frames?|planter)\b/.test(text)) {
    return "decor"
  }

  return "fallback"
}

export function parseDimensionsMeters(
  dimensions: string | undefined,
  kind: FurnitureKind
): DimensionsMeters {
  const defaults = DEFAULT_DIMENSIONS[kind]
  const bounds = DIMENSION_BOUNDS[kind]

  if (!dimensions || !dimensions.trim()) {
    return { ...defaults }
  }

  const lower = dimensions.toLowerCase()
  const matches = lower.match(/\d+(?:\.\d+)?/g)
  if (!matches || matches.length === 0) {
    return { ...defaults }
  }

  const nums = matches.map(Number).filter((n) => Number.isFinite(n) && n > 0)
  if (nums.length === 0) return { ...defaults }

  const isMm = lower.includes("mm")
  const isInch = lower.includes("in") || lower.includes('"')
  const isMeters = /\b\d+(?:\.\d+)?\s*m\b/.test(lower) && !isMm

  const toMeters = (val: number): number => {
    if (isMm) return val / 1000
    if (isInch) return val * 0.0254
    if (isMeters) return val
    return val > 10 ? val / 100 : val
  }

  const w = nums[0] !== undefined ? toMeters(nums[0]) : defaults.width
  const d = nums[1] !== undefined ? toMeters(nums[1]) : defaults.depth
  const h = nums[2] !== undefined ? toMeters(nums[2]) : defaults.height

  return {
    width: clamp(w, bounds.min.width, bounds.max.width),
    depth: clamp(d, bounds.min.depth, bounds.max.depth),
    height: clamp(h, bounds.min.height, bounds.max.height),
  }
}

interface MaterialPalette {
  primary: THREE.MeshStandardMaterial
  secondary: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  brass: THREE.MeshStandardMaterial
  marble: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
}

function createMaterialPalette(
  materialText: string | undefined,
  seed: number,
  upholsteryOverride?: number,
  accentOverride?: number
): MaterialPalette {
  const lower = (materialText ?? "").toLowerCase()

  const warmNeutrals = [0xe6ddd0, 0xddd3c4, 0xd4c9b9, 0xe0d7ca]
  const accentTones = [0x6e5645, 0x5c493b, 0x7c624e, 0x4f433b]

  const baseFabricHex =
    upholsteryOverride ?? warmNeutrals[seed % warmNeutrals.length] ?? 0xe2d9cc
  const accentHex =
    accentOverride ?? accentTones[seed % accentTones.length] ?? 0x6e5645

  const fabricTex = createFabricTexture(baseFabricHex)
  const marbleTex = createMarbleTexture(0xf3f0ea)

  const primary = new THREE.MeshStandardMaterial({
    map: fabricTex,
    roughness: lower.includes("leather") ? 0.42 : 0.86,
    metalness: 0.02,
    envMapIntensity: 0.75,
  })

  const secondary = new THREE.MeshStandardMaterial({
    color: 0xf7f3ec,
    roughness: 0.84,
    metalness: 0.01,
    envMapIntensity: 0.7,
  })

  const woodHex = lower.includes("walnut") || lower.includes("dark")
    ? 0x6b4c35
    : 0xc5a27c
  const wood = new THREE.MeshStandardMaterial({
    color: woodHex,
    roughness: 0.46,
    metalness: 0.05,
    envMapIntensity: 0.9,
  })

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd6b57c,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.4,
  })

  const marble = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.16,
    metalness: 0.06,
    envMapIntensity: 1.25,
  })

  const accent = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.78,
    metalness: 0.03,
    envMapIntensity: 0.75,
  })

  return { primary, secondary, wood, brass, marble, accent }
}

function addRoundedBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  radius = 0.04,
  segments = 3
): THREE.Mesh {
  const safeR = Math.min(radius, w * 0.42, h * 0.42, d * 0.42)
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, segments, safeR),
    mat
  )
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function addCylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  segs = 24
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBot, h, segs),
    mat
  )
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

/**
 * Luxury Blender-grade Platform Bed:
 * - Floating upholstered frame with warm under-bed LED strip glow
 * - Channeled padded headboard with brushed brass accent trim
 * - Plush rounded mattress + layered folded duvet + draped throw blanket
 * - 4 sculpted pillows (2 tall linen + 2 angled accent cushions)
 */
function buildBed(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims

  // Recessed shadow plinth under bed
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x3b312a,
    roughness: 0.85,
  })
  addRoundedBox(g, w * 0.86, 0.1, d * 0.86, 0, 0.05, 0.02, plinthMat, 0.02)

  // Warm under-bed LED ambient glow strip (signature luxury archviz detail)
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffe4bc,
    emissive: new THREE.Color(0xffb866),
    emissiveIntensity: 2.2,
    roughness: 0.2,
  })
  const ledLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.022, d * 0.82),
    ledMat
  )
  ledLeft.position.set(-w * 0.45, 0.085, 0.04)
  ledLeft.userData.preserveEmissive = true
  g.add(ledLeft)

  const ledRight = ledLeft.clone()
  ledRight.position.x = w * 0.45
  g.add(ledRight)

  const ledFront = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.88, 0.022, 0.02),
    ledMat
  )
  ledFront.position.set(0, 0.085, d * 0.45)
  ledFront.userData.preserveEmissive = true
  g.add(ledFront)

  const underGlow = new THREE.PointLight(0xffc278, 0.9, 2.8, 1.8)
  underGlow.position.set(0, 0.12, d * 0.32)
  g.add(underGlow)

  // Upholstered floating bed frame
  const frameH = 0.24
  addRoundedBox(g, w, frameH, d * 0.95, 0, 0.1 + frameH * 0.5, 0.03, pal.primary, 0.05)

  // Channeled padded luxury headboard
  const headH = Math.max(1.02, h)
  const headZ = -d * 0.46
  const panelCount = 6
  const panelW = (w * 1.12) / panelCount
  for (let i = 0; i < panelCount; i++) {
    const px = -w * 0.56 + panelW * (i + 0.5)
    addRoundedBox(
      g,
      panelW - 0.012,
      headH,
      0.13,
      px,
      headH * 0.5,
      headZ,
      pal.primary,
      0.035
    )
  }
  // Thin brushed-brass trim across top & sides of headboard
  addRoundedBox(g, w * 1.14, 0.022, 0.14, 0, headH + 0.01, headZ, pal.brass, 0.008)

  // Plush rounded mattress
  const matH = 0.24
  const matY = 0.1 + frameH + matH * 0.44
  addRoundedBox(g, w * 0.92, matH, d * 0.88, 0, matY, 0.02, pal.secondary, 0.07)

  // Sculpted folded duvet blanket covering lower 72% of bed
  const duvetMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(0xede5da),
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.65,
  })
  addRoundedBox(
    g,
    w * 0.96,
    matH * 0.82,
    d * 0.64,
    0,
    matY + 0.055,
    d * 0.14,
    duvetMat,
    0.09
  )

  // Draped accent throw runner across foot of bed
  addRoundedBox(
    g,
    w * 0.98,
    0.06,
    d * 0.22,
    0,
    matY + matH * 0.48,
    d * 0.31,
    pal.accent,
    0.025
  )

  // 2 tall back pillows + 2 angled accent cushions
  const pillowY = matY + matH * 0.5 + 0.14
  for (const sx of [-1, 1]) {
    const backPillow = addRoundedBox(
      g,
      w * 0.37,
      0.32,
      0.16,
      sx * w * 0.22,
      pillowY,
      -d * 0.32,
      pal.secondary,
      0.065
    )
    backPillow.rotation.x = -0.22

    const frontCushion = addRoundedBox(
      g,
      w * 0.26,
      0.24,
      0.12,
      sx * w * 0.19,
      pillowY - 0.04,
      -d * 0.2,
      pal.accent,
      0.055
    )
    frontCushion.rotation.x = -0.32
    frontCushion.rotation.y = sx * -0.14
  }

  return g
}

function buildSofa(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = 0.14
  const baseH = 0.16
  const seatH = 0.17
  const armW = 0.2
  const innerW = w - armW * 2

  // Tapered brass-tipped legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        g,
        0.024,
        0.015,
        legH,
        sx * (w * 0.43),
        legH * 0.5,
        sz * (d * 0.36),
        pal.brass,
        14
      )
    }
  }

  // Beveled sofa base deck
  addRoundedBox(g, w, baseH, d, 0, legH + baseH * 0.5, 0, pal.primary, 0.04)

  // 3 plush rounded seat cushions
  const cushCount = w > 1.85 ? 3 : 2
  const cushW = innerW / cushCount
  for (let i = 0; i < cushCount; i++) {
    const cx = -innerW * 0.5 + cushW * (i + 0.5)
    addRoundedBox(
      g,
      cushW - 0.018,
      seatH,
      d * 0.78,
      cx,
      legH + baseH + seatH * 0.5,
      d * 0.06,
      pal.primary,
      0.06
    )

    const backCush = addRoundedBox(
      g,
      cushW - 0.024,
      h * 0.44,
      0.18,
      cx,
      legH + baseH + seatH + h * 0.18,
      -d * 0.32,
      pal.primary,
      0.065
    )
    backCush.rotation.x = -0.16
  }

  // Rounded wrap-around backrest & armrests
  const backH = h - legH - baseH
  addRoundedBox(
    g,
    w,
    backH,
    0.16,
    0,
    legH + baseH + backH * 0.5,
    -d * 0.42,
    pal.primary,
    0.06
  )
  const armH = backH * 0.68
  for (const sx of [-1, 1]) {
    addRoundedBox(
      g,
      armW,
      armH,
      d * 0.94,
      sx * (w * 0.5 - armW * 0.5),
      legH + baseH + armH * 0.5,
      0.02,
      pal.primary,
      0.06
    )

    // Accent throw pillow
    const pillow = addRoundedBox(
      g,
      0.36,
      0.34,
      0.12,
      sx * (innerW * 0.38),
      legH + baseH + seatH + 0.16,
      -d * 0.15,
      pal.accent,
      0.05
    )
    pillow.rotation.z = sx * 0.16
    pillow.rotation.y = sx * -0.28
  }

  return g
}

function buildTable(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims

  // Compact Nightstand / Side Table style
  if (w < 0.85) {
    const legH = 0.12
    const bodyH = Math.max(0.32, h - legH)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCylinder(
          g,
          0.018,
          0.012,
          legH,
          sx * (w * 0.38),
          legH * 0.5,
          sz * (d * 0.34),
          pal.brass,
          12
        )
      }
    }
    addRoundedBox(g, w, bodyH, d, 0, legH + bodyH * 0.5, 0, pal.wood, 0.03)
    // Marble top slab
    addRoundedBox(g, w + 0.02, 0.025, d + 0.02, 0, legH + bodyH + 0.012, 0, pal.marble, 0.01)
    // 2 sleek drawer fronts + brass pulls
    for (let i = 0; i < 2; i++) {
      const dy = legH + bodyH * (0.28 + i * 0.44)
      addRoundedBox(g, w * 0.9, bodyH * 0.38, 0.02, 0, dy, d * 0.5 + 0.005, pal.secondary, 0.01)
      addRoundedBox(g, w * 0.28, 0.014, 0.022, 0, dy, d * 0.5 + 0.02, pal.brass, 0.005)
    }
    // Warm mini bedside lamp on top
    const topY = legH + bodyH + 0.025
    addCylinder(g, 0.055, 0.07, 0.14, 0.02, topY + 0.07, -0.02, pal.secondary, 18)
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfff4e0,
      emissive: new THREE.Color(0xffc982),
      emissiveIntensity: 0.95,
      roughness: 0.6,
    })
    const shade = addCylinder(g, 0.085, 0.115, 0.16, 0.02, topY + 0.21, -0.02, shadeMat, 20)
    shade.userData.preserveEmissive = true
    return g
  }

  // Sculptural Marble Coffee / Dining Table
  const topT = 0.045
  const topY = h - topT * 0.5
  addRoundedBox(g, w, topT, d, 0, topY, 0, pal.marble, 0.02)

  // Fluted walnut twin pedestals
  for (const sx of [-1, 1]) {
    const px = sx * w * 0.28
    addCylinder(g, 0.11, 0.13, h - topT, px, (h - topT) * 0.5, 0, pal.wood, 24)
    addCylinder(g, 0.135, 0.135, 0.025, px, 0.012, 0, pal.brass, 24)
  }

  // Decor styling on top: stacked art books + ceramic vase
  addRoundedBox(g, 0.26, 0.032, 0.19, -w * 0.18, h + 0.016, 0.02, pal.secondary, 0.005)
  addRoundedBox(g, 0.22, 0.026, 0.16, -w * 0.17, h + 0.045, 0.01, pal.accent, 0.005)
  addCylinder(g, 0.04, 0.065, 0.16, w * 0.2, h + 0.08, -0.03, pal.secondary, 18)

  return g
}

function buildChair(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = 0.26
  const seatH = 0.14

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = addCylinder(
        g,
        0.024,
        0.016,
        legH,
        sx * (w * 0.36),
        legH * 0.5,
        sz * (d * 0.34),
        pal.wood,
        14
      )
      leg.rotation.z = sx * -0.08
    }
  }

  addRoundedBox(g, w * 0.92, seatH, d * 0.88, 0, legH + seatH * 0.5, 0, pal.primary, 0.06)
  const backH = h - legH - seatH
  const back = addRoundedBox(
    g,
    w * 0.88,
    backH,
    0.15,
    0,
    legH + seatH + backH * 0.45,
    -d * 0.34,
    pal.primary,
    0.065
  )
  back.rotation.x = -0.18

  for (const sx of [-1, 1]) {
    addRoundedBox(
      g,
      0.11,
      backH * 0.55,
      d * 0.78,
      sx * (w * 0.43),
      legH + seatH + backH * 0.25,
      0,
      pal.primary,
      0.045
    )
  }

  return g
}

function buildDesk(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const drawerH = 0.16
  const legH = h - drawerH

  // Vanity / Desk fluted body + marble top
  addRoundedBox(g, w, drawerH, d, 0, legH + drawerH * 0.5, 0, pal.wood, 0.025)
  addRoundedBox(g, w + 0.02, 0.026, d + 0.02, 0, h + 0.013, 0, pal.marble, 0.01)

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        g,
        0.022,
        0.015,
        legH,
        sx * (w * 0.44),
        legH * 0.5,
        sz * (d * 0.38),
        pal.brass,
        14
      )
    }
  }

  // Backlit round architectural mirror above the vanity/desk
  const mirrorR = 0.36
  const mirrorY = h + 0.52
  const mirrorZ = -d * 0.42
  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: new THREE.Color(0xffc985),
    emissiveIntensity: 1.5,
    roughness: 0.3,
  })
  const halo = new THREE.Mesh(new THREE.RingGeometry(mirrorR * 0.96, mirrorR * 1.08, 40), haloMat)
  halo.position.set(0, mirrorY, mirrorZ - 0.01)
  halo.userData.preserveEmissive = true
  g.add(halo)

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xeaf0f4,
    metalness: 0.92,
    roughness: 0.06,
    envMapIntensity: 1.6,
  })
  const mirror = new THREE.Mesh(new THREE.CylinderGeometry(mirrorR, mirrorR, 0.022, 40), glassMat)
  mirror.rotation.x = Math.PI / 2
  mirror.position.set(0, mirrorY, mirrorZ + 0.008)
  g.add(mirror)

  // Plush round bouclé vanity stool tucked in front
  addCylinder(g, 0.21, 0.21, 0.44, 0, 0.22, d * 0.52, pal.primary, 24)
  addCylinder(g, 0.215, 0.215, 0.04, 0, 0.02, d * 0.52, pal.brass, 24)

  return g
}

function buildLamp(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const h = dims.height

  // Marble weighted base + slender brushed brass stem
  addCylinder(g, 0.16, 0.18, 0.045, 0, 0.022, 0, pal.marble, 24)
  addCylinder(g, 0.015, 0.018, h * 0.82, 0, h * 0.43, 0, pal.brass, 14)

  // Warm glowing linen drum shade
  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: new THREE.Color(0xffc87e),
    emissiveIntensity: 1.15,
    roughness: 0.55,
    side: THREE.DoubleSide,
  })
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.3, 28, 1, true),
    shadeMat
  )
  shade.position.set(0, h - 0.2, 0)
  shade.userData.preserveEmissive = true
  g.add(shade)

  const warmLight = new THREE.PointLight(0xffcf91, 0.85, 4.2, 1.8)
  warmLight.position.set(0, h - 0.22, 0)
  g.add(warmLight)

  return g
}

function buildRug(
  dims: DimensionsMeters,
  rugColorHex = 0xe7dfd3
): THREE.Group {
  const g = new THREE.Group()
  const rugMat = new THREE.MeshStandardMaterial({
    map: createWovenRugTexture(rugColorHex, 0xcabaa5),
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.45,
  })
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(dims.width, 0.018, dims.depth, 2, 0.008),
    rugMat
  )
  mesh.position.y = 0.009
  mesh.receiveShadow = true
  g.add(mesh)
  return g
}

function buildStorage(dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = 0.14
  const bodyH = h - legH

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        g,
        0.02,
        0.014,
        legH,
        sx * (w * 0.44),
        legH * 0.5,
        sz * (d * 0.36),
        pal.brass,
        12
      )
    }
  }

  addRoundedBox(g, w, bodyH, d, 0, legH + bodyH * 0.5, 0, pal.wood, 0.025)
  addRoundedBox(g, w + 0.02, 0.025, d + 0.02, 0, h + 0.012, 0, pal.marble, 0.01)

  const doors = 3
  const doorW = (w - 0.06) / doors
  for (let i = 0; i < doors; i++) {
    const dx = -w * 0.5 + 0.03 + doorW * (i + 0.5)
    addRoundedBox(g, doorW - 0.014, bodyH * 0.86, 0.02, dx, legH + bodyH * 0.5, d * 0.5 + 0.006, pal.secondary, 0.01)
    addRoundedBox(g, 0.016, 0.12, 0.02, dx, legH + bodyH * 0.55, d * 0.5 + 0.022, pal.brass, 0.005)
  }

  return g
}

function buildDecor(_dims: DimensionsMeters, pal: MaterialPalette): THREE.Group {
  const g = new THREE.Group()

  // Ribbed ceramic planter
  addCylinder(g, 0.19, 0.14, 0.38, 0, 0.19, 0, pal.secondary, 24)
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2f, roughness: 0.95 })
  addCylinder(g, 0.17, 0.17, 0.02, 0, 0.37, 0, soilMat, 18)

  // Sculpted olive / fiddle-leaf indoor plant
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.85 })
  addCylinder(g, 0.018, 0.028, 0.72, 0, 0.72, 0, stemMat, 10)

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x5a7355,
    roughness: 0.62,
    metalness: 0.02,
    envMapIntensity: 0.75,
  })
  const leafPositions: Array<[number, number, number, number]> = [
    [0, 1.15, 0, 0.22],
    [0.14, 1.02, 0.1, 0.18],
    [-0.15, 0.98, 0.08, 0.19],
    [0.1, 0.88, -0.14, 0.17],
    [-0.12, 0.84, -0.12, 0.16],
    [0.02, 1.28, -0.04, 0.15],
  ]
  for (const [lx, ly, lz, r] of leafPositions) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat)
    leaf.position.set(lx, ly, lz)
    leaf.scale.set(1.1, 0.75, 1.0)
    leaf.castShadow = true
    g.add(leaf)
  }

  return g
}

/**
 * Modern luxury intersecting glowing LED ring chandelier suspended from ceiling
 * (signature Blender archviz hero piece).
 */
export function buildModernChandelier(ceilingY: number): THREE.Group {
  const g = new THREE.Group()
  g.name = "modern-chandelier"

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd6b67d,
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 1.5,
  })
  const ledRingMat = new THREE.MeshStandardMaterial({
    color: 0xfff4df,
    emissive: new THREE.Color(0xffd08e),
    emissiveIntensity: 1.9,
    roughness: 0.2,
  })
  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x6b645c,
    roughness: 0.4,
    metalness: 0.8,
  })

  // Ceiling canopy
  addCylinder(g, 0.18, 0.18, 0.035, 0, ceilingY - 0.02, 0, brassMat, 28)

  const ringY = ceilingY - 0.52
  const ringConfigs: Array<{ r: number; rx: number; rz: number; yOff: number }> = [
    { r: 0.48, rx: Math.PI / 2 + 0.16, rz: 0.12, yOff: 0.04 },
    { r: 0.36, rx: Math.PI / 2 - 0.18, rz: -0.16, yOff: -0.06 },
  ]

  for (const cfg of ringConfigs) {
    const outer = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r, 0.016, 14, 56),
      brassMat
    )
    outer.position.set(0, ringY + cfg.yOff, 0)
    outer.rotation.set(cfg.rx, 0, cfg.rz)
    g.add(outer)

    const innerGlow = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r - 0.012, 0.008, 10, 56),
      ledRingMat
    )
    innerGlow.position.copy(outer.position)
    innerGlow.rotation.copy(outer.rotation)
    innerGlow.userData.preserveEmissive = true
    g.add(innerGlow)
  }

  // Ultra-thin suspension cables
  for (const [cx, cz] of [
    [-0.28, -0.18],
    [0.28, 0.18],
    [-0.18, 0.26],
  ] as const) {
    const wire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.52, 6),
      wireMat
    )
    wire.position.set(cx, ceilingY - 0.28, cz)
    g.add(wire)
  }

  return g
}

export function buildFurnitureModel(
  product: MatchedProduct,
  instanceId: string,
  isPreviewOnly = false,
  overrideKind?: FurnitureKind,
  upholsteryOverride?: number,
  overrideDimensions?: DimensionsMeters,
  accentOverride?: number
): { group: THREE.Group; meta: FurnitureMetadata } {
  const kind = overrideKind ?? inferFurnitureKind(product.category, product.name)
  const dimensions =
    overrideDimensions ?? parseDimensionsMeters(product.dimensions, kind)
  const seed = hashString(`${product.id}-${product.name}`)
  const palette = createMaterialPalette(
    product.material,
    seed,
    upholsteryOverride,
    accentOverride
  )

  let group: THREE.Group
  switch (kind) {
    case "sofa":
      group = buildSofa(dimensions, palette)
      break
    case "chair":
      group = buildChair(dimensions, palette)
      break
    case "table":
      group = buildTable(dimensions, palette)
      break
    case "desk":
      group = buildDesk(dimensions, palette)
      break
    case "bed":
      group = buildBed(dimensions, palette)
      break
    case "lamp":
      group = buildLamp(dimensions, palette)
      break
    case "rug":
      group = buildRug(dimensions, upholsteryOverride ?? 0xe7dfd3)
      break
    case "storage":
      group = buildStorage(dimensions, palette)
      break
    case "decor":
      group = buildDecor(dimensions, palette)
      break
    default:
      // Never render ugly placeholder cubes — default unknown items to a stylish accent table
      group = buildTable({ width: 0.62, depth: 0.52, height: 0.54 }, palette)
      break
  }

  const meta: FurnitureMetadata = {
    instanceId,
    product,
    kind,
    dimensions,
    isPreviewOnly,
  }

  group.name = `furniture-${instanceId}`
  group.userData = {
    isFurnitureRoot: true,
    furnitureId: instanceId,
    meta,
  }

  return { group, meta }
}

export function setFurnitureHighlight(
  group: THREE.Group,
  mode: "none" | "hover" | "selected"
): void {
  const emissiveHex =
    mode === "selected" ? 0xd97757 : mode === "hover" ? 0xc27b61 : 0x000000
  const intensity = mode === "selected" ? 0.22 : mode === "hover" ? 0.12 : 0

  group.traverse((child) => {
    if (
      child instanceof THREE.Mesh &&
      !child.userData.preserveEmissive &&
      child.material instanceof THREE.MeshStandardMaterial
    ) {
      child.material.emissive.setHex(emissiveHex)
      child.material.emissiveIntensity = intensity
    }
  })
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      const materials = Array.isArray(obj.material)
        ? obj.material
        : [obj.material]
      for (const mat of materials) {
        if (!mat) continue
        if ("map" in mat && mat.map instanceof THREE.Texture) {
          mat.map.dispose()
        }
        if ("normalMap" in mat && mat.normalMap instanceof THREE.Texture) {
          mat.normalMap.dispose()
        }
        if ("roughnessMap" in mat && mat.roughnessMap instanceof THREE.Texture) {
          mat.roughnessMap.dispose()
        }
        mat.dispose()
      }
    }
  })
}
