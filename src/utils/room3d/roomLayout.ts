import * as THREE from "three"
import type {
  BoundingBox,
  DetectedObjectItem,
  MatchedProduct,
  ProjectSelectedProduct,
} from "@/schemas/api"
import {
  buildModernChandelier,
  inferFurnitureKind,
  parseDimensionsMeters,
  type DimensionsMeters,
  type FurnitureKind,
} from "./furnitureBuilder"
import {
  createMarbleTexture,
  createWoodTexture,
  createWovenRugTexture,
} from "./textures"

export interface RoomSize {
  width: number
  depth: number
  height: number
}

export type WallToneId = "cream" | "sand" | "sage" | "white"
export type FloorToneId = "oak" | "walnut" | "marble"
export type CameraPresetId = "corner" | "inside" | "top"
export type LightingMoodId = "warm" | "daylight"

export interface SwatchOption<T extends string> {
  id: T
  label: string
  swatch: string
}

export const WALL_TONES: SwatchOption<WallToneId>[] = [
  { id: "cream", label: "Warm Cream", swatch: "#efe8de" },
  { id: "sand", label: "Soft Taupe", swatch: "#dfd4c6" },
  { id: "sage", label: "Sage Plaster", swatch: "#dde5dc" },
  { id: "white", label: "Gallery White", swatch: "#f6f5f2" },
]

export const FLOOR_TONES: SwatchOption<FloorToneId>[] = [
  { id: "oak", label: "Light Oak", swatch: "#cca87f" },
  { id: "walnut", label: "Walnut", swatch: "#78553a" },
  { id: "marble", label: "Calacatta", swatch: "#eeeae4" },
]

const WALL_HEX: Record<WallToneId, number> = {
  cream: 0xefe8de,
  sand: 0xdfd4c6,
  sage: 0xdde5dc,
  white: 0xf6f5f2,
}

export function getRoomSize(roomType: string | undefined): RoomSize {
  const lower = (roomType ?? "").toLowerCase()
  if (lower.includes("bedroom")) {
    return { width: 5.8, depth: 5.0, height: 3.0 }
  }
  if (lower.includes("office")) {
    return { width: 5.0, depth: 4.4, height: 2.9 }
  }
  if (lower.includes("kitchen")) {
    return { width: 5.4, depth: 4.6, height: 2.95 }
  }
  return { width: 6.4, depth: 5.4, height: 3.05 }
}

function makeFloorTexture(tone: FloorToneId): THREE.CanvasTexture {
  if (tone === "marble") {
    const tex = createMarbleTexture(0xefece6)
    tex.repeat.set(2.5, 2.5)
    return tex
  }
  return createWoodTexture(tone === "walnut" ? 0x765339 : 0xcba67d)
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
  ceilingGroup: THREE.Group
  wallEntries: WallEntry[]
  roomSize: RoomSize
  updateWallTone: (tone: WallToneId) => void
  updateFloorTone: (tone: FloorToneId) => void
  applyPhotoPalette: (wallHex: number, accentHex: number, floorHex: number) => void
}

