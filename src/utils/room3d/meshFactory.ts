import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import {
  createFabricTexture,
  createFloorSurfaceTexture,
  createRugTexture,
} from "./proceduralTextures"
import type {
  FurnitureType,
  ObjectMaterialStyle,
} from "./types"

export interface DimensionsM {
  width: number
  depth: number
  height: number
}

export const DEFAULT_FURNITURE_DIMS: Record<FurnitureType, DimensionsM> = {
  bed: { width: 1.9, depth: 2.1, height: 1.12 },
  wardrobe: { width: 1.55, depth: 0.6, height: 2.15 },
  sofa: { width: 2.15, depth: 0.94, height: 0.84 },
  armchair: { width: 0.84, depth: 0.84, height: 0.82 },
  chair: { width: 0.52, depth: 0.54, height: 0.84 },
  stool: { width: 0.44, depth: 0.44, height: 0.45 },
  coffee_table: { width: 1.15, depth: 0.64, height: 0.43 },
  dining_table: { width: 1.6, depth: 0.92, height: 0.76 },
  nightstand: { width: 0.54, depth: 0.44, height: 0.54 },
  desk: { width: 1.38, depth: 0.66, height: 0.76 },
  dresser: { width: 1.25, depth: 0.48, height: 0.84 },
  bookshelf: { width: 1.05, depth: 0.36, height: 1.85 },
  tv_stand: { width: 1.65, depth: 0.42, height: 0.52 },
  tv: { width: 1.28, depth: 0.06, height: 0.74 },
  lamp: { width: 0.28, depth: 0.28, height: 0.46 },
  floor_lamp: { width: 0.4, depth: 0.4, height: 1.62 },
  chandelier: { width: 0.92, depth: 0.92, height: 0.55 },
  vase: { width: 0.24, depth: 0.24, height: 0.38 },
  plant: { width: 0.52, depth: 0.52, height: 1.28 },
  mirror: { width: 0.78, depth: 0.05, height: 0.96 },
  painting: { width: 0.92, depth: 0.04, height: 0.68 },
  rug: { width: 2.5, depth: 1.85, height: 0.016 },
  window: { width: 1.85, depth: 0.08, height: 1.75 },
  curtain: { width: 1.4, depth: 0.14, height: 2.65 },
  door: { width: 0.96, depth: 0.07, height: 2.22 },
}

function adjustHex(hex: number, delta: number): number {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) + delta))
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) + delta))
  const b = Math.max(0, Math.min(255, (hex & 255) + delta))
  return (r << 16) | (g << 8) | b
}

function makePrimaryMaterial(
  colorHex: number,
  type: FurnitureType,
  style: ObjectMaterialStyle
): THREE.MeshStandardMaterial {
  if (style === "marble") {
    const tex = createFloorSurfaceTexture(
      "marble",
      `#${colorHex.toString(16).padStart(6, "0")}`,
      "large"
    )
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.18,
      metalness: 0.06,
      envMapIntensity: 1.2,
    })
  }

  if (style === "metal") {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.26,
      metalness: 0.85,
      envMapIntensity: 1.35,
    })
  }

  if (style === "ceramic") {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.18,
      metalness: 0.06,
      envMapIntensity: 1.2,
    })
  }

  if (style === "leather") {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.38,
      metalness: 0.04,
      envMapIntensity: 0.9,
    })
  }

  if (style === "wood") {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.48,
      metalness: 0.04,
      envMapIntensity: 0.8,
    })
  }

  if (
    style === "fabric" ||
    type === "bed" ||
    type === "sofa" ||
    type === "armchair" ||
    type === "stool"
  ) {
    return new THREE.MeshStandardMaterial({
      map: createFabricTexture(colorHex),
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.65,
    })
  }

  if (type === "vase") {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.18,
      metalness: 0.08,
      envMapIntensity: 1.25,
    })
  }

  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.52,
    metalness: 0.04,
    envMapIntensity: 0.8,
  })
}

