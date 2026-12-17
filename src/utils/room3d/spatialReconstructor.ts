import * as THREE from "three"
import { DEFAULT_FURNITURE_DIMS } from "./meshFactory"
import {
  createFloorSurfaceTexture,
  createWallSurfaceTexture,
} from "./proceduralTextures"
import {
  getPlacementMode,
  type CameraPresetId,
  type DetectedRoomElement,
  type FurnitureType,
  type LightingMoodId,
  type Placed3DObject,
  type RoomDimensions,
  type RoomFinishSettings,
} from "./types"

export interface WallSegment {
  id: "north" | "south" | "west" | "east"
  group: THREE.Group
  center: THREE.Vector3
  inwardNormal: THREE.Vector3
}

export interface DynamicRoomShell {
  group: THREE.Group
  floorMesh: THREE.Mesh
  ceilingGroup: THREE.Group
  wallSegments: WallSegment[]
  dims: RoomDimensions
  applyFinish: (finish: RoomFinishSettings) => void
  dispose: () => void
}

export interface DynamicLightingRig {
  group: THREE.Group
  update: (mood: LightingMoodId, brightness: number) => void
}

export function getRoomDimensions(roomType: string | undefined): RoomDimensions {
  const lower = (roomType ?? "").toLowerCase()
  if (lower.includes("bedroom")) return { width: 5.8, depth: 5.0, height: 3.0 }
  if (lower.includes("office")) return { width: 5.0, depth: 4.4, height: 2.9 }
  if (lower.includes("kitchen")) return { width: 5.4, depth: 4.6, height: 2.95 }
  return { width: 6.2, depth: 5.2, height: 3.0 }
}

/**
 * Builds a clean, customizable architectural 3D room shell with NO hardcoded
 * fake furniture, windows, doors, or curtains — only customizable walls,
 * baseboards, flooring, and ceiling whose finishes update live at 60fps.
 */
