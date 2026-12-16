import { env, pipeline } from "@huggingface/transformers"

// Fetch quantized ONNX weights from HuggingFace Hub and cache in browser Cache API
env.allowLocalModels = false

interface DepthRequestMessage {
  type: "estimate"
  requestId: number
  imageUrl: string
}

interface ProgressEventPayload {
  status?: string
  progress?: number
  file?: string
}

interface DepthOutputShape {
  predicted_depth?: {
    data: Float32Array | Int32Array | Uint8Array | number[]
    dims: number[]
  }
  depth?: {
    data: Uint8Array | Uint8ClampedArray
    width: number
    height: number
    channels?: number
  }
}

type DepthPipelineFn = (
  input: string
) => Promise<DepthOutputShape | DepthOutputShape[]>

interface WorkerScopeLike {
  postMessage: (message: unknown, transfer?: Transferable[]) => void
  addEventListener: (
    type: "message",
    listener: (event: MessageEvent<DepthRequestMessage>) => void
  ) => void
}

const scope = globalThis as unknown as WorkerScopeLike
const MODEL_ID = "onnx-community/depth-anything-v2-small"

let pipelinePromise: Promise<DepthPipelineFn> | null = null

async function getDepthPipeline(requestId: number): Promise<DepthPipelineFn> {
  if (pipelinePromise) return pipelinePromise

  const onProgress = (info: ProgressEventPayload) => {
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

  const hasWebGPU =
    typeof navigator !== "undefined" &&
    "gpu" in navigator &&
    Boolean((navigator as unknown as { gpu?: unknown }).gpu)

  pipelinePromise = (async () => {
    const loadWithDevice = async (device: "webgpu" | "wasm") => {
      const pipe = await pipeline("depth-estimation", MODEL_ID, {
        dtype: "q8",
        device,
        progress_callback: onProgress,
      })
      return pipe as unknown as DepthPipelineFn
    }

    if (hasWebGPU) {
      try {
        return await loadWithDevice("webgpu")
      } catch {
        // Fall back cleanly to WASM if WebGPU adapter fails
      }
    }
    return loadWithDevice("wasm")
  })()

  try {
    return await pipelinePromise
  } catch (err) {
    pipelinePromise = null
    throw err
  }
}

function normalizeDepthOutput(raw: DepthOutputShape): {
  depthData: Float32Array
  width: number
  height: number
} {
  // Prefer 32-bit float predicted_depth tensor for silky-smooth 3D geometry
  if (raw.predicted_depth && raw.predicted_depth.dims.length >= 2) {
    const dims = raw.predicted_depth.dims
    const height = dims[dims.length - 2] ?? 1
    const width = dims[dims.length - 1] ?? 1
    const src = raw.predicted_depth.data
    const count = width * height
    const out = new Float32Array(count)

    let min = Infinity
    let max = -Infinity
    for (let i = 0; i < count; i++) {
      const v = Number(src[i] ?? 0)
      if (v < min) min = v
      if (v > max) max = v
    }
    const span = max - min || 1
    for (let i = 0; i < count; i++) {
      out[i] = (Number(src[i] ?? min) - min) / span
    }
    return { depthData: out, width, height }
  }

  if (raw.depth) {
    const { data, width, height, channels = 1 } = raw.depth
    const count = width * height
    const out = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      out[i] = (data[i * channels] ?? 0) / 255
    }
    return { depthData: out, width, height }
  }

  throw new Error("Depth model returned an unexpected output format")
}

scope.addEventListener("message", (event) => {
  const msg = event.data
  if (!msg || msg.type !== "estimate") return

  const { requestId, imageUrl } = msg

  void (async () => {
    try {
      const estimator = await getDepthPipeline(requestId)
      scope.postMessage({
        type: "progress",
        requestId,
        status: "inferring",
        progress: 100,
      })

      const rawOutput = await estimator(imageUrl)
      const first = Array.isArray(rawOutput) ? rawOutput[0] : rawOutput
      if (!first) {
        throw new Error("Empty depth estimation result")
      }

      const { depthData, width, height } = normalizeDepthOutput(first)
      scope.postMessage(
        {
          type: "result",
          requestId,
          depthData,
          width,
          height,
        },
        [depthData.buffer]
      )
    } catch (err: unknown) {
      scope.postMessage({
        type: "error",
        requestId,
        message:
          err instanceof Error ? err.message : "AI depth estimation failed",
      })
    }
  })()
})