function addRounded(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  radius = 0.035,
  segs = 3
): THREE.Mesh {
  const safeR = Math.min(radius, w * 0.4, h * 0.4, d * 0.4)
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(w, h, d, segs, safeR),
    mat
  )
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function addCyl(
  parent: THREE.Object3D,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  segs = 20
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

function makeBrass(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xd4b278,
    roughness: 0.24,
    metalness: 0.88,
    envMapIntensity: 1.35,
  })
}

function makeDarkWood(hintHex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: adjustHex(hintHex, -34),
    roughness: 0.5,
    metalness: 0.04,
    envMapIntensity: 0.78,
  })
}

function buildBed(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  secondaryHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const brass = makeBrass()
  const linenMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(0xf4efe7),
    roughness: 0.86,
    metalness: 0.01,
  })
  const accentMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(secondaryHex),
    roughness: 0.82,
    metalness: 0.02,
  })

  // Recessed dark plinth + subtle warm floor LED
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x362d27, roughness: 0.85 })
  addRounded(g, w * 0.86, 0.09, d * 0.86, 0, 0.045, 0.02, plinthMat, 0.02)

  // Floating upholstered frame
  const frameH = 0.24
  addRounded(g, w, frameH, d * 0.94, 0, 0.09 + frameH * 0.5, 0.03, primary, 0.05)

  // Channeled padded headboard
  const headH = Math.max(0.98, h)
  const headZ = -d * 0.45
  const panels = 6
  const panelW = (w * 1.06) / panels
  for (let i = 0; i < panels; i++) {
    const px = -w * 0.53 + panelW * (i + 0.5)
    addRounded(g, panelW - 0.012, headH, 0.12, px, headH * 0.5, headZ, primary, 0.035)
  }
  addRounded(g, w * 1.08, 0.02, 0.13, 0, headH + 0.01, headZ, brass, 0.006)

  // Mattress + folded duvet + draped throw blanket
  const matH = 0.23
  const matY = 0.09 + frameH + matH * 0.44
  addRounded(g, w * 0.92, matH, d * 0.88, 0, matY, 0.02, linenMat, 0.065)
  addRounded(g, w * 0.95, matH * 0.8, d * 0.62, 0, matY + 0.05, d * 0.14, primary, 0.08)
  addRounded(g, w * 0.97, 0.055, d * 0.22, 0, matY + matH * 0.48, d * 0.31, accentMat, 0.02)

  // 4 layered pillows
  const pY = matY + matH * 0.5 + 0.13
  for (const sx of [-1, 1]) {
    const backP = addRounded(g, w * 0.36, 0.3, 0.15, sx * w * 0.22, pY, -d * 0.31, linenMat, 0.06)
    backP.rotation.x = -0.22
    const frontP = addRounded(g, w * 0.25, 0.22, 0.11, sx * w * 0.19, pY - 0.04, -d * 0.2, accentMat, 0.05)
    frontP.rotation.x = -0.32
    frontP.rotation.y = sx * -0.14
  }

  return g
}

