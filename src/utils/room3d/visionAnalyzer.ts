import type { DetectedObjectItem } from "@/schemas/api"
import {
  FURNITURE_LABELS,
  type DetectedRoomElement,
  type FurnitureType,
  type RoomPhotoAnalysis,
} from "./types"

export interface VisionProgressInfo {
  status: string
  progress?: number
}

interface WorkerDetection {
  type: FurnitureType
  rawLabel: string
  score: number
  box: { x: number; y: number; width: number; height: number }
  maskSamples: Array<[number, number]>
}

interface WorkerResponse {
  type: "progress" | "result" | "error"
  requestId: number
  status?: string
  progress?: number
  detections?: WorkerDetection[]
  wallSamples?: Array<[number, number]>
  floorSamples?: Array<[number, number]>
  ceilingSamples?: Array<[number, number]>
  backWallFloorY?: number
  message?: string
}

interface WorkerDetectResult {
  detections: WorkerDetection[]
  wallSamples: Array<[number, number]>
  floorSamples: Array<[number, number]>
  ceilingSamples: Array<[number, number]>
  backWallFloorY: number
}

const analysisCache = new Map<string, RoomPhotoAnalysis>()
const inFlightAnalyses = new Map<string, Promise<RoomPhotoAnalysis>>()
const progressListeners = new Map<string, Set<(info: VisionProgressInfo) => void>>()
const SESSION_ANALYSIS_PREFIX = "casamood_vision_v2_"

let sharedWorker: Worker | null = null
let nextReqId = 1

function getWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(
      new URL("../../workers/roomVisionWorker.ts", import.meta.url),
      { type: "module" }
    )
  }
  return sharedWorker
}

function fingerprintUrl(url: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  const step = Math.max(1, Math.floor(url.length / 256))
  for (let i = 0; i < url.length; i += step) {
    const ch = url.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 0x01000193)
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b)
  }
  return `${url.length}_${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`
}

function readPersistedAnalysis(imageUrl: string): RoomPhotoAnalysis | null {
  try {
    const raw = sessionStorage.getItem(
      `${SESSION_ANALYSIS_PREFIX}${fingerprintUrl(imageUrl)}`
    )
    if (!raw) return null
    const parsed = JSON.parse(raw) as RoomPhotoAnalysis
    if (
      parsed &&
      Array.isArray(parsed.elements) &&
      typeof parsed.wallColor === "string"
    ) {
      return parsed
    }
  } catch {
    // ignore corrupted/unavailable storage
  }
  return null
}

function writePersistedAnalysis(
  imageUrl: string,
  analysis: RoomPhotoAnalysis
): void {
  try {
    sessionStorage.setItem(
      `${SESSION_ANALYSIS_PREFIX}${fingerprintUrl(imageUrl)}`,
      JSON.stringify(analysis)
    )
  } catch {
    // ignore quota errors
  }
}

/**
 * Quietly pre-loads the AI Vision Web Worker & cached ONNX weights while the
 * user is filling out the Upload form, removing cold-start latency.
 */
export function prewarmVisionModel(): void {
  if (typeof Worker === "undefined") return
  try {
    getWorker().postMessage({ type: "warmup" })
  } catch {
    // ignore if workers unavailable
  }
}

/**
 * Speculatively analyzes a project's room photo in the background as soon as
 * ProjectDetails mounts (while the user views 2D Detection & Matched Products)
 * so switching to 3D Room View is instant!
 */
export function prefetchRoomPhotoAnalysis(
  imageUrl: string | undefined,
  backendItems: DetectedObjectItem[]
): void {
  if (!imageUrl || typeof Worker === "undefined") return
  if (getCachedPhotoAnalysis(imageUrl) || inFlightAnalyses.has(imageUrl)) return
  void analyzeRoomPhotoWithAI(imageUrl, backendItems).catch(() => {
    // Silent prefetch; Room3DViewer handles errors if user opens 3D view
  })
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)))
}

function rgbToHexNum(r: number, g: number, b: number): number {
  return (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b)
}

function rgbToCssHex(r: number, g: number, b: number): string {
  const hex = rgbToHexNum(r, g, b).toString(16).padStart(6, "0")
  return `#${hex}`
}

