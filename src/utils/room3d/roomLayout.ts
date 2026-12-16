import * as THREE from "three"
import type {
  DetectedObjectItem,
  MatchedProduct,
  ProjectSelectedProduct,
} from "@/schemas/api"
import {
  inferFurnitureKind,
  parseDimensionsMeters,
  type DimensionsMeters,
  type FurnitureKind,
} from "./furnitureBuilder"
import type { AnalyzedRoomImage } from "./imageAnalyzer"

export interface RoomSize {
  width: number
  depth: number
  height: number
}

export type WallToneId = "cream" | "sand" | "sage" | "white"
export type FloorToneId = "oak" | "walnut" | "marble"
export type CameraPresetId = "corner" | "inside" | "top"

export interface SwatchOption<T extends string> {
  id: T
  label: string
  swatch: string
}

export const WALL_TONES: SwatchOption<WallToneId>[] = [
  { id: "cream", label: "Warm Cream", swatch: "#f7f2eb" },
  { id: "sand", label: "Soft Sand", swatch: "#ede4d8" },
  { id: "sage", label: "Sage Tint", swatch: "#e4ebe3" },
  { id: "white", label: "Crisp White", swatch: "#f9f9f8" },
]

export const FLOOR_TONES: SwatchOption<FloorToneId>[] = [
  { id: "oak", label: "Light Oak", swatch: "#d6b489" },
  { id: "walnut", label: "Walnut", swatch: "#7d583b" },
  { id: "marble", label: "Marble", swatch: "#eceae6" },
]

const WALL_HEX: Record<WallToneId, number> = {
  cream: 0xf7f2eb,
  sand: 0xede4d8,
  sage: 0xe4ebe3,
  white: 0xf9f9f8,
}

export function getRoomSize(roomType: string | undefined): RoomSize {
  const lower = (roomType ?? "").toLowerCase()
  if (lower.includes("bedroom")) {
    return { width: 5.4, depth: 4.8, height: 2.85 }
  }
  if (lower.includes("office")) {
    return { width: 4.8, depth: 4.2, height: 2.8 }
  }
  if (lower.includes("kitchen")) {
    return { width: 5.2, depth: 4.4, height: 2.85 }
  }
  return { width: 6.2, depth: 5.2, height: 2.95 }
}