export function buildRoomEnclosure(
  roomType: string | undefined,
  initialWallTone: WallToneId,
  initialFloorTone: FloorToneId
): RoomEnclosure {
  const roomSize = getRoomSize(roomType)
  const { width: W, depth: D, height: H } = roomSize
  const wallT = 0.14
  const baseboardH = 0.12

  const roomGroup = new THREE.Group()
  roomGroup.name = "room-enclosure"

  // Architectural PBR Floor
  const floorTex = makeFloorTexture(initialFloorTone)
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: initialFloorTone === "marble" ? 0.18 : 0.44,
    metalness: initialFloorTone === "marble" ? 0.08 : 0.04,
    envMapIntensity: initialFloorTone === "marble" ? 1.25 : 0.85,
  })
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat)
  floorMesh.rotation.x = -Math.PI / 2
  floorMesh.receiveShadow = true
  floorMesh.name = "room-floor"
  roomGroup.add(floorMesh)

  // Architectural exterior base plinth
  const slabMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc4,
    roughness: 0.85,
  })
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(W + wallT * 2, 0.1, D + wallT * 2),
    slabMat
  )
  slab.position.set(0, -0.055, 0)
  slab.receiveShadow = true
  roomGroup.add(slab)

  // Built-in architectural area rug so the floor feels grounded & luxurious
  const baseRugMat = new THREE.MeshStandardMaterial({
    map: createWovenRugTexture(0xe6dfd5, 0xc9b9a6),
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.4,
  })
  const baseRug = new THREE.Mesh(
    new THREE.BoxGeometry(W * 0.56, 0.014, D * 0.54),
    baseRugMat
  )
  baseRug.position.set(0, 0.007, 0.05)
  baseRug.receiveShadow = true
  roomGroup.add(baseRug)

  // Shared wall, accent & trim materials
  const wallMat = new THREE.MeshStandardMaterial({
    color: WALL_HEX[initialWallTone],
    roughness: 0.88,
    metalness: 0.01,
    envMapIntensity: 0.65,
  })
  const accentPanelMat = new THREE.MeshStandardMaterial({
    color: 0xd9cec0,
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.7,
  })
  const slatWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9b7653,
    roughness: 0.5,
    metalness: 0.04,
    envMapIntensity: 0.85,
  })
  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0ea,
    roughness: 0.55,
    metalness: 0.03,
  })
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd6b57c,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 1.4,
  })

  const wallEntries: WallEntry[] = []

  const makeWall = (
    id: WallEntry["id"],
    length: number,
    pos: THREE.Vector3,
    rotY: number,
    inwardNormal: THREE.Vector3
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

    // Baseboard + crown molding
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(length, baseboardH, 0.025),
      baseboardMat
    )
    trim.position.set(0, baseboardH * 0.5, wallT * 0.5 + 0.012)
    trim.receiveShadow = true
    wg.add(trim)

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(length, 0.07, 0.04),
      baseboardMat
    )
    crown.position.set(0, H - 0.035, wallT * 0.5 + 0.02)
    wg.add(crown)

    // NORTH FEATURE WALL: Architectural framed plaster paneling with subtle recessed shadow & warm trim
    if (id === "north") {
      const centerW = Math.min(2.75, length * 0.47)
      const panelH = H - 0.5
      const centerPanel = new THREE.Mesh(
        new THREE.BoxGeometry(centerW, panelH, 0.032),
        accentPanelMat
      )
      centerPanel.position.set(0, H * 0.5 + 0.02, wallT * 0.5 + 0.016)
      centerPanel.receiveShadow = true
      wg.add(centerPanel)

      // Architectural recessed picture-frame molding border around center panel
      const frameT = 0.055
      const frameD = 0.046
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(centerW + frameT * 2, frameT, frameD),
        baseboardMat
      )
      topBar.position.set(0, H * 0.5 + 0.02 + panelH * 0.5, wallT * 0.5 + 0.024)
      topBar.castShadow = true
      wg.add(topBar)

      const botBar = topBar.clone()
      botBar.position.y = H * 0.5 + 0.02 - panelH * 0.5
      wg.add(botBar)

      for (const sx of [-1, 1]) {
        const sideBar = new THREE.Mesh(
          new THREE.BoxGeometry(frameT, panelH, frameD),
          baseboardMat
        )
        sideBar.position.set(
          sx * (centerW * 0.5 + frameT * 0.5),
          H * 0.5 + 0.02,
          wallT * 0.5 + 0.024
        )
        sideBar.castShadow = true
        wg.add(sideBar)

        // Subtle warm LED wall-wash strip tucked beside the feature frame
        const wallLedMat = new THREE.MeshStandardMaterial({
          color: 0xffe6c0,
          emissive: new THREE.Color(0xffbe6b),
          emissiveIntensity: 1.4,
          roughness: 0.3,
        })
        const wallLed = new THREE.Mesh(
          new THREE.BoxGeometry(0.016, panelH * 0.88, 0.018),
          wallLedMat
        )
        wallLed.position.set(
          sx * (centerW * 0.5 + frameT + 0.02),
          H * 0.5 + 0.02,
          wallT * 0.5 + 0.012
        )
        wallLed.userData.preserveEmissive = true
        wg.add(wallLed)

        // Refined vertical wood slats outside the feature frame
        const slatStart = centerW * 0.5 + 0.24
        const slatCount = 5
        for (let s = 0; s < slatCount; s++) {
          const xPos = sx * (slatStart + s * 0.11)
          if (Math.abs(xPos) > length * 0.46) continue
          const slat = new THREE.Mesh(
            new THREE.BoxGeometry(0.044, H - 0.24, 0.03),
            slatWoodMat
          )
          slat.position.set(xPos, H * 0.5, wallT * 0.5 + 0.015)
          slat.castShadow = true
          slat.receiveShadow = true
          wg.add(slat)
        }
      }
    }

    // WEST WALL: Floor-to-ceiling sunlit window + pleated sheer curtains on brass rod
    if (id === "west") {
      const winW = Math.min(2.4, length * 0.48)
      const winH = H - 0.42
      const winY = H * 0.5 - 0.04
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xfff8ec,
        emissive: new THREE.Color(0xfff0d4),
        emissiveIntensity: 0.95,
        roughness: 0.12,
      })

      const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glassMat)
      pane.position.set(0, winY, wallT * 0.5 + 0.018)
      pane.userData.preserveEmissive = true
      wg.add(pane)

      // Slim dark architectural mullions
      const mullionMat = new THREE.MeshStandardMaterial({
        color: 0x3b3530,
        roughness: 0.4,
        metalness: 0.5,
      })
      for (const mx of [-winW * 0.5, 0, winW * 0.5]) {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.038, winH, 0.045),
          mullionMat
        )
        bar.position.set(mx, winY, wallT * 0.5 + 0.025)
        wg.add(bar)
      }

      // Brushed brass curtain rod
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, winW + 0.72, 16),
        brassMat
      )
      rod.rotation.z = Math.PI / 2
      rod.position.set(0, H - 0.14, wallT * 0.5 + 0.09)
      wg.add(rod)

      // Floor-to-ceiling pleated sheer linen curtains flanking both sides of window
      const curtainMat = new THREE.MeshStandardMaterial({
        color: 0xf6f2ec,
        roughness: 0.9,
        metalness: 0.0,
        transparent: true,
        opacity: 0.92,
      })
      for (const sx of [-1, 1]) {
        for (let p = 0; p < 5; p++) {
          const pleat = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.068, H - 0.18, 12),
            curtainMat
          )
          pleat.scale.set(1, 1, 0.55)
          pleat.position.set(
            sx * (winW * 0.5 + 0.04 + p * 0.068),
            (H - 0.16) * 0.5,
            wallT * 0.5 + 0.085
          )
          pleat.castShadow = true
          pleat.receiveShadow = true
          wg.add(pleat)
        }
      }
    }

    // EAST WALL: Modern dark-walnut recessed doorway with brass handle
    if (id === "east") {
      const doorW = 0.96
      const doorH = 2.25
      const doorX = length * 0.24
      const doorMat = new THREE.MeshStandardMaterial({
        color: 0x4e3a2b,
        roughness: 0.45,
        metalness: 0.05,
        envMapIntensity: 0.9,
      })
      const frameMat = new THREE.MeshStandardMaterial({
        color: 0x35281f,
        roughness: 0.5,
      })

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(doorW + 0.12, doorH + 0.08, 0.04),
        frameMat
      )
      frame.position.set(doorX, doorH * 0.5 + 0.02, wallT * 0.5 + 0.015)
      wg.add(frame)

      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(doorW, doorH, 0.03),
        doorMat
      )
      leaf.position.set(doorX, doorH * 0.5, wallT * 0.5 + 0.026)
      leaf.receiveShadow = true
      wg.add(leaf)

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.02, 0.04),
        brassMat
      )
      handle.position.set(doorX - doorW * 0.36, 1.02, wallT * 0.5 + 0.055)
      wg.add(handle)
    }

    roomGroup.add(wg)
    wallEntries.push({
      id,
      group: wg,
      center: new THREE.Vector3(pos.x, H * 0.5, pos.z),
      inwardNormal,
    })
  }

  makeWall("north", W + wallT * 2, new THREE.Vector3(0, 0, -D * 0.5 - wallT * 0.5), 0, new THREE.Vector3(0, 0, 1))
  makeWall("south", W + wallT * 2, new THREE.Vector3(0, 0, D * 0.5 + wallT * 0.5), Math.PI, new THREE.Vector3(0, 0, -1))
  makeWall("west", D, new THREE.Vector3(-W * 0.5 - wallT * 0.5, 0, 0), Math.PI / 2, new THREE.Vector3(1, 0, 0))
  makeWall("east", D, new THREE.Vector3(W * 0.5 + wallT * 0.5, 0, 0), -Math.PI / 2, new THREE.Vector3(-1, 0, 0))

  // Coffered / Tray Ceiling with Warm Recessed LED Cove Strip + Modern Ring Chandelier
  const ceilingGroup = new THREE.Group()
  ceilingGroup.name = "ceiling-group"

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf8f5f0,
    roughness: 0.92,
    side: THREE.FrontSide,
  })
  const mainCeiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), ceilingMat)
  mainCeiling.rotation.x = Math.PI / 2
  mainCeiling.position.set(0, H, 0)
  ceilingGroup.add(mainCeiling)

  // Perimeter drop soffit + glowing warm cove LED strip
  const soffitDepth = 0.14
  const soffitW = 0.42
  const soffitMat = new THREE.MeshStandardMaterial({
    color: 0xf3eee6,
    roughness: 0.88,
  })
  const coveLedMat = new THREE.MeshStandardMaterial({
    color: 0xffe8c6,
    emissive: new THREE.Color(0xffc375),
    emissiveIntensity: 1.85,
    roughness: 0.2,
  })

  const soffitBars: Array<[number, number, number, number]> = [
    [W, soffitW, 0, -D * 0.5 + soffitW * 0.5],
    [W, soffitW, 0, D * 0.5 - soffitW * 0.5],
    [soffitW, D - soffitW * 2, -W * 0.5 + soffitW * 0.5, 0],
    [soffitW, D - soffitW * 2, W * 0.5 - soffitW * 0.5, 0],
  ]
  for (const [bw, bd, bx, bz] of soffitBars) {
    const soffit = new THREE.Mesh(
      new THREE.BoxGeometry(bw, soffitDepth, bd),
      soffitMat
    )
    soffit.position.set(bx, H - soffitDepth * 0.5, bz)
    ceilingGroup.add(soffit)
  }

  // Glowing inner LED cove rectangle
  const innerW = W - soffitW * 2
  const innerD = D - soffitW * 2
  const coveStrips: Array<[number, number, number, number]> = [
    [innerW, 0.02, 0, -innerD * 0.5],
    [innerW, 0.02, 0, innerD * 0.5],
    [0.02, innerD, -innerW * 0.5, 0],
    [0.02, innerD, innerW * 0.5, 0],
  ]
  for (const [sw, sd, sx, sz] of coveStrips) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(sw, 0.025, sd),
      coveLedMat
    )
    strip.position.set(sx, H - soffitDepth + 0.03, sz)
    strip.userData.preserveEmissive = true
    ceilingGroup.add(strip)
  }

  // Modern intersecting LED ring chandelier suspended from ceiling
  const chandelier = buildModernChandelier(H)
  ceilingGroup.add(chandelier)
  roomGroup.add(ceilingGroup)

  const updateWallTone = (tone: WallToneId) => {
    wallMat.color.setHex(WALL_HEX[tone])
    wallMat.needsUpdate = true
  }

  const updateFloorTone = (tone: FloorToneId) => {
    const oldMap = floorMat.map
    const nextMap = makeFloorTexture(tone)
    floorMat.map = nextMap
    floorMat.color.setHex(0xffffff)
    floorMat.roughness = tone === "marble" ? 0.18 : 0.44
    floorMat.metalness = tone === "marble" ? 0.08 : 0.04
    floorMat.envMapIntensity = tone === "marble" ? 1.25 : 0.85
    floorMat.needsUpdate = true
    if (oldMap) oldMap.dispose()
  }

  const applyPhotoPalette = (
    wallHex: number,
    accentHex: number,
    floorHex: number
  ) => {
    wallMat.color.setHex(wallHex)
    wallMat.needsUpdate = true
    accentPanelMat.color.setHex(accentHex)
    accentPanelMat.needsUpdate = true
    floorMat.color.setHex(floorHex)
    floorMat.needsUpdate = true
  }

  return {
    roomGroup,
    floorMesh,
    ceilingGroup,
    wallEntries,
    roomSize,
    updateWallTone,
    updateFloorTone,
    applyPhotoPalette,
  }
}