function loadImageToCanvas(imageUrl: string): Promise<{
  pixels: Uint8ClampedArray
  sampleW: number
  sampleH: number
  naturalW: number
  naturalH: number
  compactDataUrl: string
}> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = "anonymous"

    img.onload = () => {
      try {
        const naturalW = img.naturalWidth || 1024
        const naturalH = img.naturalHeight || 768
        const sampleW = 160
        const sampleH = Math.max(1, Math.round((sampleW * naturalH) / naturalW))
        const canvas = document.createElement("canvas")
        canvas.width = sampleW
        canvas.height = sampleH
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          reject(new Error("Canvas context unavailable"))
          return
        }
        ctx.drawImage(img, 0, 0, sampleW, sampleH)
        const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data

        // Also prepare a fast 384x384 JPEG for the worker so RawImage.fromURL decodes in ~10ms
        const inferCanvas = document.createElement("canvas")
        inferCanvas.width = 384
        inferCanvas.height = 384
        const inferCtx = inferCanvas.getContext("2d")
        if (inferCtx) {
          inferCtx.drawImage(img, 0, 0, 384, 384)
        }
        const compactDataUrl = inferCtx
          ? inferCanvas.toDataURL("image/jpeg", 0.88)
          : imageUrl

        resolve({
          pixels,
          sampleW,
          sampleH,
          naturalW,
          naturalH,
          compactDataUrl,
        })
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Image pixel read failed"))
      }
    }

    img.onerror = () => reject(new Error("Could not load room image"))
    img.src = imageUrl
  })
}

function sampleBoxColors(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  box: { x: number; y: number; width: number; height: number }
): { primary: number; secondary: number } {
  // Sample the inner 60% of the bounding box to avoid background wall bleeding
  const padX = box.width * 0.2
  const padY = box.height * 0.2
  const x0 = Math.max(0, Math.floor((box.x + padX) * w))
  const x1 = Math.min(w - 1, Math.ceil((box.x + box.width - padX) * w))
  const y0 = Math.max(0, Math.floor((box.y + padY) * h))
  const y1 = Math.min(h - 1, Math.ceil((box.y + box.height - padY) * h))

  let rSum = 0
  let gSum = 0
  let bSum = 0
  let count = 0

  // Also sample upper vs lower tint for secondary cushion/accent tone
  let rDark = 0
  let gDark = 0
  let bDark = 0
  let darkCount = 0

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * w + x) * 4
      const r = pixels[idx] ?? 180
      const g = pixels[idx + 1] ?? 172
      const b = pixels[idx + 2] ?? 162
      rSum += r
      gSum += g
      bSum += b
      count++

      const luma = 0.299 * r + 0.587 * g + 0.114 * b
      if (luma < 145) {
        rDark += r
        gDark += g
        bDark += b
        darkCount++
      }
    }
  }

  if (count === 0) {
    return { primary: 0xd8cec0, secondary: 0x8a7562 }
  }

  const pr = rSum / count
  const pg = gSum / count
  const pb = bSum / count
  const primary = rgbToHexNum(pr, pg, pb)

  const secondary =
    darkCount > count * 0.12
      ? rgbToHexNum(rDark / darkCount, gDark / darkCount, bDark / darkCount)
      : rgbToHexNum(pr * 0.68, pg * 0.66, pb * 0.64)

  return { primary, secondary }
}

function sampleRegion(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  y0Frac: number,
  y1Frac: number
): { r: number; g: number; b: number } {
  const y0 = Math.max(0, Math.floor(y0Frac * h))
  const y1 = Math.min(h - 1, Math.ceil(y1Frac * h))
  let r = 0
  let g = 0
  let b = 0
  let c = 0
  for (let y = y0; y <= y1; y++) {
    for (let x = 0; x < w; x += 2) {
      const idx = (y * w + x) * 4
      r += pixels[idx] ?? 200
      g += pixels[idx + 1] ?? 192
      b += pixels[idx + 2] ?? 182
      c++
    }
  }
  return c > 0 ? { r: r / c, g: g / c, b: b / c } : { r: 215, g: 205, b: 192 }
}

function samplePointsColor(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  points: Array<[number, number]>,
  fallback: { r: number; g: number; b: number }
): { r: number; g: number; b: number } {
  if (points.length === 0) return fallback
  let r = 0
  let g = 0
  let b = 0
  for (const [nx, ny] of points) {
    const px = Math.min(w - 1, Math.max(0, Math.floor(nx * w)))
    const py = Math.min(h - 1, Math.max(0, Math.floor(ny * h)))
    const idx = (py * w + px) * 4
    r += pixels[idx] ?? fallback.r
    g += pixels[idx + 1] ?? fallback.g
    b += pixels[idx + 2] ?? fallback.b
  }
  return { r: r / points.length, g: g / points.length, b: b / points.length }
}

