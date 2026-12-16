import * as THREE from "three"
import type { MatchedProduct } from "@/schemas/api"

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
  sofa: { width: 2.1, depth: 0.92, height: 0.84 },
  chair: { width: 0.78, depth: 0.8, height: 0.84 },
  table: { width: 1.15, depth: 0.65, height: 0.46 },
  desk: { width: 1.4, depth: 0.7, height: 0.76 },
  bed: { width: 1.8, depth: 2.05, height: 1.05 },
  lamp: { width: 0.42, depth: 0.42, height: 1.68 },
  rug: { width: 2.4, depth: 1.7, height: 0.018 },
  storage: { width: 1.55, depth: 0.44, height: 0.72 },
  decor: { width: 0.42, depth: 0.42, height: 0.75 },
  fallback: { width: 0.75, depth: 0.75, height: 0.75 },
}

const DIMENSION_BOUNDS: Record<
  FurnitureKind,
  { min: DimensionsMeters; max: DimensionsMeters }
> = {
  sofa: {
    min: { width: 1.3, depth: 0.72, height: 0.68 },
    max: { width: 2.8, depth: 1.15, height: 1.05 },
  },
  chair: {
    min: { width: 0.48, depth: 0.48, height: 0.68 },
    max: { width: 1.1, depth: 1.05, height: 1.1 },
  },
  table: {
    min: { width: 0.45, depth: 0.45, height: 0.36 },
    max: { width: 2.1, depth: 1.2, height: 0.85 },
  },
  desk: {
    min: { width: 0.95, depth: 0.52, height: 0.68 },
    max: { width: 1.9, depth: 0.95, height: 0.86 },
  },
  bed: {
    min: { width: 1.1, depth: 1.85, height: 0.8 },
    max: { width: 2.2, depth: 2.25, height: 1.35 },
  },
  lamp: {
    min: { width: 0.24, depth: 0.24, height: 0.45 },
    max: { width: 0.65, depth: 0.65, height: 2.05 },
  },
  rug: {
    min: { width: 1.2, depth: 0.9, height: 0.012 },
    max: { width: 3.4, depth: 2.6, height: 0.025 },
  },
  storage: {
    min: { width: 0.65, depth: 0.32, height: 0.48 },
    max: { width: 2.2, depth: 0.65, height: 1.8 },
  },
  decor: {
    min: { width: 0.25, depth: 0.25, height: 0.35 },
    max: { width: 0.75, depth: 0.75, height: 1.4 },
  },
  fallback: {
    min: { width: 0.4, depth: 0.4, height: 0.4 },
    max: { width: 1.4, depth: 1.2, height: 1.4 },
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

  if (/\b(sofas?|couch|sectional|loveseat|settee)\b/.test(text)) return "sofa"
  if (/\b(beds?|mattress|bunk|cot)\b/.test(text)) return "bed"
  if (/\b(desks?|workstation|study table)\b/.test(text)) return "desk"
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
  if (/\b(chairs?|armchairs?|stools?|pouf|ottoman|bench|recliner|seating)\b/.test(text)) {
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

  const rawNumbers = matches
    .slice(0, 3)
    .map((m) => Number.parseFloat(m))
    .filter((n) => Number.isFinite(n) && n > 0)

  if (rawNumbers.length === 0) {
    return { ...defaults }
  }

  const isMillimeters = /\bmm\b/.test(lower)
  const isMeters = /\bm\b/.test(lower) && !/\bcm\b/.test(lower) && !isMillimeters
  const maxRaw = Math.max(...rawNumbers)
  const scale = isMillimeters
    ? 0.001
    : isMeters && maxRaw <= 6
      ? 1
      : maxRaw > 8
        ? 0.01
        : 1

  const nums = rawNumbers.map((n) => n * scale)
  let width = defaults.width
  let depth = defaults.depth
  let height = defaults.height

  if (kind === "rug") {
    width = nums[0] ?? defaults.width
    depth = nums[1] ?? defaults.depth
    height = defaults.height
  } else if (kind === "lamp") {
    if (nums.length >= 3) {
      width = nums[0] ?? defaults.width
      depth = nums[1] ?? defaults.depth
      height = nums[2] ?? defaults.height
    } else if (nums.length === 2) {
      const a = nums[0] ?? defaults.height
      const b = nums[1] ?? defaults.width
      height = Math.max(a, b)
      const diameter = Math.min(a, b)
      width = diameter
      depth = diameter
    } else {
      height = nums[0] ?? defaults.height
    }
  } else if (nums.length >= 3) {
    width = nums[0] ?? defaults.width
    depth = nums[1] ?? defaults.depth
    height = nums[2] ?? defaults.height
  } else if (nums.length === 2) {
    width = nums[0] ?? defaults.width
    depth = nums[1] ?? defaults.depth
  } else {
    width = nums[0] ?? defaults.width
  }

  return {
    width: clamp(width, bounds.min.width, bounds.max.width),
    depth: clamp(depth, bounds.min.depth, bounds.max.depth),
    height: clamp(height, bounds.min.height, bounds.max.height),
  }
}

interface MaterialPalette {
  primary: THREE.MeshStandardMaterial
  secondary: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  metal: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
}

const FABRIC_SWATCHES = [0xd8cec2, 0xc9b9a6, 0xb8a394, 0x8e9b8f, 0xc77d63]
const WOOD_SWATCHES = [0xb68a5e, 0x996b45, 0x7a5233, 0xc8a47c]

function createMaterialPalette(
  materialText: string | undefined,
  kind: FurnitureKind,
  seed: number
): MaterialPalette {
  const text = (materialText ?? "").toLowerCase()

  const woodColor = text.includes("walnut") || text.includes("dark")
    ? 0x6b472d
    : text.includes("oak") || text.includes("pine")
      ? 0xc8a376
      : (WOOD_SWATCHES[seed % WOOD_SWATCHES.length] ?? 0xb68a5e)

  const wood = new THREE.MeshStandardMaterial({
    color: woodColor,
    roughness: 0.62,
    metalness: 0.05,
  })

  const metalColor = text.includes("brass") || text.includes("gold")
    ? 0xc4a163
    : text.includes("chrome") || text.includes("silver")
      ? 0xc8ccd0
      : 0x353230

  const metal = new THREE.MeshStandardMaterial({
    color: metalColor,
    roughness: 0.34,
    metalness: 0.78,
  })

  let primary: THREE.MeshStandardMaterial
  if (text.includes("marble") || text.includes("stone")) {
    primary = new THREE.MeshStandardMaterial({
      color: 0xf1eee9,
      roughness: 0.24,
      metalness: 0.05,
    })
  } else if (text.includes("leather")) {
    primary = new THREE.MeshStandardMaterial({
      color: 0x8f5638,
      roughness: 0.48,
      metalness: 0.08,
    })
  } else if (text.includes("velvet")) {
    primary = new THREE.MeshStandardMaterial({
      color: seed % 2 === 0 ? 0x5c6e62 : 0xb86b52,
      roughness: 0.92,
      metalness: 0.02,
    })
  } else if (text.includes("glass")) {
    primary = new THREE.MeshStandardMaterial({
      color: 0xdce6e8,
      roughness: 0.12,
      metalness: 0.1,
      transparent: true,
      opacity: 0.55,
    })
  } else if (text.includes("metal") || text.includes("steel") || text.includes("iron")) {
    primary = metal.clone()
  } else if (
    text.includes("wood") ||
    text.includes("oak") ||
    text.includes("walnut") ||
    kind === "table" ||
    kind === "desk" ||
    kind === "storage"
  ) {
    primary = wood.clone()
  } else {
    primary = new THREE.MeshStandardMaterial({
      color: FABRIC_SWATCHES[seed % FABRIC_SWATCHES.length] ?? 0xd8cec2,
      roughness: 0.88,
      metalness: 0.02,
    })
  }

  const secondary = new THREE.MeshStandardMaterial({
    color: 0xece6de,
    roughness: 0.85,
    metalness: 0.02,
  })

  const accent = new THREE.MeshStandardMaterial({
    color: seed % 2 === 0 ? 0xd97757 : 0x5e6b5f,
    roughness: 0.82,
    metalness: 0.04,
  })

  return { primary, secondary, accent, metal, wood }
}

function enableShadows(
  mesh: THREE.Mesh,
  cast = true,
  receive = true
): THREE.Mesh {
  mesh.castShadow = cast
  mesh.receiveShadow = receive
  return mesh
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  cast = true,
  receive = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  enableShadows(mesh, cast, receive)
  parent.add(mesh)
  return mesh
}

function addCylinder(
  parent: THREE.Group,
  rTop: number,
  rBottom: number,
  h: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  segments = 16,
  cast = true,
  receive = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rTop, rBottom, h, segments),
    material
  )
  mesh.position.set(x, y, z)
  enableShadows(mesh, cast, receive)
  parent.add(mesh)
  return mesh
}

