import type { Graphics } from 'pixi.js'

export const tau = 2 * Math.PI

export function glint(g: Graphics, x: number, y: number, size: number, color: number, angle = 0, alpha = 1) {
  if (size < 0.3) return
  g.star(x, y, 4, size, size * 0.32, angle)
    .fill({ color, alpha })
    .star(x, y, 4, size * 0.75, size * 0.14, angle)
    .fill({ color: 0xffffff, alpha })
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
  const w = h * 0.29
  g.moveTo(x, y)
    .bezierCurveTo(x - w * 2, y - w, x + w, y - h * 0.61, x + bend, y - h)
    .bezierCurveTo(x + bend + w, y - h * 0.57, x + w * 1.7, y - w, x, y)
    .fill({ color, alpha })
    .moveTo(x, y - 2)
    .quadraticCurveTo(x - w * 0.65, y - w, x + bend * 0.5, y - h * 0.65)
    .quadraticCurveTo(x + w, y - w, x, y - 2)
    .fill({ color: core, alpha })
}

// Two passes along the same path keep the hot filament inside the colored corona.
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
  const length = Math.max(1, Math.hypot(dx, dy))
  const steps = Math.max(5, Math.ceil(length / 15))
  for (const core of [false, true]) {
    g.moveTo(x, y)
    for (let i = 1; i < steps; i++) {
      const offset = (Math.sin(i * 46 + seed) * Math.min(14, length * 0.13)) / length
      g.lineTo(x + (dx * i) / steps - dy * offset, y + (dy * i) / steps + dx * offset)
    }
    g.lineTo(x + dx, y + dy).stroke({
      width: core ? width * 0.36 : width,
      color: core ? 0xffffff : color,
      alpha,
      cap: 'round',
      join: 'round',
    })
  }
}