const _toCamera = new THREE.Vector3()

export function updateWallCutaway(
  wallEntries: WallEntry[],
  ceilingGroup: THREE.Group,
  camera: THREE.Camera,
  ceilingY: number,
  forceHideCeiling = false
): void {
  for (const wall of wallEntries) {
    _toCamera.subVectors(camera.position, wall.center)
    wall.group.visible = _toCamera.dot(wall.inwardNormal) > -0.15
  }

  ceilingGroup.visible =
    !forceHideCeiling && camera.position.y < ceilingY - 0.12
}

export interface RoomLightingRig {
  group: THREE.Group
  setMood: (mood: LightingMoodId) => void
}

export function buildRoomLighting(
  scene: THREE.Scene,
  roomSize: RoomSize,
  initialMood: LightingMoodId = "warm"
): RoomLightingRig {
  const lightGroup = new THREE.Group()
  lightGroup.name = "room-lights"

  const hemi = new THREE.HemisphereLight(0xfff6e8, 0xcab8a4, 0.85)
  hemi.position.set(0, roomSize.height + 1, 0)
  lightGroup.add(hemi)

  // Main directional sun / architectural key light from the west window
  const keyLight = new THREE.DirectionalLight(0xfff0da, 1.55)
  keyLight.position.set(
    -roomSize.width * 0.95,
    roomSize.height * 1.95,
    roomSize.depth * 0.65
  )
  keyLight.castShadow = true
  keyLight.shadow.mapSize.width = 2048
  keyLight.shadow.mapSize.height = 2048
  keyLight.shadow.camera.near = 0.5
  keyLight.shadow.camera.far = 22
  const halfSpan = Math.max(roomSize.width, roomSize.depth) * 0.8
  keyLight.shadow.camera.left = -halfSpan
  keyLight.shadow.camera.right = halfSpan
  keyLight.shadow.camera.top = halfSpan
  keyLight.shadow.camera.bottom = -halfSpan
  keyLight.shadow.bias = -0.0004
  keyLight.shadow.normalBias = 0.02
  lightGroup.add(keyLight)

  // Warm chandelier ceiling wash
  const chandelierLight = new THREE.PointLight(0xffd299, 1.35, 11, 1.5)
  chandelierLight.position.set(0, roomSize.height - 0.65, 0)
  lightGroup.add(chandelierLight)

  // Soft interior bounce fill
  const fillLight = new THREE.DirectionalLight(0xeef4ff, 0.45)
  fillLight.position.set(roomSize.width * 0.8, roomSize.height * 1.2, roomSize.depth * 0.9)
  lightGroup.add(fillLight)

  scene.add(lightGroup)

  const setMood = (mood: LightingMoodId) => {
    if (mood === "daylight") {
      hemi.color.setHex(0xffffff)
      hemi.groundColor.setHex(0xcfc4b6)
      hemi.intensity = 0.78
      keyLight.color.setHex(0xfff7ec)
      keyLight.intensity = 1.45
      chandelierLight.intensity = 0.45
      fillLight.intensity = 0.35
    } else {
      // Rich, high-contrast warm architectural lighting (no washed-out white glare)
      hemi.color.setHex(0xffe9cc)
      hemi.groundColor.setHex(0x7c6a58)
      hemi.intensity = 0.42
      keyLight.color.setHex(0xffddb3)
      keyLight.intensity = 1.15
      chandelierLight.intensity = 1.45
      fillLight.intensity = 0.22
    }
  }

  setMood(initialMood)
  return { group: lightGroup, setMood }
}

