import { env, pipeline } from "@huggingface/transformers"
import type { FurnitureType } from "@/utils/room3d/types"

// Fetch quantized ONNX weights from HuggingFace Hub (cached in browser Cache Storage)
env.allowLocalModels = false

interface DetectRequest {
  type: "detect"
  requestId: number
  imageUrl: string
}

interface RawSegItem {
  label: string
  score: number | null
  mask: {
    data: Uint8Array | Uint8ClampedArray
    width: number
    height: number
  }
}

interface SegDetection {
  type: FurnitureType
  rawLabel: string
  score: number
  box: { x: number; y: number; width: number; height: number }
  maskSamples: Array<[number, number]>
}

interface ProgressPayload {
  status?: string
  progress?: number
}

type SegmentationPipelineFn = (image: string) => Promise<RawSegItem[]>

interface WorkerScopeLike {
  postMessage: (message: unknown) => void
  addEventListener: (
    type: "message",
    listener: (event: MessageEvent<DetectRequest>) => void
  ) => void
}

const scope = globalThis as unknown as WorkerScopeLike
// SegFormer-B1 ADE20K: fast ~14.5MB quantized model across 150 interior classes
const MODEL_ID = "Xenova/segformer-b1-finetuned-ade-512-512"

let segPromise: Promise<SegmentationPipelineFn> | null = null

async function pickDevice(): Promise<"webgpu" | "wasm"> {
  try {
    const nav = navigator as unknown as {
      gpu?: { requestAdapter?: () => Promise<unknown> }
    }
    if (nav?.gpu?.requestAdapter) {
      const adapter = await nav.gpu.requestAdapter()
      if (adapter) return "webgpu"
    }
  } catch {
    // WebGPU unavailable -> fall back cleanly to WASM
  }
  return "wasm"
}

async function getSegmenter(requestId: number): Promise<SegmentationPipelineFn> {
  if (segPromise) return segPromise

  const onProgress = (info: ProgressPayload) => {
    const pct =
      typeof info.progress === "number" && Number.isFinite(info.progress)
        ? Math.max(0, Math.min(100, Math.round(info.progress)))
        : undefined
    scope.postMessage({
      type: "progress",
      requestId,
      status: info.status ?? "loading",
      progress: pct,
    })
  }

  segPromise = (async () => {
    const preferred = await pickDevice()
    if (preferred === "webgpu") {
      try {
        const pipe = await pipeline("image-segmentation", MODEL_ID, {
          dtype: "q8",
          device: "webgpu",
          progress_callback: onProgress,
        })
        return pipe as unknown as SegmentationPipelineFn
      } catch {
        // Fall back to WASM
      }
    }
    const pipe = await pipeline("image-segmentation", MODEL_ID, {
      dtype: "q8",
      device: "wasm",
      progress_callback: onProgress,
    })
    return pipe as unknown as SegmentationPipelineFn
  })()

  try {
    return await segPromise
  } catch (err) {
    segPromise = null
    throw err
  }
}

function mapAdeLabel(
  rawLabel: string,
  boxW: number,
  boxH: number,
  boxY: number
): FurnitureType | null {
  const s = rawLabel.trim().toLowerCase()
  if (s === "bed") return "bed"
  if (s === "wardrobe") return "wardrobe"
  if (s === "cabinet") {
    if (boxH > 0.34) return "wardrobe"
    return "dresser"
  }
  if (s === "chest of drawers" || s === "buffet" || s === "counter") {
    return "dresser"
  }
  if (s === "sofa") return "sofa"
  if (s === "armchair") return "armchair"
  if (s === "chair" || s === "swivel chair") return "chair"
  if (s === "stool" || s === "ottoman" || s === "bench") return "stool"
  if (s === "coffee table") return "coffee_table"
  if (s === "desk") return "desk"
  if (s === "table") {
    if (boxW < 0.22) return "nightstand"
    if (boxH < 0.22) return "coffee_table"
    return "dining_table"
  }
  if (s === "bookcase" || s === "shelf") return "bookshelf"
  if (s === "television receiver" || s === "crt screen" || s === "monitor") {
    return "tv"
  }
  if (s === "chandelier") return "chandelier"
  if (s === "lamp" || s === "sconce" || s === "light") {
    // Any fixture hanging near the top of the frame -> ceiling chandelier / pendant
    if (
      (boxY < 0.22 && boxY + boxH < 0.56) ||
      (boxY < 0.06 && boxY + boxH < 0.62)
    ) {
      return "chandelier"
    }
    return boxH > 0.3 ? "floor_lamp" : "lamp"
  }
  if (s === "vase" || s === "pot" || s === "flower") return "vase"
  if (s === "plant" || s === "palm" || s === "tree") return "plant"
  if (s === "mirror") return "mirror"
  if (s === "painting" || s === "poster") return "painting"
  if (s === "rug") return "rug"
  if (s === "curtain" || s === "blind") return "curtain"
  if (s === "windowpane") return "window"
  if (s === "door") return "door"
  return null
}

