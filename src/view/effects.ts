import type { Graphics } from 'pixi.js'

export const tau = 2 * Math.PI

export function glint(g: Graphics, x: number, y: number, size: number, color: number, angle = 0, alpha = 1) {
  if (size < 0.5 || alpha <= 0) return
  g.star(x, y, 4, size, size * 0.32, angle)
    .fill({ color, alpha })
    .stroke({ color: 0x382043, width: Math.min(2.5, size * 0.085), alpha: alpha * 0.58, join: 'round' })
    .star(x, y, 4, size * 0.86, size * 0.155, angle)
    .fill({ color: 0xfffef1, alpha })
}

export function flame(
  g: Graphics,
  x: number,
  y: number,
  h: number,
  bend: number,
  color: number,
  core: number,
  alpha: number,
) {
  if (h < 1 || alpha <= 0) return
  const w = h * 0.29
  const tip = x + bend
  g.moveTo(x, y)
    .bezierCurveTo(x - 1.14 * w, y, x - 1.25 * w, y - 1.16 * w, x - w, y - h * 0.65)
    .quadraticCurveTo(x - w * 0.92, y - 1.3 * w, x - w * 0.52, y - 1.22 * w)
    .bezierCurveTo(x - w * 0.73, y - h * 0.72, tip + w * 0.38, y - h * 0.71, tip, y - h)
    .quadraticCurveTo(tip + w * 0.97, y - h * 0.79, x + w * 0.55, y - h * 0.44)
    .quadraticCurveTo(x + w * 0.87, y - h * 0.48, x + w * 0.92, y - h * 0.58)
    .bezierCurveTo(x + w * 1.2, y - w, x + w, y, x, y)
    .fill({ color, alpha })
    .stroke({ color: 0x45203f, width: w * 0.16, alpha: alpha * 0.74, join: 'round' })
    .moveTo(x, y - w * 0.09)
    .bezierCurveTo(x - w, y - w * 0.25, x - w * 0.09, y - w * 1.2, x + bend * 0.4, y - h * 0.68)
    .quadraticCurveTo(x + w * 0.39, y - w * 1.3, x + w * 0.28, y - w * 0.82)
    .quadraticCurveTo(x + w * 0.8, y - w * 0.51, x, y - w * 0.09)
    .fill({ color: core, alpha })
    .ellipse(x - w * 0.08, y - w * 0.45, w * 0.16, w * 0.25)
    .fill({ color: 0xfffdeb, alpha })
}

// Keep both ends pinned to the actual strike. Only the bends change between cels.
export function arc(
  g: Graphics,
  x: number,
  y: number,
  dx: number,
  dy: number,
  seed: number,
  width: number,
  alpha = 1,
  color = 0x46daff,
) {
  const length = Math.hypot(dx, dy)
  if (length < 1 || alpha <= 0) return
  const steps = Math.min(17, Math.max(3, Math.round(length / 42)))
  const path = [x, y]
  const widths = [0.13]
  for (let i = 1; i < steps; i++) {
    const a = i * 8.49 + seed
    const u = (i + Math.sin(a * 0.71) * 0.22) / steps
    const offset = (Math.sin(a) * 0.47 + Math.cos(a * 1.61) * 0.28) / steps
    const px = x + dx * u - dy * offset
    const py = y + dy * u + dx * offset
    path.push(px, py)
    widths.push(0.89 + 0.26 * Math.cos(a * 5))
    if (length > 260 && i % 4 === 1 && i < steps - 1) {
      const side = i % 8 === 1 ? 1 : -1
      const along = 1.56 / steps
      const across = (side * (0.82 + 0.45 * Math.cos(a))) / steps
      arc(g, px, py, dx * along - dy * across, dy * along + dx * across, seed + i, width * 0.4, alpha * 0.87, color)
    }
    if (Math.sin(a * 1.57) > 0.22 || (steps === 3 && i === 1)) {
      const kink = (offset < 0 ? -0.43 : 0.43) / steps
      path.push(px + (dx * 0.27) / steps + dy * kink, py + (dy * 0.27) / steps - dx * kink)
      widths.push(0.9)
    }
  }
  path.push(x + dx, y + dy)
  widths.push(0.07)
  // Offset both edges along the same normal so even tight bends come to a clean point.
  for (const [weight, hue] of [
    [0.82, 0x382e7d],
    [0.61, color],
    [0.29, 0xffffff],
  ]) {
    const edge: number[] = []
    for (const side of [1, -1]) {
      for (let j = 0; j < widths.length; j++) {
        const i = side === 1 ? j : widths.length - 1 - j
        const d = (side * widths[i] * width * weight) / length
        edge.push(path[2 * i] - dy * d, path[2 * i + 1] + dx * d)
      }
    }
    g.poly(edge).fill({ color: hue, alpha })
  }
}