export function getCameraPreset(
  preset: CameraPresetId,
  roomSize: RoomSize
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { width: W, depth: D, height: H } = roomSize

  if (preset === "inside") {
    // True interior eye-level architectural render view — fills the viewport
    // without showing awkward cutaway wall edges.
    return {
      position: new THREE.Vector3(W * 0.14, 1.38, D * 0.44),
      target: new THREE.Vector3(-0.08, 0.96, -D * 0.38),
    }
  }

  if (preset === "top") {
    return {
      position: new THREE.Vector3(0.01, Math.max(W, D) * 1.25, 0.01),
      target: new THREE.Vector3(0, 0, 0),
    }
  }

  // Default "corner" Blender archviz dollhouse cutaway angle
  return {
    position: new THREE.Vector3(W * 0.82, H * 1.28, D * 0.88),
    target: new THREE.Vector3(0, 0.72, -0.15),
  }
}

export interface SceneFurnitureSpec {
  instanceId: string
  product: MatchedProduct
  kind: FurnitureKind
  dimensions: DimensionsMeters
  isPreviewOnly: boolean
  boundingBox?: BoundingBox
}

export interface PlacedFurnitureSpec extends SceneFurnitureSpec {
  position: { x: number; z: number }
  rotationY: number
}

const MAX_INSTANCES_PER_PRODUCT = 4

