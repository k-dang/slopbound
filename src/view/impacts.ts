import type { Graphics, Texture } from 'pixi.js'
import { DISPEL_RADIUS } from '../game/flight'
import type { Blast } from '../game/projectile'
import type { Mobile } from '../game/riders'
import { clamp } from '../game/terrain'
import type { Art } from './atlas'
import { arc, flame, glint, shockwave, tau } from './effects'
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

// The strike reads for a few frames, then separates into smoke and embers.
function detonate(g: Graphics, stamp: Stamp, art: Art, b: Blast, mobile: Mobile, t: number) {
  const { x, y, radius, tick, weapon } = b
  const heavy = weapon === 'super' && b.effect !== 'mine'
  const seed = mobile === 'Pip'
  const hot = mobile === 'Flare' || (seed && heavy)
  const compact = mobile === 'Ruckus' || (mobile === 'Flare' && weapon !== 'bolt') || b.effect === 'primer'
  const r = radius * (compact ? 0.72 : 1)
  const tint = b.effect === 'primer' ? 0xff9a74 : mobile === 'Flare' && heavy ? 0xff88b7 : 0xffffff
  const turn = Math.sin(tick + x) * 0.41
  const flash = fade(t, seed && !heavy ? 0.22 : 0.13)
  const rise = 1 - fade(t, 0.15) ** 2
  const smoke = Math.min(1, t * 5) * fade(t - 0.23, 0.46)

  if (smoke) {
    const count = compact || (seed && !heavy) ? 3 : heavy ? 7 : 5
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + turn
      const d = r * (0.26 + 0.68 * (1 - fade(t, 0.48) ** 2))
      const px = x + Math.cos(a) * d
      const py = y + Math.sin(a) * d * 0.62 - t * (66 + 35 * (i % 3))
      const size = r * (0.37 + 0.18 * (i % 3) + 0.28 * t)
      stamp(art.shots.smoke, px, py, size, turn + t * Math.sin(i), smoke * 0.72, seed ? 0xffedab : 0xffdac1)
    }
  }
  if (heavy && mobile === 'Bastion') {
    const f = fade(t, 0.64)
    shockwave(g, x, y, r * (1.85 - f ** 3 * 1.62), 0.46, 0xff8d21, f)
  }
  if (flash) stamp(art.shots.flash, x, y, (0.65 + 1.34 * rise) * r, turn, Math.sqrt(flash), tint)
  const f = fade(t - 0.14, compact ? 0.16 : 0.26)
  if (f && (!seed || heavy)) {
    const lift = t * (hot ? 174 : 78)
    if (hot) {
      for (let i = -1; i <= 1; i++) {
        const height = r * (1.58 - 0.39 * Math.abs(i)) * rise * Math.sqrt(f)
        flame(
          g,
          x + i * r * 0.43,
          y - lift,
          height,
          22 * Math.sin(19 * t + i),
          tint === 0xffffff ? 0xff5a12 : 0xff2666,
          0xffed62,
          f,
        )
      }
    }
    stamp(
      hot ? art.shots.fireball : art.shots.bloom,
      x,
      y - lift,
      r * (0.42 + 1.06 * rise) * Math.sqrt(f),
      turn - 0.45 * t,
      f,
      tint,
    )
  }
  const flecks = fade(t - 0.11, seed ? 0.56 : 0.35)
  if (!flecks) return
  for (let i = 0; i < (compact ? 4 : 7); i++) {
    const a = i * 2.4 + turn
    const d = r * (0.28 + (2.8 + Math.sin(i)) * t)
    const px = x + Math.cos(a) * d
    const py = y + Math.sin(a) * d * 0.63 + t * (486 * t - 207)
    if (seed) {
      const leaf = stamp(art.shots.leaf, px, py, (24 + 6 * (i % 3)) * Math.sqrt(flecks), a + t * 8, flecks)
      leaf.scale.y *= Math.cos(9 * t + i)
    } else glint(g, px, py, (7 + i) * flecks, 0xffba24, a + t * 4, flecks)
  }
}

function cut(g: Graphics, stamp: Stamp, art: Art, b: Blast, t: number, angle: number, color: number) {
  const { x, y, radius } = b
  const f = fade(t, 0.33)
  if (!f) return
  const reach = radius * (1.74 - 0.89 * f ** 3)
  const dx = Math.cos(angle) * reach
  const dy = Math.sin(angle) * reach
  for (const core of [false, true]) {
    const w = (core ? 0.073 : 0.16) * f
    g.moveTo(x - dx, y - dy)
      .quadraticCurveTo(x - dy * w, y + dx * w, x + dx, y + dy)
      .quadraticCurveTo(x + dy * w, y - dx * w, x - dx, y - dy)
      .fill({ color: core ? 0xffffff : color, alpha: f })
    if (!core) g.stroke({ color: 0x472441, width: 2.4 * f, alpha: f, join: 'round' })
  }
  stamp(art.shots.slash, x, y, reach * 1.32, angle - 0.81 + (1 - f) * 1.8, f, color)
  glint(g, x, y, radius * 0.43 * f, color, angle + 0.2, f)
}

