import { Container, Graphics, Sprite } from 'pixi.js'
import { effects, type EffectLayers } from '../game/riders'
import type { Art } from './atlas'
import { arc, bubble, flame, glint, puff, shockwave, tau } from './effects'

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
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * tau
      const h = 99 + 43 * Math.sin(i * 8 + 4 * t) + 17 * Math.sin(i + t * 8)
      const x = Math.cos(a) * r
      const y = 51 + Math.sin(a) * 124
      if (spectral) {
        const u = (i * 0.618 + 0.8 * t) % 1
        glint(g, x + 19 * Math.cos(4 * u), y - h * u - 40, 17 * (1 - u), 0x7cffe5, a, 1 - u)
      }
      flame(g, x, y, h, h * 0.24 * Math.cos(i + t * 3) + x * 0.04, color, spectral ? 0x78ffe6 : 0xffdd42, 0.82)
    }
  } else if (name === 'Arc current') {
    for (let i = 0; i < 10; i++) {
      const a = t * 0.45 + (i * tau) / 10
      const x = r * Math.cos(a),
        y = r * Math.sin(a)
      arc(g, x, y, r * Math.cos(a + tau / 10) - x, r * Math.sin(a + tau / 10) - y, i + Math.floor(t * 14), 8)
      if (i % 3 === 0) {
        arc(g, x, y, 0.23 * x, 0.23 * y, i + Math.floor(t * 14), 5)
        glint(g, x, y, 25 + 6 * Math.sin(t * 6 + i), 0xffe456, a)
      }
    }
  } else if (name === 'Jade mist' || name === 'Shadow mist') {
    const jade = name === 'Jade mist'
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4 + 0.34 * t
      const u = (i * 0.29 + t * 0.38) % 1
      const x = Math.cos(a) * (r + 18 * u)
      const y = Math.sin(a) * r + 36 - u * 72
      const k = Math.sin(u * Math.PI)
      puff(g, x, y, 66 * k, jade ? 0x2ad48c : 0x552187, 0.73 * k)
      glint(g, x, y - 32, k * 19, jade ? 0xceff75 : 0xdf99ff, t)
    }
  } else if (name === 'Tailwind') {
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.42 + i / 3) % 1
      const y = 191 - u * 364
      const size = 160 + Math.cos(t * 3 + i) * 39
      const k = Math.sin(u * Math.PI)
      for (const [h, tint] of [
        [19, 0x21657a],
        [13, color],
        [5, 0xffffff],
      ]) {
        g.moveTo(-size, y + 20)
          .bezierCurveTo(-size - 120, y - 74, size + 92, y - 106, size, y - 24)
          .bezierCurveTo(size - 46, y + 31, -size + 26, y + 67, -size + 36, y + 42)
          .stroke({ width: h, color: tint, alpha: k * 0.94, cap: 'round' })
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
          .fill({ color: core ? 0xffecaa : color, alpha: 0.95 })
        if (!core) g.stroke({ color: 0x591737, width: 4, join: 'round' })
      }
    }
  } else if (name === 'Sun disc') {
    g.circle(0, 0, r)
      .stroke({ color: 0x6a331a, width: 25 })
      .circle(0, 0, r)
      .stroke({ color: 0xffaa18, width: 16 })
      .circle(0, 0, r - 3)
      .stroke({ color: 0xfff894, width: 6 })
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16 + t * 0.25
      const u = Math.cos(a),
        v = Math.sin(a)
      const x = r * u,
        y = r * v
      if (i % 2) bubble(g, x, y, 12, 0x48eae5, 1)
      else {
        g.poly([x - 20 * v, y + 20 * u, x + 51 * u, y + 51 * v, x + 20 * v, y - 20 * u, x - 9 * u, y - 9 * v])
          .fill(0xffb72b)
          .stroke({ color: 0x773819, width: 4, join: 'round' })
        glint(g, x + u * 13, y + v * 13, 19, 0xfff187, a)
      }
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
          .fill({ color, alpha: name === 'Ice prism' ? 0.91 : 0.73 })
          .stroke({ color: name === 'Ice prism' ? 0x164586 : 0x894321, width: 4, alpha: 0.91, join: 'round' })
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
        .stroke({ color: 0x963858, width: r * 0.13, join: 'round' })
        .moveTo(left, top)
        .quadraticCurveTo(x + dy * 1.05, y - dx * 1.05, x + dx * 0.79 + dy * 0.26, y + dy * 0.79 - dx * 0.26)
        .quadraticCurveTo(x + dy * 0.52, y - dx * 0.52, left, top)
        .fill(0xffe8ee)
      break
    }
    case 'Bamboo leaves':
    case 'Feathers': {
      const leaf = type === 'Bamboo leaves'
      const color = leaf ? 0x9df349 : 0x6affeb
      const w = (leaf ? 0.89 : 1.31) * (0.83 + 0.17 * Math.cos(a * 2))
      g.moveTo(x - dx, y - dy)
        .quadraticCurveTo(x + dy * w, y - dx * w, x + dx, y + dy)
        .quadraticCurveTo(x - dy * w, y + dx * w, x - dx, y - dy)
        .fill(color)
        .stroke({ color: leaf ? 0x2b551d : 0x126380, width: r * 0.13, join: 'round' })
        .moveTo(x - dx, y - dy)
        .quadraticCurveTo(x - dy * w, y + dx * w, x + dx, y + dy)
        .fill({ color: leaf ? 0x459643 : 0x2aa5ce, alpha: 0.89 })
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
    case 'Lost souls': {
      const tail = x + dx * 0.65
      g.moveTo(x - r, y)
        .arc(x, y, r, Math.PI, tau)
        .bezierCurveTo(x + r, y + r, tail + r * 0.26, y + r, tail + r * 0.51, y + r * 1.55)
        .quadraticCurveTo(x - r, y + r * 1.41, x - r, y)
        .fill(0x67dbd8)
        .stroke({ color: 0x302459, width: r * 0.13, join: 'round' })
        .ellipse(x - r * 0.13, y - r * 0.09, r * 0.79, r * 0.81)
        .fill(0xaefff0)
        .ellipse(x - r * 0.36, y - r * 0.61, r * 0.23, r * 0.14)
        .fill(0xffffff)
      for (const side of [-1, 1]) {
        g.ellipse(x + side * r * 0.35, y, r * 0.14, r * 0.24)
          .fill(0x35195d)
          .ellipse(x + side * r * 0.56, y + r * 0.25, r * 0.15, r * 0.08)
          .fill(0xffa5ae)
      }
      break
    }
    case 'Hieroglyphs':
      for (const [w, color] of [
        [0.47, 0x703a19],
        [0.3, 0xffbc21],
        [0.12, 0xfff4a1],
      ]) {
        g.ellipse(x, y - r * 0.6, r * 0.46, r * 0.59)
          .moveTo(x, y)
          .lineTo(x, y + r * 1.3)
          .moveTo(x - r * 0.8, y)
          .lineTo(x + r * 0.8, y)
          .stroke({ width: r * w, color, cap: 'round' })
      }
      break
    case 'Snowfall':
      for (const [w, color] of [
        [0.32, 0x3f77ae],
        [0.18, 0xedffff],
      ]) {
        for (let i = 0; i < 6; i++) {
          const u = r * Math.cos(a + (i * tau) / 6),
            v = r * Math.sin(a + (i * tau) / 6)
          g.moveTo(x, y).lineTo(x + u, y + v)
          if (r > 14)
            g.moveTo(x + 0.74 * u - 0.16 * v, y + 0.74 * v + 0.16 * u)
              .lineTo(x + 0.53 * u, y + 0.53 * v)
              .lineTo(x + 0.74 * u + 0.16 * v, y + 0.74 * v - 0.16 * u)
        }
        g.stroke({ width: r * w, color, cap: 'round', join: 'round' })
      }
      glint(g, x, y, 0.56 * r, 0x82eaff, a)
      break
    case 'Data stream':
      g.roundRect(x - r * 0.52, y - r * 0.52, r, r, r * 0.12)
        .fill(0x1952a6)
        .stroke({ color: 0x83ffff, width: 0.2 * r })
        .rect(x - r * 0.23, y - r * 0.23, r * 0.43, r * 0.43)
        .fill(0xe5ffff)
      for (let i = 0; i < 3; i++) {
        const w = r * (0.4 - 0.1 * i)
        g.rect(x - w * 0.5, y + r * (0.9 + i * 0.73), w, r * 0.49).fill({ color: 0x57f0ff, alpha: 1 - i * 0.27 })
      }
      break
    case 'Hearts':
      g.moveTo(x, y + r)
        .bezierCurveTo(x - r * 2, y - r * 0.3, x - r * 0.65, y - r * 1.5, x, y - r * 0.45)
        .bezierCurveTo(x + r * 0.65, y - r * 1.5, x + r * 2, y - r * 0.3, x, y + r)
        .fill(0xff488b)
        .stroke({ color: 0x871a40, width: r * 0.13, join: 'round' })
        .ellipse(x - r * 0.53, y - r * 0.36, r * 0.23, r * 0.15)
        .fill(0xfff1ec)
        .moveTo(x + r * 0.92, y - r * 0.08)
        .quadraticCurveTo(x + r * 0.37, y + r * 0.62, x, y + r * 0.83)
        .quadraticCurveTo(x + r * 0.3, y + r * 0.7, x + r * 0.92, y - r * 0.08)
        .fill(0xffbed3)
      break
    case 'Fireflies':
      for (const side of [-1, 1]) {
        g.ellipse(x + side * r * 0.65, y - r * 0.29, r * 0.44, r * (0.35 + 0.21 * Math.cos(a * 7)))
          .fill({ color: 0xe1ffff, alpha: 0.86 })
          .stroke({ color: 0x245368, width: r * 0.09 })
      }
      bubble(g, x, y + r * 0.2, r * 0.57, 0xe4ff52, 1)
      g.ellipse(x, y - r * 0.39, r * 0.4, r * 0.36).fill(0x24313c)
      glint(g, x, y + r * 0.41, r * 0.56, 0xffff77, a)
      break
    case 'Embers':
      flame(g, x, y + r * 0.81, r * 1.96, 0.56 * dx, 0xff5312, 0xffda31, 1)
      break
    case 'Diamonds':
      g.poly([x - r * 0.83, y - r * 0.2, x, y - r, x + r * 0.83, y - r * 0.2, x, y + r])
        .fill(0x8ae6ff)
        .stroke({ width: r * 0.13, color: 0x24376a, join: 'round' })
        .poly([x - r * 0.4, y - r * 0.2, x, y - r, x + r * 0.4, y - r * 0.2, x, y + r])
        .fill(0xe3faff)
      glint(g, x + r * 0.6, y - r * 0.28, 0.8 * r, 0xefadff, a)
      break
    case 'Orbiting stars':
      g.star(x, y, 5, r, r * 0.55, a)
        .fill(0xffd330)
        .stroke({ color: 0x8f3a17, width: r * 0.14, join: 'round' })
        .star(x, y, 5, r * 0.74, r * 0.27, a)
        .fill(0xffef75)
        .ellipse(x - r * 0.23, y - r * 0.24, r * 0.2, r * 0.12)
        .fill(0xffffff)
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
  particle(g, type, 0, type === 'Lost souls' ? -19 : 0, 79, -0.48)
  for (let i = 0; i < 7; i++) {
    const a = (i * tau) / 7 + 0.3
    particle(g, type, 178 * Math.cos(a), 176 * Math.sin(a), 21 + (i % 3) * 7, a)
  }
}

function ground(g: Graphics, index: number, t: number) {
  const color = index === 1 ? 0xd292ff : 0xffc63a
  if (index !== 3) {
    for (const r of [147, 191]) shockwave(g, 0, 0, r, 0.19, color, 0.9)
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16 + t * 0.69
    const x = Math.cos(a) * 170,
      y = Math.sin(a) * 32
    if (index === 3) flame(g, x, y, 37 + 20 * Math.sin(i * 15 + t * 5), 12 * Math.sin(a), 0xff5e0a, 0xffda31, 0.85)
    else if (index === 2) particle(g, 'Hieroglyphs', x, y, 12, a)
    else {
      glint(g, x, y, 11, 0xe7b1ff, a)
      g.moveTo(x, y)
        .lineTo(170 * Math.cos(a + (tau * 5) / 16), 32 * Math.sin(a + (tau * 5) / 16))
        .stroke({ color: 0xffeaff, width: 3, alpha: 0.8 })
    }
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
      this.halo.setSize(510 + Math.sin(t * 3) * 30)
      this.halo.alpha = 0.71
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