function buildWardrobe(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const brass = makeBrass()
  const trimMat = makeDarkWood(colorHex)

  // Plinth base
  const plinthH = 0.09
  addRounded(g, w * 0.96, plinthH, d * 0.92, 0, plinthH * 0.5, 0, trimMat, 0.01)

  // Main wardrobe carcass
  const bodyH = h - plinthH - 0.05
  const bodyY = plinthH + bodyH * 0.5
  addRounded(g, w, bodyH, d, 0, bodyY, 0, primary, 0.02)

  // Top architectural cornice
  addRounded(g, w + 0.04, 0.05, d + 0.04, 0, h - 0.025, 0, trimMat, 0.012)

  // 2, 3, or 4 architectural panel doors (wide modern wardrobes get sleek tinted glass center/side panels)
  const doorCount = w >= 2.15 ? 4 : w >= 1.4 ? 3 : 2
  const doorW = (w - 0.06) / doorCount
  const doorMat = new THREE.MeshStandardMaterial({
    color: adjustHex(colorHex, 26),
    roughness: 0.45,
    metalness: 0.04,
    envMapIntensity: 0.82,
  })
  const glassDoorMat = new THREE.MeshStandardMaterial({
    color: adjustHex(colorHex, -46),
    roughness: 0.12,
    metalness: 0.65,
    envMapIntensity: 1.45,
  })

  for (let i = 0; i < doorCount; i++) {
    const dx = -w * 0.5 + 0.03 + doorW * (i + 0.5)
    const isMirrorPanel = doorCount === 4 && i >= 2
    addRounded(
      g,
      doorW - 0.018,
      bodyH - 0.06,
      0.026,
      dx,
      bodyY,
      d * 0.5 + 0.01,
      isMirrorPanel ? glassDoorMat : doorMat,
      0.008
    )
    // Subtle inner molding frame on each door
    addRounded(
      g,
      doorW - 0.12,
      bodyH - 0.24,
      0.012,
      dx,
      bodyY,
      d * 0.5 + 0.022,
      trimMat,
      0.005
    )

    // Sleek vertical brass door handle
    const handleSide = i === 0 ? 1 : -1
    const hx = dx + handleSide * (doorW * 0.36)
    addCyl(g, 0.009, 0.009, 0.42, hx, bodyY - 0.05, d * 0.5 + 0.045, brass, 10)
  }

  return g
}

function buildVase(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  secondaryHex: number
): THREE.Group {
  const g = new THREE.Group()
  const h = dims.height
  const r = dims.width * 0.5

  // Sculpted LatheGeometry profile for an authentic curved ceramic/glass vase
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(r * 0.58, 0.0),
    new THREE.Vector2(r * 0.72, h * 0.12),
    new THREE.Vector2(r * 1.0, h * 0.36),
    new THREE.Vector2(r * 0.92, h * 0.62),
    new THREE.Vector2(r * 0.44, h * 0.8),
    new THREE.Vector2(r * 0.42, h * 0.92),
    new THREE.Vector2(r * 0.56, h),
    new THREE.Vector2(r * 0.46, h),
    new THREE.Vector2(r * 0.34, h * 0.85),
  ]

  const latheGeo = new THREE.LatheGeometry(pts, 32)
  const vaseMesh = new THREE.Mesh(latheGeo, primary)
  vaseMesh.castShadow = true
  vaseMesh.receiveShadow = true
  g.add(vaseMesh)

  // Subtle botanical stems / floral accent rising from the vase opening
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x6c7a5c,
    roughness: 0.75,
  })
  const bloomMat = new THREE.MeshStandardMaterial({
    color: adjustHex(secondaryHex, 36),
    roughness: 0.7,
  })
  const stemConfigs: Array<[number, number, number, number]> = [
    [-0.14, 0.08, h * 0.52, 0.042],
    [0.12, -0.06, h * 0.6, 0.048],
    [0.02, 0.12, h * 0.44, 0.036],
  ]
  for (const [rx, rz, len, bloomR] of stemConfigs) {
    const stemGroup = new THREE.Group()
    stemGroup.position.set(0, h * 0.86, 0)
    stemGroup.rotation.set(rx, 0, rz)
    const stem = addCyl(stemGroup, 0.005, 0.007, len, 0, len * 0.5, 0, stemMat, 8)
    stem.castShadow = false
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(bloomR, 1), bloomMat)
    bloom.position.set(0, len, 0)
    stemGroup.add(bloom)
    g.add(stemGroup)
  }

  return g
}

