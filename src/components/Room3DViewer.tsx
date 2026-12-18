import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import {
  Box,
  Compass,
  Eye,
  Grid2x2,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Minus,
  Paintbrush,
  Plus,
  RotateCcw,
  RotateCw,
  ScanSearch,
  Trash2,
  X,
} from "lucide-react"
import { formatCurrency } from "@/services/catalogService"
import type {
  DetectedObjectItem,
  MatchedProduct,
  ProjectSelectedProduct,
} from "@/schemas/api"
import RoomFinishingPanel from "./RoomFinishingPanel"
import {
  buildFurnitureMesh,
  disposeThreeTree,
  setGroupHighlight,
} from "@/utils/room3d/meshFactory"
import {
  buildDynamicLightingRig,
  buildDynamicRoomShell,
  clampFloorPosition,
  getCameraPreset,
  getRoomDimensions,
  reconstruct3DPlacements,
  updateShellCutaway,
  type DynamicLightingRig,
  type DynamicRoomShell,
} from "@/utils/room3d/spatialReconstructor"
import {
  analyzeRoomPhotoWithAI,
  getCachedPhotoAnalysis,
} from "@/utils/room3d/visionAnalyzer"
import {
  FURNITURE_LABELS,
  mapRawLabelToFurnitureType,
  type CameraPresetId,
  type DetectedRoomElement,
  type FurnitureType,
  type ObjectMaterialStyle,
  type ObjectOverride,
  type Placed3DObject,
  type RoomFinishSettings,
  type RoomPhotoAnalysis,
} from "@/utils/room3d/types"

export interface Room3DViewerProps {
  roomType?: string
  sourceImageUrl?: string
  detectedItems: DetectedObjectItem[]
  selectedProducts: ProjectSelectedProduct[]
  onSelectProduct: (product: MatchedProduct) => void
}

interface ManagedMesh {
  group: THREE.Group
  placed: Placed3DObject
  colorHex: number
  materialStyle: ObjectMaterialStyle
}

interface HoverTip {
  label: string
  subtitle: string
  x: number
  y: number
}

interface CameraGoal {
  position: THREE.Vector3
  target: THREE.Vector3
}

const DEFAULT_FINISH: RoomFinishSettings = {
  wallColor: "#ece5dc",
  accentWallColor: "#dfd5c8",
  wallStyle: "plaster",
  baseboardColor: "#f4f1ec",
  floorType: "ceramic",
  floorColor: "#dcd3c6",
  floorGloss: 0.55,
  tileSize: "medium",
  ceilingColor: "#f7f5f0",
  ceilingCoveLed: false,
  lightingMood: "warm",
  brightness: 1.0,
}

const OBJECT_MATERIAL_OPTIONS: Array<{ id: ObjectMaterialStyle; label: string }> = [
  { id: "photo", label: "Auto" },
  { id: "wood", label: "Wood" },
  { id: "fabric", label: "Fabric" },
  { id: "ceramic", label: "Ceramic" },
  { id: "marble", label: "Marble" },
  { id: "leather", label: "Leather" },
  { id: "metal", label: "Metal" },
]

function detectWebGL(): string | null {
  if (typeof document === "undefined") return null
  try {
    const c = document.createElement("canvas")
    const ok =
      c.getContext("webgl2") ||
      c.getContext("webgl") ||
      c.getContext("experimental-webgl")
    return ok
      ? null
      : "3D Room View requires WebGL, which is unavailable in this browser."
  } catch {
    return "3D Room View requires WebGL, which is unavailable in this browser."
  }
}