interface RawComp {
  x: number
  y: number
  width: number
  height: number
  area: number
  samples: Array<[number, number]>
}

/**
 * Extracts connected components via 4-neighbor BFS on a 112x84 grid, collecting
 * exact normalized interior mask samples for accurate background-free color
 * extraction.
 */
function extractComponentsFromMask(
  mask: RawSegItem["mask"],
  minAreaFraction: number
): RawComp[] {
  const gw = 112
  const gh = 84
  const { data, width: mw, height: mh } = mask
  if (mw <= 0 || mh <= 0 || data.length === 0) return []

  const grid = new Uint8Array(gw * gh)
  for (let y = 0; y < gh; y++) {
    const sy = Math.min(mh - 1, Math.floor((y / gh) * mh))
    for (let x = 0; x < gw; x++) {
      const sx = Math.min(mw - 1, Math.floor((x / gw) * mw))
      if ((data[sy * mw + sx] ?? 0) > 127) {
        grid[y * gw + x] = 1
      }
    }
  }

  const visited = new Uint8Array(gw * gh)
  const queue = new Int32Array(gw * gh)
  const totalCells = gw * gh
  const comps: RawComp[] = []

  for (let i = 0; i < totalCells; i++) {
    if (grid[i] !== 1 || visited[i] === 1) continue

    let head = 0
    let tail = 0
    queue[tail++] = i
    visited[i] = 1

    let minX = gw
    let maxX = 0
    let minY = gh
    let maxY = 0
    let count = 0
    const samples: Array<[number, number]> = []

    while (head < tail) {
      const cur = queue[head++] ?? 0
      const cx = cur % gw
      const cy = Math.floor(cur / gw)
      count++
      if (cx < minX) minX = cx
      if (cx > maxX) maxX = cx
      if (cy < minY) minY = cy
      if (cy > maxY) maxY = cy
      if (samples.length < 48 && count % 3 === 1) {
        samples.push([(cx + 0.5) / gw, (cy + 0.5) / gh])
      }

      if (cx > 0) {
        const n = cur - 1
        if (grid[n] === 1 && visited[n] === 0) {
          visited[n] = 1
          queue[tail++] = n
        }
      }
      if (cx < gw - 1) {
        const n = cur + 1
        if (grid[n] === 1 && visited[n] === 0) {
          visited[n] = 1
          queue[tail++] = n
        }
      }
      if (cy > 0) {
        const n = cur - gw
        if (grid[n] === 1 && visited[n] === 0) {
          visited[n] = 1
          queue[tail++] = n
        }
      }
      if (cy < gh - 1) {
        const n = cur + gw
        if (grid[n] === 1 && visited[n] === 0) {
          visited[n] = 1
          queue[tail++] = n
        }
      }
    }

    const areaFrac = count / totalCells
    if (areaFrac < minAreaFraction) continue

    comps.push({
      x: minX / gw,
      y: minY / gh,
      width: (maxX - minX + 1) / gw,
      height: (maxY - minY + 1) / gh,
      area: areaFrac,
      samples,
    })
  }

  return comps
}

/**
 * Merges fragmented components of the same object (e.g. a bed split by a throw
 * blanket, or a wardrobe split by a shadow/door seam) when their bounding boxes
 * are very close or overlapping.
 */
function mergeNearbyComponents(comps: RawComp[], gap = 0.035): RawComp[] {
  if (comps.length <= 1) return comps
  const merged = comps.map((c) => ({ ...c, samples: [...c.samples] }))
  let changed = true

  while (changed) {
    changed = false
    for (let i = 0; i < merged.length; i++) {
      for (let j = i + 1; j < merged.length; j++) {
        const a = merged[i]
        const b = merged[j]
        if (!a || !b) continue
        const overlapX =
          a.x - gap <= b.x + b.width && b.x - gap <= a.x + a.width
        const overlapY =
          a.y - gap <= b.y + b.height && b.y - gap <= a.y + a.height
        if (overlapX && overlapY) {
          const x1 = Math.min(a.x, b.x)
          const y1 = Math.min(a.y, b.y)
          const x2 = Math.max(a.x + a.width, b.x + b.width)
          const y2 = Math.max(a.y + a.height, b.y + b.height)
          merged[i] = {
            x: x1,
            y: y1,
            width: x2 - x1,
            height: y2 - y1,
            area: a.area + b.area,
            samples: [...a.samples, ...b.samples].slice(0, 64),
          }
          merged.splice(j, 1)
          changed = true
          break
        }
      }
      if (changed) break
    }
  }
  return merged
}

