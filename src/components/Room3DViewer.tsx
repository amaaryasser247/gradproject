import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import {
  Box,
  Compass,
  Eye,
  Grid2x2,
  Maximize2,
  Minimize2,
  Moon,
  Move,
  Palette,
  RotateCcw,
  RotateCw,
  Sun,
  X,
} from "lucide-react"
import { formatCurrency } from "@/services/catalogService"
import type {
  DetectedObjectItem,
  MatchedProduct,
  ProjectSelectedProduct,
} from "@/schemas/api"
import {
  buildFurnitureModel,
  disposeObject3D,
  setFurnitureHighlight,
  type FurnitureMetadata,
} from "@/utils/room3d/furnitureBuilder"
import {
  extractPhotoRoomPalette,
  type PhotoRoomPalette,
} from "@/utils/room3d/imageAnalyzer"
import {
  buildRoomEnclosure,
  buildRoomLighting,
  clampToRoomBounds,
  computeFurniturePlacements,
  FLOOR_TONES,
  getCameraPreset,
  resolveSceneItems,
  updateWallCutaway,
  WALL_TONES,
  type CameraPresetId,
  type FloorToneId,
  type LightingMoodId,
  type RoomEnclosure,
  type RoomLightingRig,
  type WallToneId,
} from "@/utils/room3d/roomLayout"

export interface Room3DViewerProps {
  roomType?: string
  sourceImageUrl?: string
  detectedItems: DetectedObjectItem[]
  selectedProducts: ProjectSelectedProduct[]
  onSelectProduct: (product: MatchedProduct) => void
}

interface ManagedFurniture {
  group: THREE.Group
  meta: FurnitureMetadata
  defaultPos: { x: number; z: number }
  defaultRotY: number
}

interface HoverTooltipState {
  name: string
  price: number
  isPreviewOnly: boolean
  x: number
  y: number
}

interface CameraGoal {
  position: THREE.Vector3
  target: THREE.Vector3
}

