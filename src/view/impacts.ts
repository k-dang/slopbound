import type { Graphics, Texture } from 'pixi.js'
import { DISPEL_RADIUS } from '../game/flight'
import type { Blast } from '../game/projectile'
import type { Mobile } from '../game/riders'
import { clamp } from '../game/terrain'
import type { Art } from './atlas'
import { arc, flame, tau } from './effects'
import type { Stamp } from './shots'

const fade = (t: number, duration: number) => clamp(1 - t / duration, 0, 1)

// Launch each chip once, relative to the actual cut. Scrubbing the shot reproduces its arc.
function chips(stamp: Stamp, rock: Texture, { x, y, crater, tick }: Blast, t: number) {
  const count = Math.ceil(crater / 9)
  for (let i = 0; i < count; i++) {
    const a = tick * 0.31 + i * 2.4 + x * 0.09
    const lift = 282 + 126 * Math.sin(3 * a) + crater * 0.55
    const alpha = fade(t - lift / 530 + 0.21, 0.21) * clamp(0.35 + 5 * t, 0, 1)
    if (!alpha) continue
    const dx = Math.cos(a) * (crater * 0.52 + t * (225 + crater))
    const dy = (530 * t - lift) * t + Math.sin(a) * crater * 0.15
    stamp(rock, x + dx, y + dy, (12 + (i % 4) * 4) * alpha, a + 7 * t, alpha)
  }
}

function slash(g: Graphics, x: number, y: number, r: number, angle: number, tint: number, alpha: number, width = 0.12) {
  const dx = Math.cos(angle) * r
  const dy = Math.sin(angle) * r
  for (const core of [false, true]) {
    const w = width * alpha * (core ? 0.48 : 1)
    g.moveTo(x - dx, y - dy)
      .quadraticCurveTo(x - dy * w, y + dx * w, x + dx, y + dy)
      .quadraticCurveTo(x + dy * w, y - dx * w, x - dx, y - dy)
      .fill({ color: core ? 0xffffff : tint, alpha })
  }
}

function fireball(g: Graphics, b: Blast, mobile: Mobile, t: number) {
  const { x, y, radius, weapon } = b
  const f = fade(t - 0.12, 0.34)
  if (!f) return
  const r = radius * (0.9 - 0.47 * fade(t, 0.21) ** 3)
  const tall = mobile === 'Flare' || (mobile === 'Pip' && weapon === 'super')
  const primer = b.effect === 'primer'
  const rim = primer ? 0xd01c2c : mobile === 'Flare' && weapon === 'super' ? 0xff368a : 0xff6a15
  const hot = primer ? 0xff6633 : 0xffed58
  for (let i = 0; i < 6; i++) {
    const a = (i * tau) / 6 + b.tick * 0.12
    const d = r * (0.4 + 0.11 * Math.cos(a * 3))
    const px = x + d * Math.cos(a)
    const py = y + d * Math.sin(a) - t * (tall ? 150 : 64)
    const lobe = r * (0.49 + 0.14 * Math.sin(i * 5 + b.x)) * Math.sqrt(f)
    g.circle(px, py, lobe)
      .fill({ color: rim, alpha: f })
      .circle(px, py, lobe * 0.88)
      .fill({ color: hot, alpha: f })
    if (tall && i % 2) flame(g, px, py, lobe * 2.6, 18 * Math.sin(19 * t + i), rim, 0xffeb79, f)
  }
  g.circle(x, y - 42 * t, r * 0.69 * Math.sqrt(f)).fill({ color: 0xfffcd8, alpha: f })
}

function pressureWave(stamp: Stamp, glow: Texture, b: Blast, t: number) {
  const f = Math.min(1, t / 0.26) * fade(t - 0.39, 0.54)
  if (!f) return
  const r = b.radius * (1.12 - 0.91 * fade(t, 0.83) ** 3)
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18
    const size = r * (0.88 + 0.22 * Math.cos(5 * i))
    const d = r * (1 + 0.09 * Math.sin(i * 7.5))
    const x = b.x + Math.cos(a) * d
    const y = b.y + Math.sin(a) * d - 20 * t
    stamp(glow, x, y, size * 1.3, 0, 0.88 * f, 0x4f4346)
    stamp(glow, x, y - 11, size * 0.76, 0, f * 0.84, 0xffedce)
  }
}