function buildSofa(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  secondaryHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const brass = makeBrass()
  const accentMat = new THREE.MeshStandardMaterial({
    map: createFabricTexture(secondaryHex),
    roughness: 0.82,
  })

  const legH = 0.14
  const baseH = 0.16
  const seatH = 0.17
  const armW = 0.19
  const innerW = w - armW * 2

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(g, 0.022, 0.014, legH, sx * w * 0.43, legH * 0.5, sz * d * 0.36, brass, 12)
    }
  }

  addRounded(g, w, baseH, d, 0, legH + baseH * 0.5, 0, primary, 0.04)

  const cushCount = w > 1.8 ? 3 : 2
  const cushW = innerW / cushCount
  for (let i = 0; i < cushCount; i++) {
    const cx = -innerW * 0.5 + cushW * (i + 0.5)
    addRounded(g, cushW - 0.018, seatH, d * 0.78, cx, legH + baseH + seatH * 0.5, d * 0.06, primary, 0.06)
    const backC = addRounded(g, cushW - 0.024, h * 0.44, 0.17, cx, legH + baseH + seatH + h * 0.18, -d * 0.32, primary, 0.065)
    backC.rotation.x = -0.16
  }

  const backH = h - legH - baseH
  addRounded(g, w, backH, 0.15, 0, legH + baseH + backH * 0.5, -d * 0.42, primary, 0.055)
  for (const sx of [-1, 1]) {
    addRounded(g, armW, backH * 0.68, d * 0.94, sx * (w * 0.5 - armW * 0.5), legH + baseH + backH * 0.34, 0.02, primary, 0.055)
    const p = addRounded(g, 0.34, 0.32, 0.11, sx * innerW * 0.37, legH + baseH + seatH + 0.15, -d * 0.16, accentMat, 0.05)
    p.rotation.z = sx * 0.16
    p.rotation.y = sx * -0.26
  }

  return g
}

function buildArmchair(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legMat = makeDarkWood(colorHex)
  const legH = 0.24
  const seatH = 0.14

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = addCyl(g, 0.022, 0.015, legH, sx * w * 0.36, legH * 0.5, sz * d * 0.34, legMat, 12)
      leg.rotation.z = sx * -0.07
    }
  }
  addRounded(g, w * 0.92, seatH, d * 0.88, 0, legH + seatH * 0.5, 0, primary, 0.055)
  const backH = h - legH - seatH
  const back = addRounded(g, w * 0.88, backH, 0.14, 0, legH + seatH + backH * 0.46, -d * 0.34, primary, 0.06)
  back.rotation.x = -0.18
  for (const sx of [-1, 1]) {
    addRounded(g, 0.11, backH * 0.54, d * 0.78, sx * w * 0.43, legH + seatH + backH * 0.25, 0, primary, 0.04)
  }
  return g
}

function buildChair(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legMat = makeDarkWood(colorHex)
  const seatY = 0.45

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(g, 0.018, 0.013, seatY, sx * w * 0.38, seatY * 0.5, sz * d * 0.36, legMat, 10)
    }
  }
  addRounded(g, w, 0.06, d * 0.92, 0, seatY + 0.02, 0, primary, 0.025)
  const backH = h - seatY - 0.04
  const back = addRounded(g, w * 0.9, backH, 0.055, 0, seatY + 0.05 + backH * 0.5, -d * 0.4, primary, 0.025)
  back.rotation.x = -0.1
  return g
}

function buildStool(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group()
  const r = dims.width * 0.5
  const brass = makeBrass()
  addCyl(g, r, r, dims.height - 0.05, 0, (dims.height - 0.05) * 0.5 + 0.05, 0, primary, 24)
  addCyl(g, r * 1.02, r * 1.02, 0.05, 0, 0.025, 0, brass, 24)
  return g
}

function buildTable(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number,
  isCoffee: boolean
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legMat = makeDarkWood(colorHex)
  const topT = 0.042
  addRounded(g, w, topT, d, 0, h - topT * 0.5, 0, primary, 0.018)

  if (isCoffee) {
    const brass = makeBrass()
    for (const sx of [-1, 1]) {
      addCyl(g, 0.095, 0.115, h - topT, sx * w * 0.28, (h - topT) * 0.5, 0, legMat, 20)
      addCyl(g, 0.12, 0.12, 0.02, sx * w * 0.28, 0.01, 0, brass, 20)
    }
  } else {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCyl(g, 0.028, 0.02, h - topT, sx * (w * 0.44), (h - topT) * 0.5, sz * (d * 0.4), legMat, 12)
      }
    }
  }
  return g
}