export function buildDynamicRoomShell(
  dims: RoomDimensions,
  initialFinish: RoomFinishSettings
): DynamicRoomShell {
  const { width: W, depth: D, height: H } = dims
  const wallT = 0.14
  const baseH = 0.11

  const group = new THREE.Group()
  group.name = "dynamic-room-shell"

  // Floor
  const floorMat = new THREE.MeshStandardMaterial({
    roughness: 0.45,
    metalness: 0.04,
    envMapIntensity: 0.85,
  })
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat)
  floorMesh.rotation.x = -Math.PI / 2
  floorMesh.receiveShadow = true
  floorMesh.name = "room-floor"
  group.add(floorMesh)

  // Architectural base plinth
  const slabMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc5,
    roughness: 0.85,
  })
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(W + wallT * 2, 0.1, D + wallT * 2),
    slabMat
  )
  slab.position.set(0, -0.055, 0)
  slab.receiveShadow = true
  group.add(slab)

  // Shared materials for walls, accent feature wall, and trim
  const sideWallMat = new THREE.MeshStandardMaterial({
    color: initialFinish.wallColor,
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.55,
  })
  const accentWallMat = new THREE.MeshStandardMaterial({
    color: initialFinish.accentWallColor,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.6,
  })
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: initialFinish.baseboardColor,
    roughness: 0.55,
    metalness: 0.02,
  })

  // Optional decorative wall-style groups mounted on the North accent wall
  const northDecorGroup = new THREE.Group()
  northDecorGroup.name = "north-wall-style-decor"

  const wallSegments: WallSegment[] = []

  const addWall = (
    id: WallSegment["id"],
    length: number,
    pos: THREE.Vector3,
    rotY: number,
    inwardNormal: THREE.Vector3
  ) => {
    const wg = new THREE.Group()
    wg.position.copy(pos)
    wg.rotation.y = rotY

    const mat = id === "north" ? accentWallMat : sideWallMat
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(length, H, wallT), mat)
    wallMesh.position.set(0, H * 0.5, 0)
    wallMesh.receiveShadow = true
    wallMesh.castShadow = true
    wg.add(wallMesh)

    const baseboard = new THREE.Mesh(
      new THREE.BoxGeometry(length, baseH, 0.024),
      baseboardMat
    )
    baseboard.position.set(0, baseH * 0.5, wallT * 0.5 + 0.012)
    baseboard.receiveShadow = true
    wg.add(baseboard)

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.06, 0.036),
      baseboardMat
    )
    crown.position.set(0, H - 0.03, wallT * 0.5 + 0.018)
    wg.add(crown)

    if (id === "north") {
      northDecorGroup.position.set(0, 0, wallT * 0.5 + 0.012)
      wg.add(northDecorGroup)
    }

    group.add(wg)
    wallSegments.push({
      id,
      group: wg,
      center: new THREE.Vector3(pos.x, H * 0.5, pos.z),
      inwardNormal,
    })
  }

  addWall("north", W + wallT * 2, new THREE.Vector3(0, 0, -D * 0.5 - wallT * 0.5), 0, new THREE.Vector3(0, 0, 1))
  addWall("south", W + wallT * 2, new THREE.Vector3(0, 0, D * 0.5 + wallT * 0.5), Math.PI, new THREE.Vector3(0, 0, -1))
  addWall("west", D, new THREE.Vector3(-W * 0.5 - wallT * 0.5, 0, 0), Math.PI / 2, new THREE.Vector3(1, 0, 0))
  addWall("east", D, new THREE.Vector3(W * 0.5 + wallT * 0.5, 0, 0), -Math.PI / 2, new THREE.Vector3(-1, 0, 0))

  // Ceiling + toggleable LED cove tray
  const ceilingGroup = new THREE.Group()
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: initialFinish.ceilingColor,
    roughness: 0.92,
    side: THREE.FrontSide,
  })
  const ceilingPlane = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat)
  ceilingPlane.rotation.x = Math.PI / 2
  ceilingPlane.position.set(0, H, 0)
  ceilingGroup.add(ceilingPlane)

  const coveGroup = new THREE.Group()
  const soffitD = 0.12
  const soffitW = 0.38
  const soffitMat = new THREE.MeshStandardMaterial({
    color: initialFinish.ceilingColor,
    roughness: 0.9,
  })
  const coveLedMat = new THREE.MeshStandardMaterial({
    color: 0xffe8c6,
    emissive: new THREE.Color(0xffc375),
    emissiveIntensity: 1.7,
    roughness: 0.2,
  })
  const bars: Array<[number, number, number, number]> = [
    [W, soffitW, 0, -D * 0.5 + soffitW * 0.5],
    [W, soffitW, 0, D * 0.5 - soffitW * 0.5],
    [soffitW, D - soffitW * 2, -W * 0.5 + soffitW * 0.5, 0],
    [soffitW, D - soffitW * 2, W * 0.5 - soffitW * 0.5, 0],
  ]
  for (const [bw, bd, bx, bz] of bars) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(bw, soffitD, bd), soffitMat)
    s.position.set(bx, H - soffitD * 0.5, bz)
    coveGroup.add(s)
  }
  const innerW = W - soffitW * 2
  const innerD = D - soffitW * 2
  const strips: Array<[number, number, number, number]> = [
    [innerW, 0.02, 0, -innerD * 0.5],
    [innerW, 0.02, 0, innerD * 0.5],
    [0.02, innerD, -innerW * 0.5, 0],
    [0.02, innerD, innerW * 0.5, 0],
  ]
  for (const [sw, sd, sx, sz] of strips) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.022, sd), coveLedMat)
    st.position.set(sx, H - soffitD + 0.026, sz)
    st.userData.preserveEmissive = true
    coveGroup.add(st)
  }
  ceilingGroup.add(coveGroup)
  group.add(ceilingGroup)

  const clearNorthDecor = () => {
    while (northDecorGroup.children.length > 0) {
      const child = northDecorGroup.children[0]
      if (!child) break
      northDecorGroup.remove(child)
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        if (child.material instanceof THREE.Material) {
          child.material.dispose()
        }
      }
    }
  }

  const rebuildNorthDecor = (finish: RoomFinishSettings) => {
    clearNorthDecor()
    if (finish.wallStyle === "wood_slats") {
      const slatMat = new THREE.MeshStandardMaterial({
        color: 0x9b7450,
        roughness: 0.48,
        metalness: 0.04,
      })
      const count = Math.floor((W - 0.5) / 0.14)
      const startX = -((count - 1) * 0.14) * 0.5
      for (let i = 0; i < count; i++) {
        const slat = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, H - 0.22, 0.028),
          slatMat
        )
        slat.position.set(startX + i * 0.14, H * 0.5, 0.01)
        slat.castShadow = true
        slat.receiveShadow = true
        northDecorGroup.add(slat)
      }
    } else if (finish.wallStyle === "wainscot") {
      const frameMat = new THREE.MeshStandardMaterial({
        color: finish.baseboardColor,
        roughness: 0.6,
      })
      const panels = 3
      const panelW = (W - 0.8) / panels
      const panelH = H - 0.72
      for (let i = 0; i < panels; i++) {
        const cx = -((panels - 1) * (panelW + 0.16)) * 0.5 + i * (panelW + 0.16)
        const cy = H * 0.5 + 0.02
        const t = 0.042
        const top = new THREE.Mesh(new THREE.BoxGeometry(panelW, t, 0.026), frameMat)
        top.position.set(cx, cy + panelH * 0.5, 0.01)
        northDecorGroup.add(top)
        const bot = new THREE.Mesh(new THREE.BoxGeometry(panelW, t, 0.026), frameMat)
        bot.position.set(cx, cy - panelH * 0.5, 0.01)
        northDecorGroup.add(bot)
        for (const sx of [-1, 1]) {
          const side = new THREE.Mesh(new THREE.BoxGeometry(t, panelH, 0.026), frameMat)
          side.position.set(cx + sx * (panelW * 0.5 - t * 0.5), cy, 0.01)
          northDecorGroup.add(side)
        }
      }
    }
  }

  let lastWallStyle = ""
  let lastWallColor = ""
  let lastAccentColor = ""
  let lastFloorKey = ""

  const applyFinish = (finish: RoomFinishSettings) => {
    // 1. Walls
    const wallChanged =
      finish.wallStyle !== lastWallStyle ||
      finish.wallColor !== lastWallColor ||
      finish.accentWallColor !== lastAccentColor

    if (wallChanged) {
      const prevSideMap = sideWallMat.map
      const prevAccentMap = accentWallMat.map
      const nextSideMap = createWallSurfaceTexture(finish.wallStyle, finish.wallColor)
      const nextAccentMap = createWallSurfaceTexture(finish.wallStyle, finish.accentWallColor)

      sideWallMat.map = nextSideMap
      sideWallMat.color.set(nextSideMap ? "#ffffff" : finish.wallColor)
      sideWallMat.needsUpdate = true

      accentWallMat.map = nextAccentMap
      accentWallMat.color.set(nextAccentMap ? "#ffffff" : finish.accentWallColor)
      accentWallMat.needsUpdate = true

      if (prevSideMap) prevSideMap.dispose()
      if (prevAccentMap) prevAccentMap.dispose()

      rebuildNorthDecor(finish)
      lastWallStyle = finish.wallStyle
      lastWallColor = finish.wallColor
      lastAccentColor = finish.accentWallColor
    }

    baseboardMat.color.set(finish.baseboardColor)
    ceilingMat.color.set(finish.ceilingColor)
    soffitMat.color.set(finish.ceilingColor)
    coveGroup.visible = finish.ceilingCoveLed

    // 2. Floor (Ceramic / Marble / Parquet / Oak / Walnut / Terrazzo + Gloss)
    const floorKey = `${finish.floorType}|${finish.floorColor}|${finish.tileSize}`
    if (floorKey !== lastFloorKey) {
      const prevFloorMap = floorMat.map
      floorMat.map = createFloorSurfaceTexture(
        finish.floorType,
        finish.floorColor,
        finish.tileSize
      )
      floorMat.color.setHex(0xffffff)
      floorMat.needsUpdate = true
      if (prevFloorMap) prevFloorMap.dispose()
      lastFloorKey = floorKey
    }

    const g = Math.max(0, Math.min(1, finish.floorGloss))
    floorMat.roughness = 0.82 - g * 0.68 // 0 = matte (0.82), 1 = glossy ceramic/marble (0.14)
    floorMat.metalness = 0.02 + g * 0.08
    floorMat.envMapIntensity = 0.45 + g * 1.15
  }

  applyFinish(initialFinish)

  const dispose = () => {
    clearNorthDecor()
    floorMat.map?.dispose()
    sideWallMat.map?.dispose()
    accentWallMat.map?.dispose()
  }

  return {
    group,
    floorMesh,
    ceilingGroup,
    wallSegments,
    dims,
    applyFinish,
    dispose,
  }
}

