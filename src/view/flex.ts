import { Texture } from 'pixi.js'
import type { Mobile } from '../game/riders'

// Local frame coordinates. Each ramp goes from a fixed attachment to a free tip.
function ramp(value: number, root: number, tip: number) {
  const t = Math.min(1, Math.max(0, (value - root) / (tip - root)))
  return t * t * (3 - 2 * t)
}

type Bend = (x: number, y: number) => number
const bends: Partial<Record<Mobile, Bend>> = {
  Bastion: (x, y) => 7 * ramp(x, 118, 38) * ramp(y, 125, 94),
  Tinker: (x, y) => 6 * ramp(y, 96, 30) * ramp(x, 235, 262),
  Quarry: (x, y) => 5 * ramp(x, 90, 16) * ramp(y, 105, 184),
  Beacon: x => 6 * ramp(x, 115, 41),
  Squall: (x, y) => 7 * ramp(x, 98, 22) * ramp(y, 160, 100),
  Rune: (x, y) => 8 * ramp(x, 148, 24) * ramp(y, 213, 162),
  Helio: (x, y) => 4 * ramp(x, 193, 237) * ramp(y, 104, 30),
  Sirocco: (x, y) =>
    11 * Math.min(1, Math.max(0, (225 - x) / 145)) ** 1.55 * ramp(y, 174, 209) -
    4 * ramp(x, 134, 35) * ramp(y, 172, 139),
  Pip: (x, y) => 7 * ramp(x, 133, 83) * ramp(y, 192, 78),
  Rill: (x, y) =>
    8 * ramp(x, 154, 53) * ramp(y, 154, 96) - 5 * ramp(x, 218, 136) * ramp(x, 94, 129) * ramp(y, 185, 224),
  Tumbler: (x, y) => 7 * ramp(y, 68, 28) * ramp(x, 144, 163),
  Floe: (x, y) => 4 * ramp(x, 117, 44) * ramp(y, 214, 180),
  Flare: (x, y) => 10 * ramp(x, 181, 48) * ramp(y, 174, 115) - 5 * ramp(x, 171, 51) * ramp(y, 166, 204),
  Sabre: (x, y) => 6 * ramp(x, 106, 40) * ramp(y, 176, 146),
}

function pixels(texture: Texture) {
  const { x, y, width, height } = texture.frame
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(texture.source.resource, x, y, width, height, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height).data
}

// Both poses share the same displacement field, even when wheels or legs move independently.
export function flexMap(mobile: Mobile, whole: Texture, body: Texture) {
  const bend = bends[mobile]
  if (!bend) return
  const { width, height } = whole.frame
  const horizontal = mobile === 'Tinker' || mobile === 'Tumbler' || mobile === 'Pip' || mobile === 'Helio'
  const step = horizontal ? 4 : width * 4
  const offsets = []
  const weights = []
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const weight = bend(col, row)
      if (!weight) continue
      const margin = horizontal ? Math.min(col, width - col - 1) : Math.min(row, height - row - 1)
      if (margin < 2) continue
      offsets.push((row * width + col) * 4)
      weights.push(Math.sign(weight) * Math.min(Math.abs(weight), margin - 1))
    }
  }
  const source = pixels(whole)
  return {
    whole: source,
    body: body === whole ? source : pixels(body),
    step,
    offsets: new Uint32Array(offsets),
    weights: new Float32Array(weights),
  }
}

type FlexMap = NonNullable<ReturnType<typeof flexMap>>

// Keep the output private to each rider. Two players can use the same mobile at different phases.
export class FlexFrame {
  private readonly canvas = document.createElement('canvas')
  private readonly ctx = this.canvas.getContext('2d')!
  private readonly pixels: ImageData
  private readonly texture: Texture
  private source?: Uint8ClampedArray

  constructor(width: number, height: number) {
    this.canvas.width = width
    this.canvas.height = height
    this.pixels = this.ctx.createImageData(width, height)
    this.texture = Texture.from(this.canvas)
    this.texture.source.autoGenerateMipmaps = true
  }

  draw(map: FlexMap, moving: boolean, phase: number) {
    const { offsets, weights, step } = map
    const source = moving ? map.body : map.whole
    const dst = this.pixels.data
    if (this.source !== source) {
      dst.set(source)
      this.source = source
    }
    // Inverse sample along one axis, weighting colors by alpha to keep outlines clean.
    for (let i = 0; i < offsets.length; i++) {
      const j = offsets[i]
      const shift = weights[i] * phase
      const whole = Math.floor(shift)
      const f = shift - whole
      const a = j + whole * step
      const b = a + step
      const left = source[a + 3] * (1 - f)
      const right = source[b + 3] * f
      const alpha = left + right
      dst[j + 3] = alpha
      if (!alpha) continue
      for (let c = 0; c < 3; c++) dst[j + c] = (source[a + c] * left + source[b + c] * right) / alpha
    }
    this.ctx.putImageData(this.pixels, 0, 0)
    this.texture.source.update()
    return this.texture
  }
}