function createFloorTexture(tone: FloorToneId): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")

  if (ctx) {
    if (tone === "marble") {
      ctx.fillStyle = "#eeece8"
      ctx.fillRect(0, 0, 512, 512)

      // Tile grid
      ctx.strokeStyle = "rgba(130, 125, 118, 0.25)"
      ctx.lineWidth = 2
      for (let i = 0; i <= 512; i += 128) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i, 512)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, i)
        ctx.lineTo(512, i)
        ctx.stroke()
      }

      // Soft marble veining
      ctx.strokeStyle = "rgba(155, 148, 138, 0.18)"
      ctx.lineWidth = 2
      for (let v = 0; v < 12; v++) {
        ctx.beginPath()
        const startY = (v * 47) % 512
        ctx.moveTo(0, startY)
        ctx.bezierCurveTo(
          160,
          startY + ((v % 3) - 1) * 35,
          340,
          startY - ((v % 2) - 0.5) * 40,
          512,
          startY + 18
        )
        ctx.stroke()
      }
    } else {
      const base = tone === "walnut" ? "#7a563a" : "#d4b287"
      const grainA =
        tone === "walnut"
          ? "rgba(48, 28, 15, 0.16)"
          : "rgba(145, 108, 66, 0.14)"
      const seam =
        tone === "walnut"
          ? "rgba(35, 20, 10, 0.35)"
          : "rgba(120, 88, 52, 0.24)"

      ctx.fillStyle = base
      ctx.fillRect(0, 0, 512, 512)

      const plankH = 64
      for (let row = 0; row < 8; row++) {
        const y = row * plankH
        // Slight per-plank shade variance
        ctx.fillStyle =
          row % 2 === 0
            ? "rgba(255,255,255,0.035)"
            : "rgba(0,0,0,0.035)"
        ctx.fillRect(0, y, 512, plankH)

        // Wood grain lines
        ctx.fillStyle = grainA
        for (let g = 0; g < 6; g++) {
          ctx.fillRect(0, y + 6 + g * 10, 512, 1.5)
        }

        // Horizontal plank seam
        ctx.fillStyle = seam
        ctx.fillRect(0, y, 512, 2)

        // Staggered vertical plank joint
        const jointX = ((row * 173 + 90) % 440) + 36
        ctx.fillRect(jointX, y, 2, plankH)
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  tex.anisotropy = 4
  return tex
}

export interface WallEntry {
  id: "north" | "south" | "west" | "east"
  group: THREE.Group
  center: THREE.Vector3
  inwardNormal: THREE.Vector3
}

export interface RoomEnclosure {
  roomGroup: THREE.Group
  floorMesh: THREE.Mesh
  ceilingMesh: THREE.Mesh
  northWallGroup: THREE.Group
  wallEntries: WallEntry[]
  roomSize: RoomSize
  updateWallTone: (tone: WallToneId) => void
  updateFloorTone: (tone: FloorToneId) => void
  setCustomWallColor: (hex: number) => void
  setCustomFloorTint: (hex: number) => void
}

export function buildRoomEnclosure(
  roomType: string | undefined,
  initialWallTone: WallToneId,
  initialFloorTone: FloorToneId
): RoomEnclosure {
  const roomSize = getRoomSize(roomType)
  const { width: W, depth: D, height: H } = roomSize
  const wallT = 0.12
  const baseboardH = 0.11

  const roomGroup = new THREE.Group()
  roomGroup.name = "room-enclosure"

  // Floor
  const floorTex = createFloorTexture(initialFloorTone)
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: initialFloorTone === "marble" ? 0.28 : 0.62,
    metalness: initialFloorTone === "marble" ? 0.06 : 0.02,
  })
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat)
  floorMesh.rotation.x = -Math.PI / 2
  floorMesh.receiveShadow = true
  floorMesh.name = "room-floor"
  roomGroup.add(floorMesh)

  // Subtle floor base slab underneath so edges look architectural
  const slabMat = new THREE.MeshStandardMaterial({
    color: 0xe4ddd4,
    roughness: 0.9,
  })
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(W + wallT * 2, 0.08, D + wallT * 2),
    slabMat
  )
  slab.position.set(0, -0.045, 0)
  slab.receiveShadow = true
  roomGroup.add(slab)

  // Shared wall & baseboard materials
  const wallMat = new THREE.MeshStandardMaterial({
    color: WALL_HEX[initialWallTone],
    roughness: 0.9,
    metalness: 0.01,
  })
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0ea,
    roughness: 0.65,
    metalness: 0.02,
  })

  const wallEntries: WallEntry[] = []

  const makeWall = (
    id: WallEntry["id"],
    length: number,
    pos: THREE.Vector3,
    rotY: number,
    inwardNormal: THREE.Vector3,
    withWindow = false
  ) => {
    const wg = new THREE.Group()
    wg.position.copy(pos)
    wg.rotation.y = rotY

    const wallMesh = new THREE.Mesh(
      new THREE.BoxGeometry(length, H, wallT),
      wallMat
    )
    wallMesh.position.set(0, H * 0.5, 0)
    wallMesh.receiveShadow = true
    wallMesh.castShadow = true
    wg.add(wallMesh)

    // Baseboard on inward face (+Z in wall local space)
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(length, baseboardH, 0.024),
      baseboardMat
    )
    trim.position.set(0, baseboardH * 0.5, wallT * 0.5 + 0.012)
    trim.receiveShadow = true
    wg.add(trim)

    // Architectural window with soft daylight glow on the west wall
    if (withWindow) {
      const winW = Math.min(2.1, length * 0.45)
      const winH = 1.45
      const winY = 1.62
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0xfaf8f5,
        roughness: 0.5,
      })
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xfff8ec,
        emissive: new THREE.Color(0xfff1da),
        emissiveIntensity: 0.72,
        roughness: 0.15,
      })

      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(winW, winH),
        glassMat
      )
      pane.position.set(0, winY, wallT * 0.5 + 0.016)
      wg.add(pane)

      // Outer frame + center mullions
      const frameDepth = 0.045
      const barT = 0.055
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(winW + barT * 2, barT, frameDepth),
        frameMat
      )
      topBar.position.set(0, winY + winH * 0.5 + barT * 0.5, wallT * 0.5 + 0.02)
      wg.add(topBar)

      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(winW + barT * 2.4, barT * 1.1, frameDepth * 1.6),
        frameMat
      )
      sill.position.set(0, winY - winH * 0.5 - barT * 0.5, wallT * 0.5 + 0.03)
      sill.castShadow = true
      wg.add(sill)

      for (const sx of [-1, 1]) {
        const side = new THREE.Mesh(
          new THREE.BoxGeometry(barT, winH, frameDepth),
          frameMat
        )
        side.position.set(sx * (winW * 0.5 + barT * 0.5), winY, wallT * 0.5 + 0.02)
        wg.add(side)
      }

      const vMullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, winH, 0.03),
        frameMat
      )
      vMullion.position.set(0, winY, wallT * 0.5 + 0.022)
      wg.add(vMullion)

      const hMullion = new THREE.Mesh(
        new THREE.BoxGeometry(winW, 0.03, 0.03),
        frameMat
      )
      hMullion.position.set(0, winY + 0.12, wallT * 0.5 + 0.022)
      wg.add(hMullion)
    }

    roomGroup.add(wg)
    wallEntries.push({
      id,
      group: wg,
      center: new THREE.Vector3(pos.x, H * 0.5, pos.z),
      inwardNormal,
    })
  }

  // North (back, -Z), South (front, +Z), West (left, -X), East (right, +X)
  makeWall(
    "north",
    W + wallT * 2,
    new THREE.Vector3(0, 0, -D * 0.5 - wallT * 0.5),
    0,
    new THREE.Vector3(0, 0, 1)
  )
  makeWall(
    "south",
    W + wallT * 2,
    new THREE.Vector3(0, 0, D * 0.5 + wallT * 0.5),
    Math.PI,
    new THREE.Vector3(0, 0, -1)
  )
  makeWall(
    "west",
    D,
    new THREE.Vector3(-W * 0.5 - wallT * 0.5, 0, 0),
    Math.PI / 2,
    new THREE.Vector3(1, 0, 0),
    true
  )
  makeWall(
    "east",
    D,
    new THREE.Vector3(W * 0.5 + wallT * 0.5, 0, 0),
    -Math.PI / 2,
    new THREE.Vector3(-1, 0, 0)
  )

  // Ceiling (visible when looking from inside, auto-hidden from above)
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xfbf9f6,
    roughness: 0.95,
    side: THREE.FrontSide,
  })
  const ceilingMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat)
  ceilingMesh.rotation.x = Math.PI / 2
  ceilingMesh.position.set(0, H, 0)
  roomGroup.add(ceilingMesh)

  const updateWallTone = (tone: WallToneId) => {
    wallMat.color.setHex(WALL_HEX[tone])
    wallMat.needsUpdate = true
  }

  const updateFloorTone = (tone: FloorToneId) => {
    const oldMap = floorMat.map
    const nextMap = createFloorTexture(tone)
    floorMat.map = nextMap
    floorMat.color.setHex(0xffffff)
    floorMat.roughness = tone === "marble" ? 0.28 : 0.62
    floorMat.metalness = tone === "marble" ? 0.06 : 0.02
    floorMat.needsUpdate = true
    if (oldMap) oldMap.dispose()
  }

  const setCustomWallColor = (hex: number) => {
    wallMat.color.setHex(hex)
    wallMat.needsUpdate = true
  }

  const setCustomFloorTint = (hex: number) => {
    floorMat.color.setHex(hex)
    floorMat.needsUpdate = true
  }

  const northWallGroup = wallEntries[0]?.group ?? roomGroup

  return {
    roomGroup,
    floorMesh,
    ceilingMesh,
    northWallGroup,
    wallEntries,
    roomSize,
    updateWallTone,
    updateFloorTone,
    setCustomWallColor,
    setCustomFloorTint,
  }
}