const _camVec = new THREE.Vector3()

export function updateShellCutaway(
  walls: WallSegment[],
  ceilingGroup: THREE.Group,
  camera: THREE.Camera,
  ceilingY: number,
  forceHideCeiling = false
): void {
  for (const w of walls) {
    _camVec.subVectors(camera.position, w.center)
    w.group.visible = _camVec.dot(w.inwardNormal) > -0.15
  }
  ceilingGroup.visible = !forceHideCeiling && camera.position.y < ceilingY - 0.12
}

export function buildDynamicLightingRig(
  scene: THREE.Scene,
  dims: RoomDimensions,
  initialMood: LightingMoodId,
  initialBrightness: number
): DynamicLightingRig {
  const group = new THREE.Group()

  const hemi = new THREE.HemisphereLight(0xfff4e4, 0x9c8b79, 0.55)
  hemi.position.set(0, dims.height + 1, 0)
  group.add(hemi)

  const keyLight = new THREE.DirectionalLight(0xfff0da, 1.35)
  keyLight.position.set(-dims.width * 0.9, dims.height * 2.0, dims.depth * 0.7)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.width = 2048
  keyLight.shadow.mapSize.height = 2048
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 22
  const span = Math.max(dims.width, dims.depth) * 0.82
  keyLight.shadow.camera.left = -span
  keyLight.shadow.camera.right = span
  keyLight.shadow.camera.top = span
  keyLight.shadow.camera.bottom = -span
  keyLight.shadow.bias = -0.0004
  keyLight.shadow.normalBias = 0.02
  group.add(keyLight)

  const ceilingLight = new THREE.PointLight(0xffd6a0, 1.15, 11, 1.5)
  ceilingLight.position.set(0, dims.height - 0.55, 0)
  group.add(ceilingLight)

  const bounce = new THREE.DirectionalLight(0xeef4ff, 0.32)
  bounce.position.set(dims.width * 0.85, dims.height * 1.1, dims.depth * 0.85)
  group.add(bounce)

  scene.add(group)

  const update = (mood: LightingMoodId, brightness: number) => {
    const b = Math.max(0.4, Math.min(1.8, brightness))
    if (mood === "daylight") {
      hemi.color.setHex(0xffffff)
      hemi.groundColor.setHex(0xd2c7ba)
      hemi.intensity = 0.85 * b
      keyLight.color.setHex(0xfffaf2)
      keyLight.intensity = 1.55 * b
      ceilingLight.intensity = 0.4 * b
      bounce.intensity = 0.42 * b
    } else if (mood === "studio") {
      hemi.color.setHex(0xffffff)
      hemi.groundColor.setHex(0xd8d8d8)
      hemi.intensity = 0.95 * b
      keyLight.color.setHex(0xffffff)
      keyLight.intensity = 1.35 * b
      ceilingLight.intensity = 0.55 * b
      bounce.intensity = 0.55 * b
    } else if (mood === "night") {
      hemi.color.setHex(0xc8d4f0)
      hemi.groundColor.setHex(0x4a423b)
      hemi.intensity = 0.28 * b
      keyLight.color.setHex(0xffc988)
      keyLight.intensity = 0.65 * b
      ceilingLight.color.setHex(0xffbe70)
      ceilingLight.intensity = 1.65 * b
      bounce.intensity = 0.14 * b
    } else {
      // Warm architectural evening glow
      hemi.color.setHex(0xffe9cc)
      hemi.groundColor.setHex(0x887563)
      hemi.intensity = 0.5 * b
      keyLight.color.setHex(0xffdfb8)
      keyLight.intensity = 1.2 * b
      ceilingLight.color.setHex(0xffd299)
      ceilingLight.intensity = 1.35 * b
      bounce.intensity = 0.25 * b
    }
  }

  update(initialMood, initialBrightness)
  return { group, update }
}