export function shockwave(g: Graphics, x: number, y: number, r: number, squash: number, color: number, alpha: number) {
  if (r < 1 || alpha <= 0) return
  const h = r * squash
  const w = Math.min(7, r * 0.1) * Math.sqrt(alpha)
  g.ellipse(x, y, r, h)
    .stroke({ color: 0x271939, width: w * 1.48, alpha: alpha * 0.58 })
    .ellipse(x, y, r, h)
    .stroke({ color, width: w, alpha })
  for (const sign of [-1, 1]) {
    const u = r * sign,
      v = h * sign
    g.moveTo(x - u, y)
      .bezierCurveTo(x - u, y - v * 0.63, x - u * 0.42, y - v * 1.08, x + u * 0.25, y - v * 0.97)
      .bezierCurveTo(x - u * 0.38, y - v - w * sign, x - u, y - v * 0.69 - w * sign, x - u, y)
      .fill({ color: 0xfffee8, alpha })
  }
}

export function bubble(g: Graphics, x: number, y: number, r: number, color: number, alpha: number) {
  if (r < 0.5) return
  g.circle(x, y, r)
    .fill({ color, alpha })
    .stroke({ color: 0x312248, width: r * 0.16, alpha })
    .moveTo(x - r * 0.88, y)
    .quadraticCurveTo(x, y + r * 1.1, x + r * 0.92, y - r * 0.14)
    .arc(x, y, r * 0.92, -0.15, Math.PI)
    .fill({ color: 0x332465, alpha: alpha * 0.35 })
    .ellipse(x - r * 0.28, y - r * 0.46, r * 0.35, r * 0.23)
    .fill({ color: 0xffffff, alpha })
    .circle(x - r * 0.65, y, r * 0.12)
    .fill({ color: 0xffffff, alpha })
}

// A scalloped edge keeps dust and mist distinct from bubbles at battle scale.
export function puff(g: Graphics, x: number, y: number, r: number, color: number, alpha: number) {
  if (r < 0.5) return
  g.moveTo(x - r * 0.6, y + r * 0.48)
    .bezierCurveTo(x - r * 1.23, y + r * 0.45, x - r * 1.1, y - r * 0.41, x - r * 0.57, y - r * 0.36)
    .bezierCurveTo(x - r * 0.42, y - r * 1.09, x + r * 0.39, y - r * 0.96, x + r * 0.47, y - r * 0.42)
    .bezierCurveTo(x + r * 1.15, y - r * 0.59, x + r * 1.19, y + r * 0.54, x + r * 0.55, y + r * 0.47)
    .quadraticCurveTo(x, y + r * 0.8, x - r * 0.6, y + r * 0.48)
    .fill({ color, alpha })
    .stroke({ color: 0x302041, width: r * 0.085, alpha: alpha * 0.68, join: 'round' })
    .moveTo(x - r * 0.79, y)
    .quadraticCurveTo(x - r * 0.71, y - r * 0.32, x - r * 0.44, y - r * 0.21)
    .quadraticCurveTo(x - r * 0.24, y - r * 1.01, x + r * 0.28, y - r * 0.52)
    .quadraticCurveTo(x - r * 0.15, y - r * 0.57, x - r * 0.28, y - r * 0.07)
    .quadraticCurveTo(x - r * 0.6, y - r * 0.16, x - r * 0.79, y)
    .fill({ color: 0xfffbed, alpha: alpha * 0.65 })
}
