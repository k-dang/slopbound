import { Container, Graphics, Sprite } from 'pixi.js'
import { effects, type EffectLayers } from '../game/riders'
import type { Art } from './atlas'
import { arc, flame, glint, tau } from './effects'

const motion = matchMedia('(prefers-reduced-motion: reduce)')
export const cosmeticTime = (time: number) => (motion.matches ? 0.75 : time)

const glowColors = [
  0, 0xffad1f, 0x9944ff, 0xff1740, 0xff872d, 0x39ee87, 0x18cfff, 0xff4411, 0x3afff0, 0x70c3ff, 0xede4ff, 0x682bd1,
]

function aura(g: Graphics, index: number, t: number) {
  const name = effects.aura[index]
  const color = glowColors[index]
  const r = 176 + 6 * Math.sin(t * 3)
  if (name === 'Spectral fire' || name === 'Hellfire') {
    const spectral = name === 'Spectral fire'
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * tau
      const h = 99 + 43 * Math.sin(i * 8 + 4 * t) + 17 * Math.sin(i + t * 8)
      const x = Math.cos(a) * r
      const y = 51 + Math.sin(a) * 124
      if (spectral) {
        const u = (i * 0.618 + 0.8 * t) % 1
        g.circle(x + 19 * Math.cos(4 * u), y - h * u - 40, 14 * (1 - u)).fill({ color: 0xac8eff, alpha: 1 - u })
      }
      flame(g, x, y, h, 32 * Math.cos(i + t * 3) + x * 0.08, color, spectral ? 0x78ffe6 : 0xffdd42, 0.82)
    }
  } else if (name === 'Arc current') {
    for (let i = 0; i < 10; i++) {
      const a = t * 0.45 + (i * tau) / 10
      const x = r * Math.cos(a),
        y = r * Math.sin(a)
      arc(g, x, y, r * Math.cos(a + tau / 10) - x, r * Math.sin(a + tau / 10) - y, i + Math.floor(t * 14), 8)
      if (i % 3 === 0) arc(g, x, y, 0.23 * x, 0.23 * y, i + Math.floor(t * 20), 4)
    }
  } else if (name === 'Jade mist' || name === 'Shadow mist') {
    const jade = name === 'Jade mist'
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4 + 0.34 * t
      const u = (i * 0.29 + t * 0.38) % 1
      const x = Math.cos(a) * (r + 35 * u)
      const y = Math.sin(a) * r + 36 - u * 72
      const k = Math.sin(u * Math.PI)
      g.circle(x, y, 62 * k)
        .fill({ color: jade ? 0x0cae76 : 0x21104d, alpha: 0.34 * k })
        .circle(x, y - 5, 51 * k)
        .fill({ color, alpha: 0.32 * k })
        .circle(x, y - 16, 37 * k)
        .fill({ color, alpha: 0.42 * k })
      glint(g, x, y - 32, k * 19, jade ? 0xceff75 : 0xdf99ff, t)
    }
  } else if (name === 'Tailwind') {
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.42 + i / 3) % 1
      const y = 215 - u * 430
      const size = 160 + Math.cos(t * 3 + i) * 39
      const k = Math.sin(u * Math.PI)
      for (const core of [false, true]) {
        const h = core ? 3 : 13
        g.moveTo(-size, y + 20)
          .bezierCurveTo(-size - 120, y - 74, size + 92, y - 106, size, y - 24)
          .bezierCurveTo(size - 46, y + 31, -size + 26, y + 67, -size + 36, y + 42)
          .stroke({ width: h, color: core ? 0xffffff : color, alpha: k * 0.94, cap: 'round' })
      }
      glint(g, size, y - 24, 22 * k, 0xeaffff, t)
    }
  } else if (name === 'Crimson arc') {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + t * 1.6
      const radius = r - i * 6
      for (const core of [false, true]) {
        const w = core ? 6 : 27
        const start = a - 1.4
        const end = a + (core ? -0.1 : 0)
        const x = Math.cos(end),
          y = Math.sin(end)
        g.moveTo(radius * Math.cos(start), radius * Math.sin(start))
          .arc(0, 0, radius, start, end)
          .quadraticCurveTo((radius + w) * x - w * y, (radius + w) * y + w * x, (radius + w) * x, (radius + w) * y)
          .arc(0, 0, radius + w, end, start + 0.35, true)
          .fill({ color: core ? 0xffffff : color, alpha: core ? 0.94 : 0.72 })
      }
    }
  } else if (name === 'Sun disc') {
    g.circle(0, 0, r)
      .stroke({ color, width: 17 })
      .circle(0, 0, r - 6)
      .stroke({ color: 0xfff7ac, width: 3 })
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24 + t * 0.25
      g.moveTo(r * Math.cos(a), r * Math.sin(a))
        .lineTo((r + 21) * Math.cos(a), (r + 21) * Math.sin(a))
        .stroke({ color: i % 2 ? 0xffd255 : 0x49ffef, width: 9 })
    }
  } else {
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16 + t * 0.22
      const x = Math.cos(a),
        y = Math.sin(a)
      const length = r + (i % 2 ? 9 : 43) + 9 * Math.sin(i + t * 3)
      if (name === 'Starlight') glint(g, x * r, y * r, length - 155, 0xba9cff, t * 0.3)
      else {
        const depth = name === 'Ice prism' ? 125 : 37
        g.poly([
          depth * x,
          depth * y,
          144 * x - 23 * y,
          144 * y + 23 * x,
          length * x,
          length * y,
          144 * x + 23 * y,
          144 * y - 23 * x,
        ])
          .fill({ color, alpha: name === 'Ice prism' ? 0.84 : 0.56 })
          .poly([depth * x, depth * y, 144 * x + 22 * y, 144 * y - 22 * x, length * x, length * y])
          .fill({ color: 0xfffdf2, alpha: name === 'Ice prism' ? 0.82 : 0.54 })
      }
    }
  }
}