export function getCameraPreset(
  preset: CameraPresetId,
  dims: RoomDimensions
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { width: W, depth: D, height: H } = dims
  if (preset === "inside") {
    return {
      position: new THREE.Vector3(W * 0.14, 1.4, D * 0.44),
      target: new THREE.Vector3(-0.04, 0.94, -D * 0.36),
    }
  }
  if (preset === "top") {
    return {
      position: new THREE.Vector3(0.01, Math.max(W, D) * 1.28, 0.01),
      target: new THREE.Vector3(0, 0, 0),
    }
  }
  return {
    position: new THREE.Vector3(W * 0.84, H * 1.28, D * 0.9),
    target: new THREE.Vector3(0, 0.72, -0.1),
  }
}

export function clampFloorPosition(
  x: number,
  z: number,
  dims: { width: number; depth: number },
  rotY: number,
  room: RoomDimensions
): { x: number; z: number } {
  const cos = Math.abs(Math.cos(rotY))
  const sin = Math.abs(Math.sin(rotY))
  const hw = (dims.width * cos + dims.depth * sin) * 0.5
  const hd = (dims.width * sin + dims.depth * cos) * 0.5
  const margin = 0.1

  const maxX = Math.max(0, room.width * 0.5 - hw - margin)
  const maxZ = Math.max(0, room.depth * 0.5 - hd - margin)
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    z: Math.min(maxZ, Math.max(-maxZ, z)),
  }
}