function buildSofa(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = 0.13
  const baseH = 0.14
  const seatH = 0.15
  const armW = Math.min(0.16, w * 0.1)
  const backD = Math.min(0.18, d * 0.22)
  const innerW = w - armW * 2
  const seatY = legH + baseH + seatH * 0.5

  // 4 tapered legs
  const lx = w * 0.5 - 0.09
  const lz = d * 0.5 - 0.09
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(g, 0.028, 0.018, legH, sx * lx, legH * 0.5, sz * lz, palette.wood, 12)
    }
  }

  // Plinth base
  addBox(g, w - 0.04, baseH, d - 0.04, 0, legH + baseH * 0.5, 0, palette.primary)

  // Armrests
  const armH = Math.max(0.36, h * 0.52)
  for (const sx of [-1, 1]) {
    addBox(
      g,
      armW,
      armH,
      d - 0.04,
      sx * (w * 0.5 - armW * 0.5),
      legH + baseH * 0.5 + armH * 0.5,
      0,
      palette.primary
    )
  }

  // Seat cushions (2 or 3 cushions)
  const cushionCount = w > 1.75 ? 3 : 2
  const gap = 0.018
  const cw = (innerW - gap * (cushionCount + 1)) / cushionCount
  const seatD = d - backD - 0.04
  for (let i = 0; i < cushionCount; i++) {
    const cx = -innerW * 0.5 + gap + cw * 0.5 + i * (cw + gap)
    addBox(g, cw, seatH, seatD, cx, seatY, backD * 0.45, palette.primary)
  }

  // Backrest frame + cushions
  const backH = Math.max(0.36, h - legH - baseH)
  addBox(
    g,
    innerW + armW * 0.4,
    backH,
    backD,
    0,
    legH + baseH + backH * 0.5,
    -d * 0.5 + backD * 0.5 + 0.02,
    palette.primary
  )

  // Two accent throw pillows
  const pillowW = Math.min(0.34, innerW * 0.24)
  const pillowH = Math.min(0.32, backH * 0.72)
  for (const sx of [-1, 1]) {
    const pillow = addBox(
      g,
      pillowW,
      pillowH,
      0.1,
      sx * (innerW * 0.5 - pillowW * 0.62),
      seatY + seatH * 0.5 + pillowH * 0.42,
      -d * 0.5 + backD + 0.08,
      palette.accent
    )
    pillow.rotation.z = sx * -0.14
    pillow.rotation.y = sx * -0.25
  }

  return g
}