function isMobileOrCoarseDevice(): boolean {
  if (typeof window === "undefined") return false
  return (
    window.innerWidth < 768 ||
    Boolean(window.matchMedia?.("(pointer: coarse)").matches)
  )
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function findObjectRoot(obj: THREE.Object3D | null): THREE.Group | null {
  let curr: THREE.Object3D | null = obj
  while (curr) {
    if (curr instanceof THREE.Group && curr.userData.isRoomObject) {
      return curr
    }
    curr = curr.parent
  }
  return null
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, "0")}`
}

function cssToHex(css: string): number {
  const n = parseInt(css.replace("#", ""), 16)
  return Number.isFinite(n) ? n : 0xd8cec0
}

export default function Room3DViewer({
  roomType,
  sourceImageUrl,
  detectedItems,
  selectedProducts,
  onSelectProduct,
}: Room3DViewerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const mountRef = useRef<HTMLDivElement>(null)

  const [webglError, setWebglError] = useState<string | null>(detectWebGL)
  const [activePreset, setActivePreset] = useState<CameraPresetId>("inside")
  const [showFinishing, setShowFinishing] = useState(false)
  const [showPhotoOverlay, setShowPhotoOverlay] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // AI Vision scanning state
  const cachedInit = getCachedPhotoAnalysis(sourceImageUrl)
  const [scanStatus, setScanStatus] = useState<
    "idle" | "scanning" | "ready" | "error"
  >(() =>
    cachedInit ? "ready" : sourceImageUrl ? "scanning" : "idle"
  )
  const [scanProgress, setScanProgress] = useState(0)
  const [scanLabel, setScanLabel] = useState(
    "Loading Interior AI Vision model (SegFormer ADE20K)..."
  )
  const [scanError, setScanError] = useState<string | null>(null)
  const [photoAnalysis, setPhotoAnalysis] = useState<RoomPhotoAnalysis | null>(
    cachedInit
  )

  // Editable room state (elements + per-object overrides + Finishing Studio)
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set())
  const [userAddedElements, setUserAddedElements] = useState<
    DetectedRoomElement[]
  >([])
  const [objectOverrides, setObjectOverrides] = useState<
    Record<string, ObjectOverride>
  >({})
  const [finish, setFinish] = useState<RoomFinishSettings>(() =>
    cachedInit
      ? {
          ...DEFAULT_FINISH,
          wallColor: cachedInit.wallColor,
          accentWallColor: cachedInit.accentWallColor,
          floorColor: cachedInit.floorColor,
          ceilingColor: cachedInit.ceilingColor,
          lightingMood: cachedInit.isWarmMood ? "warm" : "daylight",
        }
      : DEFAULT_FINISH
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverTip, setHoverTip] = useState<HoverTip | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // Three.js mutable refs
  const sceneRef = useRef<THREE.Scene | null>(null)
  const shellRef = useRef<DynamicRoomShell | null>(null)
  const lightingRef = useRef<DynamicLightingRig | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const objectsRootRef = useRef<THREE.Group | null>(null)
  const managedMapRef = useRef<Map<string, ManagedMesh>>(new Map())
  const selectionRingRef = useRef<THREE.Mesh | null>(null)
  const cameraGoalRef = useRef<CameraGoal | null>(null)
  const activePresetRef = useRef<CameraPresetId>("inside")
  const selectedIdRef = useRef<string | null>(null)
  const hoveredIdRef = useRef<string | null>(null)
  const finishRef = useRef<RoomFinishSettings>(finish)
  const detectedItemsRef = useRef<DetectedObjectItem[]>(detectedItems)
  const isScanningRef = useRef<boolean>(scanStatus === "scanning")
  const wakeFramesRef = useRef<number>(90)

  const wakeRenderer = useCallback((frames = 75) => {
    if (wakeFramesRef.current < frames) {
      wakeFramesRef.current = frames
    }
  }, [])

  useEffect(() => {
    detectedItemsRef.current = detectedItems
  }, [detectedItems])

  useEffect(() => {
    isScanningRef.current = scanStatus === "scanning"
    if (scanStatus !== "scanning") {
      wakeRenderer(90)
    }
  }, [scanStatus, wakeRenderer])

  const roomDims = useMemo(() => getRoomDimensions(roomType), [roomType])

  // Run real AI interior segmentation ONCE per sourceImageUrl
  useEffect(() => {
    if (webglError || !sourceImageUrl) return
    let cancelled = false

    const run = async () => {
      try {
        const result = await analyzeRoomPhotoWithAI(
          sourceImageUrl,
          detectedItemsRef.current,
          (info) => {
            if (cancelled) return
            if (typeof info.progress === "number") {
              setScanProgress(info.progress)
            }
            if (info.status === "detecting") {
              setScanLabel(
                "Detecting beds, wardrobes, vases, lamps & furniture in your photo..."
              )
            } else {
              setScanLabel("Loading AI Object Detection model (first run only)...")
            }
          }
        )
        if (cancelled) return
        setPhotoAnalysis(result)
        setScanError(null)
        setScanStatus("ready")
        setFinish((prev) => ({
          ...prev,
          wallColor: result.wallColor,
          accentWallColor: result.accentWallColor,
          floorColor: result.floorColor,
          ceilingColor: result.ceilingColor,
          lightingMood: result.isWarmMood ? "warm" : "daylight",
        }))
      } catch (err: unknown) {
        if (cancelled) return
        setScanError(
          err instanceof Error ? err.message : "AI detection failed"
        )
        setScanStatus("error")
      }
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [sourceImageUrl, webglError])

  // Build the active list of elements strictly from real AI photo detections
  // (plus any extra items the user explicitly checked or added — ZERO fake templates!)
  const activeElements = useMemo<DetectedRoomElement[]>(() => {
    const base: DetectedRoomElement[] = []

    if (photoAnalysis && photoAnalysis.elements.length > 0) {
      base.push(...photoAnalysis.elements)
    } else if (scanStatus === "error" || !sourceImageUrl) {
      // Only fall back to backend detectedItems if no photo or AI vision errored
      for (const item of detectedItems) {
        const mapped = mapRawLabelToFurnitureType(
          `${item.label} ${item.category} ${item.matchedProducts[0]?.name ?? ""}`
        )
        if (!mapped) continue
        base.push({
          id: `backend-${item.id}`,
          type: mapped,
          label: FURNITURE_LABELS[mapped],
          confidence: 0.9,
          box: item.boundingBox ?? { x: 0.35, y: 0.48, width: 0.3, height: 0.3 },
          colorHex: 0xd9cfc2,
          secondaryColorHex: 0x8e7966,
          source: "backend",
          matchedProduct: item.matchedProducts[0],
        })
      }
    }

    // Link user-checked products from Matched Products list onto existing elements or append if new
    const result = [...base, ...userAddedElements].filter(
      (el) => !deletedIds.has(el.id)
    )

    if (selectedProducts.length > 0) {
      const usedElementIds = new Set<string>()
      for (const sp of selectedProducts) {
        const spType = mapRawLabelToFurnitureType(`${sp.category} ${sp.name}`)
        if (!spType) continue
        const match = result.find(
          (el) => el.type === spType && !usedElementIds.has(el.id)
        )
        if (match) {
          usedElementIds.add(match.id)
          match.matchedProduct = sp
        }
      }
    }

    return result
  }, [
    photoAnalysis,
    scanStatus,
    sourceImageUrl,
    detectedItems,
    userAddedElements,
    deletedIds,
    selectedProducts,
  ])

  const placedObjects = useMemo(
    () =>
      reconstruct3DPlacements(activeElements, roomDims, {
        imageAspect:
          photoAnalysis && photoAnalysis.imageHeight > 0
            ? photoAnalysis.imageWidth / photoAnalysis.imageHeight
            : undefined,
        backWallFloorY: photoAnalysis?.backWallFloorY,
      }),
    [activeElements, roomDims, photoAnalysis]
  )

  const selectedElement = useMemo(
    () => activeElements.find((el) => el.id === selectedId) ?? null,
    [activeElements, selectedId]
  )

  const selectedOverride = selectedId ? objectOverrides[selectedId] : undefined

  const syncSelectionRing = useCallback((id: string | null) => {
    const ring = selectionRingRef.current
    if (!ring) return
    if (!id) {
      ring.visible = false
      return
    }
    const entry = managedMapRef.current.get(id)
    if (!entry || entry.placed.placement === "ceiling" || entry.placed.placement === "wall") {
      ring.visible = false
      return
    }
    const radius =
      Math.max(entry.placed.dimensions.width, entry.placed.dimensions.depth) *
      0.56 *
      entry.group.scale.x
    ring.scale.set(radius, radius, 1)
    ring.position.set(entry.group.position.x, 0.02, entry.group.position.z)
    ring.visible = true
  }, [])

  const applySelection = useCallback(
    (nextId: string | null) => {
      const prevId = selectedIdRef.current
      if (prevId && prevId !== nextId) {
        const prev = managedMapRef.current.get(prevId)
        if (prev) {
          setGroupHighlight(
            prev.group,
            hoveredIdRef.current === prevId ? "hover" : "none"
          )
        }
      }

      selectedIdRef.current = nextId
      setSelectedId(nextId)

      if (nextId) {
        const next = managedMapRef.current.get(nextId)
        if (next) {
          setGroupHighlight(next.group, "selected")
          syncSelectionRing(nextId)
          wakeRenderer(30)
          return
        }
      }
      syncSelectionRing(null)
      wakeRenderer(30)
    },
    [syncSelectionRing, wakeRenderer]
  )

  const moveToCameraPreset = useCallback(
    (preset: CameraPresetId) => {
      const shell = shellRef.current
      const camera = cameraRef.current
      const controls = controlsRef.current
      if (!shell || !camera || !controls) return

      activePresetRef.current = preset
      setActivePreset(preset)
      const goal = getCameraPreset(preset, shell.dims)

      if (prefersReducedMotion()) {
        camera.position.copy(goal.position)
        controls.target.copy(goal.target)
        controls.update()
        cameraGoalRef.current = null
        wakeRenderer(30)
      } else {
        cameraGoalRef.current = goal
        wakeRenderer(120)
      }
    },
    [wakeRenderer]
  )

  const handleResetLayout = useCallback(() => {
    setObjectOverrides({})
    setDeletedIds(new Set())
    setUserAddedElements([])
    moveToCameraPreset("inside")
  }, [moveToCameraPreset])

  const patchFinish = useCallback((patch: Partial<RoomFinishSettings>) => {
    setFinish((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleResetToPhotoPalette = useCallback(() => {
    if (!photoAnalysis) return
    setFinish((prev) => ({
      ...prev,
      wallColor: photoAnalysis.wallColor,
      accentWallColor: photoAnalysis.accentWallColor,
      floorColor: photoAnalysis.floorColor,
      ceilingColor: photoAnalysis.ceilingColor,
      lightingMood: photoAnalysis.isWarmMood ? "warm" : "daylight",
    }))
  }, [photoAnalysis])

  const patchObjectOverride = useCallback(
    (id: string, patch: Partial<ObjectOverride>) => {
      setObjectOverrides((prev) => ({
        ...prev,
        [id]: { ...prev[id], ...patch },
      }))
    },
    []
  )

  const handleRotateSelected = useCallback(
    (deltaRad: number) => {
      const id = selectedIdRef.current
      if (!id) return
      const entry = managedMapRef.current.get(id)
      if (!entry) return
      const nextRot = entry.group.rotation.y + deltaRad
      patchObjectOverride(id, { rotY: nextRot })
    },
    [patchObjectOverride]
  )

  const handleScaleSelected = useCallback(
    (delta: number) => {
      const id = selectedIdRef.current
      if (!id) return
      const entry = managedMapRef.current.get(id)
      if (!entry) return
      const nextScale = Math.max(0.5, Math.min(1.8, entry.group.scale.x + delta))
      patchObjectOverride(id, { scale: nextScale })
    },
    [patchObjectOverride]
  )

  const handleDeleteElement = useCallback(
    (id: string) => {
      setDeletedIds((prev) => new Set(prev).add(id))
      if (selectedIdRef.current === id) {
        applySelection(null)
      }
    },
    [applySelection]
  )

  const handleAddElement = useCallback((type: FurnitureType) => {
    const id = `user-${type}-${Date.now()}`
    const newEl: DetectedRoomElement = {
      id,
      type,
      label: FURNITURE_LABELS[type],
      confidence: 1,
      box: { x: 0.4, y: 0.55, width: 0.2, height: 0.24 },
      colorHex: type === "vase" ? 0xc47a5a : type === "wardrobe" ? 0x8f7157 : 0xd8cec0,
      secondaryColorHex: 0x6b5848,
      source: "user-added",
    }
    setUserAddedElements((prev) => [...prev, newEl])
    setSelectedId(id)
    selectedIdRef.current = id
  }, [])

  const handleToggleFullscreen = useCallback(async () => {
    const wrapper = wrapperRef.current
    if (!wrapper) return
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (wrapper.requestFullscreen) {
        await wrapper.requestFullscreen()
      } else {
        setIsFullscreen((prev) => !prev)
      }
    } catch {
      setIsFullscreen((prev) => !prev)
    }
  }, [])

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onFs)
    return () => document.removeEventListener("fullscreenchange", onFs)
  }, [])

  // Initialize Three.js WebGL scene once per room dimensions
  useEffect(() => {
    if (webglError) return
    const mount = mountRef.current
    if (!mount) return

    const isMobile = isMobileOrCoarseDevice()
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        powerPreference: "high-performance",
      })
    } catch {
      queueMicrotask(() =>
        setWebglError("3D Room View requires WebGL, which is unavailable.")
      )
      return
    }

    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = isMobile
      ? THREE.PCFShadowMap
      : THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.96
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)
    )

    const w = Math.max(1, mount.clientWidth)
    const h = Math.max(1, mount.clientHeight)
    renderer.setSize(w, h, false)
    renderer.domElement.style.width = "100%"
    renderer.domElement.style.height = "100%"
    renderer.domElement.style.display = "block"
    renderer.domElement.style.touchAction = "none"
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xe7e0d6)
    sceneRef.current = scene

    const pmrem = new THREE.PMREMGenerator(renderer)
    const envScene = new RoomEnvironment()
    const envRT = pmrem.fromScene(envScene, 0.04)
    scene.environment = envRT.texture
    envScene.dispose()
    pmrem.dispose()

    const camera = new THREE.PerspectiveCamera(56, w / h, 0.08, 45)
    cameraRef.current = camera

    const shell = buildDynamicRoomShell(roomDims, finishRef.current)
    shellRef.current = shell
    scene.add(shell.group)

    const lighting = buildDynamicLightingRig(
      scene,
      roomDims,
      finishRef.current.lightingMood,
      finishRef.current.brightness,
      isMobile ? 1024 : 2048
    )
    lightingRef.current = lighting

    const objectsRoot = new THREE.Group()
    objectsRoot.name = "reconstructed-objects"
    objectsRootRef.current = objectsRoot
    scene.add(objectsRoot)

    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd97757,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    })
    const selectionRing = new THREE.Mesh(ringGeo, ringMat)
    selectionRing.rotation.x = -Math.PI / 2
    selectionRing.position.y = 0.02
    selectionRing.visible = false
    selectionRingRef.current = selectionRing
    scene.add(selectionRing)

    const initCam = getCameraPreset(activePresetRef.current, roomDims)
    camera.position.copy(initCam.position)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.target.copy(initCam.target)
    controls.minDistance = 0.75
    controls.maxDistance = 12
    controls.maxPolarAngle = Math.PI / 2 - 0.02
    controls.minPolarAngle = 0.08
    controls.update()
    controlsRef.current = controls

    const onControlsStart = () => {
      cameraGoalRef.current = null
      wakeRenderer(90)
    }
    const onControlsChange = () => {
      wakeRenderer(45)
    }
    controls.addEventListener("start", onControlsStart)
    controls.addEventListener("change", onControlsChange)

    // Pointer picking & floor-plane dragging
    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const planeHit = new THREE.Vector3()
    const dragOffset = new THREE.Vector3()

    let dragId: string | null = null
    let dragPointerId: number | null = null
    let downPt = { x: 0, y: 0 }
    let moved = false

    const setNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      return rect
    }

    const pickObj = (): THREE.Group | null => {
      raycaster.setFromCamera(ndc, camera)
      const hits = raycaster.intersectObjects(objectsRoot.children, true)
      for (const hit of hits) {
        const root = findObjectRoot(hit.object)
        if (root) return root
      }
      return null
    }

    const clearHover = () => {
      if (hoveredIdRef.current) {
        const old = managedMapRef.current.get(hoveredIdRef.current)
        if (old && selectedIdRef.current !== hoveredIdRef.current) {
          setGroupHighlight(old.group, "none")
        }
        hoveredIdRef.current = null
        wakeRenderer(15)
      }
      setHoverTip(null)
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      setNdc(e)
      downPt = { x: e.clientX, y: e.clientY }
      moved = false

      const hit = pickObj()
      if (hit) {
        const id = hit.userData.objectId as string
        applySelection(id)
        const entry = managedMapRef.current.get(id)
        if (
          entry &&
          entry.placed.placement !== "wall" &&
          entry.placed.placement !== "ceiling"
        ) {
          dragPlane.constant = -hit.position.y
          raycaster.setFromCamera(ndc, camera)
          if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
            dragOffset.set(
              hit.position.x - planeHit.x,
              0,
              hit.position.z - planeHit.z
            )
            dragId = id
            dragPointerId = e.pointerId
            controls.enabled = false
            setIsDragging(true)
            setHoverTip(null)
            renderer.domElement.setPointerCapture(e.pointerId)
          }
        }
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = setNdc(e)

      if (dragId) {
        const entry = managedMapRef.current.get(dragId)
        if (!entry) return
        if (Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) > 3) {
          moved = true
        }
        raycaster.setFromCamera(ndc, camera)
        if (raycaster.ray.intersectPlane(dragPlane, planeHit)) {
          const cl = clampFloorPosition(
            planeHit.x + dragOffset.x,
            planeHit.z + dragOffset.z,
            entry.placed.dimensions,
            entry.group.rotation.y,
            roomDims
          )
          entry.group.position.x = cl.x
          entry.group.position.z = cl.z
          syncSelectionRing(dragId)
        }
        return
      }

      if (e.buttons !== 0) {
        clearHover()
        return
      }

      const hit = pickObj()
      if (hit) {
        const id = hit.userData.objectId as string
        const entry = managedMapRef.current.get(id)
        if (entry) {
          if (hoveredIdRef.current !== id) {
            if (
              hoveredIdRef.current &&
              hoveredIdRef.current !== selectedIdRef.current
            ) {
              const old = managedMapRef.current.get(hoveredIdRef.current)
              if (old) setGroupHighlight(old.group, "none")
            }
            hoveredIdRef.current = id
            if (selectedIdRef.current !== id) {
              setGroupHighlight(hit, "hover")
            }
            wakeRenderer(15)
          }
          renderer.domElement.style.cursor = "grab"
          const mp = entry.placed.element.matchedProduct
          setHoverTip({
            label: mp ? mp.name : entry.placed.element.label,
            subtitle:
              mp && mp.price > 0
                ? formatCurrency(mp.price)
                : `Detected ${entry.placed.element.label}`,
            x: Math.min(rect.width - 180, Math.max(12, e.clientX - rect.left + 14)),
            y: Math.max(12, e.clientY - rect.top - 52),
          })
        }
      } else {
        renderer.domElement.style.cursor = "default"
        clearHover()
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (dragId) {
        const entry = managedMapRef.current.get(dragId)
        if (entry && moved) {
          patchObjectOverride(dragId, {
            x: entry.group.position.x,
            z: entry.group.position.z,
          })
        }
        if (
          dragPointerId !== null &&
          renderer.domElement.hasPointerCapture(dragPointerId)
        ) {
          renderer.domElement.releasePointerCapture(dragPointerId)
        }
        dragId = null
        dragPointerId = null
        controls.enabled = true
        setIsDragging(false)
        return
      }

      if (
        !moved &&
        Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y) < 5 &&
        selectedIdRef.current
      ) {
        setNdc(e)
        if (!pickObj()) applySelection(null)
      }
    }

    const onPointerLeave = () => {
      if (!dragId) {
        renderer.domElement.style.cursor = "default"
        clearHover()
      }
    }

    renderer.domElement.addEventListener("pointerdown", onPointerDown)
    renderer.domElement.addEventListener("pointermove", onPointerMove)
    renderer.domElement.addEventListener("pointerup", onPointerUp)
    renderer.domElement.addEventListener("pointerleave", onPointerLeave)

    const ro = new ResizeObserver((entries) => {
      const e = entries[0]
      if (!e) return
      const { width, height } = e.contentRect
      if (width <= 0 || height <= 0) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
      wakeRenderer(30)
    })
    ro.observe(mount)

    let rafId = 0
    let renderedInitial = false
    const animate = () => {
      rafId = window.requestAnimationFrame(animate)

      // Yield CPU/GPU to the AI Vision Web Worker while scanning overlay is active
      if (isScanningRef.current && renderedInitial) {
        return
      }

      const goal = cameraGoalRef.current
      if (!renderedInitial) {
        renderedInitial = true
      } else if (!goal && !dragId && wakeFramesRef.current <= 0) {
        // Sleep at 0% GPU/CPU on mobile & desktop when scene is completely stationary
        return
      }

      if (wakeFramesRef.current > 0) {
        wakeFramesRef.current -= 1
      }

      if (goal) {
        wakeFramesRef.current = Math.max(wakeFramesRef.current, 15)
        camera.position.lerp(goal.position, 0.09)
        controls.target.lerp(goal.target, 0.09)
        if (
          camera.position.distanceTo(goal.position) < 0.02 &&
          controls.target.distanceTo(goal.target) < 0.02
        ) {
          camera.position.copy(goal.position)
          controls.target.copy(goal.target)
          cameraGoalRef.current = null
        }
      }

      controls.update()
      updateShellCutaway(
        shell.wallSegments,
        shell.ceilingGroup,
        camera,
        roomDims.height,
        activePresetRef.current === "top"
      )
      renderer.render(scene, camera)
    }
    animate()

    const managedMap = managedMapRef.current

    return () => {
      window.cancelAnimationFrame(rafId)
      ro.disconnect()
      controls.removeEventListener("start", onControlsStart)
      controls.removeEventListener("change", onControlsChange)
      renderer.domElement.removeEventListener("pointerdown", onPointerDown)
      renderer.domElement.removeEventListener("pointermove", onPointerMove)
      renderer.domElement.removeEventListener("pointerup", onPointerUp)
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave)
      controls.dispose()
      shell.dispose()
      envRT.dispose()
      disposeThreeTree(scene)
      managedMap.clear()
      sceneRef.current = null
      shellRef.current = null
      lightingRef.current = null
      cameraRef.current = null
      controlsRef.current = null
      objectsRootRef.current = null
      selectionRingRef.current = null
      renderer.dispose()
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement)
      }
    }
  }, [roomDims, webglError, applySelection, syncSelectionRing, patchObjectOverride, wakeRenderer])

  // Live Sync: Room Finishing Studio settings (walls, ceramic/floor, lighting)
  useEffect(() => {
    finishRef.current = finish
    shellRef.current?.applyFinish(finish)
    lightingRef.current?.update(finish.lightingMood, finish.brightness)
    if (sceneRef.current) {
      const bgHex =
        finish.lightingMood === "night"
          ? 0x1c1b1e
          : finish.lightingMood === "daylight"
            ? 0xf4f1ec
            : finish.lightingMood === "studio"
              ? 0xefefef
              : 0xe7e0d6
      sceneRef.current.background = new THREE.Color(bgHex)
    }
    wakeRenderer(45)
  }, [finish, wakeRenderer])

  // Live Sync: Reconcile reconstructed 3D furniture meshes + user overrides
  useEffect(() => {
    const root = objectsRootRef.current
    if (!root) return
    const map = managedMapRef.current
    const nextIds = new Set(placedObjects.map((p) => p.element.id))

    // Dispose removed items
    for (const [id, entry] of map.entries()) {
      if (!nextIds.has(id)) {
        root.remove(entry.group)
        disposeThreeTree(entry.group)
        map.delete(id)
      }
    }

    // Add or update items
    for (const placed of placedObjects) {
      const id = placed.element.id
      const ov = objectOverrides[id]
      const targetColor = ov?.colorHex ?? placed.element.colorHex
      const targetMatStyle: ObjectMaterialStyle = ov?.materialStyle ?? "photo"
      const existing = map.get(id)

      const needsRebuild =
        !existing ||
        existing.colorHex !== targetColor ||
        existing.materialStyle !== targetMatStyle

      let group: THREE.Group
      if (needsRebuild) {
        if (existing) {
          root.remove(existing.group)
          disposeThreeTree(existing.group)
        }
        group = buildFurnitureMesh(
          placed.element.type,
          placed.dimensions,
          targetColor,
          placed.element.secondaryColorHex,
          targetMatStyle
        )
        group.name = `room-obj-${id}`
        group.userData = { isRoomObject: true, objectId: id }
        root.add(group)
      } else {
        group = existing.group
      }

      const x = ov?.x ?? placed.position.x
      const y = ov?.y ?? placed.position.y
      const z = ov?.z ?? placed.position.z
      const rotY = ov?.rotY ?? placed.rotationY
      const scale = ov?.scale ?? placed.scale

      group.position.set(x, y, z)
      group.rotation.y = rotY
      group.scale.setScalar(scale)

      if (selectedIdRef.current === id) {
        setGroupHighlight(group, "selected")
      }

      map.set(id, {
        group,
        placed,
        colorHex: targetColor,
        materialStyle: targetMatStyle,
      })
    }

    syncSelectionRing(selectedIdRef.current)
    wakeRenderer(45)
  }, [placedObjects, objectOverrides, syncSelectionRing, wakeRenderer])

  if (webglError) {
    return (
      <div className="w-full aspect-video rounded-2xl border border-border bg-muted flex flex-col items-center justify-center p-8 text-center">
        <Box size={28} className="text-accent mb-2" />
        <h3 className="font-semibold text-foreground">3D Preview Unavailable</h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-md">{webglError}</p>
      </div>
    )
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden border border-border bg-[#e7e0d6] select-none ${
        isFullscreen
          ? "fixed inset-0 z-50 rounded-none w-screen h-screen"
          : "w-full h-[400px] sm:h-auto sm:min-h-[450px] sm:aspect-video rounded-2xl shadow-inner"
      }`}
    >
      {/* WebGL Canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* AI Vision Scanning Overlay */}
      {scanStatus === "scanning" && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/65 backdrop-blur-md p-6 text-center text-white">
          <div className="w-12 h-12 rounded-2xl bg-accent/20 border border-accent/40 text-accent flex items-center justify-center mb-3">
            <ScanSearch size={24} className="animate-pulse" />
          </div>
          <p className="text-sm font-semibold">{scanLabel}</p>
          <p className="text-xs text-white/70 mt-1 max-w-sm">
            Detecting every furniture piece & exact color in your uploaded 2D
            photo to reconstruct it in 3D (cached after first run).
          </p>
          <div className="w-64 h-1.5 rounded-full bg-white/15 overflow-hidden mt-4">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${Math.max(10, scanProgress)}%` }}
            />
          </div>
          {scanProgress > 0 && (
            <span className="text-[11px] font-mono text-white/75 mt-2">
              {scanProgress}%
            </span>
          )}
        </div>
      )}

      {/* Top-Left Camera Controls */}
      <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-20 flex items-center gap-0.5 sm:gap-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border/80 p-1 sm:p-1.5 shadow-sm">
        <PresetBtn
          active={activePreset === "inside"}
          onClick={() => moveToCameraPreset("inside")}
          icon={<Compass size={14} />}
          label="Inside"
        />
        <PresetBtn
          active={activePreset === "cutaway"}
          onClick={() => moveToCameraPreset("cutaway")}
          icon={<Box size={14} />}
          label="360° Cutaway"
        />
        <PresetBtn
          active={activePreset === "top"}
          onClick={() => moveToCameraPreset("top")}
          icon={<Grid2x2 size={14} />}
          label="Top-Down"
        />
        <button
          type="button"
          onClick={handleResetLayout}
          className="inline-flex items-center gap-1.5 rounded-full px-2 sm:px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition"
          title="Reset camera and object positions"
        >
          <RotateCcw size={13} />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* Top-Right Studio Controls */}
      <div className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20 flex items-center gap-1.5">
        {sourceImageUrl && (
          <button
            type="button"
            onClick={() => setShowPhotoOverlay((prev) => !prev)}
            aria-pressed={showPhotoOverlay}
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold border backdrop-blur-md shadow-sm transition ${
              showPhotoOverlay
                ? "bg-foreground text-white border-foreground"
                : "bg-card/90 text-foreground border-border/80 hover:bg-card"
            }`}
            title="Show or hide 2D detected photo reference"
          >
            <ImageIcon size={13} />
            <span className="hidden md:inline">2D Map</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowFinishing((prev) => !prev)}
          aria-expanded={showFinishing}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold border backdrop-blur-md shadow-sm transition ${
            showFinishing
              ? "bg-accent text-white border-accent"
              : "bg-card/90 text-foreground border-border/80 hover:bg-card"
          }`}
        >
          <Paintbrush size={13} />
          <span>Finishing</span>
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-card/90 backdrop-blur-md border border-border/80 text-foreground hover:bg-card shadow-sm transition"
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>

      {/* Finishing Studio Drawer */}
      {showFinishing && (
        <RoomFinishingPanel
          finish={finish}
          onChangeFinish={patchFinish}
          onResetToPhotoPalette={handleResetToPhotoPalette}
          hasPhotoPalette={Boolean(photoAnalysis)}
          elements={activeElements}
          selectedId={selectedId}
          onSelectElement={(id) => applySelection(id)}
          onDeleteElement={handleDeleteElement}
          onAddElement={handleAddElement}
          onClose={() => setShowFinishing(false)}
        />
      )}

      {/* Collapsible 2D Photo Detection Reference Mini-Overlay */}
      {showPhotoOverlay && sourceImageUrl && scanStatus !== "scanning" && (
        <div className="absolute bottom-12 left-3 z-20 hidden sm:block w-44 rounded-xl overflow-hidden border-2 border-card/95 bg-black/80 shadow-xl">
          <div className="relative aspect-[4/3] w-full">
            <img
              src={sourceImageUrl}
              alt="Detected 2D reference"
              className="w-full h-full object-cover opacity-90"
            />
            {activeElements
              .filter((e) => e.source === "ai-vision")
              .map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => applySelection(el.id)}
                  title={`${el.label} (${Math.round(el.confidence * 100)}%)`}
                  className={`group absolute border transition ${
                    selectedId === el.id
                      ? "border-[#d97757] bg-[#d97757]/25 z-20"
                      : "border-white/75 hover:border-[#d97757] hover:bg-[#d97757]/15 hover:z-10"
                  }`}
                  style={{
                    left: `${el.box.x * 100}%`,
                    top: `${el.box.y * 100}%`,
                    width: `${el.box.width * 100}%`,
                    height: `${el.box.height * 100}%`,
                  }}
                >
                  <span
                    className={`pointer-events-none absolute -top-4 left-0 bg-black/85 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-xs whitespace-nowrap transition-opacity ${
                      selectedId === el.id
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {el.label}
                  </span>
                </button>
              ))}
          </div>
          <div className="px-2 py-1 text-[10px] font-medium text-white/85 flex items-center justify-between bg-black/75">
            <span>2D → 3D Sync</span>
            <span>{activeElements.length} pcs</span>
          </div>
        </div>
      )}

      {/* Bottom-Left Status Pill */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex items-center gap-2 rounded-full bg-card/85 backdrop-blur-md border border-border/80 px-3.5 py-1.5 text-[11px] font-medium text-muted-foreground shadow-xs">
        <span className="w-2 h-2 rounded-full bg-accent" />
        {scanError
          ? `Fallback mode (${scanError})`
          : `${activeElements.length} objects reconstructed from your 2D photo · Click any object to edit`}
      </div>

      {/* Hover Tooltip */}
      {hoverTip && !isDragging && (
        <div
          className="pointer-events-none absolute z-30 rounded-xl bg-foreground/90 text-white px-3 py-2 text-xs shadow-lg backdrop-blur-sm max-w-[200px]"
          style={{ left: hoverTip.x, top: hoverTip.y }}
        >
          <p className="font-semibold truncate capitalize">{hoverTip.label}</p>
          <p className="text-[11px] text-white/80 mt-0.5">{hoverTip.subtitle}</p>
        </div>
      )}

      {/* Selected Object Floating Editor Pill */}
      {selectedElement && (
        <div className="absolute bottom-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 flex flex-wrap items-center gap-1.5 rounded-2xl sm:rounded-full bg-card/95 backdrop-blur-md border border-border px-3 py-2 shadow-xl max-w-[94%]">
          <div className="min-w-0 pr-1">
            <p className="text-xs font-bold text-foreground truncate max-w-[120px] capitalize">
              {selectedElement.matchedProduct?.name ?? selectedElement.label}
            </p>
            <p className="text-[10px] font-semibold text-accent">
              {selectedElement.matchedProduct &&
              selectedElement.matchedProduct.price > 0
                ? formatCurrency(selectedElement.matchedProduct.price)
                : selectedElement.label}
            </p>
          </div>

          <div className="h-5 w-px bg-border" />

          {/* Object Color Picker */}
          <label
            className="inline-flex items-center cursor-pointer"
            title="Change object color"
          >
            <input
              type="color"
              value={hexToCss(
                selectedOverride?.colorHex ?? selectedElement.colorHex
              )}
              onChange={(e) =>
                patchObjectOverride(selectedElement.id, {
                  colorHex: cssToHex(e.target.value),
                })
              }
              className="w-6 h-6 rounded-full border border-border cursor-pointer bg-transparent"
              aria-label="Object color"
            />
          </label>

          {/* Material Style Selector */}
          <select
            value={selectedOverride?.materialStyle ?? "photo"}
            onChange={(e) =>
              patchObjectOverride(selectedElement.id, {
                materialStyle: e.target.value as ObjectMaterialStyle,
              })
            }
            aria-label="Object material"
            className="rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-foreground border border-border/70 cursor-pointer"
          >
            {OBJECT_MATERIAL_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => handleRotateSelected(Math.PI / 4)}
            className="inline-flex items-center gap-1 rounded-full bg-muted hover:bg-accent hover:text-white text-foreground px-2.5 py-1 text-xs font-semibold transition"
            title="Rotate 45°"
          >
            <RotateCw size={12} />
            <span>45°</span>
          </button>

          <div className="inline-flex items-center rounded-full bg-muted border border-border/70">
            <button
              type="button"
              onClick={() => handleScaleSelected(-0.1)}
              className="p-1 text-foreground hover:text-accent transition"
              title="Make smaller"
              aria-label="Scale down"
            >
              <Minus size={12} />
            </button>
            <button
              type="button"
              onClick={() => handleScaleSelected(0.1)}
              className="p-1 text-foreground hover:text-accent transition"
              title="Make larger"
              aria-label="Scale up"
            >
              <Plus size={12} />
            </button>
          </div>

          {selectedElement.matchedProduct && (
            <button
              type="button"
              onClick={() => {
                if (selectedElement.matchedProduct) {
                  onSelectProduct(selectedElement.matchedProduct)
                }
              }}
              className="inline-flex items-center gap-1 rounded-full bg-accent hover:bg-accent-hover text-white px-2.5 py-1 text-xs font-semibold transition"
            >
              <Eye size={12} />
              <span>Details</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleDeleteElement(selectedElement.id)}
            className="p-1.5 rounded-full text-muted-foreground hover:bg-red-50 hover:text-red-600 transition"
            aria-label="Delete object"
            title="Remove object"
          >
            <Trash2 size={13} />
          </button>

          <button
            type="button"
            onClick={() => applySelection(null)}
            className="p-1 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition"
            aria-label="Close object editor"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  )
}

interface PresetBtnProps {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}

function PresetBtn({ active, onClick, icon, label }: PresetBtnProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full px-2 sm:px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "bg-accent text-white shadow-xs"
          : "text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}