function buildNightstandOrDresser(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const brass = makeBrass()
  const topMat = new THREE.MeshStandardMaterial({
    color: adjustHex(colorHex, 24),
    roughness: 0.28,
    metalness: 0.05,
  })
  const legH = 0.12
  const bodyH = h - legH - 0.025

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(g, 0.018, 0.012, legH, sx * w * 0.4, legH * 0.5, sz * d * 0.36, brass, 10)
    }
  }
  addRounded(g, w, bodyH, d, 0, legH + bodyH * 0.5, 0, primary, 0.022)
  addRounded(g, w + 0.02, 0.025, d + 0.02, 0, h - 0.012, 0, topMat, 0.008)

  const rows = h > 0.7 ? 3 : 2
  const cols = w > 0.95 ? 2 : 1
  const cellW = (w - 0.06) / cols
  const cellH = (bodyH - 0.06) / rows
  const drawerMat = new THREE.MeshStandardMaterial({
    color: adjustHex(colorHex, 12),
    roughness: 0.46,
  })

  for (let r = 0; r < rows; r++) {
    const dy = legH + 0.03 + cellH * (r + 0.5)
    for (let c = 0; c < cols; c++) {
      const dx = -w * 0.5 + 0.03 + cellW * (c + 0.5)
      addRounded(g, cellW - 0.018, cellH - 0.018, 0.02, dx, dy, d * 0.5 + 0.006, drawerMat, 0.008)
      addRounded(g, Math.min(0.18, cellW * 0.35), 0.014, 0.02, dx, dy, d * 0.5 + 0.02, brass, 0.005)
    }
  }

  return g
}

function buildDesk(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const legMat = makeDarkWood(colorHex)
  const brass = makeBrass()
  const drawerH = 0.14
  const legH = h - drawerH

  addRounded(g, w, drawerH, d, 0, legH + drawerH * 0.5, 0, primary, 0.02)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(g, 0.024, 0.016, legH, sx * w * 0.45, legH * 0.5, sz * d * 0.38, legMat, 12)
    }
    addRounded(g, w * 0.38, drawerH * 0.65, 0.018, sx * w * 0.24, legH + drawerH * 0.5, d * 0.5 + 0.006, legMat, 0.006)
    addRounded(g, 0.12, 0.012, 0.018, sx * w * 0.24, legH + drawerH * 0.5, d * 0.5 + 0.018, brass, 0.004)
  }
  return g
}

function buildBookshelf(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, depth: d, height: h } = dims
  const t = 0.032

  // Side uprights + back panel
  for (const sx of [-1, 1]) {
    addRounded(g, t, h, d, sx * (w * 0.5 - t * 0.5), h * 0.5, 0, primary, 0.008)
  }
  addRounded(g, w, h, 0.02, 0, h * 0.5, -d * 0.5 + 0.01, makeDarkWood(colorHex), 0.005)

  const shelves = 5
  const bookColors = [0xb66e54, 0x5c7265, 0x3f4c5c, 0xc9a97c, 0x856655]
  for (let i = 0; i <= shelves; i++) {
    const sy = 0.06 + ((h - 0.1) / shelves) * i
    addRounded(g, w - t, t, d, 0, sy, 0, primary, 0.006)

    // Populate middle shelves with neatly grouped books
    if (i > 0 && i < shelves) {
      for (let b = 0; b < 4; b++) {
        const bh = 0.17 + ((i + b) % 3) * 0.03
        const bm = new THREE.MeshStandardMaterial({
          color: bookColors[(i * 3 + b) % bookColors.length] ?? 0x886655,
          roughness: 0.78,
        })
        addRounded(
          g,
          0.036,
          bh,
          d * 0.62,
          -w * 0.32 + b * 0.044 + (i % 2) * 0.25,
          sy + t * 0.5 + bh * 0.5,
          0,
          bm,
          0.004
        )
      }
    }
  }
  return g
}