function crescents(g: Graphics, { x, y, radius }: Blast, t: number) {
  const f = fade(t - 0.24, 0.64)
  if (!f) return
  for (const a of [t * 7, t * 7 + Math.PI]) {
    const r = radius * (0.65 + t)
    const u = Math.cos(a) * r,
      v = Math.sin(a) * r
    g.moveTo(x + v, y - u)
      .bezierCurveTo(x + 1.32 * u + v, y + 1.32 * v - u, x + 1.32 * u - v, y + 1.32 * v + u, x - v, y + u)
      .bezierCurveTo(x + u - v, y + v + u, x + 0.62 * u + v, y + 0.62 * v - u, x + v, y - u)
      .fill({ color: 0xf5ffff, alpha: f })
      .stroke({ color: 0x719aff, width: 6, alpha: f })
  }
}

function splash(g: Graphics, stamp: Stamp, drop: Texture, b: Blast, t: number) {
  const { x, y, weapon } = b
  const f = fade(t, 0.45)
  if (!f) return
  const bubble = weapon === 'super'
  const r = b.radius * (1 - 0.52 * f ** 3) * (bubble ? 0.65 : 1)
  if (bubble) {
    g.circle(x, y, r)
      .fill({ color: 0x8068ff, alpha: f * 0.7 })
      .stroke({ color: 0xc8cdff, width: 6 * f, alpha: f })
    g.ellipse(x - 0.24 * r, y - 0.46 * r, r * 0.34, r * 0.17).fill({ color: 0xf8faff, alpha: f })
  } else {
    g.ellipse(x, y + 4, r, r * 0.23).stroke({ color: 0x8effff, width: 7 * f, alpha: f })
  }
  const count = weapon === 'signature' ? 4 : 2
  for (let i = -count; i <= count; i++) {
    const dx = i * r * 0.27
    const dy = r * (1.1 + Math.cos(4 * i + b.x) * 0.34 - Math.abs(i) * 0.13)
    const w = r * f * 0.27
    const tx = x + dx,
      ty = y - dy + 280 * t ** 2
    if (!bubble) {
      g.moveTo(x - w, y)
        .quadraticCurveTo(x + dx * 0.38 - w, ty, tx, ty)
        .quadraticCurveTo(x + dx * 0.5 + w, ty, x + w, y)
        .fill({ color: i % 2 ? 0xeaffff : 0x60e8ff, alpha: f })
        .stroke({ color: 0xffffff, alpha: f, width: 3 })
    }
    stamp(drop, tx + 95 * i * t, ty - 48 * t, f * 32, i * 0.28, f, bubble ? 0xd4b5ff : 0xffffff)
    if (weapon === 'signature') g.circle(tx + i * t * 65, ty - 68 * t, 7 * f).fill({ color: 0xffffff, alpha: f })
  }
}

function shatter(g: Graphics, b: Blast, t: number) {
  const f = fade(t, 0.56)
  if (!f) return
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    const r = b.radius * (0.35 + t * (1.4 + 0.63 * Math.sin(i)))
    const x = b.x + r * Math.cos(a),
      y = b.y + 0.79 * r * Math.sin(a) + (445 * t - 170) * t
    const u = 24 * f * Math.cos(a + 4 * t),
      v = 24 * f * Math.sin(a + 4 * t)
    g.poly([x + u, y + v, x - v * 0.5, y + u * 0.5, x - u, y - v, x + v * 0.5, y - u * 0.5])
      .fill({ color: 0x47d7ff, alpha: f })
      .stroke({ color: 0xedffff, width: 3, alpha: f })
    g.poly([x + u, y + v, x - v * 0.5, y + u * 0.5, x - u, y - v]).fill({ color: 0xeaffff, alpha: f })
  }
}