function runWorkerDetection(
  imageUrl: string,
  onProgress?: (info: VisionProgressInfo) => void
): Promise<WorkerDetectResult> {
  return new Promise((resolve, reject) => {
    let worker: Worker
    try {
      worker = getWorker()
    } catch (err) {
      reject(err instanceof Error ? err : new Error("Web Workers unavailable"))
      return
    }

    const requestId = nextReqId++

    const onMessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data
      if (!msg || msg.requestId !== requestId) return

      if (msg.type === "progress") {
        onProgress?.({
          status: msg.status ?? "loading",
          progress: msg.progress,
        })
        return
      }

      cleanup()
      if (msg.type === "result" && msg.detections) {
        resolve({
          detections: msg.detections,
          wallSamples: msg.wallSamples ?? [],
          floorSamples: msg.floorSamples ?? [],
          ceilingSamples: msg.ceilingSamples ?? [],
          backWallFloorY: msg.backWallFloorY ?? 0.62,
        })
      } else {
        reject(new Error(msg.message ?? "AI object detection failed"))
      }
    }

    const onError = (event: ErrorEvent) => {
      cleanup()
      reject(new Error(event.message || "AI vision worker crashed"))
    }

    const cleanup = () => {
      worker.removeEventListener("message", onMessage)
      worker.removeEventListener("error", onError)
    }

    worker.addEventListener("message", onMessage)
    worker.addEventListener("error", onError)
    worker.postMessage({
      type: "detect",
      requestId,
      imageUrl,
    })
  })
}

function attachBackendProductMatch(
  elType: FurnitureType,
  backendItems: DetectedObjectItem[]
): DetectedObjectItem["matchedProducts"][number] | undefined {
  for (const item of backendItems) {
    const text = `${item.label} ${item.category}`.toLowerCase()
    const isMatch =
      (elType === "bed" && text.includes("bed")) ||
      (elType === "sofa" && (text.includes("sofa") || text.includes("couch"))) ||
      ((elType === "nightstand" ||
        elType === "coffee_table" ||
        elType === "dining_table") &&
        text.includes("table")) ||
      ((elType === "lamp" || elType === "floor_lamp" || elType === "chandelier") &&
        (text.includes("lamp") || text.includes("light"))) ||
      ((elType === "dresser" || elType === "desk" || elType === "wardrobe") &&
        (text.includes("desk") ||
          text.includes("vanity") ||
          text.includes("wardrobe") ||
          text.includes("cabinet") ||
          text.includes("storage"))) ||
      ((elType === "vase" || elType === "plant" || elType === "mirror" || elType === "rug") &&
        (text.includes("decor") ||
          text.includes("vase") ||
          text.includes("rug") ||
          text.includes("plant"))) ||
      ((elType === "chair" || elType === "armchair" || elType === "stool") &&
        text.includes("chair"))

    if (isMatch && item.matchedProducts[0]) {
      return item.matchedProducts[0]
    }
  }
  return undefined
}

export function getCachedPhotoAnalysis(
  imageUrl: string | undefined
): RoomPhotoAnalysis | null {
  if (!imageUrl) return null
  const mem = analysisCache.get(imageUrl)
  if (mem) return mem
  const persisted = readPersistedAnalysis(imageUrl)
  if (persisted) {
    analysisCache.set(imageUrl, persisted)
    return persisted
  }
  return null
}

function sampleMaskPixelsColor(
  pixels: Uint8ClampedArray,
  w: number,
  h: number,
  samples: Array<[number, number]>,
  fallbackBox: { x: number; y: number; width: number; height: number }
): { primary: number; secondary: number } {
  if (samples.length < 4) {
    return sampleBoxColors(pixels, w, h, fallbackBox)
  }

  let rSum = 0
  let gSum = 0
  let bSum = 0
  let rDark = 0
  let gDark = 0
  let bDark = 0
  let darkCnt = 0

  for (const [nx, ny] of samples) {
    const px = Math.min(w - 1, Math.max(0, Math.floor(nx * w)))
    const py = Math.min(h - 1, Math.max(0, Math.floor(ny * h)))
    const idx = (py * w + px) * 4
    const r = pixels[idx] ?? 185
    const g = pixels[idx + 1] ?? 176
    const b = pixels[idx + 2] ?? 166
    rSum += r
    gSum += g
    bSum += b
    if (0.299 * r + 0.587 * g + 0.114 * b < 145) {
      rDark += r
      gDark += g
      bDark += b
      darkCnt++
    }
  }

  const pr = rSum / samples.length
  const pg = gSum / samples.length
  const pb = bSum / samples.length
  const primary = rgbToHexNum(pr, pg, pb)
  const secondary =
    darkCnt > samples.length * 0.15
      ? rgbToHexNum(rDark / darkCnt, gDark / darkCnt, bDark / darkCnt)
      : rgbToHexNum(pr * 0.7, pg * 0.68, pb * 0.66)

  return { primary, secondary }
}