function splash(g: Graphics, stamp: Stamp, art: Art, b: Blast, t: number) {
  const { x, y, weapon, radius } = b
  const f = fade(t - 0.12, 0.46)
  if (!f) return
  const bubble = weapon === 'super'
  const r = radius * (bubble ? 0.65 : 1)
  const spread = 1 - fade(t, 0.46) ** 2
  const height = r * (1.46 - 1.13 * fade(t, 0.13) ** 2) * f
  shockwave(g, x, y, r * (0.29 + spread), 0.24, bubble ? 0xce91ff : 0x4bdeff, 0.82 * f)
  if (bubble) {
    stamp(art.shots.bubble, x, y - 76 * t, r * (0.44 + spread * 1.05), t, f * 0.9)
  } else {
    const crown = stamp(art.shots.splash, x, y - height * 0.31, height, 0, Math.sqrt(f))
    crown.scale.x = (r * (0.56 + 1.41 * spread)) / art.shots.splash.width
  }
  const count = weapon === 'signature' ? 9 : 6
  for (let i = 0; i < count; i++) {
    const u = (2 * i) / (count - 1) - 1
    const dx = u * r * (0.16 + 3.47 * t)
    const dy = (879 * t - 615 + 194 * Math.abs(u) + 109 * Math.sin(b.tick + i * 4)) * t
    const size = (16 + 6 * (i % 3)) * Math.sqrt(f)
    stamp(bubble ? art.shots.bubble : art.shots.drop, x + dx, y + dy, size, u * 0.82, f)
    if (i % 2) glint(g, x + dx * 0.81, y + dy - size * 0.83, size * 0.32, 0x70edff, i + t * 3, f)
  }
}

function freeze(g: Graphics, stamp: Stamp, art: Art, b: Blast, t: number) {
  const f = fade(t - 0.13, 0.46)
  if (!f) return
  const { x, y, radius } = b
  if (b.effect === 'frost') {
    const height = radius * (1.45 - 1.17 * fade(t, 0.16) ** 2) * Math.sqrt(f)
    const ice = stamp(art.shots.ice, x, y - height * 0.33, height, 0, f)
    ice.scale.x *= 1.15
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    const r = radius * (0.23 + t * (1.94 + 0.63 * Math.sin(i)))
    const px = x + r * Math.cos(a)
    const py = y + 0.79 * r * Math.sin(a) + (545 * t - 214) * t
    stamp(art.shots.crystal, px, py, (27 + i * 2) * f, a + 4 * t, f)
    if (i % 3 === 0) glint(g, px, py - 11, 12 * f, 0x9afaff, a, f)
  }
}