export function particle(
  g: Graphics,
  type: (typeof effects.atmosphere)[number],
  x: number,
  y: number,
  r: number,
  a: number,
) {
  if (r < 0.5) return
  const dx = Math.cos(a) * r,
    dy = Math.sin(a) * r
  switch (type) {
    case 'Cherry petals': {
      const left = x - dx * 0.84,
        top = y - dy * 0.84
      g.moveTo(left, top)
        .quadraticCurveTo(x + dy * 1.45, y - dx * 1.45, x + dx + dy * 0.26, y + dy - dx * 0.26)
        .lineTo(x + dx * 0.68, y + dy * 0.68)
        .lineTo(x + dx - dy * 0.26, y + dy + dx * 0.26)
        .quadraticCurveTo(x - dy * 1.45, y + dx * 1.45, left, top)
        .fill(0xff81b5)
        .stroke({ color: 0xffedf8, width: r * 0.12, join: 'round' })
      break
    }
    case 'Bamboo leaves':
    case 'Feathers': {
      const leaf = type === 'Bamboo leaves'
      const color = leaf ? 0x9df349 : 0x6affeb
      const w = (leaf ? 0.63 : 1.1) * (0.7 + 0.3 * Math.cos(a * 2))
      g.moveTo(x - dx, y - dy)
        .quadraticCurveTo(x + dy * w, y - dx * w, x + dx, y + dy)
        .quadraticCurveTo(x - dy * w, y + dx * w, x - dx, y - dy)
        .fill(color)
        .stroke({ color: leaf ? 0x289444 : 0xffffff, width: r * 0.12 })
        .moveTo(x - dx, y - dy)
        .lineTo(x + dx * 0.5, y + dy * 0.5)
        .stroke({ color: 0xffffff, width: r * 0.14 })
      if (type === 'Feathers')
        for (const j of [-0.45, 0, 0.45])
          g.moveTo(x + dx * j, y + dy * j)
            .lineTo(x + dx * j - dy * 0.36, y + dy * j + dx * 0.36)
            .stroke({ width: r * 0.12, color: 0x0776a6 })
      break
    }
    case 'Lost souls':
      g.circle(x, y, r)
        .fill(0x91ffe4)
        .poly([x - r, y, x + r, y, x + dx, y + 1.8 * r])
        .fill(0x91ffe4)
        .circle(x - r * 0.31, y, r * 0.17)
        .circle(x + r * 0.31, y, r * 0.17)
        .fill(0x35195d)
      break
    case 'Hieroglyphs':
      g.ellipse(x, y - r * 0.6, r * 0.46, r * 0.59)
        .moveTo(x, y)
        .lineTo(x, y + r * 1.3)
        .moveTo(x - r * 0.8, y)
        .lineTo(x + r * 0.8, y)
        .stroke({ width: r * 0.31, color: 0xffdd56, cap: 'round' })
      break
    case 'Snowfall':
      for (let i = 0; i < 3; i++) {
        const u = r * Math.cos(a + (i * Math.PI) / 3),
          v = r * Math.sin(a + (i * Math.PI) / 3)
        g.moveTo(x - u, y - v).lineTo(x + u, y + v)
      }
      g.stroke({ width: r * 0.25, color: 0xe0ffff, cap: 'round' })
        .circle(x, y, 0.3 * r)
        .fill(0xffffff)
      break
    case 'Data stream':
      g.rect(x - r * 0.52, y - r * 0.52, r, r)
        .stroke({ color: 0x7afaff, width: 0.28 * r })
        .moveTo(x, y + r)
        .lineTo(x, y + 3 * r)
        .stroke({ color: 0x40caff, width: 0.23 * r, alpha: 0.74 })
      break
    case 'Hearts':
      g.moveTo(x, y + r)
        .bezierCurveTo(x - r * 2, y - r * 0.3, x - r * 0.65, y - r * 1.5, x, y - r * 0.45)
        .bezierCurveTo(x + r * 0.65, y - r * 1.5, x + r * 2, y - r * 0.3, x, y + r)
        .fill(0xff488b)
        .stroke({ color: 0xffdee9, width: 1.5 })
      break
    case 'Fireflies':
    case 'Embers':
      g.circle(x, y, r * 1.4)
        .fill({ color: type === 'Embers' ? 0xff5312 : 0xc1ff0a, alpha: 0.31 })
        .circle(x, y, r * 0.62)
        .fill(type === 'Embers' ? 0xff9f19 : 0xf4ff86)
        .circle(x, y, r * 0.3)
        .fill(0xffffe9)
      break
    case 'Diamonds':
      g.poly([x - r * 0.83, y - r * 0.2, x, y - r, x + r * 0.83, y - r * 0.2, x, y + r])
        .fill(0x8ae6ff)
        .stroke({ width: r * 0.13, color: 0xffffff })
        .poly([x - r * 0.4, y - r * 0.2, x, y - r, x + r * 0.4, y - r * 0.2, x, y + r])
        .fill(0xe3faff)
      glint(g, x + r * 0.6, y - r * 0.28, 0.8 * r, 0xefadff, a)
      break
    case 'Orbiting stars':
      g.star(x, y, 5, r, r * 0.55, a)
        .fill(0xffd330)
        .stroke({ color: 0xfffee3, width: r * 0.15 })
      break
    default:
      glint(g, x, y, r * 1.3, 0xffb019, a)
  }
}