function buildChair(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = Math.min(0.36, h * 0.42)
  const seatH = 0.11
  const seatY = legH + seatH * 0.5

  // 4 splayed legs
  const lx = w * 0.5 - 0.08
  const lz = d * 0.5 - 0.08
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = addCylinder(
        g,
        0.024,
        0.016,
        legH,
        sx * lx,
        legH * 0.5,
        sz * lz,
        palette.wood,
        12
      )
      leg.rotation.z = sx * 0.06
      leg.rotation.x = sz * -0.06
    }
  }

  // Seat
  addBox(g, w * 0.88, seatH, d * 0.84, 0, seatY, 0.02, palette.primary)

  // Slanted backrest
  const backH = Math.max(0.32, h - legH - seatH * 0.5)
  const back = addBox(
    g,
    w * 0.86,
    backH,
    0.1,
    0,
    seatY + seatH * 0.5 + backH * 0.45,
    -d * 0.4 + 0.06,
    palette.primary
  )
  back.rotation.x = -0.12

  // Armrests for wider armchairs
  if (w >= 0.64) {
    const armH = backH * 0.52
    for (const sx of [-1, 1]) {
      addBox(
        g,
        0.09,
        armH,
        d * 0.72,
        sx * (w * 0.44),
        seatY + armH * 0.45,
        -0.02,
        palette.primary
      )
    }
  }

  return g
}

