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
}

interface SurfaceRegion {
  /** Sampled normalized (x, y) coordinates belonging to this surface (wall/floor/ceiling) */
  samples: Array<[number, number]>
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
// SegFormer-B1 trained on ADE20K (150 indoor/interior classes, ~14.5MB quantized!)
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
    // WebGPU unavailable -> use WASM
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
  boxH: number
): FurnitureType | null {
  const s = rawLabel.trim().toLowerCase()
  if (s === "bed") return "bed"
  if (s === "wardrobe") return "wardrobe"
  if (s === "cabinet") return boxH > 0.36 ? "wardrobe" : "dresser"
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
    if (boxW < 0.2) return "nightstand"
    if (boxH < 0.22) return "coffee_table"
    return "dining_table"
  }
  if (s === "bookcase" || s === "shelf") return "bookshelf"
  if (s === "television receiver" || s === "crt screen" || s === "monitor") {
    return "tv"
  }
  if (s === "chandelier") return "chandelier"
  if (s === "lamp" || s === "sconce" || s === "light") {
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

/**
 * Downsamples a segmentation mask to a compact grid (96x72) and extracts
 * individual connected components via BFS so multiple instances of the same
 * class (e.g. 2 nightstands, 2 lamps, 3 chairs, 2 vases) each get their own
 * exact normalized 2D bounding box.
 */
function extractComponentsFromMask(
  mask: RawSegItem["mask"],
  minAreaFraction: number
): Array<{ x: number; y: number; width: number; height: number; area: number }> {
  const gw = 96
  const gh = 72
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
  const results: Array<{
    x: number
    y: number
    width: number
    height: number
    area: number
  }> = []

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

    while (head < tail) {
      const cur = queue[head++] ?? 0
      const cx = cur % gw
      const cy = Math.floor(cur / gw)
      count++
      if (cx < minX) minX = cx
      if (cx > maxX) maxX = cx
      if (cy < minY) minY = cy
      if (cy > maxY) maxY = cy

      // 4-neighbors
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

    results.push({
      x: minX / gw,
      y: minY / gh,
      width: (maxX - minX + 1) / gw,
      height: (maxY - minY + 1) / gh,
      area: areaFrac,
    })
  }

  return results
}

function sampleSurfaceMask(mask: RawSegItem["mask"]): SurfaceRegion {
  const { data, width: mw, height: mh } = mask
  const samples: Array<[number, number]> = []
  const stepX = Math.max(1, Math.floor(mw / 24))
  const stepY = Math.max(1, Math.floor(mh / 24))
  for (let y = 0; y < mh; y += stepY) {
    for (let x = 0; x < mw; x += stepX) {
      if ((data[y * mw + x] ?? 0) > 127) {
        samples.push([x / mw, y / mh])
      }
    }
  }
  return { samples }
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

      for (const seg of Array.isArray(segments) ? segments : []) {
        const lbl = seg.label.trim().toLowerCase()
        if (lbl === "wall") {
          wallSamples = sampleSurfaceMask(seg.mask).samples
          continue
        }
        if (lbl === "floor") {
          floorSamples = sampleSurfaceMask(seg.mask).samples
          continue
        }
        if (lbl === "ceiling") {
          ceilingSamples = sampleSurfaceMask(seg.mask).samples
          continue
        }

        const minArea = SMALL_LABELS.has(lbl) ? 0.0022 : 0.008
        const comps = extractComponentsFromMask(seg.mask, minArea)

        // Unify fragmented rug pixels (often split by a coffee table or bed) into one clean rug
        if (lbl === "rug" && comps.length > 0) {
          let x1 = 1
          let y1 = 1
          let x2 = 0
          let y2 = 0
          let totalArea = 0
          for (const c of comps) {
            x1 = Math.min(x1, c.x)
            y1 = Math.min(y1, c.y)
            x2 = Math.max(x2, c.x + c.width)
            y2 = Math.max(y2, c.y + c.height)
            totalArea += c.area
          }
          detections.push({
            type: "rug",
            rawLabel: seg.label,
            score: Math.min(0.99, Math.max(0.7, 0.74 + totalArea * 2)),
            box: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 },
          })
          continue
        }

        for (const c of comps) {
          const fType = mapAdeLabel(lbl, c.width, c.height)
          if (!fType) continue
          if (c.width > 0.94 && c.height > 0.94) continue

          detections.push({
            type: fType,
            rawLabel: seg.label,
            score: Math.min(0.99, Math.max(0.65, 0.72 + c.area * 2.2)),
            box: { x: c.x, y: c.y, width: c.width, height: c.height },
          })
        }
      }

      // If a bed is present, convert tiny sofa-fragment detections (often bed benches/pillows) into stools or drop
      const hasBed = detections.some((d) => d.type === "bed")
      const refined = detections.filter((d) => {
        if (hasBed && d.type === "sofa" && d.box.width * d.box.height < 0.045) {
          return false
        }
        return true
      })

      // Sort largest/most prominent items first and cap at 14 clean objects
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
