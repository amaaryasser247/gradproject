import * as THREE from "three"

function hexToRgbCss(hex: number, alpha = 1): string {
  const r = (hex >> 16) & 255
  const g = (hex >> 8) & 255
  const b = hex & 255
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`
}

function adjustHex(hex: number, delta: number): number {
  const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) + delta))
  const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) + delta))
  const b = Math.max(0, Math.min(255, (hex & 255) + delta))
  return (r << 16) | (g << 8) | b
}

export function createFabricTexture(baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.fillStyle = hexToRgbCss(baseHex)
    ctx.fillRect(0, 0, 256, 256)

    // Subtle bouclé / linen cross-weave
    const light = hexToRgbCss(adjustHex(baseHex, 14), 0.28)
    const dark = hexToRgbCss(adjustHex(baseHex, -16), 0.22)

    for (let y = 0; y < 256; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? light : dark
      ctx.fillRect(0, y, 256, 1)
    }
    for (let x = 0; x < 256; x += 4) {
      ctx.fillStyle = x % 8 === 0 ? dark : light
      ctx.fillRect(x, 0, 1, 256)
    }

    // Fine organic speckle
    for (let i = 0; i < 600; i++) {
      const px = (i * 73) % 256
      const py = (i * 137) % 256
      ctx.fillStyle = i % 2 === 0 ? light : dark
      ctx.fillRect(px, py, 2, 2)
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

export function createMarbleTexture(baseHex = 0xf2efe9): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.fillStyle = hexToRgbCss(baseHex)
    ctx.fillRect(0, 0, 512, 512)

    // Soft layered mineral clouds
    for (let i = 0; i < 8; i++) {
      const gx = (i * 97) % 512
      const gy = (i * 131) % 512
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 160)
      grad.addColorStop(0, "rgba(185, 178, 168, 0.14)")
      grad.addColorStop(1, "rgba(185, 178, 168, 0)")
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 512, 512)
    }

    // Elegant thin Calacatta veins
    for (let v = 0; v < 14; v++) {
      ctx.beginPath()
      ctx.strokeStyle =
        v % 3 === 0 ? "rgba(145, 134, 120, 0.26)" : "rgba(170, 162, 150, 0.16)"
      ctx.lineWidth = v % 4 === 0 ? 2.2 : 1.1
      const y0 = (v * 41) % 512
      ctx.moveTo(0, y0)
      ctx.bezierCurveTo(
        140,
        y0 + ((v % 3) - 1) * 48,
        340,
        y0 - ((v % 2) - 0.5) * 56,
        512,
        y0 + ((v % 5) - 2) * 18
      )
      ctx.stroke()
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

export function createWovenRugTexture(
  baseHex = 0xe7dfd3,
  accentHex = 0xcbbba6
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.fillStyle = hexToRgbCss(baseHex)
    ctx.fillRect(0, 0, 512, 512)

    // Subtle plush pile texture
    const light = hexToRgbCss(adjustHex(baseHex, 12), 0.35)
    const dark = hexToRgbCss(adjustHex(baseHex, -18), 0.25)
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? light : dark
      ctx.fillRect(0, y, 512, 1.2)
    }

    // Minimalist architectural border inset
    ctx.strokeStyle = hexToRgbCss(accentHex, 0.65)
    ctx.lineWidth = 10
    ctx.strokeRect(26, 26, 460, 460)

    ctx.strokeStyle = hexToRgbCss(adjustHex(accentHex, -22), 0.38)
    ctx.lineWidth = 2
    ctx.strokeRect(42, 42, 428, 428)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function createWoodTexture(baseHex = 0xcba67d): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext("2d")

  if (ctx) {
    ctx.fillStyle = hexToRgbCss(baseHex)
    ctx.fillRect(0, 0, 512, 512)

    const grainDark = hexToRgbCss(adjustHex(baseHex, -28), 0.22)
    const grainLight = hexToRgbCss(adjustHex(baseHex, 18), 0.14)
    const seam = hexToRgbCss(adjustHex(baseHex, -52), 0.35)

    const plankH = 64
    for (let row = 0; row < 8; row++) {
      const y = row * plankH
      ctx.fillStyle =
        row % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)"
      ctx.fillRect(0, y, 512, plankH)

      // Flowing wood grain
      for (let g = 0; g < 9; g++) {
        ctx.fillStyle = g % 3 === 0 ? grainLight : grainDark
        ctx.fillRect(0, y + 4 + g * 7, 512, 1.4)
      }

      // Plank seams
      ctx.fillStyle = seam
      ctx.fillRect(0, y, 512, 1.8)
      const jointX = ((row * 179 + 84) % 430) + 40
      ctx.fillRect(jointX, y, 1.8, plankH)
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  tex.anisotropy = 8
  return tex
}