function buildTable(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const topThickness = 0.045
  const legH = h - topThickness
  const isCoffeeTable = h < 0.58

  // Tabletop
  addBox(g, w, topThickness, d, 0, h - topThickness * 0.5, 0, palette.primary)

  // Under-frame apron
  addBox(
    g,
    w - 0.14,
    0.04,
    d - 0.14,
    0,
    h - topThickness - 0.02,
    0,
    isCoffeeTable ? palette.metal : palette.wood
  )

  // 4 legs
  const legMat = isCoffeeTable ? palette.metal : palette.wood
  const lx = w * 0.5 - 0.08
  const lz = d * 0.5 - 0.08
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        g,
        0.024,
        0.017,
        legH,
        sx * lx,
        legH * 0.5,
        sz * lz,
        legMat,
        12
      )
    }
  }

  // Subtle decorative book + ceramic bowl on coffee tables
  if (isCoffeeTable && w >= 0.75) {
    addBox(g, 0.24, 0.024, 0.17, -w * 0.16, h + 0.012, 0.03, palette.secondary)
    addCylinder(g, 0.07, 0.045, 0.055, w * 0.18, h + 0.028, -0.02, palette.accent, 18)
  }

  return g
}

function buildDesk(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const topH = 0.04
  const legH = h - topH

  // Desktop
  addBox(g, w, topH, d, 0, h - topH * 0.5, 0, palette.primary)

  // Left metal sled legs
  const leftX = -w * 0.5 + 0.06
  for (const sz of [-1, 1]) {
    addBox(g, 0.035, legH, 0.035, leftX, legH * 0.5, sz * (d * 0.5 - 0.06), palette.metal)
  }
  addBox(g, 0.035, 0.035, d - 0.12, leftX, 0.05, 0, palette.metal)

  // Right drawer pedestal
  const pedW = Math.min(0.42, w * 0.3)
  const pedX = w * 0.5 - pedW * 0.5 - 0.04
  const pedH = legH - 0.04
  addBox(g, pedW, pedH, d - 0.08, pedX, pedH * 0.5 + 0.02, 0, palette.wood)

  // 3 drawer handles
  for (let i = 0; i < 3; i++) {
    const hy = 0.16 + i * ((pedH - 0.14) / 3)
    addBox(g, 0.11, 0.012, 0.018, pedX, hy, (d - 0.08) * 0.5 + 0.01, palette.metal)
  }

  // Minimal desk pad
  addBox(g, Math.min(0.55, w * 0.4), 0.006, 0.32, -w * 0.1, h + 0.003, 0.06, palette.accent)

  return g
}