function field(g: Graphics, stamp: Stamp, art: Art, b: Blast, t: number) {
  const { x, y, effect } = b
  const pull = effect === 'pull'
  const push = effect === 'push'
  const frost = effect === 'frost'
  const storm = effect === 'field'
  const f = fade(t - (pull ? 0.18 : 0.36), pull ? 0.29 : 0.41)
  if (!f) return
  const reach = effect === 'dispel' ? DISPEL_RADIUS : b.radius
  const r = reach * (pull ? fade(t, 0.5) : 1 - 0.7 * fade(t, 0.32) ** 3)
  const color = push ? 0x8cff83 : storm ? 0x8bb2ff : frost ? 0xaffaff : 0x53e8ff
  const count = storm || pull || push ? 6 : 8
  const phase = Math.floor(t * 16)
  stamp(art.shots.glow, x, y, r * 2.3, 0, 0.54 * f, storm || push ? 0x565aff : color)
  shockwave(g, x, y, r, 1, color, f)
  if (frost) {
    stamp(art.payloads.Floe.super, x, y, r * 1.73, t * 0.85, 0.5 * f)
    freeze(g, stamp, art, b, t)
    return
  }
  for (let i = 0; i < count; i++) {
    const a = (i * tau) / count + (pull ? -3 * t : t) - Math.PI / 2
    const u = r * Math.cos(a)
    const v = r * Math.sin(a)
    if (storm) {
      const seed = i * 13 + phase
      const d = 0.81 + 0.14 * Math.sin(seed)
      arc(g, x, y, u * d, v * d, seed, 12, f, color)
      arc(g, x + u * 0.49, y + v * 0.49, u * 0.25 - v * 0.31, v * 0.25 + u * 0.31, seed + 1, 6, f)
      glint(g, x + u * d, y + v * d, 19, 0xffde39, a, f)
    } else if (push || pull) {
      // Tail toward the source, tip in the direction the rider moves.
      const d = pull ? -0.14 : 0.14
      const px = x + u * 0.75,
        py = y + v * 0.75
      g.poly([
        px + u * d,
        py + v * d,
        px - u * d - v * d,
        py - v * d + u * d,
        px - u * d * 0.37,
        py - v * d * 0.37,
        px - u * d + v * d,
        py - v * d - u * d,
      ])
        .fill({ color, alpha: f })
        .stroke({ color: 0x222656, width: 3, alpha: f, join: 'round' })
      glint(g, px, py, r * 0.054, color, a, f)
      if (i % 2) stamp(art.shots.slash, x, y, r * 1.04, a + t * (pull ? -4 : 4), 0.62 * f, color)
    } else {
      stamp(art.shots.crystal, x + 0.79 * u, y + 0.79 * v, r * 0.36, a + 0.78, f)
      glint(g, x + u, y + v, r * (i % 2 ? 0.19 : 0.31), color, a, f)
    }
  }
  const core = push || pull ? 0.33 : 0.66
  stamp(art.shots.spark, x, y, r * (core + 0.06 * Math.sin(phase)), t * 2, f, color)
  stamp(art.shots.glow, x, y, r * core, 0, f)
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
      stamp(art.shots.spark, x, y, 83 * f, b.tick, f, 0xff84f5)
      shockwave(effects, x, y, 14 + f * 28, 1, 0x9dffda, f)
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
    return field(effects, stamp, art, b, t)
  }
  const f = fade(t, 0.32)
  const angle = b.tick * 1.3 + x * 0.11
  let tint = 0xffca36
  if (effect === 'lightning' || effect === 'laser') {
    if (!f) return
    tint =
      effect === 'lightning'
        ? 0x86dfff
        : b.weather || (mobile === 'Beacon' && burst)
          ? 0x91ff80
          : mobile === 'Helio'
            ? 0xffbd4d
            : 0x66bcff
    shockwave(g, x, y, radius * (1.06 - 0.83 * f ** 3), 0.41, tint, f)
    stamp(art.shots.spark, x, y, radius * (0.7 + f), angle, f, tint)
    glint(effects, x, y, radius * 0.57 * f, tint, angle + 0.24, f)
  } else if (mobile === 'Rill') {
    splash(g, stamp, art, b, t)
    tint = burst ? 0x967bff : 0x6eddff
  } else if (mobile === 'Floe') {
    freeze(effects, stamp, art, b, t)
    tint = 0x84faff
  } else if (
    mobile === 'Sabre' ||
    mobile === 'Sirocco' ||
    mobile === 'Quarry' ||
    (mobile === 'Tinker' && weapon === 'bolt' && !effect)
  ) {
    tint =
      mobile === 'Sabre'
        ? 0xb2bcff
        : mobile === 'Tinker'
          ? 0xff9575
          : mobile === 'Quarry' && !burst
            ? 0xff7143
            : 0xffdf65
    const a = mobile === 'Sirocco' ? (weapon === 'signature' ? 0.9 + 0.13 * Math.sin(angle) : 0.19) : angle
    cut(effects, stamp, art, b, t, a, tint)
    if (mobile === 'Quarry' && weapon === 'signature') cut(effects, stamp, art, b, t, a + 1.69, 0xffde83)
  } else if (mobile === 'Flux' || mobile === 'Beacon' || mobile === 'Rune' || mobile === 'Tumbler') {
    if (!f && !burst) return
    tint = mobile === 'Flux' ? 0x78abff : mobile === 'Rune' ? 0x69f3ff : 0xea92ff
    const r = radius * (0.97 - 0.6 * f ** 3)
    if (burst) {
      const fadeOut = fade(t - 0.17, 0.57)
      if (!fadeOut) return
      for (const a of [t * 8, t * 8 + Math.PI]) stamp(art.shots.slash, x, y, r * (1.22 + t), a, fadeOut, tint)
    }
    if (f) {
      stamp(art.shots.spark, x, y, r * 1.6, angle, f, tint)
      for (let i = 0; i < 5; i++) {
        const a = (i * tau) / 5 + t * 5
        const d = r * (1 + 0.21 * Math.sin(angle + i))
        arc(g, x, y, Math.cos(a) * d, Math.sin(a) * d, b.tick + Math.floor(t * 16) + i, 8, f, tint)
      }
    }
  } else detonate(g, stamp, art, b, mobile, t)
  if (f) {
    stamp(glow, x, y, radius * 1.9, 0, f * 0.62, tint)
    stamp(glow, x, y, radius * 1.1, 0, f ** 2)
  }
}