function field(g: Graphics, stamp: Stamp, glow: Texture, b: Blast, t: number) {
  const { x, y, effect } = b
  const pull = effect === 'pull'
  const push = effect === 'push'
  const frost = effect === 'frost'
  const storm = effect === 'field'
  const f = fade(t - (pull ? 0.12 : 0.46), 0.34)
  if (!f) return
  const reach = effect === 'dispel' ? DISPEL_RADIUS : b.radius
  const r = reach * (pull ? fade(t, 0.5) : 1 - 0.57 * fade(t, 0.35) ** 3)
  const color = push ? 0x92ff79 : storm ? 0x9cbcff : frost ? 0xe0ffff : 0x62ebff
  const count = storm ? 10 : frost ? 12 : push ? 9 : pull ? 6 : 8
  const phase = Math.floor(t * 22)
  stamp(glow, x, y, r * 2.58, 0, 0.83 * f, storm || push ? 0x444bff : color)
  if (push) {
    g.star(x, y, count, r * 0.94, r * 0.47, t).stroke({ color, width: 9, alpha: f })
    g.star(x, y, count, r * 0.73, r * 0.43, t + Math.PI / count).stroke({ color: 0xc1ffb4, width: 5, alpha: f })
  } else {
    g.circle(x, y, r)
      .fill({ color: frost ? 0xbaffff : 0x1343c8, alpha: (storm ? 0.5 : 0.2) * f })
      .stroke({ color, width: 6, alpha: f })
    g.circle(x, y, r * (storm || frost ? 0.8 : 0.6)).stroke({ color, width: 4, alpha: f })
  }
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count + (pull ? -4 * t : t) - Math.PI / 2
    const u = r * Math.cos(a),
      v = r * Math.sin(a)
    if (storm) {
      const seed = i * 13 + phase
      const d = 0.71 + 0.23 * Math.sin(seed)
      arc(g, x, y, u * d, v * d, seed, 13, f, color)
      arc(g, x + u * 0.42, y + v * 0.42, u * 0.25 - v * 0.31, v * 0.25 + u * 0.31, seed + 1, 8, f, color)
      for (let j = -1; j <= 1; j++) {
        const q = a + j * 0.21
        const dx = Math.cos(q) * r,
          dy = Math.sin(q) * r
        g.moveTo(x + 0.84 * dx, y + 0.84 * dy)
          .lineTo(x + dx, y + dy)
          .stroke({ color, width: 5, alpha: f })
      }
    } else if (push || pull) {
      const d = pull ? -0.11 : 0.11
      const h = push ? 0.91 : 1
      g.moveTo(x + u * h - v * d, y + v * h + u * d)
        .lineTo(x + u * (h + d), y + v * (h + d))
        .lineTo(x + u * h + v * d, y + v * h - u * d)
        .stroke({ color, width: 7, alpha: f, join: 'round' })
      arc(g, x, y, u * 0.61, v * 0.61, i * 7 + phase, 8, f, 0x9db7ff)
    } else if (frost) {
      g.moveTo(x + 0.46 * u, y + 0.46 * v)
        .lineTo(x + u, y + v)
        .stroke({ color, width: 5, alpha: f })
      for (const k of [-1, 1]) {
        g.moveTo(x + 0.65 * u, y + 0.65 * v)
          .lineTo(x + 0.84 * u - k * v * 0.17, y + 0.84 * v + k * u * 0.17)
          .stroke({ color, width: 5, alpha: f })
      }
    } else {
      stamp(glow, x + 0.77 * u, y + 0.77 * v, r * 0.47, 0, f, 0x32cfff)
      g.poly([
        x + u,
        y + v,
        x + 0.61 * u - 0.11 * v,
        y + 0.61 * v + 0.11 * u,
        x + 0.24 * u,
        y + 0.24 * v,
        x + 0.61 * u + 0.11 * v,
        y + 0.61 * v - 0.11 * u,
      ])
        .fill({ color, alpha: 0.77 * f })
        .stroke({ color: 0xc1fcff, width: 3, alpha: f })
      g.moveTo(x, y)
        .lineTo(x + u * 1.09, y + v * 1.09)
        .stroke({ color: 0xffffff, width: 4, alpha: f })
    }
  }
  stamp(glow, x, y, r * 1.5, 0, f, 0xe0ffff)
  stamp(glow, x, y, r * (1 + 0.18 * Math.sin(phase)), 0, f)
  g.circle(x, y, r * 0.26).fill({ color: 0xfbffff, alpha: 0.54 * f })
}

