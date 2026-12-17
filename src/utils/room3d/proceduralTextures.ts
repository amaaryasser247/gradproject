import * as THREE from "three"
import type { FloorTypeId, TileSizeId, WallStyleId } from "./types"

function parseHexColor(hexCss: string): { r: number; g: number; b: number } {
  const clean = hexCss.replace("#", "").trim()
  const num = parseInt(clean.length === 3
    ? clean.split("").map((c) => c + c).join("")
    : clean, 16)
  if (!Number.isFinite(num)) return { r: 220, g: 212, b: 202 }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  }
}

function rgba(
  c: { r: number; g: number; b: number },
  delta = 0,
  alpha = 1
): string {
  const r = Math.max(0, Math.min(255, Math.round(c.r + delta)))
  const g = Math.max(0, Math.min(255, Math.round(c.g + delta)))
  const b = Math.max(0, Math.min(255, Math.round(c.b + delta)))
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`
}

function hexNumToRgb(hex: number): { r: number; g: number; b: number } {
  return {
    r: (hex >> 16) & 255,
    g: (hex >> 8) & 255,
    b: hex & 255,
  }
}

/**
 * Generates high-resolution procedural floor textures for every Finishing Studio
 * material: Ceramic Tiles (custom color + grout), Polished Marble Porcelain,
 * Herringbone Parquet, Oak/Walnut Planks, and Modern Terrazzo.
 */
export function createFloorSurfaceTexture(
  floorType: FloorTypeId,
  colorCss: string,
  tileSize: TileSizeId
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  const base = parseHexColor(colorCss)

  const repeatMap: Record<TileSizeId, number> = {
    small: 4.5,
    medium: 3.0,
    large: 1.8,
  }
  const repeat = repeatMap[tileSize]

  if (ctx) {
    if (floorType === "ceramic") {
      ctx.fillStyle = rgba(base)
      ctx.fillRect(0, 0, 512, 512)

      // Subtle per-tile ceramic glaze tonal variance
      const cells = 4
      const step = 512 / cells
      for (let gy = 0; gy < cells; gy++) {
        for (let gx = 0; gx < cells; gx++) {
          const shift = ((gx * 7 + gy * 13) % 5) * 3 - 6
          ctx.fillStyle = rgba(base, shift)
          ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6)

          // Soft ceramic highlight corner gradient
          const grad = ctx.createLinearGradient(
            gx * step,
            gy * step,
            (gx + 1) * step,
            (gy + 1) * step
          )
          grad.addColorStop(0, "rgba(255,255,255,0.07)")
          grad.addColorStop(1, "rgba(0,0,0,0.05)")
          ctx.fillStyle = grad
          ctx.fillRect(gx * step + 3, gy * step + 3, step - 6, step - 6)
        }
      }

      // Crisp recessed ceramic grout lines
      ctx.strokeStyle = rgba(base, -46, 0.85)
      ctx.lineWidth = 4
      for (let i = 0; i <= 512; i += step) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i, 512)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, i)
        ctx.lineTo(512, i)
        ctx.stroke()
      }
    } else if (floorType === "marble") {
      ctx.fillStyle = rgba(base)
      ctx.fillRect(0, 0, 512, 512)

      // Soft mineral clouds
      for (let i = 0; i < 8; i++) {
        const gx = (i * 97) % 512
        const gy = (i * 131) % 512
        const grad = ctx.createRadialGradient(gx, gy, 12, gx, gy, 170)
        grad.addColorStop(0, rgba(base, -22, 0.2))
        grad.addColorStop(1, rgba(base, 0, 0))
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 512, 512)
      }

      // Calacatta veining
      for (let v = 0; v < 14; v++) {
        ctx.beginPath()
        ctx.strokeStyle =
          v % 3 === 0 ? rgba(base, -58, 0.34) : rgba(base, -35, 0.2)
        ctx.lineWidth = v % 4 === 0 ? 2.4 : 1.1
        const y0 = (v * 41) % 512
        ctx.moveTo(0, y0)
        ctx.bezierCurveTo(
          150,
          y0 + ((v % 3) - 1) * 52,
          340,
          y0 - ((v % 2) - 0.5) * 60,
          512,
          y0 + ((v % 5) - 2) * 20
        )
        ctx.stroke()
      }

      // Fine porcelain slab joints
      ctx.strokeStyle = rgba(base, -38, 0.45)
      ctx.lineWidth = 2
      for (let i = 0; i <= 512; i += 256) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i, 512)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(0, i)
        ctx.lineTo(512, i)
        ctx.stroke()
      }
    } else if (floorType === "parquet") {
      ctx.fillStyle = rgba(base)
      ctx.fillRect(0, 0, 512, 512)

      // Classic architectural herringbone parquet pattern
      const plankW = 64
      const plankL = 128
      for (let row = -2; row < 12; row++) {
        for (let col = -2; col < 12; col++) {
          const isEven = (row + col) % 2 === 0
          const x = col * plankW
          const y = row * plankW
          const toneShift = ((row * 5 + col * 11) % 5) * 5 - 10
          ctx.fillStyle = rgba(base, toneShift)
          if (isEven) {
            ctx.fillRect(x, y, plankL, plankW - 2)
            ctx.strokeStyle = rgba(base, -42, 0.55)
            ctx.lineWidth = 2
            ctx.strokeRect(x, y, plankL, plankW - 2)
          } else {
            ctx.fillRect(x, y, plankW - 2, plankL)
            ctx.strokeStyle = rgba(base, -42, 0.55)
            ctx.lineWidth = 2
            ctx.strokeRect(x, y, plankW - 2, plankL)
          }
        }
      }
    } else if (floorType === "terrazzo") {
      ctx.fillStyle = rgba(base)
      ctx.fillRect(0, 0, 512, 512)

      const chipColors = [
        rgba(base, -55, 0.8),
        rgba(base, -28, 0.75),
        rgba(base, 28, 0.85),
        "rgba(182, 134, 102, 0.65)",
        "rgba(112, 118, 114, 0.55)",
      ]
      for (let i = 0; i < 420; i++) {
        const cx = (i * 97 + (i % 7) * 31) % 512
        const cy = (i * 151 + (i % 5) * 23) % 512
        const rx = 3 + (i % 9)
        const ry = 2 + ((i * 3) % 7)
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate((i * 1.3) % Math.PI)
        ctx.fillStyle = chipColors[i % chipColors.length] ?? "#aaa"
        ctx.beginPath()
        ctx.moveTo(-rx, -ry * 0.5)
        ctx.lineTo(rx * 0.8, -ry)
        ctx.lineTo(rx, ry * 0.7)
        ctx.lineTo(-rx * 0.6, ry)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
    } else {
      // Oak / Walnut hardwood planks
      const woodBase =
        floorType === "walnut"
          ? {
              r: Math.min(135, base.r * 0.65 + 22),
              g: Math.min(98, base.g * 0.58 + 14),
              b: Math.min(72, base.b * 0.5 + 8),
            }
          : base

      ctx.fillStyle = rgba(woodBase)
      ctx.fillRect(0, 0, 512, 512)

      const plankH = 64
      for (let row = 0; row < 8; row++) {
        const y = row * plankH
        ctx.fillStyle = rgba(woodBase, row % 2 === 0 ? 6 : -6)
        ctx.fillRect(0, y, 512, plankH)

        // Organic wood grain
        for (let g = 0; g < 9; g++) {
          ctx.fillStyle = rgba(woodBase, g % 3 === 0 ? 14 : -22, 0.24)
          ctx.fillRect(0, y + 4 + g * 7, 512, 1.4)
        }

        // Plank seams & staggered joint
        ctx.fillStyle = rgba(woodBase, -48, 0.45)
        ctx.fillRect(0, y, 512, 2)
        const jointX = ((row * 179 + 84) % 430) + 40
        ctx.fillRect(jointX, y, 2, plankH)
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.anisotropy = 8
  return tex
}

/**
 * Generates architectural wall textures (Plaster, Concrete, Brick) tinted with
 * the user's chosen wall color.
 */
export function createWallSurfaceTexture(
  wallStyle: WallStyleId,
  colorCss: string
): THREE.CanvasTexture | null {
  if (wallStyle === "plaster" || wallStyle === "wood_slats" || wallStyle === "wainscot") {
    return null
  }

  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  const base = parseHexColor(colorCss)

  if (ctx) {
    ctx.fillStyle = rgba(base)
    ctx.fillRect(0, 0, 512, 512)

    if (wallStyle === "concrete") {
      for (let i = 0; i < 45; i++) {
        const x = (i * 83) % 512
        const y = (i * 127) % 512
        const rad = 35 + (i % 5) * 24
        const grad = ctx.createRadialGradient(x, y, 4, x, y, rad)
        grad.addColorStop(0, rgba(base, i % 2 === 0 ? -18 : 14, 0.22))
        grad.addColorStop(1, rgba(base, 0, 0))
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 512, 512)
      }
      ctx.strokeStyle = rgba(base, -28, 0.22)
      ctx.lineWidth = 2
      ctx.strokeRect(1, 1, 510, 255)
      ctx.strokeRect(1, 256, 510, 255)
    } else if (wallStyle === "brick") {
      const rowH = 32
      const brickW = 96
      for (let r = 0; r < 16; r++) {
        const y = r * rowH
        const offset = r % 2 === 0 ? 0 : brickW * 0.5
        for (let c = -1; c < 7; c++) {
          const x = c * brickW + offset
          const shift = ((r * 7 + c * 13) % 5) * 4 - 8
          ctx.fillStyle = rgba(base, shift)
          ctx.fillRect(x + 3, y + 3, brickW - 6, rowH - 6)
        }
      }
      // Mortar lines
      ctx.strokeStyle = rgba(base, -36, 0.6)
      ctx.lineWidth = 3
      for (let r = 0; r <= 16; r++) {
        ctx.beginPath()
        ctx.moveTo(0, r * rowH)
        ctx.lineTo(512, r * rowH)
        ctx.stroke()
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 2)
  tex.anisotropy = 4
  return tex
}

export function createFabricTexture(baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")
  const base = hexNumToRgb(baseHex)

  if (ctx) {
    ctx.fillStyle = rgba(base)
    ctx.fillRect(0, 0, 256, 256)
    const light = rgba(base, 14, 0.25)
    const dark = rgba(base, -16, 0.22)

    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? light : dark
      ctx.fillRect(0, y, 256, 1)
    }
    for (let x = 0; x < 256; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? dark : light
      ctx.fillRect(x, 0, 1, 256)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 4)
  tex.anisotropy = 4
  return tex
}

export function createRugTexture(
  baseHex: number,
  accentHex: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")
  const base = hexNumToRgb(baseHex)
  const accent = hexNumToRgb(accentHex)

  if (ctx) {
    ctx.fillStyle = rgba(base)
    ctx.fillRect(0, 0, 512, 512)

    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? rgba(base, 10, 0.3) : rgba(base, -14, 0.24)
      ctx.fillRect(0, y, 512, 1.2)
    }

    ctx.strokeStyle = rgba(accent, 0, 0.65)
    ctx.lineWidth = 10
    ctx.strokeRect(26, 26, 460, 460)
    ctx.strokeStyle = rgba(accent, -18, 0.38)
    ctx.lineWidth = 2
    ctx.strokeRect(44, 44, 424, 424)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