function buildBed(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = 0.12
  const frameH = 0.18
  const mattressH = 0.22
  const topY = legH + frameH + mattressH

  // Legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        g,
        0.032,
        0.022,
        legH,
        sx * (w * 0.5 - 0.08),
        legH * 0.5,
        sz * (d * 0.5 - 0.08),
        palette.wood,
        12
      )
    }
  }

  // Frame base
  addBox(g, w, frameH, d, 0, legH + frameH * 0.5, 0, palette.wood)

  // Headboard
  const hbH = Math.max(0.65, h - legH)
  addBox(g, w + 0.04, hbH, 0.1, 0, legH + hbH * 0.5, -d * 0.5 + 0.05, palette.primary)

  // Crisp mattress
  addBox(
    g,
    w - 0.08,
    mattressH,
    d - 0.16,
    0,
    legH + frameH + mattressH * 0.5,
    0.04,
    palette.secondary
  )

  // Folded accent duvet throw across lower half
  const throwD = d * 0.52
  addBox(
    g,
    w - 0.04,
    0.045,
    throwD,
    0,
    topY + 0.015,
    d * 0.5 - throwD * 0.5 - 0.04,
    palette.accent
  )

  // Two pillows
  const pillowW = (w - 0.28) * 0.48
  for (const sx of [-1, 1]) {
    const p = addBox(
      g,
      pillowW,
      0.12,
      0.38,
      sx * (pillowW * 0.54),
      topY + 0.06,
      -d * 0.5 + 0.34,
      palette.secondary
    )
    p.rotation.x = 0.15
  }

  return g
}

function buildLamp(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const baseR = Math.min(0.18, w * 0.42)
  const shadeH = Math.min(0.34, h * 0.24)
  const shadeR = Math.min(0.24, w * 0.5)
  const stemH = Math.max(0.25, h - shadeH * 0.85)

  // Base
  addCylinder(g, baseR * 0.9, baseR, 0.035, 0, 0.018, 0, palette.metal, 24)

  // Slender stem
  addCylinder(g, 0.014, 0.018, stemH, 0, stemH * 0.5 + 0.02, 0, palette.metal, 14)

  // Fabric drum shade
  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xf7efe4,
    roughness: 0.78,
    metalness: 0.02,
    emissive: new THREE.Color(0xffe1ba),
    emissiveIntensity: 0.22,
    side: THREE.DoubleSide,
  })
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(shadeR * 0.78, shadeR, shadeH, 24, 1, true),
    shadeMat
  )
  shade.position.set(0, h - shadeH * 0.5, 0)
  enableShadows(shade, true, false)
  g.add(shade)

  // Warm glowing inner bulb
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3dc,
    emissive: new THREE.Color(0xffd296),
    emissiveIntensity: 0.85,
    roughness: 0.2,
  })
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), bulbMat)
  bulb.position.set(0, h - shadeH * 0.55, 0)
  bulb.userData.preserveEmissive = true
  g.add(bulb)

  return g
}

function createRugTexture(baseHex: string, borderHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = baseHex
    ctx.fillRect(0, 0, 256, 256)

    // Subtle woven texture stripes
    ctx.fillStyle = "rgba(0,0,0,0.035)"
    for (let y = 0; y < 256; y += 6) {
      ctx.fillRect(0, y, 256, 2)
    }

    // Inner geometric border
    ctx.strokeStyle = borderHex
    ctx.lineWidth = 10
    ctx.strokeRect(20, 20, 216, 216)

    ctx.strokeStyle = "rgba(255,255,255,0.45)"
    ctx.lineWidth = 3
    ctx.strokeRect(32, 32, 192, 192)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function buildRug(dims: DimensionsMeters, seed: number): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const baseHex = seed % 2 === 0 ? "#e7ddd1" : "#ded9cf"
  const borderHex = seed % 2 === 0 ? "#c8775a" : "#6c786d"
  const tex = createRugTexture(baseHex, borderHex)

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.96,
    metalness: 0,
  })
  addBox(g, w, h, d, 0, h * 0.5, 0, mat, false, true)
  return g
}