/**
 * Runs real interior AI segmentation (SegFormer-B2 ADE20K at 384x384 on native
 * logits) directly on the user's uploaded 2D room photo, deduplicating concurrent
 * calls (so background prefetch + 3D View open share one run) and caching the
 * result in memory + sessionStorage.
 */
export async function analyzeRoomPhotoWithAI(
  imageUrl: string,
  backendItems: DetectedObjectItem[],
  onProgress?: (info: VisionProgressInfo) => void
): Promise<RoomPhotoAnalysis> {
  const cached = getCachedPhotoAnalysis(imageUrl)
  if (cached) return cached

  if (onProgress) {
    let set = progressListeners.get(imageUrl)
    if (!set) {
      set = new Set()
      progressListeners.set(imageUrl, set)
    }
    set.add(onProgress)
  }

  const existing = inFlightAnalyses.get(imageUrl)
  if (existing) {
    try {
      return await existing
    } finally {
      if (onProgress) progressListeners.get(imageUrl)?.delete(onProgress)
    }
  }

  const broadcastProgress = (info: VisionProgressInfo) => {
    const listeners = progressListeners.get(imageUrl)
    if (!listeners) return
    for (const cb of listeners) cb(info)
  }

  const promise = (async (): Promise<RoomPhotoAnalysis> => {
    const {
      pixels,
      sampleW,
      sampleH,
      naturalW,
      naturalH,
      compactDataUrl,
    } = await loadImageToCanvas(imageUrl)

    const fallbackWall = sampleRegion(pixels, sampleW, sampleH, 0.1, 0.36)
    const fallbackFloor = sampleRegion(pixels, sampleW, sampleH, 0.76, 0.96)
    const fallbackCeil = sampleRegion(pixels, sampleW, sampleH, 0.0, 0.12)

    const {
      detections,
      wallSamples,
      floorSamples,
      ceilingSamples,
      backWallFloorY,
    } = await runWorkerDetection(compactDataUrl, broadcastProgress)

    const wallRgb = samplePointsColor(
      pixels,
      sampleW,
      sampleH,
      wallSamples,
      fallbackWall
    )
    const floorRgb = samplePointsColor(
      pixels,
      sampleW,
      sampleH,
      floorSamples,
      fallbackFloor
    )
    const ceilRgb = samplePointsColor(
      pixels,
      sampleW,
      sampleH,
      ceilingSamples,
      fallbackCeil
    )
    const accentRgb = {
      r: Math.max(0, wallRgb.r - 12),
      g: Math.max(0, wallRgb.g - 12),
      b: Math.max(0, wallRgb.b - 12),
    }

    const elements: DetectedRoomElement[] = detections.map((det, idx) => {
      const colors = sampleMaskPixelsColor(
        pixels,
        sampleW,
        sampleH,
        det.maskSamples,
        det.box
      )
      return {
        id: `ai-${det.type}-${idx}`,
        type: det.type,
        label: FURNITURE_LABELS[det.type],
        confidence: det.score,
        box: det.box,
        colorHex: colors.primary,
        secondaryColorHex: colors.secondary,
        source: "ai-vision",
        matchedProduct: attachBackendProductMatch(det.type, backendItems),
      }
    })

    const analysis: RoomPhotoAnalysis = {
      elements,
      wallColor: rgbToCssHex(wallRgb.r, wallRgb.g, wallRgb.b),
      accentWallColor: rgbToCssHex(accentRgb.r, accentRgb.g, accentRgb.b),
      floorColor: rgbToCssHex(floorRgb.r, floorRgb.g, floorRgb.b),
      ceilingColor: rgbToCssHex(
        Math.min(250, ceilRgb.r * 0.5 + 125),
        Math.min(248, ceilRgb.g * 0.5 + 124),
        Math.min(244, ceilRgb.b * 0.5 + 122)
      ),
      isWarmMood: wallRgb.r >= wallRgb.b - 6,
      imageWidth: naturalW,
      imageHeight: naturalH,
      backWallFloorY,
    }

    analysisCache.set(imageUrl, analysis)
    writePersistedAnalysis(imageUrl, analysis)
    return analysis
  })()

  inFlightAnalyses.set(imageUrl, promise)
  try {
    return await promise
  } finally {
    inFlightAnalyses.delete(imageUrl)
    if (onProgress) progressListeners.get(imageUrl)?.delete(onProgress)
    if ((progressListeners.get(imageUrl)?.size ?? 0) === 0) {
      progressListeners.delete(imageUrl)
    }
  }
}