export function drawImpact(
  g: Graphics,
  effects: Graphics,
  stamp: Stamp,
  art: Art,
  b: Blast,
  mobile: Mobile,
  t: number,
  rock: Texture,
) {
  const { x, y, radius, effect, weapon } = b
  const { glow } = art.shots
  const burst = weapon === 'super' && effect !== 'mine'
  if (effect === 'drain') {
    const f = fade(t, 0.17)
    if (f) {
      stamp(glow, x, y, 84, 0, f, 0x9c78ff)
      effects.circle(x, y, 14 + f * 28).stroke({ color: 0x9dffda, width: 5 * f, alpha: f })
    }
    return
  }
  // A ray through a hole still has a visible line but no detonation.
  if (b.from && !b.crater) return
  if (b.crater) chips(stamp, rock, b, t)
  if (
    effect === 'field' ||
    effect === 'dispel' ||
    effect === 'pull' ||
    effect === 'push' ||
    (effect === 'frost' && burst)
  ) {
    return field(effects, stamp, glow, b, t)
  }
  const f = fade(t - 0.05, 0.29)
  const angle = b.tick * 1.3 + x * 0.11
  let tint = effect === 'primer' ? 0xff4028 : 0xffcc15
  if (effect === 'lightning' || effect === 'laser') {
    tint = 0x82baff
    if (effect === 'laser') {
      if (b.weather || (mobile === 'Beacon' && burst)) tint = 0x93ff8a
      else if (mobile === 'Helio') tint = 0xff8ee6
    }
    const a = effect === 'lightning' && b.from ? Math.atan2(y - b.from.y, x - b.from.x) : angle
    if (f) slash(g, x, y, radius * 1.36, a, tint, f)
  } else if (mobile === 'Sabre') {
    if (f) {
      stamp(glow, x, y, radius * 1.26, 0, f, 0x98abff)
      slash(effects, x, y, radius * (2 - 0.58 * f), angle, 0x7478ff, f, 0.25)
    }
    return
  } else if (mobile === 'Rill') {
    splash(effects, stamp, art.shots.drop, b, t)
    tint = burst ? 0x967bff : 0x6eddff
  } else if (effect === 'frost' || (mobile === 'Tinker' && weapon === 'bolt' && effect !== 'mine')) {
    tint = 0x84faff
    const mist = fade(t, 0.57)
    if (!mist) return
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + b.tick
      const r = radius * (1.04 - 0.72 * mist ** 3)
      stamp(
        glow,
        x + Math.cos(a) * r,
        y + Math.sin(a) * r * 0.78 - t * 113,
        radius * 1.14,
        a,
        mist,
        i % 2 ? tint : 0xffffff,
      )
    }
  } else if (mobile === 'Floe') {
    shatter(effects, b, t)
    tint = 0x84faff
  } else if (mobile === 'Quarry' || mobile === 'Sirocco') {
    tint = mobile === 'Quarry' && !burst ? 0xff5043 : 0xffdf65
    if (f) {
      const a = mobile === 'Quarry' ? angle : weapon === 'signature' ? 0.9 + 0.13 * Math.sin(angle) : 0.19
      slash(g, x, y, radius * 1.68, a, tint, f)
      if (weapon === 'signature') slash(g, x, y, radius * 1.19, a + 1.69, tint, f)
    }
  } else if (mobile === 'Flux' || mobile === 'Beacon' || mobile === 'Rune' || (mobile === 'Tumbler' && !burst)) {
    tint = mobile === 'Flux' ? 0x697bff : mobile === 'Rune' && weapon === 'signature' ? 0x7bdeff : 0xea92ff
    if (f) {
      const r = radius * (0.86 - 0.32 * f ** 3)
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6 + t * 5
        const d = r * (1 + 0.21 * Math.sin(angle + i))
        arc(g, x, y, Math.cos(a) * d, Math.sin(a) * d, b.tick + Math.floor(t * 22) + i, 10, f, tint)
      }
    }
  } else {
    fireball(g, b, mobile, t)
    if (effect === 'primer' && f) slash(g, x, y, radius * 1.36, -0.6, tint, 0.6 * f)
    if (burst && mobile === 'Bastion') pressureWave(stamp, glow, b, t)
    if (burst && mobile === 'Tumbler') crescents(effects, b, t)
    if (f && (mobile === 'Bastion' || (mobile === 'Tinker' && burst)))
      slash(g, x, y, radius * 1.55, mobile === 'Bastion' && burst ? 0 : 0.88, 0xff4931, f, 0.075)
  }
  if (f) {
    stamp(glow, x, y, radius * 1.86, 0, f * 0.83, tint)
    stamp(glow, x, y, radius * 1.63, 0, Math.sqrt(f))
  }
}