export function buildPhotoReliefBackdrop(
  analyzed: AnalyzedRoomImage,
  roomSize: RoomSize
): THREE.Mesh {
  const segX = Math.max(1, analyzed.depthWidth - 1)
  const segY = Math.max(1, analyzed.depthHeight - 1)
  const geo = new THREE.PlaneGeometry(
    roomSize.width - 0.04,
    roomSize.height - 0.04,
    segX,
    segY
  )

  const posAttr = geo.attributes.position
  if (posAttr) {
    const count = posAttr.count
    for (let i = 0; i < count; i++) {
      const depth = analyzed.depthData[i] ?? 0
      // Subtle 3D relief depth toward the room interior (+Z in north wall local space)
      posAttr.setZ(i, depth * 0.55)
    }
    posAttr.needsUpdate = true
  }
  geo.computeVertexNormals()

  const mat = new THREE.MeshStandardMaterial({
    map: analyzed.texture,
    roughness: 0.72,
    metalness: 0.02,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = "photo-relief-backdrop"
  // North wall has thickness 0.12 so its inward face sits at local z = +0.06
  mesh.position.set(0, roomSize.height * 0.5, 0.085)
  mesh.receiveShadow = true
  return mesh
}

const _toCamera = new THREE.Vector3()

export function updateWallCutaway(
  wallEntries: WallEntry[],
  ceilingMesh: THREE.Mesh,
  camera: THREE.Camera,
  forceHideCeiling = false
): void {
  for (const wall of wallEntries) {
    _toCamera.subVectors(camera.position, wall.center)
    // Hide walls whose inward normal points away from the camera so orbiting
    // around the exterior always opens a clean cutaway into the room.
    wall.group.visible = _toCamera.dot(wall.inwardNormal) > -0.15
  }

  ceilingMesh.visible =
    !forceHideCeiling && camera.position.y < ceilingMesh.position.y - 0.1
}

export function buildRoomLighting(
  scene: THREE.Scene,
  roomSize: RoomSize
): THREE.Group {
  const lightGroup = new THREE.Group()
  lightGroup.name = "room-lights"

  const hemi = new THREE.HemisphereLight(0xfffaf2, 0xd8cbbd, 1.05)
  hemi.position.set(0, roomSize.height + 1, 0)
  lightGroup.add(hemi)

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.45)
  keyLight.position.set(-roomSize.width * 0.9, roomSize.height * 2.1, roomSize.depth * 0.75)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.width = 2048
  keyLight.shadow.mapSize.height = 2048
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 20
  const halfSpan = Math.max(roomSize.width, roomSize.depth) * 0.8
  keyLight.shadow.camera.left = -halfSpan
  keyLight.shadow.camera.right = halfSpan
  keyLight.shadow.camera.top = halfSpan
  keyLight.shadow.camera.bottom = -halfSpan
  keyLight.shadow.bias = -0.0005
  keyLight.shadow.normalBias = 0.02
  lightGroup.add(keyLight)

  const warmFill = new THREE.PointLight(0xffdfb8, 0.75, 11, 1.6)
  warmFill.position.set(roomSize.width * 0.18, roomSize.height - 0.45, -roomSize.depth * 0.12)
  lightGroup.add(warmFill)

  scene.add(lightGroup)
  return lightGroup
}

export function getCameraPreset(
  preset: CameraPresetId,
  roomSize: RoomSize
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { width: W, depth: D, height: H } = roomSize

  if (preset === "inside") {
    return {
      position: new THREE.Vector3(W * 0.3, 1.52, D * 0.38),
      target: new THREE.Vector3(-W * 0.1, 0.78, -D * 0.15),
    }
  }

  if (preset === "top") {
    return {
      position: new THREE.Vector3(0.01, Math.max(W, D) * 1.25, 0.01),
      target: new THREE.Vector3(0, 0, 0),
    }
  }

  // Default "corner" cutaway interior view
  return {
    position: new THREE.Vector3(W * 0.85, H * 1.42, D * 0.92),
    target: new THREE.Vector3(0, 0.55, 0),
  }
}

export interface SceneFurnitureSpec {
  instanceId: string
  product: MatchedProduct
  kind: FurnitureKind
  dimensions: DimensionsMeters
  isPreviewOnly: boolean
}

export interface PlacedFurnitureSpec extends SceneFurnitureSpec {
  position: { x: number; z: number }
  rotationY: number
}

const MAX_INSTANCES_PER_PRODUCT = 4

export function resolveSceneItems(
  detectedItems: DetectedObjectItem[],
  selectedProducts: ProjectSelectedProduct[]
): SceneFurnitureSpec[] {
  const specs: SceneFurnitureSpec[] = []

  if (selectedProducts.length > 0) {
    for (const sp of selectedProducts) {
      const qty = Math.min(
        MAX_INSTANCES_PER_PRODUCT,
        Math.max(1, sp.quantity || 1)
      )
      const kind = inferFurnitureKind(sp.category, sp.name)
      const dimensions = parseDimensionsMeters(sp.dimensions, kind)
      for (let i = 0; i < qty; i++) {
        specs.push({
          instanceId: `${sp.id}::${i}`,
          product: sp,
          kind,
          dimensions,
          isPreviewOnly: false,
        })
      }
    }
    return specs
  }

  // Fallback preview: show top matched recommendation per detected item so
  // designers can inspect the detected room immediately before selecting SKUs.
  for (const item of detectedItems) {
    const topMatch = item.matchedProducts[0]
    const product: MatchedProduct = topMatch ?? {
      id: `detected-${item.id}`,
      name: item.label,
      price: 0,
      vendor: "Detected Item",
      category: item.category,
      material: "",
      dimensions: "",
      description: "Detected from your 2D room image. Select a matched product below to price it.",
      imageUrl: item.cropUrl,
      image: item.cropUrl,
      similarity: 1,
    }
    const kind = inferFurnitureKind(
      topMatch ? `${item.category} ${topMatch.category}` : item.category,
      product.name
    )
    const dimensions = parseDimensionsMeters(product.dimensions, kind)
    specs.push({
      instanceId: `preview-${item.id}`,
      product,
      kind,
      dimensions,
      isPreviewOnly: true,
    })
  }

  return specs
}

interface AnchorSlot {
  x: number
  z: number
  rotY: number
}

function getRoomAnchors(
  roomType: string | undefined,
  roomSize: RoomSize
): Record<FurnitureKind, AnchorSlot[]> {
  const hw = roomSize.width * 0.5
  const hd = roomSize.depth * 0.5
  const lower = (roomType ?? "").toLowerCase()

  if (lower.includes("bedroom")) {
    return {
      bed: [{ x: 0, z: -hd + 1.18, rotY: 0 }],
      rug: [{ x: 0, z: 0.25, rotY: 0 }],
      table: [
        { x: -1.35, z: -hd + 0.42, rotY: 0 },
        { x: 1.35, z: -hd + 0.42, rotY: 0 },
      ],
      lamp: [
        { x: -1.65, z: -hd + 0.45, rotY: 0 },
        { x: 1.65, z: -hd + 0.45, rotY: 0 },
      ],
      storage: [
        { x: hw - 0.38, z: 0.1, rotY: -Math.PI / 2 },
        { x: 0, z: hd - 0.4, rotY: Math.PI },
      ],
      chair: [{ x: -hw + 0.72, z: hd - 0.85, rotY: Math.PI * 0.72 }],
      desk: [{ x: -hw + 0.55, z: 0.75, rotY: Math.PI / 2 }],
      sofa: [{ x: 0, z: hd - 0.85, rotY: Math.PI }],
      decor: [{ x: hw - 0.5, z: -hd + 0.55, rotY: 0 }],
      fallback: [{ x: 0, z: 0.75, rotY: 0 }],
    }
  }

  if (lower.includes("office")) {
    return {
      desk: [{ x: 0, z: -hd + 0.75, rotY: 0 }],
      chair: [
        { x: 0, z: -hd + 1.55, rotY: Math.PI },
        { x: hw - 0.78, z: hd - 0.85, rotY: -Math.PI * 0.7 },
      ],
      storage: [
        { x: hw - 0.36, z: -0.25, rotY: -Math.PI / 2 },
        { x: -hw + 0.36, z: 0.45, rotY: Math.PI / 2 },
      ],
      lamp: [
        { x: -hw + 0.52, z: -hd + 0.52, rotY: 0 },
        { x: hw - 0.52, z: hd - 0.52, rotY: 0 },
      ],
      rug: [{ x: 0, z: 0.2, rotY: 0 }],
      sofa: [{ x: 0, z: hd - 0.75, rotY: Math.PI }],
      table: [{ x: 0, z: 0.35, rotY: 0 }],
      bed: [{ x: 0, z: 0, rotY: 0 }],
      decor: [{ x: hw - 0.5, z: -hd + 0.5, rotY: 0 }],
      fallback: [{ x: -0.9, z: 0.7, rotY: 0 }],
    }
  }

  // Living Room / Kitchen default
  return {
    rug: [{ x: 0, z: 0.1, rotY: 0 }],
    sofa: [
      { x: 0, z: -hd + 0.72, rotY: 0 },
      { x: -hw + 0.72, z: 0.25, rotY: Math.PI / 2 },
    ],
    table: [
      { x: 0, z: 0.18, rotY: 0 },
      { x: 1.55, z: -hd + 0.75, rotY: 0 },
    ],
    storage: [
      { x: 0, z: hd - 0.4, rotY: Math.PI },
      { x: hw - 0.38, z: -0.1, rotY: -Math.PI / 2 },
    ],
    chair: [
      { x: hw - 0.92, z: 0.15, rotY: -Math.PI * 0.65 },
      { x: -hw + 0.92, z: 0.35, rotY: Math.PI * 0.65 },
    ],
    lamp: [
      { x: -hw + 0.55, z: -hd + 0.55, rotY: 0 },
      { x: hw - 0.55, z: -hd + 0.55, rotY: 0 },
    ],
    desk: [{ x: hw - 0.82, z: -hd + 0.7, rotY: -Math.PI / 2 }],
    bed: [{ x: 0, z: -hd + 1.15, rotY: 0 }],
    decor: [
      { x: hw - 0.55, z: hd - 0.55, rotY: 0 },
      { x: -hw + 0.55, z: hd - 0.55, rotY: 0 },
    ],
    fallback: [
      { x: -1.1, z: 0.85, rotY: 0 },
      { x: 1.1, z: 0.85, rotY: 0 },
    ],
  }
}

export function clampToRoomBounds(
  x: number,
  z: number,
  dims: DimensionsMeters,
  rotY: number,
  roomSize: RoomSize
): { x: number; z: number } {
  const cos = Math.abs(Math.cos(rotY))
  const sin = Math.abs(Math.sin(rotY))
  const halfW = (dims.width * cos + dims.depth * sin) * 0.5
  const halfD = (dims.width * sin + dims.depth * cos) * 0.5
  const margin = 0.14

  const maxX = Math.max(0, roomSize.width * 0.5 - halfW - margin)
  const maxZ = Math.max(0, roomSize.depth * 0.5 - halfD - margin)

  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    z: Math.min(maxZ, Math.max(-maxZ, z)),
  }
}