function atmosphere(g: Graphics, index: number, t: number, count: number) {
  const type = effects.atmosphere[index]
  const falls = ['Cherry petals', 'Bamboo leaves', 'Feathers', 'Snowfall', 'Diamonds'].includes(type)
  for (let i = 0; i < count; i++) {
    const u = (t * (0.27 + (i % 4) * 0.043) + i * 0.618) % 1
    const a = i * 2.4 + t * (i % 2 ? 1 : -1)
    const r = Math.sin(u * Math.PI) ** 0.45 * (10 + (i % 3) * 2)
    const orbit = type === 'Orbiting stars'
    const x = orbit
      ? 196 * Math.cos(t + (i * tau) / count)
      : (i % 2 ? -1 : 1) * (117 + ((i * 37) % 93)) + Math.sin(a * 2) * 25
    const y = orbit ? 176 * Math.sin(t + (i * tau) / count) : (falls ? u : 1 - u) * 403 - 207
    particle(g, type, x, y, r, a)
  }
}

// At inventory scale, show the shape of each particle instead of a rider-sized field of dots.
function swatch(g: Graphics, index: number) {
  const type = effects.atmosphere[index]
  if (type === 'Data stream') {
    for (let i = -2; i <= 2; i++) particle(g, type, 77 * i, -110 + (i % 2) * 47, 58, 0)
    return
  }
  particle(g, type, 0, type === 'Lost souls' ? -30 : 0, 86, -0.48)
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7 + 0.3
    particle(g, type, 164 * Math.cos(a), 152 * Math.sin(a), 24 + (i % 3) * 8, a)
  }
}