function buildTv(dims: DimensionsM): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e1d1c,
    roughness: 0.35,
    metalness: 0.5,
  })
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x101318,
    roughness: 0.08,
    metalness: 0.25,
    envMapIntensity: 1.4,
  })
  addRounded(g, w, h, 0.04, 0, h * 0.5, 0, frameMat, 0.01)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), screenMat)
  screen.position.set(0, h * 0.5, 0.022)
  g.add(screen)
  return g
}

function buildLamp(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial,
  isFloor: boolean
): THREE.Group {
  const g = new THREE.Group()
  const h = dims.height
  const brass = makeBrass()

  if (isFloor) {
    addCyl(g, 0.15, 0.17, 0.04, 0, 0.02, 0, primary, 24)
    addCyl(g, 0.014, 0.016, h * 0.82, 0, h * 0.43, 0, brass, 12)
  } else {
    // Sculpted ceramic table lamp base
    const basePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.075, 0),
      new THREE.Vector2(0.095, h * 0.22),
      new THREE.Vector2(0.065, h * 0.45),
      new THREE.Vector2(0.025, h * 0.56),
    ]
    const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 24), primary)
    baseMesh.castShadow = true
    g.add(baseMesh)
  }

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    emissive: new THREE.Color(0xffc97f),
    emissiveIntensity: 0.95,
    roughness: 0.58,
    side: THREE.DoubleSide,
  })
  const shadeH = isFloor ? 0.28 : h * 0.4
  const shadeR = isFloor ? 0.2 : 0.13
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(shadeR * 0.72, shadeR, shadeH, 24, 1, true),
    shadeMat
  )
  shade.position.set(0, h - shadeH * 0.5, 0)
  shade.userData.preserveEmissive = true
  g.add(shade)

  const pt = new THREE.PointLight(0xffd296, isFloor ? 0.7 : 0.45, 3.8, 1.8)
  pt.position.set(0, h - shadeH * 0.5, 0)
  g.add(pt)

  return g
}

function buildChandelier(dims: DimensionsM): THREE.Group {
  const g = new THREE.Group()
  const brass = makeBrass()
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xfff4df,
    emissive: new THREE.Color(0xffcf88),
    emissiveIntensity: 1.7,
    roughness: 0.2,
  })
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x5c554e, metalness: 0.7 })

  // Local origin at ceiling attachment (0, 0, 0), hanging downward (-Y)
  addCyl(g, 0.16, 0.16, 0.03, 0, -0.015, 0, brass, 24)

  const drop = dims.height
  const rings: Array<{ r: number; rx: number; rz: number; y: number }> = [
    { r: dims.width * 0.48, rx: Math.PI / 2 + 0.14, rz: 0.1, y: -drop + 0.06 },
    { r: dims.width * 0.35, rx: Math.PI / 2 - 0.16, rz: -0.14, y: -drop - 0.04 },
  ]
  for (const rc of rings) {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(rc.r, 0.015, 12, 48), brass)
    outer.position.set(0, rc.y, 0)
    outer.rotation.set(rc.rx, 0, rc.rz)
    g.add(outer)

    const inner = new THREE.Mesh(new THREE.TorusGeometry(rc.r - 0.012, 0.008, 10, 48), ledMat)
    inner.position.copy(outer.position)
    inner.rotation.copy(outer.rotation)
    inner.userData.preserveEmissive = true
    g.add(inner)
  }

  for (const [wx, wz] of [
    [-0.24, -0.16],
    [0.24, 0.16],
    [-0.14, 0.24],
  ] as const) {
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, drop, 6), wireMat)
    wire.position.set(wx, -drop * 0.5, wz)
    g.add(wire)
  }

  return g
}