export function resolveSceneItems(
  detectedItems: DetectedObjectItem[],
  selectedProducts: ProjectSelectedProduct[],
  roomType?: string
): SceneFurnitureSpec[] {
  const specs: SceneFurnitureSpec[] = []

  if (selectedProducts.length > 0) {
    // Map productId -> detected item's label & boundingBox so checked items
    // inherit their real 2D spatial position from the uploaded photo.
    const detectedByProductId = new Map<string, DetectedObjectItem>()
    for (const det of detectedItems) {
      for (const mp of det.matchedProducts) {
        if (!detectedByProductId.has(mp.id)) {
          detectedByProductId.set(mp.id, det)
        }
      }
    }

    for (const sp of selectedProducts) {
      const det = detectedByProductId.get(sp.id)
      const qty = Math.min(
        MAX_INSTANCES_PER_PRODUCT,
        Math.max(1, sp.quantity || 1)
      )
      const kind = inferFurnitureKind(
        `${det?.label ?? ""} ${det?.category ?? ""} ${sp.category}`,
        sp.name
      )
      const dimensions = parseDimensionsMeters(sp.dimensions, kind)
      if ((roomType ?? "").toLowerCase().includes("bedroom") && kind === "table") {
        dimensions.width = 0.56
        dimensions.depth = 0.46
        dimensions.height = 0.52
      }
      for (let i = 0; i < qty; i++) {
        specs.push({
          instanceId: `${sp.id}::${i}`,
          product: sp,
          kind,
          dimensions,
          isPreviewOnly: false,
          boundingBox: i === 0 ? det?.boundingBox : undefined,
        })
      }
    }
  } else {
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
        description:
          "Detected from your 2D room image. Select a matched product below to price it.",
        imageUrl: item.cropUrl,
        image: item.cropUrl,
        similarity: 1,
      }
      const kind = inferFurnitureKind(
        `${item.label} ${item.category} ${topMatch?.category ?? ""}`,
        product.name
      )
      const dimensions = parseDimensionsMeters(product.dimensions, kind)
      if ((roomType ?? "").toLowerCase().includes("bedroom") && kind === "table") {
        dimensions.width = 0.56
        dimensions.depth = 0.46
        dimensions.height = 0.52
      }
      specs.push({
        instanceId: `preview-${item.id}`,
        product,
        kind,
        dimensions,
        isPreviewOnly: true,
        boundingBox: item.boundingBox,
      })
    }
  }

  // Determine the true room category from BOTH roomType and detected items so
  // we NEVER mix a Sofa/Coffee Table into a Bedroom or a Bed into a Living Room.
  const hasBed = specs.some((s) => s.kind === "bed")
  const hasDeskOnly =
    specs.some((s) => s.kind === "desk") && !hasBed && !specs.some((s) => s.kind === "sofa")
  const lower = (roomType ?? "").toLowerCase()
  const effectiveRoom =
    lower.includes("bedroom") || hasBed
      ? "bedroom"
      : lower.includes("office") || hasDeskOnly
        ? "office"
        : "living"

  const requiredKinds: Array<{ kind: FurnitureKind; label: string; count: number }> =
    effectiveRoom === "bedroom"
      ? [
          { kind: "bed", label: "Luxury Platform Bed", count: 1 },
          { kind: "table", label: "Bedside Nightstand", count: 2 },
          { kind: "desk", label: "Vanity Desk & Mirror", count: 1 },
          { kind: "lamp", label: "Ambient Floor Lamp", count: 1 },
          { kind: "decor", label: "Indoor Plant", count: 1 },
        ]
      : effectiveRoom === "office"
        ? [
            { kind: "desk", label: "Executive Desk", count: 1 },
            { kind: "chair", label: "Ergonomic Chair", count: 1 },
            { kind: "storage", label: "Office Credenza", count: 1 },
            { kind: "lamp", label: "Floor Lamp", count: 1 },
            { kind: "decor", label: "Indoor Plant", count: 1 },
          ]
        : [
            { kind: "sofa", label: "Modern Sofa", count: 1 },
            { kind: "table", label: "Marble Coffee Table", count: 1 },
            { kind: "chair", label: "Accent Armchair", count: 1 },
            { kind: "lamp", label: "Floor Lamp", count: 1 },
            { kind: "storage", label: "Media Console", count: 1 },
            { kind: "decor", label: "Indoor Plant", count: 1 },
          ]

  for (const req of requiredKinds) {
    const existingCount = specs.filter((s) => s.kind === req.kind).length
    for (let i = existingCount; i < req.count; i++) {
      const dims = parseDimensionsMeters(undefined, req.kind)
      if (effectiveRoom === "bedroom" && req.kind === "table") {
        dims.width = 0.56
        dims.depth = 0.46
        dims.height = 0.52
      }
      specs.push({
        instanceId: `staged-${req.kind}-${i}`,
        product: {
          id: `staged-${req.kind}-${i}`,
          name: req.label,
          price: 0,
          vendor: "Room Staging",
          category: req.kind,
          material: "",
          dimensions: "",
          description: "Architectural room staging piece matching your room type.",
          imageUrl: "",
          image: "",
          similarity: 1,
        },
        kind: req.kind,
        dimensions: dims,
        isPreviewOnly: true,
      })
    }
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
      bed: [{ x: 0, z: -hd + 1.2, rotY: 0 }],
      rug: [{ x: 0, z: 0.25, rotY: 0 }],
      table: [
        { x: 1.42, z: -hd + 0.45, rotY: 0 },
        { x: -1.42, z: -hd + 0.45, rotY: 0 },
      ],
      lamp: [
        { x: -1.85, z: -hd + 0.5, rotY: 0 },
        { x: 1.85, z: -hd + 0.5, rotY: 0 },
      ],
      desk: [{ x: -hw + 0.52, z: 0.35, rotY: Math.PI / 2 }],
      storage: [
        { x: 0, z: hd - 0.44, rotY: Math.PI },
        { x: hw - 0.4, z: -0.25, rotY: -Math.PI / 2 },
      ],
      chair: [{ x: hw - 0.85, z: hd - 0.9, rotY: -Math.PI * 0.75 }],
      sofa: [{ x: 0, z: hd - 0.85, rotY: Math.PI }],
      decor: [
        { x: hw - 0.52, z: -hd + 0.55, rotY: 0 },
        { x: -hw + 0.52, z: hd - 0.55, rotY: 0 },
      ],
      fallback: [{ x: -1.42, z: -hd + 0.45, rotY: 0 }],
    }
  }

  if (lower.includes("office")) {
    return {
      desk: [{ x: 0, z: -hd + 0.78, rotY: 0 }],
      chair: [
        { x: 0, z: -hd + 1.55, rotY: Math.PI },
        { x: hw - 0.8, z: hd - 0.85, rotY: -Math.PI * 0.7 },
      ],
      storage: [
        { x: hw - 0.38, z: -0.25, rotY: -Math.PI / 2 },
        { x: -hw + 0.38, z: 0.45, rotY: Math.PI / 2 },
      ],
      lamp: [
        { x: -hw + 0.55, z: -hd + 0.55, rotY: 0 },
        { x: hw - 0.55, z: hd - 0.55, rotY: 0 },
      ],
      rug: [{ x: 0, z: 0.2, rotY: 0 }],
      sofa: [{ x: 0, z: hd - 0.8, rotY: Math.PI }],
      table: [{ x: 0, z: 0.35, rotY: 0 }],
      bed: [{ x: 0, z: 0, rotY: 0 }],
      decor: [{ x: hw - 0.52, z: -hd + 0.52, rotY: 0 }],
      fallback: [{ x: -0.9, z: 0.7, rotY: 0 }],
    }
  }

  return {
    rug: [{ x: 0, z: 0.1, rotY: 0 }],
    sofa: [
      { x: 0, z: -hd + 0.75, rotY: 0 },
      { x: -hw + 0.75, z: 0.25, rotY: Math.PI / 2 },
    ],
    table: [
      { x: 0, z: 0.2, rotY: 0 },
      { x: 1.55, z: -hd + 0.75, rotY: 0 },
    ],
    storage: [
      { x: 0, z: hd - 0.42, rotY: Math.PI },
      { x: hw - 0.4, z: -0.1, rotY: -Math.PI / 2 },
    ],
    chair: [
      { x: hw - 0.92, z: 0.15, rotY: -Math.PI * 0.65 },
      { x: -hw + 0.92, z: 0.35, rotY: Math.PI * 0.65 },
    ],
    lamp: [
      { x: -hw + 0.55, z: -hd + 0.55, rotY: 0 },
      { x: hw - 0.55, z: -hd + 0.55, rotY: 0 },
    ],
    desk: [{ x: hw - 0.85, z: -hd + 0.7, rotY: -Math.PI / 2 }],
    bed: [{ x: 0, z: -hd + 1.2, rotY: 0 }],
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
  const margin = 0.16

  const maxX = Math.max(0, roomSize.width * 0.5 - halfW - margin)
  const maxZ = Math.max(0, roomSize.depth * 0.5 - halfD - margin)

  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    z: Math.min(maxZ, Math.max(-maxZ, z)),
  }
}

