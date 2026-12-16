import type { AiDepthMapResult } from "./aiDepthMesh"

export interface DepthProgressInfo {
  status: string
  progress?: number
}

interface WorkerResponseMessage {
  type: "progress" | "result" | "error"
  requestId: number
  status?: string
  progress?: number
  depthData?: Float32Array
  width?: number
  height?: number
  message?: string
}

const depthCache = new Map<string, AiDepthMapResult>()
let sharedWorker: Worker | null = null
let nextRequestId = 1

function getWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(
      new URL("../../workers/depthWorker.ts", import.meta.url),
      { type: "module" }
    )
  }
  return sharedWorker
}

export function getCachedAiDepth(imageUrl: string): AiDepthMapResult | null {
  return depthCache.get(imageUrl) ?? null
}

/**
 * Runs Depth Anything V2 Small inside a dedicated Web Worker to produce a
 * pixel-accurate depth map for any uploaded room photo, with in-memory caching.
 */
export function estimateImageDepth(
  imageUrl: string,
  onProgress?: (info: DepthProgressInfo) => void
): Promise<AiDepthMapResult> {
  const cached = depthCache.get(imageUrl)
  if (cached) {
    return Promise.resolve(cached)
  }

  return new Promise((resolve, reject) => {
    let worker: Worker
    try {
      worker = getWorker()
    } catch (err) {
      reject(
        err instanceof Error ? err : new Error("Web Workers are unavailable")
      )
      return
    }

    const requestId = nextRequestId++

    const handleMessage = (event: MessageEvent<WorkerResponseMessage>) => {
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

      if (msg.type === "result" && msg.depthData && msg.width && msg.height) {
        const result: AiDepthMapResult = {
          depthData: msg.depthData,
          width: msg.width,
          height: msg.height,
          imageAspect: msg.width / msg.height,
        }
        depthCache.set(imageUrl, result)
        resolve(result)
      } else {
        reject(new Error(msg.message ?? "AI depth estimation failed"))
      }
    }

    const handleError = (event: ErrorEvent) => {
      cleanup()
      reject(new Error(event.message || "AI depth worker crashed"))
    }

    const cleanup = () => {
      worker.removeEventListener("message", handleMessage)
      worker.removeEventListener("error", handleError)
    }

    worker.addEventListener("message", handleMessage)
    worker.addEventListener("error", handleError)
    worker.postMessage({ type: "estimate", requestId, imageUrl })
  })
}