function buildPlant(
  dims: DimensionsM,
  primary: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group()
  const potH = 0.36
  addCyl(g, 0.18, 0.13, potH, 0, potH * 0.5, 0, primary, 24)
  addCyl(g, 0.16, 0.16, 0.02, 0, potH - 0.01, 0, new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.95 }), 16)

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.85 })
  const stemH = Math.max(0.5, dims.height - potH - 0.25)
  addCyl(g, 0.016, 0.026, stemH, 0, potH + stemH * 0.5, 0, stemMat, 10)

  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x536f4d,
    roughness: 0.62,
    metalness: 0.02,
    envMapIntensity: 0.7,
  })
  const topY = potH + stemH
  const puffs: Array<[number, number, number, number]> = [
    [0, topY + 0.12, 0, 0.22],
    [0.14, topY, 0.1, 0.18],
    [-0.15, topY - 0.03, 0.08, 0.19],
    [0.1, topY - 0.12, -0.13, 0.17],
    [-0.12, topY - 0.15, -0.11, 0.16],
  ]
  for (const [lx, ly, lz, r] of puffs) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat)
    leaf.position.set(lx, ly, lz)
    leaf.scale.set(1.12, 0.78, 1.0)
    leaf.castShadow = true
    g.add(leaf)
  }
  return g
}

function buildMirror(dims: DimensionsM): THREE.Group {
  const g = new THREE.Group()
  const brass = makeBrass()
  const r = Math.min(dims.width, dims.height) * 0.48
  const cy = dims.height * 0.5

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4,
    emissive: new THREE.Color(0xffc780),
    emissiveIntensity: 1.2,
    roughness: 0.3,
  })
  const halo = new THREE.Mesh(new THREE.RingGeometry(r * 0.96, r * 1.07, 40), haloMat)
  halo.position.set(0, cy, 0.005)
  halo.userData.preserveEmissive = true
  g.add(halo)

  const frame = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 12, 44), brass)
  frame.position.set(0, cy, 0.02)
  g.add(frame)

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf2,
    metalness: 0.94,
    roughness: 0.05,
    envMapIntensity: 1.6,
  })
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.01, r - 0.01, 0.018, 40), glassMat)
  glass.rotation.x = Math.PI / 2
  glass.position.set(0, cy, 0.02)
  g.add(glass)

  return g
}

function buildPainting(
  dims: DimensionsM,
  colorHex: number,
  secondaryHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const frameMat = makeDarkWood(0x5a4636)
  addRounded(g, w, h, 0.03, 0, h * 0.5, 0.015, frameMat, 0.006)

  // Procedural minimalist abstract canvas using the sampled colors from the photo
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  if (ctx) {
    ctx.fillStyle = `#${colorHex.toString(16).padStart(6, "0")}`
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = `#${secondaryHex.toString(16).padStart(6, "0")}`
    ctx.beginPath()
    ctx.arc(145, 118, 72, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = "rgba(255,255,255,0.28)"
    ctx.fillRect(28, 158, 180, 42)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.07, h - 0.07),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
  )
  art.position.set(0, h * 0.5, 0.032)
  g.add(art)
  return g
}

function buildRug(
  dims: DimensionsM,
  colorHex: number,
  secondaryHex: number
): THREE.Group {
  const g = new THREE.Group()
  const mat = new THREE.MeshStandardMaterial({
    map: createRugTexture(colorHex, secondaryHex),
    roughness: 0.96,
    metalness: 0,
    envMapIntensity: 0.4,
  })
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(dims.width, 0.016, dims.depth, 2, 0.006),
    mat
  )
  mesh.position.y = 0.008
  mesh.receiveShadow = true
  g.add(mesh)
  return g
}

function buildWindow(dims: DimensionsM): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3b3530,
    roughness: 0.4,
    metalness: 0.5,
  })
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ec,
    emissive: new THREE.Color(0xfff0d4),
    emissiveIntensity: 0.95,
    roughness: 0.1,
  })
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat)
  pane.position.set(0, h * 0.5, 0.018)
  pane.userData.preserveEmissive = true
  g.add(pane)

  for (const mx of [-w * 0.5, 0, w * 0.5]) {
    addRounded(g, 0.04, h + 0.04, 0.05, mx, h * 0.5, 0.025, frameMat, 0.006)
  }
  for (const my of [0, h * 0.5, h]) {
    addRounded(g, w + 0.04, 0.04, 0.05, 0, my, 0.025, frameMat, 0.006)
  }
  return g
}