function mapBoundingBoxToFloor(
  bbox: BoundingBox,
  kind: FurnitureKind,
  roomSize: RoomSize
): { x: number; z: number; rotY: number } {
  const cx = bbox.x + bbox.width * 0.5 // 0 = left (-X), 1 = right (+X)
  const bottomY = bbox.y + bbox.height // ~0.4 = back wall (-Z), ~0.95 = front (+Z)

  const usableW = Math.max(1, roomSize.width - 0.9)
  const usableD = Math.max(1, roomSize.depth - 0.9)

  // Hero back-wall pieces (Bed, Sofa) anchor cleanly against the North feature wall
  if (kind === "bed") {
    return {
      x: Math.max(-0.55, Math.min(0.55, (cx - 0.5) * usableW * 0.5)),
      z: -roomSize.depth * 0.5 + 1.18,
      rotY: 0,
    }
  }

  const x = (cx - 0.5) * usableW
  const depthNorm = Math.max(0, Math.min(1, (bottomY - 0.45) / 0.5))
  const z = (depthNorm - 0.62) * usableD

  let rotY = 0
  if (cx < 0.24) {
    rotY = Math.PI / 2 // Against West wall -> face East
  } else if (cx > 0.78 && kind !== "table") {
    rotY = -Math.PI / 2 // Against East wall -> face West
  } else if (depthNorm > 0.82) {
    rotY = Math.PI // Near South foreground -> face North
  }

  return { x, z, rotY }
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
  const occupied: Array<{ x: number; z: number; r: number }> = []

  for (const item of items) {
    const kindSlots = anchors[item.kind]
    const idx = usedCounts[item.kind]
    usedCounts[item.kind] = idx + 1

    let x: number
    let z: number
    let rotY: number

    if (item.boundingBox) {
      const mapped = mapBoundingBoxToFloor(item.boundingBox, item.kind, roomSize)
      x = mapped.x
      z = mapped.z
      rotY = mapped.rotY
    } else {
      const slot = kindSlots[idx]
      x = slot ? slot.x : ((idx % 3) - 1) * 1.15
      z = slot ? slot.z : (Math.floor(idx / 3) - 0.5) * 1.1
      rotY = slot ? slot.rotY : 0
    }

    if (item.kind !== "rug") {
      const radius = Math.max(item.dimensions.width, item.dimensions.depth) * 0.42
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
