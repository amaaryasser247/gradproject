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

interface WallSegment {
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
  initialBrightness: number,
  shadowMapSize = 2048
): DynamicLightingRig {
  const group = new THREE.Group()

  const hemi = new THREE.HemisphereLight(0xfff4e4, 0x9c8b79, 0.55)
  hemi.position.set(0, dims.height + 1, 0)
  group.add(hemi)

  const keyLight = new THREE.DirectionalLight(0xfff0da, 1.35)
  keyLight.position.set(-dims.width * 0.9, dims.height * 2.0, dims.depth * 0.7)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.width = shadowMapSize
  keyLight.shadow.mapSize.height = shadowMapSize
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
    // Centered 1-point perspective camera matching standard interior 2D room photography:
    // North back wall centered, West & East walls symmetrically visible, full floor in view.
    return {
      position: new THREE.Vector3(0, 1.46, D * 0.62),
      target: new THREE.Vector3(0, 1.04, -D * 0.36),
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

interface ReconstructionCameraHint {
  imageAspect?: number
  backWallFloorY?: number
}

/**
 * Computes the exact 3D world X coordinate at a given 3D depth `z` so that an
 * object projects onto horizontal screen coordinate `u` (0..1) from the
 * centered 1-point `inside` camera. Keeps North-wall beds/sofas/dressers
 * aligned 1:1 with artwork/mirrors above them instead of drifting to center.
 */
function xAtDepthForScreenU(
  u: number,
  z: number,
  room: RoomDimensions,
  aspect: number
): number {
  const camZ = room.depth * 0.62
  const depthT = Math.max(1.2, camZ - z)
  const tanHalfY = Math.tan(THREE.MathUtils.degToRad(56 * 0.5))
  const tanHalfX = tanHalfY * Math.max(1.2, Math.min(1.85, aspect))
  const ndcX = u * 2 - 1
  return depthT * ndcX * tanHalfX * 0.8
}

/**
 * Projectively unprojects a 2D floor contact point (u, v) using true 1/Z camera
 * perspective calibrated against the photo's segmented wall/floor horizon line
 * (backWallFloorY), so every 3D object lands on the exact same viewport line of
 * sight as in the uploaded 2D photo.
 */
function unprojectFloorPoint(
  u: number,
  v: number,
  room: RoomDimensions,
  aspect: number,
  backWallFloorY: number
): { x: number; z: number; depthT: number } {
  const camZ = room.depth * 0.62
  const tBack = camZ + room.depth * 0.5 // distance from camera to North back wall
  const horizonY = Math.max(0.28, backWallFloorY - 0.17)
  const k = tBack * Math.max(0.1, backWallFloorY - horizonY)
  const denom = Math.max(0.09, Math.max(backWallFloorY, v) - horizonY)
  const depthT = Math.max(1.2, Math.min(tBack, k / denom))

  const z = camZ - depthT
  const x = xAtDepthForScreenU(u, z, room, aspect)
  return { x, z, depthT }
}

interface OccupiedBox {
  x: number
  z: number
  hw: number
  hd: number
  cx2d: number
  isWallBacked: boolean
}

function getHalfExtents(
  dims: { width: number; depth: number },
  rotY: number
): { hw: number; hd: number } {
  const cos = Math.abs(Math.cos(rotY))
  const sin = Math.abs(Math.sin(rotY))
  return {
    hw: (dims.width * cos + dims.depth * sin) * 0.5,
    hd: (dims.width * sin + dims.depth * cos) * 0.5,
  }
}

/**
 * Resolves 2D floor AABB collisions deterministically so small objects
 * (lamps, stools, chairs, vases) never clip inside or behind a bed/sofa/wardrobe.
 */
function resolveFloorOverlap(
  initX: number,
  initZ: number,
  dims: { width: number; depth: number },
  rotY: number,
  cx2d: number,
  room: RoomDimensions,
  occupied: OccupiedBox[],
  gap = 0.08,
  preferWallSlide = false
): { x: number; z: number; hw: number; hd: number } {
  const { hw, hd } = getHalfExtents(dims, rotY)
  let { x, z } = clampFloorPosition(initX, initZ, dims, rotY, room)

  const overlapsAny = (cx: number, cz: number, skip?: OccupiedBox): OccupiedBox | undefined =>
    occupied.find(
      (o) =>
        o !== skip &&
        Math.abs(cx - o.x) < hw + o.hw + gap &&
        Math.abs(cz - o.z) < hd + o.hd + gap
    )

  for (let pass = 0; pass < 10; pass++) {
    const hit = overlapsAny(x, z)
    if (!hit) break

    const dirX = Math.abs(cx2d - hit.cx2d) > 0.02
      ? cx2d < hit.cx2d
        ? -1
        : 1
      : x >= hit.x
        ? 1
        : -1

    const sepX = hit.hw + hw + gap + 0.04
    const sepZ = hit.hd + hd + gap + 0.04

    const candidates: Array<{ x: number; z: number; penalty: number }> = [
      { x: hit.x + dirX * sepX, z, penalty: 0 },
      { x: hit.x - dirX * sepX, z, penalty: 0.35 },
      { x, z: hit.z + sepZ, penalty: preferWallSlide ? 1.8 : 0 },
      {
        x: hit.x + dirX * sepX,
        z: hit.z + sepZ * 0.65,
        penalty: preferWallSlide ? 1.4 : 0.25,
      },
    ]
    if (!hit.isWallBacked) {
      candidates.push({ x, z: hit.z - sepZ, penalty: 0.2 })
    }

    let best: { x: number; z: number; cost: number } | null = null
    for (const cand of candidates) {
      const cl = clampFloorPosition(cand.x, cand.z, dims, rotY, room)
      const stillHitsCurrent =
        Math.abs(cl.x - hit.x) < hw + hit.hw + gap * 0.6 &&
        Math.abs(cl.z - hit.z) < hd + hit.hd + gap * 0.6
      if (stillHitsCurrent) continue

      const extraPenalty = overlapsAny(cl.x, cl.z, hit) ? 5 : 0
      const dist = Math.hypot(cl.x - initX, cl.z - initZ)
      const cost = dist + cand.penalty + extraPenalty
      if (!best || cost < best.cost) {
        best = { x: cl.x, z: cl.z, cost }
      }
    }

    if (best) {
      x = best.x
      z = best.z
    } else {
      const cl = clampFloorPosition(x, hit.z + sepZ, dims, rotY, room)
      x = cl.x
      z = cl.z
      break
    }
  }

  const finalPos = clampFloorPosition(x, z, dims, rotY, room)
  return { x: finalPos.x, z: finalPos.z, hw, hd }
}

/**
 * Reconstructs exact 3D coordinates, orientations, wall/ceiling/tabletop
 * attachments, and proportional scales purely from the detected 2D bounding
 * boxes of the user's uploaded room photo — ZERO fabricated furniture.
 */
export function reconstruct3DPlacements(
  elements: DetectedRoomElement[],
  room: RoomDimensions,
  hint?: ReconstructionCameraHint
): Placed3DObject[] {
  const { width: W, depth: D, height: H } = room
  const aspect = hint?.imageAspect ?? 1.45
  const backWallFloorY = hint?.backWallFloorY ?? 0.62

  const placed: Placed3DObject[] = []
  const occupiedBoxes: OccupiedBox[] = []

  const rugs = elements.filter((e) => getPlacementMode(e.type) === "rug")
  const floorItems = elements.filter((e) => getPlacementMode(e.type) === "floor")
  const tabletopItems = elements.filter((e) => getPlacementMode(e.type) === "tabletop")
  const wallItems = elements.filter((e) => getPlacementMode(e.type) === "wall")
  const ceilingItems = elements.filter((e) => getPlacementMode(e.type) === "ceiling")

  // Place primary hero items first (bed/sofa -> nightstands -> wardrobes/dressers -> tables/chairs)
  // Placing nightstands before dressers keeps adjacent bed + nightstand + dresser cleanly flush on the back wall.
  const priorityOrder = (t: FurnitureType): number => {
    if (t === "bed" || t === "sofa") return 0
    if (t === "nightstand") return 1
    if (t === "wardrobe" || t === "bookshelf" || t === "dresser" || t === "tv_stand") return 2
    if (t === "dining_table" || t === "desk" || t === "coffee_table") return 3
    return 4
  }
  floorItems.sort((a, b) => {
    const pDiff = priorityOrder(a.type) - priorityOrder(b.type)
    if (pDiff !== 0) return pDiff
    return b.box.width * b.box.height - a.box.width * a.box.height
  })

  // 1. Floor Furniture FIRST (Bed, Wardrobe, Sofa, Tables, Nightstands, Chairs, Plants...)
  // Placing hero furniture before rugs lets partially occluded rugs anchor cleanly under beds/sofas.
  const placedFloorMap = new Map<string, Placed3DObject>()
  let placedBed: Placed3DObject | null = null
  let primaryHero: Placed3DObject | null = null
  const bedNightstandSides = new Set<number>()

  for (const el of floorItems) {
    const base = DEFAULT_FURNITURE_DIMS[el.type]
    const cx = el.box.x + el.box.width * 0.5
    const rightEdge = el.box.x + el.box.width
    const bottomY = el.box.y + el.box.height
    const proj = unprojectFloorPoint(cx, bottomY, room, aspect, backWallFloorY)

    // Only tall/foreground edge pieces (e.g. side-wall wardrobes/bookshelves) turn onto West/East walls;
    // low back-wall dressers/vanities at corner stay flush on the North back wall facing South!
    const isTallOrForeground =
      el.type === "wardrobe" ||
      el.type === "bookshelf" ||
      el.box.height > 0.34 ||
      bottomY > backWallFloorY + 0.14
    const isSideWallWest =
      el.type !== "bed" &&
      isTallOrForeground &&
      (cx < 0.25 || (el.box.x < 0.06 && cx < 0.36))
    const isSideWallEast =
      el.type !== "bed" &&
      isTallOrForeground &&
      (cx > 0.75 || (rightEdge > 0.94 && cx > 0.64))

    let dims = { ...base }
    if (el.type === "wardrobe") {
      const spanLimit = isSideWallWest || isSideWallEast ? D - 0.85 : W - 0.9
      const wScale = Math.max(0.95, Math.min(1.9, el.box.width / 0.23))
      const hScale = Math.max(0.95, Math.min(1.22, el.box.height / 0.68))
      dims = {
        width: Math.min(spanLimit, base.width * wScale),
        depth: base.depth,
        height: Math.min(H - 0.2, base.height * hScale),
      }
    } else {
      const refBoxW =
        el.type === "bed" || el.type === "sofa"
          ? 0.44
          : el.type === "dining_table" || el.type === "tv_stand"
            ? 0.34
            : el.type === "dresser"
              ? 0.22
              : el.type === "nightstand" || el.type === "plant" || el.type === "stool"
                ? 0.14
                : 0.24
      const sizeFactor =
        el.type === "dresser"
          ? Math.max(0.76, Math.min(1.15, el.box.width / 0.21))
          : Math.max(0.84, Math.min(1.22, el.box.width / refBoxW))
      dims = {
        width: base.width * sizeFactor,
        depth: base.depth * Math.min(1.12, Math.max(0.88, sizeFactor)),
        height: base.height,
      }
    }

    let x = proj.x
    let z = proj.z
    let rotY = 0
    let isWallBacked = false

    // Special relational anchor: 1st Nightstand on each side of the detected Bed sits cleanly beside it!
    if (el.type === "nightstand" && placedBed) {
      const bedCx =
        placedBed.element.box.x + placedBed.element.box.width * 0.5
      const side = cx < bedCx ? -1 : 1
      rotY = placedBed.rotationY
      isWallBacked = true
      if (rotY === 0 && !bedNightstandSides.has(side)) {
        bedNightstandSides.add(side)
        x =
          placedBed.position.x +
          side * (placedBed.dimensions.width * 0.5 + dims.width * 0.5 + 0.14)
        z = -D * 0.5 + dims.depth * 0.5 + 0.1
      } else if (rotY === 0) {
        z = -D * 0.5 + dims.depth * 0.5 + 0.1
        x = xAtDepthForScreenU(cx, z, room, aspect)
      } else {
        x = placedBed.position.x
        z =
          placedBed.position.z +
          side * (placedBed.dimensions.width * 0.5 + dims.width * 0.5 + 0.14)
      }
    } else if (WALL_BACKED_TYPES.has(el.type)) {
      if (isSideWallWest) {
        rotY = Math.PI / 2 // West wall -> face East
        x = -W * 0.5 + dims.depth * 0.5 + 0.08
        z =
          el.type === "wardrobe" && dims.width > 2.0
            ? Math.max(-D * 0.14, Math.min(D * 0.14, (bottomY - 0.78) * D * 0.6))
            : Math.max(-D * 0.35, Math.min(D * 0.28, proj.z))
        isWallBacked = true
      } else if (isSideWallEast) {
        rotY = -Math.PI / 2 // East wall -> face West
        x = W * 0.5 - dims.depth * 0.5 - 0.08
        z =
          el.type === "wardrobe" && dims.width > 2.0
            ? Math.max(-D * 0.14, Math.min(D * 0.14, (bottomY - 0.78) * D * 0.6))
            : Math.max(-D * 0.35, Math.min(D * 0.28, proj.z))
        isWallBacked = true
      } else if (
        el.type === "bed" ||
        el.type === "wardrobe" ||
        el.type === "bookshelf" ||
        el.type === "dresser" ||
        bottomY < backWallFloorY + 0.22
      ) {
        rotY = 0 // North back wall -> face South
        z = -D * 0.5 + dims.depth * 0.5 + 0.08
        // Recompute X using the wall-snapped Z depth so off-center beds/sofas/dressers align 1:1 with photo!
        x = xAtDepthForScreenU(cx, z, room, aspect)
        // Leave comfortable bedside room near side walls for beds
        if (el.type === "bed") {
          const maxBedX = W * 0.5 - dims.width * 0.5 - 0.72
          if (maxBedX > 0.2) {
            x = Math.max(-maxBedX, Math.min(maxBedX, x))
          }
        }
        isWallBacked = true
      } else if (bottomY > 0.88) {
        rotY = Math.PI
      }
    } else {
      if (cx < 0.3) rotY = Math.PI * 0.38
      else if (cx > 0.7) rotY = -Math.PI * 0.38
    }

    // Strict 2D AABB collision separation (North-wall items slide horizontally along the wall first!)
    const resolved = resolveFloorOverlap(
      x,
      z,
      dims,
      rotY,
      cx,
      room,
      occupiedBoxes,
      0.08,
      isWallBacked && rotY === 0
    )
    occupiedBoxes.push({
      x: resolved.x,
      z: resolved.z,
      hw: resolved.hw,
      hd: resolved.hd,
      cx2d: cx,
      isWallBacked,
    })

    const obj: Placed3DObject = {
      element: el,
      position: { x: resolved.x, y: 0, z: resolved.z },
      rotationY: rotY,
      scale: 1,
      dimensions: dims,
      placement: "floor",
    }
    placed.push(obj)
    placedFloorMap.set(el.id, obj)
    if (el.type === "bed" && !placedBed) {
      placedBed = obj
    }
    if (!primaryHero && (el.type === "bed" || el.type === "sofa" || el.type === "dining_table")) {
      primaryHero = obj
    }
  }

  // 2. Floor Rugs — anchor cleanly beneath hero Bed/Sofa when partially occluded in 2D
  for (const el of rugs) {
    const base = DEFAULT_FURNITURE_DIMS.rug
    const cx = el.box.x + el.box.width * 0.5
    const cy = el.box.y + el.box.height * 0.65
    const proj = unprojectFloorPoint(cx, cy, room, aspect, backWallFloorY)
    const scale = Math.max(0.85, Math.min(1.38, el.box.width / 0.48))
    const dims = {
      width: base.width * scale,
      depth: base.depth * scale,
      height: base.height,
    }
    let rx = proj.x
    let rz = proj.z

    if (primaryHero) {
      const hb = primaryHero.element.box
      const rugTouchesHero =
        el.box.x <= hb.x + hb.width + 0.15 &&
        el.box.x + el.box.width >= hb.x - 0.15 &&
        el.box.y <= hb.y + hb.height + 0.15
      if (rugTouchesHero) {
        dims.width = Math.max(dims.width, primaryHero.dimensions.width + 0.95)
        dims.depth = Math.max(dims.depth, primaryHero.dimensions.depth * 0.95)
        rx = primaryHero.position.x
        rz = primaryHero.position.z + primaryHero.dimensions.depth * 0.28
      }
    }

    const clamped = clampFloorPosition(rx, rz, dims, 0, room)
    placed.push({
      element: el,
      position: { x: clamped.x, y: 0.004, z: clamped.z },
      rotationY: 0,
      scale: 1,
      dimensions: dims,
      placement: "rug",
    })
  }

  // 3. Tabletop Objects (Vase, Table Lamp) — snap cleanly ON TOP of matching host surfaces
  const hostUsageCount = new Map<string, number>()
  for (const el of tabletopItems) {
    const cx = el.box.x + el.box.width * 0.5
    const bottomY = el.box.y + el.box.height
    const base = DEFAULT_FURNITURE_DIMS[el.type]

    let bestHost: Placed3DObject | null = null
    let bestDist = Infinity

    for (const candidate of placedFloorMap.values()) {
      if (!SURFACE_HOST_TYPES.has(candidate.element.type)) continue
      const hb = candidate.element.box
      const hCx = hb.x + hb.width * 0.5
      const hBottom = hb.y + hb.height
      const horizDist = Math.abs(cx - hCx)
      const overlapsHoriz =
        cx >= hb.x - 0.14 && cx <= hb.x + hb.width + 0.14
      const sitsAboveOrOn = bottomY <= hBottom + 0.18 && bottomY >= hb.y - 0.2
      if (overlapsHoriz && sitsAboveOrOn && horizDist < bestDist) {
        bestDist = horizDist
        bestHost = candidate
      }
    }

    // Small tabletop vase whose narrow bedside stand was occluded -> rest neatly on closest nearby dresser/nightstand
    if (!bestHost && el.type === "vase" && el.box.height < 0.14) {
      let nearestDist = 0.28
      for (const candidate of placedFloorMap.values()) {
        if (!SURFACE_HOST_TYPES.has(candidate.element.type)) continue
        const hb = candidate.element.box
        const hCx = hb.x + hb.width * 0.5
        const dist = Math.abs(cx - hCx)
        if (dist < nearestDist) {
          nearestDist = dist
          bestHost = candidate
        }
      }
    }

    if (bestHost) {
      const used = hostUsageCount.get(bestHost.element.id) ?? 0
      hostUsageCount.set(bestHost.element.id, used + 1)

      const localOffset =
        used === 0
          ? 0
          : (used % 2 === 1 ? 1 : -1) *
            Math.min(0.24, bestHost.dimensions.width * 0.25)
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
      // No host table beneath -> promote unhosted lamp to standing floor lamp or tall floor vase
      const promotedType: FurnitureType =
        el.type === "lamp" ? "floor_lamp" : el.type
      const dims =
        promotedType === "floor_lamp"
          ? { ...DEFAULT_FURNITURE_DIMS.floor_lamp }
          : el.type === "vase" && el.box.height > 0.2
            ? { width: 0.34, depth: 0.34, height: 0.68 }
            : { ...base }
      const proj = unprojectFloorPoint(cx, bottomY, room, aspect, backWallFloorY)
      let x = proj.x
      let z = proj.z

      // Relational bedside rule: if a lamp sits on the left/right flank of a bed with an occluded nightstand,
      // stand it cleanly beside the bed (never clipping behind the headboard!).
      if (
        promotedType === "floor_lamp" &&
        placedBed &&
        placedBed.rotationY === 0 &&
        bottomY <= placedBed.element.box.y + placedBed.element.box.height + 0.1
      ) {
        const bedCx =
          placedBed.element.box.x + placedBed.element.box.width * 0.5
        const side = cx < bedCx ? -1 : 1
        x =
          placedBed.position.x +
          side * (placedBed.dimensions.width * 0.5 + dims.width * 0.5 + 0.28)
        z = -D * 0.5 + dims.depth * 0.5 + 0.24
      }

      const resolved = resolveFloorOverlap(
        x,
        z,
        dims,
        0,
        cx,
        room,
        occupiedBoxes,
        0.1
      )
      occupiedBoxes.push({
        x: resolved.x,
        z: resolved.z,
        hw: resolved.hw,
        hd: resolved.hd,
        cx2d: cx,
        isWallBacked: false,
      })
      placed.push({
        element: { ...el, type: promotedType },
        position: { x: resolved.x, y: 0, z: resolved.z },
        rotationY: 0,
        scale: 1,
        dimensions: dims,
        placement: "floor",
      })
    }
  }

  // 4. Wall-Mounted Elements (Window, Curtain, Door, Mirror, Painting, TV) with wall de-overlapping
  const wallUsedSpans: Record<
    "north" | "west" | "east",
    Array<{ pos: number; halfW: number; type: FurnitureType }>
  > = {
    north: [],
    west: [],
    east: [],
  }

  for (const el of wallItems) {
    const cx = el.box.x + el.box.width * 0.5
    const cy = el.box.y + el.box.height * 0.5
    const base = DEFAULT_FURNITURE_DIMS[el.type]

    const wallSide: "north" | "west" | "east" =
      cx < 0.24 ? "west" : cx > 0.76 ? "east" : "north"
    const wallLen = wallSide === "north" ? W : D

    const scaleW = Math.max(0.78, Math.min(1.55, el.box.width / 0.22))
    const scaleH = Math.max(0.82, Math.min(1.55, el.box.height / 0.24))
    const mirrorSize =
      el.type === "mirror"
        ? Math.max(0.85, Math.min(1.55, Math.max(scaleW, scaleH)))
        : 1
    const dims = {
      width: Math.min(
        wallLen - 0.6,
        el.type === "mirror" ? base.width * mirrorSize : base.width * scaleW
      ),
      depth: base.depth,
      height:
        el.type === "curtain"
          ? H - 0.14
          : el.type === "door"
            ? Math.min(H - 0.2, base.height)
            : el.type === "mirror"
              ? Math.min(H - 1.0, base.height * mirrorSize)
              : el.type === "painting"
                ? Math.min(H - 1.1, base.height * scaleH)
                : base.height,
    }

    const baseY =
      el.type === "door" || el.type === "curtain"
        ? 0
        : Math.max(
            0.92,
            Math.min(H - dims.height - 0.22, (1 - cy) * H - dims.height * 0.42)
          )

    // Initial coordinate along the chosen wall:
    // - North wall: exact 1-point perspective X matching floor furniture beneath it
    // - West/East walls: stay inside the visible camera frustum (-D/2 .. -0.35) so curtains, windows & doors are always visible!
    const halfW = dims.width * 0.5
    let along =
      wallSide === "north"
        ? xAtDepthForScreenU(cx, -D * 0.5 + 0.02, room, aspect)
        : Math.max(
            -D * 0.5 + halfW + 0.14,
            Math.min(
              -0.38,
              -D * 0.5 + halfW + 0.18 + Math.max(0, el.box.y + el.box.height - 0.68) * 2.2
            )
          )

    // Architectural alignment 1: Mirror or Wall Art hanging directly above a North-wall Dresser/Nightstand/Desk
    let alignedToFurniture = false
    if (wallSide === "north" && (el.type === "mirror" || el.type === "painting")) {
      let bestSubHost: Placed3DObject | null = null
      let bestSubDist = Infinity
      for (const cand of placedFloorMap.values()) {
        if (cand.rotationY !== 0) continue
        if (
          cand.element.type !== "dresser" &&
          cand.element.type !== "desk" &&
          cand.element.type !== "nightstand" &&
          cand.element.type !== "tv_stand"
        ) {
          continue
        }
        const hb = cand.element.box
        const hCx = hb.x + hb.width * 0.5
        const withinHoriz = cx >= hb.x - 0.04 && cx <= hb.x + hb.width + 0.04
        const above = el.box.y + el.box.height <= hb.y + hb.height * 0.55
        if (withinHoriz && above && Math.abs(cx - hCx) < bestSubDist) {
          bestSubDist = Math.abs(cx - hCx)
          bestSubHost = cand
        }
      }
      if (bestSubHost) {
        along = bestSubHost.position.x
        alignedToFurniture = true
      }
    }

    // Architectural alignment 2: Mirror or Wall Art centered over a North-wall Bed/Sofa
    if (
      !alignedToFurniture &&
      wallSide === "north" &&
      (el.type === "mirror" || el.type === "painting") &&
      primaryHero &&
      primaryHero.rotationY === 0
    ) {
      const hb = primaryHero.element.box
      const strictlyOverHero =
        cx >= hb.x + hb.width * 0.12 &&
        cx <= hb.x + hb.width * 0.88 &&
        el.box.y + el.box.height <= hb.y + hb.height * 0.45
      if (strictlyOverHero) {
        const relOffset =
          ((cx - (hb.x + hb.width * 0.5)) / Math.max(0.15, hb.width)) *
          primaryHero.dimensions.width *
          0.45
        along = primaryHero.position.x + relOffset
      }
    }

    // Prevent two solid wall items (e.g. paintings/mirrors/doors) from overlapping on the same wall
    const spans = wallUsedSpans[wallSide]
    const canOverlapCurtain = el.type === "curtain" || el.type === "window"
    for (let attempt = 0; attempt < 6; attempt++) {
      const clash = spans.find(
        (s) =>
          !(canOverlapCurtain && (s.type === "curtain" || s.type === "window")) &&
          Math.abs(along - s.pos) < halfW + s.halfW + 0.08
      )
      if (!clash) break
      const dir = along >= clash.pos ? 1 : -1
      along = clash.pos + dir * (halfW + clash.halfW + 0.12)
    }

    const maxAlong = Math.max(0, wallLen * 0.5 - halfW - 0.18)
    along = Math.max(-maxAlong, Math.min(maxAlong, along))
    spans.push({ pos: along, halfW, type: el.type })

    // Drape curtains slightly inward in front of windows to prevent z-fighting
    const wallInset = el.type === "curtain" ? 0.065 : el.type === "window" ? 0.014 : 0.02
    let x = 0
    let z = 0
    let rotY = 0
    if (wallSide === "west") {
      x = -W * 0.5 + wallInset
      z = along
      rotY = Math.PI / 2
    } else if (wallSide === "east") {
      x = W * 0.5 - wallInset
      z = along
      rotY = -Math.PI / 2
    } else {
      x = along
      z = -D * 0.5 + wallInset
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

  // 5. Ceiling Fixtures (Chandelier) — centered above focal hero and clearly visible in 1-point view
  for (const el of ceilingItems) {
    const cx = el.box.x + el.box.width * 0.5
    const base = DEFAULT_FURNITURE_DIMS.chandelier
    const targetZ = primaryHero
      ? Math.max(-D * 0.28, Math.min(-0.35, primaryHero.position.z * 0.72))
      : -D * 0.2
    placed.push({
      element: el,
      position: {
        x: Math.max(-W * 0.28, Math.min(W * 0.28, (cx - 0.5) * W * 0.55)),
        y: H - 0.01,
        z: targetZ,
      },
      rotationY: 0,
      scale: 1,
      dimensions: { ...base },
      placement: "ceiling",
    })
  }

  return placed
}