function buildCurtain(
  dims: DimensionsM,
  colorHex: number
): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const brass = makeBrass()
  const rod = addCyl(g, 0.014, 0.014, w + 0.25, 0, h, 0.05, brass, 14)
  rod.rotation.z = Math.PI / 2

  const curtainMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.9,
    transparent: true,
    opacity: 0.92,
  })
  const pleats = Math.max(5, Math.round(w / 0.11))
  const step = w / pleats
  for (let i = 0; i < pleats; i++) {
    const px = -w * 0.5 + step * (i + 0.5)
    const pleat = addCyl(g, step * 0.48, step * 0.55, h - 0.04, px, (h - 0.04) * 0.5, 0.05, curtainMat, 12)
    pleat.scale.set(1, 1, 0.55)
  }
  return g
}

function buildDoor(dims: DimensionsM, colorHex: number): THREE.Group {
  const g = new THREE.Group()
  const { width: w, height: h } = dims
  const brass = makeBrass()
  const frameMat = makeDarkWood(colorHex)
  const leafMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.48,
    metalness: 0.04,
  })
  addRounded(g, w + 0.1, h + 0.06, 0.04, 0, h * 0.5 + 0.02, 0.015, frameMat, 0.008)
  addRounded(g, w, h, 0.032, 0, h * 0.5, 0.025, leafMat, 0.006)
  addRounded(g, 0.11, 0.02, 0.045, -w * 0.36, 1.0, 0.052, brass, 0.005)
  return g
}

export function buildFurnitureMesh(
  type: FurnitureType,
  dims: DimensionsM,
  colorHex: number,
  secondaryColorHex: number,
  materialStyle: ObjectMaterialStyle = "photo"
): THREE.Group {
  const primary = makePrimaryMaterial(colorHex, type, materialStyle)

  switch (type) {
    case "bed":
      return buildBed(dims, primary, secondaryColorHex)
    case "wardrobe":
      return buildWardrobe(dims, primary, colorHex)
    case "vase":
      return buildVase(dims, primary, secondaryColorHex)
    case "sofa":
      return buildSofa(dims, primary, secondaryColorHex)
    case "armchair":
      return buildArmchair(dims, primary, colorHex)
    case "chair":
      return buildChair(dims, primary, colorHex)
    case "stool":
      return buildStool(dims, primary)
    case "coffee_table":
      return buildTable(dims, primary, colorHex, true)
    case "dining_table":
      return buildTable(dims, primary, colorHex, false)
    case "nightstand":
    case "dresser":
    case "tv_stand":
      return buildNightstandOrDresser(dims, primary, colorHex)
    case "desk":
      return buildDesk(dims, primary, colorHex)
    case "bookshelf":
      return buildBookshelf(dims, primary, colorHex)
    case "tv":
      return buildTv(dims)
    case "lamp":
      return buildLamp(dims, primary, false)
    case "floor_lamp":
      return buildLamp(dims, primary, true)
    case "chandelier":
      return buildChandelier(dims)
    case "plant":
      return buildPlant(dims, primary)
    case "mirror":
      return buildMirror(dims)
    case "painting":
      return buildPainting(dims, colorHex, secondaryColorHex)
    case "rug":
      return buildRug(dims, colorHex, secondaryColorHex)
    case "window":
      return buildWindow(dims)
    case "curtain":
      return buildCurtain(dims, colorHex)
    case "door":
      return buildDoor(dims, colorHex)
  }
}

export function setGroupHighlight(
  group: THREE.Group,
  mode: "none" | "hover" | "selected"
): void {
  const emissiveHex =
    mode === "selected" ? 0xd97757 : mode === "hover" ? 0xc27b61 : 0x000000
  const intensity = mode === "selected" ? 0.24 : mode === "hover" ? 0.12 : 0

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

export function disposeThreeTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose()
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of mats) {
        if (!mat) continue
        if ("map" in mat && mat.map instanceof THREE.Texture) {
          mat.map.dispose()
        }
        mat.dispose()
      }
    }
  })
}