export function computeFurniturePlacements(
  roomType: string | undefined,
  items: SceneFurnitureSpec[],
  roomSize: RoomSize
): PlacedFurnitureSpec[] {
  const anchors = getRoomAnchors(roomType, roomSize)
  const usedCounts: Record<FurnitureKind, number> = {
    sofa: 0,
    chair: 0,
    table: 0,
    desk: 0,
    bed: 0,
    lamp: 0,
    rug: 0,
    storage: 0,
    decor: 0,
    fallback: 0,
  }

  const placed: PlacedFurnitureSpec[] = []
  // Track occupied non-rug circles on the floor for simple collision nudging
  const occupied: Array<{ x: number; z: number; r: number }> = []

  for (const item of items) {
    const kindSlots = anchors[item.kind]
    const idx = usedCounts[item.kind]
    usedCounts[item.kind] = idx + 1

    const slot = kindSlots[idx]
    let x = slot ? slot.x : ((idx % 3) - 1) * 1.15
    let z = slot ? slot.z : (Math.floor(idx / 3) - 0.5) * 1.1
    const rotY = slot ? slot.rotY : 0

    // Collision avoidance for solid furniture (rugs lie flat under furniture)
    if (item.kind !== "rug") {
      const radius = Math.max(item.dimensions.width, item.dimensions.depth) * 0.44
      for (let attempt = 0; attempt < 10; attempt++) {
        const colliding = occupied.find((o) => {
          const dx = x - o.x
          const dz = z - o.z
          return Math.hypot(dx, dz) < radius + o.r + 0.12
        })
        if (!colliding) break

        const angle = (attempt * Math.PI) / 4 + 0.4
        const step = radius + colliding.r + 0.18
        x = colliding.x + Math.cos(angle) * step
        z = colliding.z + Math.sin(angle) * step
        const clamped = clampToRoomBounds(x, z, item.dimensions, rotY, roomSize)
        x = clamped.x
        z = clamped.z
      }
      occupied.push({ x, z, r: radius })
    }

    const clamped = clampToRoomBounds(x, z, item.dimensions, rotY, roomSize)
    placed.push({
      ...item,
      position: clamped,
      rotationY: rotY,
    })
  }

  return placed
}