function buildStorage(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legH = 0.14
  const bodyH = h - legH

  // 4 legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCylinder(
        g,
        0.022,
        0.016,
        legH,
        sx * (w * 0.5 - 0.08),
        legH * 0.5,
        sz * (d * 0.5 - 0.07),
        palette.metal,
        12
      )
    }
  }

  // Cabinet body
  addBox(g, w, bodyH, d, 0, legH + bodyH * 0.5, 0, palette.primary)

  // Door divisions & vertical brass pulls
  const doors = w > 1.2 ? 3 : 2
  const doorW = (w - 0.06) / doors
  for (let i = 0; i < doors; i++) {
    const dx = -w * 0.5 + 0.03 + doorW * (i + 0.5)
    addBox(
      g,
      doorW - 0.02,
      bodyH - 0.06,
      0.015,
      dx,
      legH + bodyH * 0.5,
      d * 0.5 + 0.005,
      palette.wood
    )
    addBox(
      g,
      0.012,
      Math.min(0.14, bodyH * 0.3),
      0.022,
      dx + doorW * 0.25,
      legH + bodyH * 0.55,
      d * 0.5 + 0.018,
      palette.metal
    )
  }

  return g
}

function buildDecor(
  dims: DimensionsMeters,
  palette: MaterialPalette
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const pedH = h * 0.45

  // Minimal warm pedestal / planter pot
  addCylinder(g, w * 0.38, w * 0.32, pedH, 0, pedH * 0.5, 0, palette.secondary, 20)

  // Sculptural terracotta vase / vessel
  const vaseH = h * 0.52
  addCylinder(
    g,
    w * 0.14,
    w * 0.28,
    vaseH,
    0,
    pedH + vaseH * 0.5,
    0,
    palette.accent,
    20
  )

  return g
}

function buildFallback(
  dims: DimensionsMeters,
  palette: MaterialPalette,
  imageUrl?: string
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const baseH = 0.08
  const boxH = h - baseH

  // Plinth base
  addBox(g, w, baseH, d, 0, baseH * 0.5, 0, palette.wood)

  // Display cube with optional product image texture
  const boxMat = palette.primary.clone()
  if (imageUrl) {
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin("anonymous")
    loader.load(
      imageUrl,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace
        boxMat.map = texture
        boxMat.color.setHex(0xffffff)
        boxMat.roughness = 0.5
        boxMat.needsUpdate = true
      },
      undefined,
      () => {
        // Keep warm solid material if CORS or network blocks image load
      }
    )
  }

  addBox(g, w * 0.9, boxH, d * 0.9, 0, baseH + boxH * 0.5, 0, boxMat)
  return g
}

export function buildFurnitureModel(
  product: MatchedProduct,
  instanceId: string,
  isPreviewOnly = false,
  overrideKind?: FurnitureKind
): { group: THREE.Group; meta: FurnitureMetadata } {
  const kind = overrideKind ?? inferFurnitureKind(product.category, product.name)
  const dimensions = parseDimensionsMeters(product.dimensions, kind)
  const seed = hashString(`${product.id}-${product.name}`)
  const palette = createMaterialPalette(product.material, kind, seed)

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
      group = buildRug(dimensions, seed)
      break
    case "storage":
      group = buildStorage(dimensions, palette)
      break
    case "decor":
      group = buildDecor(dimensions, palette)
      break
    default:
      group = buildFallback(dimensions, palette, product.image)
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

  // Subtle translucent cue when previewing detected (unselected) recommendations
  if (isPreviewOnly) {
    group.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        if (!child.material.transparent) {
          child.material = child.material.clone()
          child.material.transparent = true
          child.material.opacity = 0.82
        }
      }
    })
  }

  return { group, meta }
}

export function setFurnitureHighlight(
  group: THREE.Group,
  mode: "none" | "hover" | "selected"
): void {
  const emissiveHex =
    mode === "selected" ? 0xd97757 : mode === "hover" ? 0xc27b61 : 0x000000
  const intensity = mode === "selected" ? 0.24 : mode === "hover" ? 0.14 : 0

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
