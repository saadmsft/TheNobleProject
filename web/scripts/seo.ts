import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { buildSitemapXml } from '../src/lib/seo.ts'

const crcTable = new Uint32Array(256).map((_, index) => {
  let c = index
  for (let bit = 0; bit < 8; bit++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
  return c >>> 0
})

function crc32(buffer: Uint8Array) {
  let c = 0xffffffff
  for (let i = 0; i < buffer.length; i++) c = crcTable[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array) {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(Buffer.from(type, 'ascii'), 4)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

function encodePng(width: number, height: number, rgba: Uint8Array) {
  const raw = new Uint8Array((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1)
  }
  const ihdr = new Uint8Array(13)
  const ihdrView = new DataView(ihdr.buffer)
  ihdrView.setUint32(0, width)
  ihdrView.setUint32(4, height)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ])
}

type Color = readonly [number, number, number]

function createCanvas(width: number, height: number) {
  const data = new Uint8Array(width * height * 4)
  const blend = (x: number, y: number, color: Color, alpha: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height || alpha <= 0) return
    const a = Math.min(1, alpha)
    const offset = (y * width + x) * 4
    data[offset] = Math.round(data[offset] * (1 - a) + color[0] * a)
    data[offset + 1] = Math.round(data[offset + 1] * (1 - a) + color[1] * a)
    data[offset + 2] = Math.round(data[offset + 2] * (1 - a) + color[2] * a)
    data[offset + 3] = 255
  }
  const fillBackground = (glowX: number, glowY: number, glowRadius: number) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const t = (x / width) * 0.55 + (y / height) * 0.45
        const dx = (x - glowX) / glowRadius
        const dy = (y - glowY) / glowRadius
        const glow = Math.max(0, 1 - Math.hypot(dx, dy)) ** 2
        const r = Math.min(255, Math.round(74 * (1 - t) + 27 * t + glow * 88))
        const g = Math.min(255, Math.round(29 * (1 - t) + 16 * t + glow * 20))
        const b = Math.min(255, Math.round(44 * (1 - t) + 20 * t + glow * 42))
        const offset = (y * width + x) * 4
        data[offset] = r
        data[offset + 1] = g
        data[offset + 2] = b
        data[offset + 3] = 255
      }
    }
  }
  const circleStroke = (cx: number, cy: number, radius: number, thickness: number, color: Color, alpha = 1) => {
    const pad = Math.ceil(thickness + 2)
    const x0 = Math.max(0, Math.floor(cx - radius - pad))
    const x1 = Math.min(width - 1, Math.ceil(cx + radius + pad))
    const y0 = Math.max(0, Math.floor(cy - radius - pad))
    const y1 = Math.min(height - 1, Math.ceil(cy + radius + pad))
    const half = thickness * 0.5
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dist = Math.abs(Math.hypot(x - cx, y - cy) - radius) - half
        if (dist < 1) blend(x, y, color, alpha * Math.max(0, Math.min(1, 0.5 - dist)))
      }
    }
  }
  const circleFill = (cx: number, cy: number, radius: number, color: Color, alpha = 1) => {
    const x0 = Math.max(0, Math.floor(cx - radius - 2))
    const x1 = Math.min(width - 1, Math.ceil(cx + radius + 2))
    const y0 = Math.max(0, Math.floor(cy - radius - 2))
    const y1 = Math.min(height - 1, Math.ceil(cy + radius + 2))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dist = Math.hypot(x - cx, y - cy) - radius
        if (dist < 1) blend(x, y, color, alpha * Math.max(0, Math.min(1, 0.5 - dist)))
      }
    }
  }
  const segment = (ax: number, ay: number, bx: number, by: number, thickness: number, color: Color, alpha = 1) => {
    const pad = Math.ceil(thickness + 2)
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - pad))
    const x1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx) + pad))
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - pad))
    const y1 = Math.min(height - 1, Math.ceil(Math.max(ay, by) + pad))
    const vx = bx - ax
    const vy = by - ay
    const lenSq = Math.max(1e-6, vx * vx + vy * vy)
    const half = thickness * 0.5
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const proj = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / lenSq))
        const dist = Math.hypot(x - (ax + proj * vx), y - (ay + proj * vy)) - half
        if (dist < 1) blend(x, y, color, alpha * Math.max(0, Math.min(1, 0.5 - dist)))
      }
    }
  }
  const rectStroke = (x: number, y: number, w: number, h: number, thickness: number, color: Color, alpha = 1) => {
    segment(x, y, x + w, y, thickness, color, alpha)
    segment(x + w, y, x + w, y + h, thickness, color, alpha)
    segment(x + w, y + h, x, y + h, thickness, color, alpha)
    segment(x, y + h, x, y, thickness, color, alpha)
  }
  const drawRosette = (cx: number, cy: number, radius: number, scale: number) => {
    const rose: Color = [242, 180, 196]
    const ivory: Color = [252, 251, 248]
    const deep: Color = [42, 22, 29]
    circleStroke(cx, cy, radius, 1.5 * scale, rose, 0.55)
    circleStroke(cx, cy, radius * 0.94, 1.1 * scale, rose, 0.35)
    // 16-fold ornamental diamond crown & geometric Rub el Hizb lattice
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      const rOuter = radius * 0.96
      const rMid = radius * 0.89
      const rInner = radius * 0.82
      const da = 0.055
      const p1x = cx + Math.cos(a) * rOuter
      const p1y = cy + Math.sin(a) * rOuter
      const p2x = cx + Math.cos(a + da) * rMid
      const p2y = cy + Math.sin(a + da) * rMid
      const p3x = cx + Math.cos(a) * rInner
      const p3y = cy + Math.sin(a) * rInner
      const p4x = cx + Math.cos(a - da) * rMid
      const p4y = cy + Math.sin(a - da) * rMid
      segment(p1x, p1y, p2x, p2y, 1.15 * scale, rose, 0.65)
      segment(p2x, p2y, p3x, p3y, 1.15 * scale, rose, 0.65)
      segment(p3x, p3y, p4x, p4y, 1.15 * scale, rose, 0.65)
      segment(p4x, p4y, p1x, p1y, 1.15 * scale, rose, 0.65)
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 8
      const side = radius * 0.78
      const pts = [
        [-side, -side],
        [side, -side],
        [side, side],
        [-side, side],
      ].map(([px, py]) => [
        cx + px * Math.cos(angle) - py * Math.sin(angle),
        cy + px * Math.sin(angle) + py * Math.cos(angle),
      ])
      for (let edge = 0; edge < 4; edge++) {
        const [ax, ay] = pts[edge]
        const [bx, by] = pts[(edge + 1) % 4]
        segment(ax, ay, bx, by, 1.2 * scale, rose, 0.34)
      }
    }
    circleFill(cx, cy, radius * 0.52, deep, 0.94)
    circleStroke(cx, cy, radius * 0.52, 1.8 * scale, rose, 0.88)
    circleStroke(cx, cy, radius * 0.46, 1.1 * scale, rose, 0.46)
    // Open manuscript book sanctuary mark in the center (zero depictions)
    const bw = radius * 0.28
    const bh = radius * 0.21
    const spineTop = cy - bh * 0.62
    const spineBot = cy + bh * 0.78
    const stroke = 2.4 * scale
    segment(cx, spineTop, cx, spineBot, stroke, ivory, 0.95)
    segment(cx - bw, spineTop - bh * 0.14, cx, spineTop, stroke, ivory, 0.95)
    segment(cx + bw, spineTop - bh * 0.14, cx, spineTop, stroke, ivory, 0.95)
    segment(cx - bw, spineBot - bh * 0.14, cx, spineBot, stroke, ivory, 0.95)
    segment(cx + bw, spineBot - bh * 0.14, cx, spineBot, stroke, ivory, 0.95)
    segment(cx - bw, spineTop - bh * 0.14, cx - bw, spineBot - bh * 0.14, stroke, ivory, 0.95)
    segment(cx + bw, spineTop - bh * 0.14, cx + bw, spineBot - bh * 0.14, stroke, ivory, 0.95)
    // Delicate text-line rules on the open pages
    for (const frac of [0.28, 0.54]) {
      const ly = spineTop + (spineBot - spineTop) * frac
      segment(cx - bw * 0.74, ly - bh * 0.08, cx - bw * 0.24, ly, 1.2 * scale, rose, 0.72)
      segment(cx + bw * 0.24, ly, cx + bw * 0.74, ly - bh * 0.08, 1.2 * scale, rose, 0.72)
    }
  }
  return { data, fillBackground, circleStroke, segment, rectStroke, drawRosette }
}