function findFurnitureRoot(obj: THREE.Object3D | null): THREE.Group | null {
  let curr: THREE.Object3D | null = obj
  while (curr) {
    if (curr instanceof THREE.Group && curr.userData.isFurnitureRoot) {
      return curr
    }
    curr = curr.parent
  }
  return null
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

function detectWebGLAvailability(): string | null {
  if (typeof document === "undefined") return null
  try {
    const testCanvas = document.createElement("canvas")
    const ctx =
      testCanvas.getContext("webgl2") ||
      testCanvas.getContext("webgl") ||
      testCanvas.getContext("experimental-webgl")
    if (!ctx) {
      return "3D Room View requires WebGL, which is unavailable in this browser or device."
    }
    return null
  } catch {
    return "3D Room View requires WebGL, which is unavailable in this browser or device."
  }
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

  const [webglError, setWebglError] = useState<string | null>(
    detectWebGLAvailability
  )
  const [activePreset, setActivePreset] = useState<CameraPresetId>("inside")
  const [lightingMood, setLightingMood] = useState<LightingMoodId>("warm")
  const [wallTone, setWallTone] = useState<WallToneId>("cream")
  const [floorTone, setFloorTone] = useState<FloorToneId>("oak")
  const [showMaterials, setShowMaterials] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltipState | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isDraggingItem, setIsDraggingItem] = useState(false)
  const [photoPalette, setPhotoPalette] = useState<PhotoRoomPalette | null>(null)

  // Three.js mutable refs (live across prop updates without recreating renderer)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const enclosureRef = useRef<RoomEnclosure | null>(null)
  const lightingRigRef = useRef<RoomLightingRig | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const controlsRef = useRef<OrbitControls | null>(null)
  const furnitureRootRef = useRef<THREE.Group | null>(null)
  const furnitureMapRef = useRef<Map<string, ManagedFurniture>>(new Map())
  const customTransformsRef = useRef<
    Map<string, { x: number; z: number; rotY: number }>
  >(new Map())
  const selectionRingRef = useRef<THREE.Mesh | null>(null)
  const cameraGoalRef = useRef<CameraGoal | null>(null)
  const activePresetRef = useRef<CameraPresetId>("inside")
  const hoveredIdRef = useRef<string | null>(null)
  const selectedIdRef = useRef<string | null>(null)
  const wallToneRef = useRef<WallToneId>(wallTone)
  const floorToneRef = useRef<FloorToneId>(floorTone)
  const lightingMoodRef = useRef<LightingMoodId>(lightingMood)

  const sceneItems = useMemo(
    () => resolveSceneItems(detectedItems, selectedProducts, roomType),
    [detectedItems, selectedProducts, roomType]
  )
  const isShowingPreview =
    selectedProducts.length === 0 && detectedItems.length > 0

  const activeSelectedSpec = useMemo(
    () =>
      selectedId
        ? (sceneItems.find((item) => item.instanceId === selectedId) ?? null)
        : null,
    [sceneItems, selectedId]
  )

  const syncSelectionRing = useCallback((id: string | null) => {
    const ring = selectionRingRef.current
    if (!ring) return
    if (!id) {
      ring.visible = false
      return
    }
    const entry = furnitureMapRef.current.get(id)
    if (!entry) {
      ring.visible = false
      return
    }
    const radius =
      Math.max(entry.meta.dimensions.width, entry.meta.dimensions.depth) * 0.58
    ring.scale.set(radius, radius, 1)
    ring.position.set(entry.group.position.x, 0.02, entry.group.position.z)
    ring.visible = true
  }, [])

  const applySelection = useCallback(
    (nextId: string | null) => {
      const prevId = selectedIdRef.current
      if (prevId && prevId !== nextId) {
        const prevEntry = furnitureMapRef.current.get(prevId)
        if (prevEntry) {
          setFurnitureHighlight(
            prevEntry.group,
            hoveredIdRef.current === prevId ? "hover" : "none"
          )
        }
      }

      selectedIdRef.current = nextId
      setSelectedId(nextId)

      if (nextId) {
        const nextEntry = furnitureMapRef.current.get(nextId)
        if (nextEntry) {
          setFurnitureHighlight(nextEntry.group, "selected")
          syncSelectionRing(nextId)
          return
        }
      }

      syncSelectionRing(null)
    },
    [syncSelectionRing]
  )

  const moveToCameraPreset = useCallback((preset: CameraPresetId) => {
    const enclosure = enclosureRef.current
    const camera = cameraRef.current
    const controls = controlsRef.current
    if (!enclosure || !camera || !controls) return

    activePresetRef.current = preset
    setActivePreset(preset)
    const goal = getCameraPreset(preset, enclosure.roomSize)

    if (prefersReducedMotion()) {
      camera.position.copy(goal.position)
      controls.target.copy(goal.target)
      controls.update()
      cameraGoalRef.current = null
    } else {
      cameraGoalRef.current = goal
    }
  }, [])

  const handleResetView = useCallback(() => {
    customTransformsRef.current.clear()
    for (const entry of furnitureMapRef.current.values()) {
      entry.group.position.set(entry.defaultPos.x, 0, entry.defaultPos.z)
      entry.group.rotation.y = entry.defaultRotY
    }
    syncSelectionRing(selectedIdRef.current)
    moveToCameraPreset("inside")
  }, [moveToCameraPreset, syncSelectionRing])

  const handleRotateSelected = useCallback(() => {
    const id = selectedIdRef.current
    const enclosure = enclosureRef.current
    if (!id || !enclosure) return
    const entry = furnitureMapRef.current.get(id)
    if (!entry) return

    const nextRotY = entry.group.rotation.y + Math.PI / 4
    entry.group.rotation.y = nextRotY
    const clamped = clampToRoomBounds(
      entry.group.position.x,
      entry.group.position.z,
      entry.meta.dimensions,
      nextRotY,
      enclosure.roomSize
    )
    entry.group.position.x = clamped.x
    entry.group.position.z = clamped.z
    customTransformsRef.current.set(id, {
      x: clamped.x,
      z: clamped.z,
      rotY: nextRotY,
    })
    syncSelectionRing(id)
  }, [syncSelectionRing])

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
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

  // Extract architectural color palette from user's uploaded photo
  useEffect(() => {
    if (!sourceImageUrl) return
    let cancelled = false
    extractPhotoRoomPalette(sourceImageUrl).then((pal) => {
      if (cancelled || !pal) return
      setPhotoPalette(pal)
      enclosureRef.current?.applyPhotoPalette(
        pal.wallColor,
        pal.accentWallColor,
        pal.floorColor
      )
    })
    return () => {
      cancelled = true
    }
  }, [sourceImageUrl])

  // Initialize Blender-style PBR Three.js WebGL scene once per roomType
  useEffect(() => {
    if (webglError) return
    const mount = mountRef.current
    if (!mount) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      })
    } catch {
      queueMicrotask(() => {
        setWebglError(
          "3D Room View requires WebGL, which is unavailable in this browser or device."
        )
      })
      return
    }

    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.06
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))

    const initialW = Math.max(1, mount.clientWidth)
    const initialH = Math.max(1, mount.clientHeight)
    renderer.setSize(initialW, initialH, false)
    renderer.domElement.style.width = "100%"
    renderer.domElement.style.height = "100%"
    renderer.domElement.style.display = "block"
    renderer.domElement.style.touchAction = "none"
    mount.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(
      lightingMoodRef.current === "warm" ? 0x1d1916 : 0xf2eee8
    )
    sceneRef.current = scene

    // Blender-grade PBR studio environment reflections (brass, marble, mirrors, wood sheen)
    const pmremGenerator = new THREE.PMREMGenerator(renderer)
    const envScene = new RoomEnvironment()
    const envRT = pmremGenerator.fromScene(envScene, 0.04)
    scene.environment = envRT.texture
    envScene.dispose()
    pmremGenerator.dispose()

    const camera = new THREE.PerspectiveCamera(48, initialW / initialH, 0.1, 45)
    cameraRef.current = camera

    const enclosure = buildRoomEnclosure(
      roomType,
      wallToneRef.current,
      floorToneRef.current
    )
    enclosureRef.current = enclosure
    scene.add(enclosure.roomGroup)

    const lightingRig = buildRoomLighting(
      scene,
      enclosure.roomSize,
      lightingMoodRef.current
    )
    lightingRigRef.current = lightingRig

    const furnitureRoot = new THREE.Group()
    furnitureRoot.name = "furniture-root"
    furnitureRootRef.current = furnitureRoot
    scene.add(furnitureRoot)

    // Selection gizmo ring on the floor
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd97757,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    })
    const selectionRing = new THREE.Mesh(ringGeo, ringMat)
    selectionRing.rotation.x = -Math.PI / 2
    selectionRing.position.y = 0.02
    selectionRing.visible = false
    selectionRingRef.current = selectionRing
    scene.add(selectionRing)

    // Start inside the room at eye-level so the user immediately sees the
    // chandelier, coffered LED ceiling, feature wall, bed/sofa & curtains!
    const initialCam = getCameraPreset(activePresetRef.current, enclosure.roomSize)
    camera.position.copy(initialCam.position)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.target.copy(initialCam.target)
    controls.minDistance = 0.8
    controls.maxDistance = 12
    controls.maxPolarAngle = Math.PI / 2 - 0.02
    controls.minPolarAngle = 0.08
    controls.update()
    controlsRef.current = controls

    const onControlsStart = () => {
      cameraGoalRef.current = null
    }
    controls.addEventListener("start", onControlsStart)

    // Pointer interaction: hover highlight, click select, drag on floor plane
    const raycaster = new THREE.Raycaster()
    const pointerNdc = new THREE.Vector2()
    const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const planeHit = new THREE.Vector3()
    const dragOffset = new THREE.Vector3()

    let activeDragId: string | null = null
    let pointerDownClient = { x: 0, y: 0 }
    let didDragMove = false
    let activePointerId: number | null = null

    const updateNdc = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      return rect
    }

    const pickFurniture = (): THREE.Group | null => {
      raycaster.setFromCamera(pointerNdc, camera)
      const hits = raycaster.intersectObjects(furnitureRoot.children, true)
      for (const hit of hits) {
        const root = findFurnitureRoot(hit.object)
        if (root) return root
      }
      return null
    }

    const clearHover = () => {
      const prevHover = hoveredIdRef.current
      if (prevHover) {
        const entry = furnitureMapRef.current.get(prevHover)
        if (entry && selectedIdRef.current !== prevHover) {
          setFurnitureHighlight(entry.group, "none")
        }
        hoveredIdRef.current = null
      }
      setHoverTooltip(null)
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      updateNdc(e)
      pointerDownClient = { x: e.clientX, y: e.clientY }
      didDragMove = false

      const hitGroup = pickFurniture()
      if (hitGroup) {
        const id = hitGroup.userData.furnitureId as string
        applySelection(id)

        raycaster.setFromCamera(pointerNdc, camera)
        if (raycaster.ray.intersectPlane(floorPlane, planeHit)) {
          dragOffset.set(
            hitGroup.position.x - planeHit.x,
            0,
            hitGroup.position.z - planeHit.z
          )
          activeDragId = id
          activePointerId = e.pointerId
          controls.enabled = false
          setIsDraggingItem(true)
          setHoverTooltip(null)
          renderer.domElement.setPointerCapture(e.pointerId)
        }
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = updateNdc(e)

      if (activeDragId) {
        const entry = furnitureMapRef.current.get(activeDragId)
        if (!entry) return
        const dist = Math.hypot(
          e.clientX - pointerDownClient.x,
          e.clientY - pointerDownClient.y
        )
        if (dist > 3) didDragMove = true

        raycaster.setFromCamera(pointerNdc, camera)
        if (raycaster.ray.intersectPlane(floorPlane, planeHit)) {
          const clamped = clampToRoomBounds(
            planeHit.x + dragOffset.x,
            planeHit.z + dragOffset.z,
            entry.meta.dimensions,
            entry.group.rotation.y,
            enclosure.roomSize
          )
          entry.group.position.x = clamped.x
          entry.group.position.z = clamped.z
          customTransformsRef.current.set(activeDragId, {
            x: clamped.x,
            z: clamped.z,
            rotY: entry.group.rotation.y,
          })
          syncSelectionRing(activeDragId)
        }
        return
      }

      if (e.buttons !== 0) {
        clearHover()
        return
      }

      const hitGroup = pickFurniture()
      if (hitGroup) {
        const id = hitGroup.userData.furnitureId as string
        const meta = hitGroup.userData.meta as FurnitureMetadata
        if (hoveredIdRef.current !== id) {
          if (
            hoveredIdRef.current &&
            hoveredIdRef.current !== selectedIdRef.current
          ) {
            const old = furnitureMapRef.current.get(hoveredIdRef.current)
            if (old) setFurnitureHighlight(old.group, "none")
          }
          hoveredIdRef.current = id
          if (selectedIdRef.current !== id) {
            setFurnitureHighlight(hitGroup, "hover")
          }
        }
        renderer.domElement.style.cursor = "grab"
        setHoverTooltip({
          name: meta.product.name,
          price: meta.product.price,
          isPreviewOnly: meta.isPreviewOnly,
          x: Math.min(rect.width - 180, Math.max(12, e.clientX - rect.left + 14)),
          y: Math.max(12, e.clientY - rect.top - 52),
        })
      } else {
        renderer.domElement.style.cursor = "default"
        clearHover()
      }
    }

    const onPointerUp = (e: PointerEvent) => {
      if (activeDragId) {
        if (
          activePointerId !== null &&
          renderer.domElement.hasPointerCapture(activePointerId)
        ) {
          renderer.domElement.releasePointerCapture(activePointerId)
        }
        activeDragId = null
        activePointerId = null
        controls.enabled = true
        setIsDraggingItem(false)
        renderer.domElement.style.cursor = "grab"
        return
      }

      const dist = Math.hypot(
        e.clientX - pointerDownClient.x,
        e.clientY - pointerDownClient.y
      )
      if (!didDragMove && dist < 5 && selectedIdRef.current) {
        updateNdc(e)
        if (!pickFurniture()) {
          applySelection(null)
        }
      }
    }

    const onPointerLeave = () => {
      if (!activeDragId) {
        renderer.domElement.style.cursor = "default"
        clearHover()
      }
    }

    renderer.domElement.addEventListener("pointerdown", onPointerDown)
    renderer.domElement.addEventListener("pointermove", onPointerMove)
    renderer.domElement.addEventListener("pointerup", onPointerUp)
    renderer.domElement.addEventListener("pointerleave", onPointerLeave)

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (!entry) return
      const { width, height } = entry.contentRect
      if (width <= 0 || height <= 0) return
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    })
    resizeObserver.observe(mount)

    let rafId = 0
    const animate = () => {
      rafId = window.requestAnimationFrame(animate)

      const goal = cameraGoalRef.current
      if (goal) {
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
      updateWallCutaway(
        enclosure.wallEntries,
        enclosure.ceilingGroup,
        camera,
        enclosure.roomSize.height,
        activePresetRef.current === "top"
      )
      renderer.render(scene, camera)
    }
    animate()

    const managedMap = furnitureMapRef.current

    return () => {
      window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      controls.removeEventListener("start", onControlsStart)
      renderer.domElement.removeEventListener("pointerdown", onPointerDown)
      renderer.domElement.removeEventListener("pointermove", onPointerMove)
      renderer.domElement.removeEventListener("pointerup", onPointerUp)
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave)
      controls.dispose()
      envRT.dispose()
      disposeObject3D(scene)
      managedMap.clear()
      sceneRef.current = null
      enclosureRef.current = null
      lightingRigRef.current = null
      cameraRef.current = null
      controlsRef.current = null
      furnitureRootRef.current = null
      selectionRingRef.current = null
      renderer.dispose()
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement)
      }
    }
  }, [roomType, webglError, applySelection, syncSelectionRing])

  // Live Sync: lighting mood (Warm Evening Archviz vs Bright Daylight)
  useEffect(() => {
    lightingMoodRef.current = lightingMood
    lightingRigRef.current?.setMood(lightingMood)
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(
        lightingMood === "warm" ? 0x1d1916 : 0xf2eee8
      )
    }
  }, [lightingMood])

  // Live Sync: wall tone
  useEffect(() => {
    wallToneRef.current = wallTone
    enclosureRef.current?.updateWallTone(wallTone)
  }, [wallTone])

  // Live Sync: floor tone
  useEffect(() => {
    floorToneRef.current = floorTone
    enclosureRef.current?.updateFloorTone(floorTone)
  }, [floorTone])

  // Live Sync: reconcile high-detail 3D furniture models whenever selections change
  useEffect(() => {
    const furnitureRoot = furnitureRootRef.current
    const enclosure = enclosureRef.current
    if (!furnitureRoot || !enclosure) return

    const placed = computeFurniturePlacements(
      roomType,
      sceneItems,
      enclosure.roomSize
    )
    const nextIds = new Set(placed.map((p) => p.instanceId))
    const map = furnitureMapRef.current

    for (const [id, entry] of map.entries()) {
      if (!nextIds.has(id)) {
        furnitureRoot.remove(entry.group)
        disposeObject3D(entry.group)
        map.delete(id)
        if (selectedIdRef.current === id) {
          selectedIdRef.current = null
          syncSelectionRing(null)
        }
        if (hoveredIdRef.current === id) {
          hoveredIdRef.current = null
        }
      }
    }

    for (const spec of placed) {
      const existing = map.get(spec.instanceId)
      if (existing) {
        existing.defaultPos = spec.position
        existing.defaultRotY = spec.rotationY
        existing.meta.product = spec.product
        existing.group.userData.meta = existing.meta
        continue
      }

      const { group, meta } = buildFurnitureModel(
        spec.product,
        spec.instanceId,
        spec.isPreviewOnly,
        spec.kind,
        photoPalette?.upholsteryColor,
        spec.dimensions
      )
      const custom = customTransformsRef.current.get(spec.instanceId)
      if (custom) {
        group.position.set(custom.x, 0, custom.z)
        group.rotation.y = custom.rotY
      } else {
        group.position.set(spec.position.x, 0, spec.position.z)
        group.rotation.y = spec.rotationY
      }

      furnitureRoot.add(group)
      map.set(spec.instanceId, {
        group,
        meta,
        defaultPos: spec.position,
        defaultRotY: spec.rotationY,
      })
    }

    syncSelectionRing(selectedIdRef.current)
  }, [roomType, sceneItems, photoPalette?.upholsteryColor, syncSelectionRing])

  if (webglError) {
    return (
      <div className="w-full aspect-video rounded-2xl border border-border bg-muted flex flex-col items-center justify-center p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-accent/15 text-accent flex items-center justify-center mb-3">
          <Box size={24} aria-hidden="true" />
        </div>
        <h3 className="font-semibold text-foreground">
          3D Preview Unavailable
        </h3>
        <p className="text-sm text-muted-foreground mt-1 max-w-md">
          {webglError}
        </p>
      </div>
    )
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden border border-border bg-[#1d1916] select-none ${
        isFullscreen
          ? "fixed inset-0 z-50 rounded-none w-screen h-screen"
          : "w-full aspect-video rounded-2xl shadow-inner"
      }`}
    >
      {/* WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Top-Left Camera Presets Toolbar */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border/80 p-1.5 shadow-sm">
        <PresetButton
          active={activePreset === "inside"}
          onClick={() => moveToCameraPreset("inside")}
          icon={<Compass size={14} aria-hidden="true" />}
          label="Inside View"
        />
        <PresetButton
          active={activePreset === "corner"}
          onClick={() => moveToCameraPreset("corner")}
          icon={<Box size={14} aria-hidden="true" />}
          label="360° Cutaway"
        />
        <PresetButton
          active={activePreset === "top"}
          onClick={() => moveToCameraPreset("top")}
          icon={<Grid2x2 size={14} aria-hidden="true" />}
          label="Top-Down"
        />
        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition"
          title="Reset camera and furniture layout"
        >
          <RotateCcw size={13} aria-hidden="true" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* Top-Right Lighting Mood, Materials & Fullscreen Controls */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() =>
            setLightingMood((prev) => (prev === "warm" ? "daylight" : "warm"))
          }
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold border bg-card/90 text-foreground border-border/80 hover:bg-card backdrop-blur-md shadow-sm transition"
          title={
            lightingMood === "warm"
              ? "Switch to bright daylight"
              : "Switch to warm architectural lighting"
          }
        >
          {lightingMood === "warm" ? (
            <>
              <Moon size={13} className="text-accent" aria-hidden="true" />
              <span className="hidden md:inline">Warm Glow</span>
            </>
          ) : (
            <>
              <Sun size={13} className="text-amber-500" aria-hidden="true" />
              <span className="hidden md:inline">Daylight</span>
            </>
          )}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowMaterials((prev) => !prev)}
            aria-expanded={showMaterials}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold border backdrop-blur-md shadow-sm transition ${
              showMaterials
                ? "bg-accent text-white border-accent"
                : "bg-card/90 text-foreground border-border/80 hover:bg-card"
            }`}
          >
            <Palette size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Room Finish</span>
          </button>

          {showMaterials && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-card/95 backdrop-blur-md border border-border p-4 shadow-xl space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Wall Tone
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {WALL_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setWallTone(tone.id)}
                      className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium border transition ${
                        wallTone === tone.id
                          ? "border-accent bg-accent/10 text-foreground"
                          : "border-border/80 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: tone.swatch }}
                      />
                      <span className="truncate">{tone.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                  Floor Finish
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {FLOOR_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setFloorTone(tone.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl p-2 text-[11px] font-medium border transition ${
                        floorTone === tone.id
                          ? "border-accent bg-accent/10 text-foreground"
                          : "border-border/80 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-black/15"
                        style={{ backgroundColor: tone.swatch }}
                      />
                      <span className="truncate">{tone.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-card/90 backdrop-blur-md border border-border/80 text-foreground hover:bg-card shadow-sm transition"
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>

      {/* Status Badge */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 hidden sm:flex items-center gap-2 rounded-full bg-card/85 backdrop-blur-md border border-border/80 px-3.5 py-1.5 text-[11px] font-medium text-muted-foreground shadow-xs">
        <span className="w-2 h-2 rounded-full bg-accent" />
        {isShowingPreview
          ? `3D Architectural Render · ${sceneItems.length} detected pieces · Orbit 360° or drag furniture`
          : `3D Architectural Render · ${sceneItems.length} selected ${sceneItems.length === 1 ? "piece" : "pieces"} placed`}
      </div>

      {/* Hover Tooltip */}
      {hoverTooltip && !isDraggingItem && (
        <div
          className="pointer-events-none absolute z-30 rounded-xl bg-foreground/90 text-white px-3 py-2 text-xs shadow-lg backdrop-blur-sm max-w-[200px]"
          style={{ left: hoverTooltip.x, top: hoverTooltip.y }}
        >
          <p className="font-semibold truncate capitalize">
            {hoverTooltip.name}
          </p>
          <p className="text-[11px] text-white/80 mt-0.5">
            {hoverTooltip.price > 0
              ? formatCurrency(hoverTooltip.price)
              : "Detected preview"}
          </p>
        </div>
      )}

      {/* Selected Item Floating Action Pill */}
      {activeSelectedSpec && (
        <div className="absolute bottom-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-30 flex items-center gap-2 rounded-full bg-card/95 backdrop-blur-md border border-border px-3.5 py-2 shadow-xl max-w-[92%]">
          <div className="min-w-0 pr-1">
            <p className="text-xs font-bold text-foreground truncate max-w-[140px] capitalize">
              {activeSelectedSpec.product.name}
            </p>
            <p className="text-[11px] font-semibold text-accent">
              {activeSelectedSpec.product.price > 0
                ? formatCurrency(activeSelectedSpec.product.price)
                : "Detected Item"}
            </p>
          </div>

          <div className="h-6 w-px bg-border" />

          <button
            type="button"
            onClick={handleRotateSelected}
            className="inline-flex items-center gap-1 rounded-full bg-muted hover:bg-accent hover:text-white text-foreground px-3 py-1.5 text-xs font-semibold transition"
            title="Rotate 45 degrees"
          >
            <RotateCw size={13} aria-hidden="true" />
            <span>45°</span>
          </button>

          <span
            className="hidden md:inline-flex items-center gap-1 text-[11px] text-muted-foreground px-1.5"
            title="Drag item directly on the room floor"
          >
            <Move size={12} aria-hidden="true" />
            Drag
          </span>

          <button
            type="button"
            onClick={() => onSelectProduct(activeSelectedSpec.product)}
            className="inline-flex items-center gap-1 rounded-full bg-accent hover:bg-accent-hover text-white px-3 py-1.5 text-xs font-semibold transition"
          >
            <Eye size={13} aria-hidden="true" />
            <span>Details</span>
          </button>

          <button
            type="button"
            onClick={() => applySelection(null)}
            className="p-1 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition"
            aria-label="Deselect item"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

interface PresetButtonProps {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}

function PresetButton({ active, onClick, icon, label }: PresetButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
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