const SURFACE_HOST_TYPES = new Set<FurnitureType>([
  "nightstand",
  "coffee_table",
  "dining_table",
  "desk",
  "dresser",
  "tv_stand",
])

const WALL_BACKED_TYPES = new Set<FurnitureType>([
  "bed",
  "wardrobe",
  "sofa",
  "dresser",
  "desk",
  "bookshelf",
  "tv_stand",
  "nightstand",
])

/**
 * Reconstructs exact 3D coordinates, orientations, wall/ceiling/tabletop
 * attachments, and proportional scales purely from the detected 2D bounding
 * boxes of the user's uploaded room photo — ZERO fabricated furniture.
 */
export function reconstruct3DPlacements(
  elements: DetectedRoomElement[],
  room: RoomDimensions
): Placed3DObject[] {
  const { width: W, depth: D, height: H } = room
  const placed: Placed3DObject[] = []
  const occupiedCircles: Array<{ x: number; z: number; r: number }> = []

  // Separate by placement tier so host tables are placed BEFORE tabletop vases/lamps
  const rugs = elements.filter((e) => getPlacementMode(e.type) === "rug")
  const floorItems = elements.filter((e) => getPlacementMode(e.type) === "floor")
  const tabletopItems = elements.filter((e) => getPlacementMode(e.type) === "tabletop")
  const wallItems = elements.filter((e) => getPlacementMode(e.type) === "wall")
  const ceilingItems = elements.filter((e) => getPlacementMode(e.type) === "ceiling")

  // Place largest floor items first (beds, wardrobes, sofas) so smaller items nest cleanly around them
  floorItems.sort(
    (a, b) =>
      b.box.width * b.box.height - a.box.width * a.box.height
  )

  const usableW = Math.max(1.2, W - 0.85)
  const usableD = Math.max(1.2, D - 0.85)

  // 1. Floor Rugs
  for (const el of rugs) {
    const base = DEFAULT_FURNITURE_DIMS.rug
    const cx = el.box.x + el.box.width * 0.5
    const bottomY = el.box.y + el.box.height
    const scale = Math.max(0.75, Math.min(1.3, el.box.width / 0.52))
    const dims = {
      width: base.width * scale,
      depth: base.depth * scale,
      height: base.height,
    }
    const depthNorm = Math.max(0, Math.min(1, (bottomY - 0.45) / 0.5))
    const clamped = clampFloorPosition(
      (cx - 0.5) * usableW * 0.7,
      (depthNorm - 0.55) * usableD,
      dims,
      0,
      room
    )
    placed.push({
      element: el,
      position: { x: clamped.x, y: 0.004, z: clamped.z },
      rotationY: 0,
      scale: 1,
      dimensions: dims,
      placement: "rug",
    })
  }

  // 2. Floor Furniture (Bed, Wardrobe, Sofa, Tables, Chairs, Dresser, Desk, Plants...)
  const placedFloorMap = new Map<string, Placed3DObject>()
  for (const el of floorItems) {
    const base = DEFAULT_FURNITURE_DIMS[el.type]
    const cx = el.box.x + el.box.width * 0.5
    const bottomY = el.box.y + el.box.height

    // Subtle proportional scale from detected bounding box width (kept within ergonomic bounds)
    const refBoxW =
      el.type === "bed" || el.type === "sofa"
        ? 0.42
        : el.type === "wardrobe" || el.type === "dining_table" || el.type === "tv_stand"
          ? 0.34
          : el.type === "nightstand" || el.type === "plant" || el.type === "stool"
            ? 0.14
            : 0.24
    const sizeFactor = Math.max(0.82, Math.min(1.22, el.box.width / refBoxW))
    const dims = {
      width: base.width * sizeFactor,
      depth: base.depth * Math.min(1.12, Math.max(0.88, sizeFactor)),
      height: base.height,
    }

    let x = (cx - 0.5) * usableW
    const depthNorm = Math.max(0, Math.min(1, (bottomY - 0.42) / 0.53))
    let z = (depthNorm - 0.58) * usableD
    let rotY = 0

    // Snap wall-backed furniture cleanly to the wall it occupies in the 2D photo
    if (WALL_BACKED_TYPES.has(el.type)) {
      if (cx < 0.24) {
        rotY = Math.PI / 2 // West wall -> face East
        x = -W * 0.5 + dims.depth * 0.5 + 0.1
      } else if (cx > 0.76 && el.type !== "nightstand") {
        rotY = -Math.PI / 2 // East wall -> face West
        x = W * 0.5 - dims.depth * 0.5 - 0.1
      } else if (depthNorm < 0.68 || el.type === "bed" || el.type === "wardrobe") {
        rotY = 0 // North back wall -> face South
        z = -D * 0.5 + dims.depth * 0.5 + 0.1
      } else if (depthNorm > 0.85) {
        rotY = Math.PI // Front South edge -> face North
      }
    } else {
      // Chairs & armchairs face slightly toward room center
      if (cx < 0.3) rotY = Math.PI * 0.42
      else if (cx > 0.7) rotY = -Math.PI * 0.42
    }

    // Gentle non-overlapping nudging so two detected pieces don't intersect
    const radius = Math.max(dims.width, dims.depth) * 0.42
    for (let attempt = 0; attempt < 12; attempt++) {
      const hit = occupiedCircles.find(
        (o) => Math.hypot(x - o.x, z - o.z) < radius + o.r + 0.08
      )
      if (!hit) break
      const angle = (attempt * Math.PI) / 4 + 0.35
      const step = radius + hit.r + 0.14
      x = hit.x + Math.cos(angle) * step
      z = hit.z + Math.sin(angle) * step
      const cl = clampFloorPosition(x, z, dims, rotY, room)
      x = cl.x
      z = cl.z
    }

    const finalPos = clampFloorPosition(x, z, dims, rotY, room)
    occupiedCircles.push({ x: finalPos.x, z: finalPos.z, r: radius })

    const obj: Placed3DObject = {
      element: el,
      position: { x: finalPos.x, y: 0, z: finalPos.z },
      rotationY: rotY,
      scale: 1,
      dimensions: dims,
      placement: "floor",
    }
    placed.push(obj)
    placedFloorMap.set(el.id, obj)
  }

  // 3. Tabletop Objects (Vase, Table Lamp) — automatically snap ON TOP of matching 3D tables/dressers!
  const hostUsageCount = new Map<string, number>()
  for (const el of tabletopItems) {
    const cx = el.box.x + el.box.width * 0.5
    const bottomY = el.box.y + el.box.height
    const base = DEFAULT_FURNITURE_DIMS[el.type]

    // Find best host table/nightstand/dresser/desk whose 2D box sits underneath this item
    let bestHost: Placed3DObject | null = null
    let bestDist = Infinity

    for (const candidate of placedFloorMap.values()) {
      if (!SURFACE_HOST_TYPES.has(candidate.element.type)) continue
      const hb = candidate.element.box
      const hCx = hb.x + hb.width * 0.5
      const hBottom = hb.y + hb.height
      const horizDist = Math.abs(cx - hCx)
      const overlapsHoriz =
        cx >= hb.x - 0.08 && cx <= hb.x + hb.width + 0.08
      const sitsAboveOrOn = bottomY <= hBottom + 0.12 && bottomY >= hb.y - 0.12
      if (overlapsHoriz && sitsAboveOrOn && horizDist < bestDist) {
        bestDist = horizDist
        bestHost = candidate
      }
    }

    if (bestHost) {
      const used = hostUsageCount.get(bestHost.element.id) ?? 0
      hostUsageCount.set(bestHost.element.id, used + 1)

      // Offset slightly along host tabletop if multiple items (e.g. lamp + vase) share one table
      const localOffset =
        used === 0 ? 0 : (used % 2 === 1 ? 1 : -1) * Math.min(0.24, bestHost.dimensions.width * 0.25)
      const ox = Math.cos(bestHost.rotationY) * localOffset
      const oz = -Math.sin(bestHost.rotationY) * localOffset

      placed.push({
        element: el,
        position: {
          x: bestHost.position.x + ox,
          y: bestHost.dimensions.height,
          z: bestHost.position.z + oz,
        },
        rotationY: bestHost.rotationY,
        scale: 1,
        dimensions: { ...base },
        placement: "tabletop",
        hostId: bestHost.element.id,
      })
    } else {
      // No table under it -> e.g. tall sculptural floor vase or freestanding accent!
      const isTallFloorVase = el.type === "vase" && el.box.height > 0.22
      const dims = isTallFloorVase
        ? { width: 0.34, depth: 0.34, height: 0.68 }
        : { ...base }
      const depthNorm = Math.max(0, Math.min(1, (bottomY - 0.42) / 0.53))
      const cl = clampFloorPosition(
        (cx - 0.5) * usableW,
        (depthNorm - 0.58) * usableD,
        dims,
        0,
        room
      )
      placed.push({
        element: el,
        position: { x: cl.x, y: 0, z: cl.z },
        rotationY: 0,
        scale: 1,
        dimensions: dims,
        placement: "floor",
      })
    }
  }

  // 4. Wall-Mounted Elements (Window, Curtain, Door, Mirror, Painting, TV)
  for (const el of wallItems) {
    const cx = el.box.x + el.box.width * 0.5
    const cy = el.box.y + el.box.height * 0.5
    const base = DEFAULT_FURNITURE_DIMS[el.type]

    const wallSide: "north" | "west" | "east" =
      cx < 0.22 ? "west" : cx > 0.78 ? "east" : "north"

    const scaleW = Math.max(0.75, Math.min(1.35, el.box.width / 0.26))
    const dims = {
      width: Math.min(wallSide === "north" ? W - 0.6 : D - 0.6, base.width * scaleW),
      depth: base.depth,
      height:
        el.type === "curtain"
          ? H - 0.14
          : el.type === "door"
            ? Math.min(H - 0.2, base.height)
            : base.height,
    }

    const baseY =
      el.type === "door" || el.type === "curtain"
        ? 0
        : Math.max(0.72, Math.min(H - dims.height - 0.22, (1 - cy) * H - dims.height * 0.4))

    let x = 0
    let z = 0
    let rotY = 0
    if (wallSide === "west") {
      x = -W * 0.5 + 0.02
      z = ((el.box.y + el.box.height - 0.5) * usableD) * 0.75
      z = Math.max(-D * 0.5 + dims.width * 0.5 + 0.2, Math.min(D * 0.5 - dims.width * 0.5 - 0.2, z))
      rotY = Math.PI / 2
    } else if (wallSide === "east") {
      x = W * 0.5 - 0.02
      z = ((el.box.y + el.box.height - 0.5) * usableD) * 0.75
      z = Math.max(-D * 0.5 + dims.width * 0.5 + 0.2, Math.min(D * 0.5 - dims.width * 0.5 - 0.2, z))
      rotY = -Math.PI / 2
    } else {
      x = (cx - 0.5) * (W - 0.7)
      x = Math.max(-W * 0.5 + dims.width * 0.5 + 0.2, Math.min(W * 0.5 - dims.width * 0.5 - 0.2, x))
      z = -D * 0.5 + 0.02
      rotY = 0
    }

    placed.push({
      element: el,
      position: { x, y: baseY, z },
      rotationY: rotY,
      scale: 1,
      dimensions: dims,
      placement: "wall",
      wallSide,
    })
  }

  // 5. Ceiling Fixtures (Chandelier)
  for (const el of ceilingItems) {
    const cx = el.box.x + el.box.width * 0.5
    const base = DEFAULT_FURNITURE_DIMS.chandelier
    placed.push({
      element: el,
      position: {
        x: Math.max(-W * 0.25, Math.min(W * 0.25, (cx - 0.5) * W * 0.5)),
        y: H - 0.01,
        z: -0.15,
      },
      rotationY: 0,
      scale: 1,
      dimensions: { ...base },
      placement: "ceiling",
    })
  }

  return placed
}