function renderOgImage() {
  const width = 1200
  const height = 630
  const canvas = createCanvas(width, height)
  const rose: Color = [242, 180, 196]
  canvas.fillBackground(width * 0.5, height * 0.5, 430)
  canvas.rectStroke(22, 22, width - 44, height - 44, 1.6, rose, 0.42)
  canvas.rectStroke(34, 34, width - 68, height - 68, 1.0, rose, 0.22)
  // Corner illuminated medallions
  for (const [cx, cy] of [[68, 68], [width - 68, 68], [68, height - 68], [width - 68, height - 68]]) {
    canvas.circleStroke(cx, cy, 14, 1.1, rose, 0.45)
    canvas.segment(cx, cy - 10, cx + 10, cy, 1.1, rose, 0.6)
    canvas.segment(cx + 10, cy, cx, cy + 10, 1.1, rose, 0.6)
    canvas.segment(cx, cy + 10, cx - 10, cy, 1.1, rose, 0.6)
    canvas.segment(cx - 10, cy, cx, cy - 10, 1.1, rose, 0.6)
  }
  // Flanking geometric arches
  canvas.circleStroke(190, height * 0.5, 130, 1.0, rose, 0.14)
  canvas.circleStroke(width - 190, height * 0.5, 130, 1.0, rose, 0.14)
  // Monumental central illuminated rosette
  canvas.drawRosette(width * 0.5, height * 0.5, 224, 1.35)
  return encodePng(width, height, canvas.data)
}

function renderAppIcon(size: number) {
  const canvas = createCanvas(size, size)
  const rose: Color = [242, 180, 196]
  const scale = size / 240
  canvas.fillBackground(size * 0.5, size * 0.5, size * 0.62)
  canvas.rectStroke(size * 0.05, size * 0.05, size * 0.9, size * 0.9, 1.4 * scale, rose, 0.34)
  canvas.drawRosette(size * 0.5, size * 0.5, size * 0.4, scale * 1.15)
  return encodePng(size, size, canvas.data)
}

const dist = resolve(fileURLToPath(new URL('../dist/', import.meta.url)))
const xml = buildSitemapXml()
writeFileSync(resolve(dist, 'sitemap.xml'), xml, 'utf8')
writeFileSync(resolve(dist, 'og-image.png'), renderOgImage())
writeFileSync(resolve(dist, 'apple-touch-icon.png'), renderAppIcon(180))
writeFileSync(resolve(dist, 'icon-192.png'), renderAppIcon(192))
writeFileSync(resolve(dist, 'icon-512.png'), renderAppIcon(512))
console.log(`Generated sitemap.xml (${xml.split('<url>').length - 1} URLs) and social/app PNG assets.`)