function ground(g: Graphics, index: number, t: number) {
  const color = index === 1 ? 0xcd83ff : 0xffcb47
  if (index !== 3) for (const r of [147, 191]) g.ellipse(0, 0, r, r * 0.19).stroke({ width: 6, color, alpha: 0.77 })
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16 + t * 0.69
    const x = Math.cos(a) * 170,
      y = Math.sin(a) * 32
    if (index === 3) flame(g, x, y, 37 + 20 * Math.sin(i * 15 + t * 5), 12 * Math.sin(a), 0xff5e0a, 0xffda31, 0.85)
    else if (index === 2) particle(g, 'Hieroglyphs', x, y, 9, a)
    else
      g.moveTo(x, y)
        .lineTo(170 * Math.cos(a + (tau * 5) / 16), 32 * Math.sin(a + (tau * 5) / 16))
        .stroke({ color: 0xffeaff, width: 3, alpha: 0.8 })
  }
}

export class Cosmetics {
  readonly floor = new Graphics()
  readonly behind = new Container()
  readonly front = new Container()
  private readonly halo = this.behind.addChild(new Sprite())
  private readonly rays = this.behind.addChild(new Graphics())
  private readonly motes = this.front.addChild(new Graphics())
  private readonly buddy = this.front.addChild(new Sprite())
  private readonly art: Art

  constructor(art: Art) {
    this.art = art
    this.halo.texture = art.shots.glow
    this.halo.anchor.set(0.5)
    this.buddy.anchor.set(0.5)
  }

  draw(look: EffectLayers, t: number, mode: 'battle' | 'portrait' | 'tile') {
    const { aura: light, atmosphere: dust, ground: base, companion } = look
    const battle = mode === 'battle'
    this.floor.alpha = this.behind.alpha = battle ? 0.53 : 1
    this.front.alpha = battle ? 0.78 : 1
    this.halo.visible = !!light
    this.rays.clear()
    this.floor.clear()
    this.motes.clear()
    if (light) {
      this.halo.tint = glowColors[light]
      this.halo.setSize(545 + Math.sin(t * 3) * 30)
      aura(this.rays, light, t)
    }
    if (base) ground(this.floor, base, t)
    if (dust) {
      if (mode === 'tile') swatch(this.motes, dust)
      else atmosphere(this.motes, dust, t, battle ? 6 : 14)
    }
    this.buddy.visible = !!companion
    if (companion) {
      const sprite = this.buddy
      sprite.texture = this.art.friends[companion - 1]
      const orbit = companion === 3
      const size = battle ? 70 : 94
      sprite.scale.set(size / Math.max(sprite.texture.width, sprite.texture.height))
      sprite.position.set(
        orbit ? 204 * Math.cos(t * 1.8) : 187 + 12 * Math.sin(t * 2),
        orbit ? 172 * Math.sin(t * 1.8) : -103 + 18 * Math.sin(t * 3),
      )
      sprite.rotation = Math.sin(t * 3 + 1) * 0.13
      if (orbit)
        for (let i = 1; i <= 5; i++)
          glint(
            this.motes,
            204 * Math.cos(t * 1.8 - i * 0.08),
            172 * Math.sin(t * 1.8 - i * 0.08),
            12 - i * 2,
            0xffcc31,
          )
    }
  }
}