function sampleSurfaceMask(mask: RawSegItem["mask"]): {
  samples: Array<[number, number]>
  minY: number
  maxY: number
} {
  const { data, width: mw, height: mh } = mask
  const samples: Array<[number, number]> = []
  const stepX = Math.max(1, Math.floor(mw / 28))
  const stepY = Math.max(1, Math.floor(mh / 28))
  let minY = 1
  let maxY = 0
  for (let y = 0; y < mh; y += stepY) {
    for (let x = 0; x < mw; x += stepX) {
      if ((data[y * mw + x] ?? 0) > 127) {
        const ny = y / mh
        samples.push([x / mw, ny])
        if (ny < minY) minY = ny
        if (ny > maxY) maxY = ny
      }
    }
  }
  return { samples, minY, maxY }
}

const SMALL_LABELS = new Set([
  "vase",
  "lamp",
  "sconce",
  "light",
  "pot",
  "flower",
  "mirror",
  "painting",
  "poster",
  "chandelier",
  "stool",
])

const MERGE_SINGLE_CLASSES = new Set(["bed", "rug", "sofa", "wardrobe", "desk"])

scope.addEventListener("message", (event) => {
  const msg = event.data
  if (!msg || msg.type !== "detect") return

  const { requestId, imageUrl } = msg

  void (async () => {
    try {
      const segmenter = await getSegmenter(requestId)
      scope.postMessage({
        type: "progress",
        requestId,
        status: "detecting",
        progress: 100,
      })

      const segments = await segmenter(imageUrl)
      const detections: SegDetection[] = []
      let wallSamples: Array<[number, number]> = []
      let floorSamples: Array<[number, number]> = []
      let ceilingSamples: Array<[number, number]> = []
      let wallMaxY = 0.62
      let floorMinY = 0.62

      for (const seg of Array.isArray(segments) ? segments : []) {
        const lbl = seg.label.trim().toLowerCase()
        if (lbl === "wall") {
          const info = sampleSurfaceMask(seg.mask)
          wallSamples = info.samples
          if (info.samples.length > 4) wallMaxY = info.maxY
          continue
        }
        if (lbl === "floor") {
          const info = sampleSurfaceMask(seg.mask)
          floorSamples = info.samples
          if (info.samples.length > 4) floorMinY = info.minY
          continue
        }
        if (lbl === "ceiling") {
          ceilingSamples = sampleSurfaceMask(seg.mask).samples
          continue
        }

        const minArea = SMALL_LABELS.has(lbl) ? 0.002 : 0.0075
        let comps = extractComponentsFromMask(seg.mask, minArea)
        if (comps.length === 0) continue

        if (lbl === "rug") {
          let x1 = 1
          let y1 = 1
          let x2 = 0
          let y2 = 0
          let totalArea = 0
          const allSamples: Array<[number, number]> = []
          for (const c of comps) {
            x1 = Math.min(x1, c.x)
            y1 = Math.min(y1, c.y)
            x2 = Math.max(x2, c.x + c.width)
            y2 = Math.max(y2, c.y + c.height)
            totalArea += c.area
            allSamples.push(...c.samples)
          }
          detections.push({
            type: "rug",
            rawLabel: seg.label,
            score: Math.min(0.99, Math.max(0.72, 0.75 + totalArea * 2)),
            box: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 },
            maskSamples: allSamples.slice(0, 64),
          })
          continue
        }

        comps = mergeNearbyComponents(
          comps,
          MERGE_SINGLE_CLASSES.has(lbl) ? 0.065 : 0.028
        )

        for (const c of comps) {
          const fType = mapAdeLabel(lbl, c.width, c.height, c.y)
          if (!fType) continue
          if (c.width > 0.94 && c.height > 0.94) continue

          detections.push({
            type: fType,
            rawLabel: seg.label,
            score: Math.min(0.99, Math.max(0.68, 0.74 + c.area * 2.1)),
            box: { x: c.x, y: c.y, width: c.width, height: c.height },
            maskSamples: c.samples,
          })
        }
      }

      // Compute exact back-wall/floor junction Y from wall & floor segmentation masks
      const backWallFloorY = Math.max(
        0.46,
        Math.min(0.76, (wallMaxY + floorMinY) * 0.5)
      )

      // Clean bedroom noise: remove tiny sofa slivers misclassified on bed edges
      const hasBed = detections.some((d) => d.type === "bed")
      const refined = detections.filter((d) => {
        if (hasBed && d.type === "sofa" && d.box.width * d.box.height < 0.055) {
          return false
        }
        return true
      })

      refined.sort(
        (a, b) =>
          b.box.width * b.box.height - a.box.width * a.box.height
      )

      scope.postMessage({
        type: "result",
        requestId,
        detections: refined.slice(0, 14),
        wallSamples,
        floorSamples,
        ceilingSamples,
        backWallFloorY,
      })
    } catch (err: unknown) {
      scope.postMessage({
        type: "error",
        requestId,
        message:
          err instanceof Error ? err.message : "AI scene segmentation failed",
      })
    }
  })()
})
