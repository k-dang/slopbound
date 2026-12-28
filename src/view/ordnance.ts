import type { Graphics, Texture } from 'pixi.js'
import { groundFuse } from '../game/ground'
import { ARM_TICKS, BRAID_TICKS, RAD, STEP, TRAIL_TICKS, type Shot } from '../game/projectile'
import type { Mobile, Weapon } from '../game/riders'
import type { Art } from './atlas'
import { tau } from './effects'
import type { Stamp } from './shots'

// World units. Landing a round must not enlarge its surviving neighbors.
const sizes: Record<Mobile, Record<Weapon, number>> = {
  Bastion: { bolt: 42, signature: 49, super: 66 },
  Tinker: { bolt: 32, signature: 40, super: 59 },
  Ruckus: { bolt: 34, signature: 28, super: 32 },
  Quarry: { bolt: 40, signature: 48, super: 48 },
  Beacon: { bolt: 32, signature: 43, super: 51 },
  Squall: { bolt: 37, signature: 37, super: 48 },
  Rune: { bolt: 32, signature: 28, super: 48 },
  Flux: { bolt: 37, signature: 43, super: 49 },
  Helio: { bolt: 30, signature: 30, super: 39 },
  Sirocco: { bolt: 44, signature: 35, super: 54 },
  Pip: { bolt: 39, signature: 37, super: 48 },
  Rill: { bolt: 39, signature: 32, super: 49 },
  Tumbler: { bolt: 37, signature: 35, super: 45 },
  Floe: { bolt: 42, signature: 46, super: 57 },
  Flare: { bolt: 49, signature: 42, super: 42 },
  Sabre: { bolt: 39, signature: 39, super: 42 },
}

const diveSize = 66

// The trajectory view uses the nearest ammo icon for dives and split bubbles.
export function projectileWeapon(mobile: Mobile, shot: Shot): Weapon {
  const { weapon } = shot.launch
  const burst = weapon === 'super'
  if (shot.strike) return shot.strike.kind === 'blade' ? 'signature' : 'bolt'
  if (mobile === 'Bastion' && ((burst && !shot.triggered) || (weapon === 'signature' && shot.triggered))) return 'bolt'
  if (mobile === 'Flux' && burst) return 'bolt'
  if (mobile === 'Helio' && !burst) return 'signature'
  if (mobile === 'Sirocco' && burst && !shot.triggered) return 'signature'
  if (mobile === 'Rill' && shot.triggered) return 'bolt'
  if (mobile === 'Sabre' && !burst) return 'bolt'
  return weapon
}

export function projectileSize(mobile: Mobile, shot: Shot) {
  if (shot.strike) return shot.strike.kind === 'dive' ? diveSize : 53
  const { weapon } = shot.launch
  if (mobile === 'Bastion') {
    if (weapon === 'super' && !shot.triggered) return sizes.Bastion.bolt
    if (weapon === 'signature' && shot.triggered) return 33
  }
  if (mobile === 'Rill' && shot.triggered) return 29
  return sizes[mobile][weapon]
}

export function drawDive(stamp: Stamp, art: Art, x: number, y: number, angle: number, size = diveSize) {
  stamp(art.shots.glow, x, y, size * 1.45, 0, 0.68, 0xff502c)
  const bird = stamp(art.cast.mounts.Flare.texture, x, y, size, angle)
  if (Math.cos(angle) < 0) bird.scale.y *= -1
}

// Sample at fixed emission ticks so a puff stays where it was released as the trail scrolls.
function smoke(g: Graphics, s: Shot, frost: boolean) {
  for (let age = s.ticks % 14 || 14; age <= s.trail.length; age += 14) {
    const p = s.trail[s.trail.length - age]
    const r = 7 + age * 0.39
    const y = p.y - age * 0.24
    const alpha = (1 - age / TRAIL_TICKS) * 0.7
    g.circle(p.x, y, r).fill({ color: frost ? 0x9edcff : 0x657485, alpha })
    g.circle(p.x - r * 0.29, y - r * 0.15, r * 0.84)
      .circle(p.x + r * 0.46, y - r * 0.32, r * 0.61)
      .fill({ color: frost ? 0xf4ffff : 0xeff4f4, alpha })
  }
}

function ribbon(g: Graphics, s: Shot, width: number, edge: number, color: number) {
  // Follow the actual collision path, including twists and weather deflections.
  const duration = s.launch.weapon === 'signature' ? BRAID_TICKS : TRAIL_TICKS
  for (const [w, hue] of [
    [width * 1.45, edge],
    [width, color],
    [width * 0.4, 0xffffff],
  ]) {
    let previous = s.trail.length
    g.moveTo(s.x, s.y)
    while (previous > 0) {
      const alpha = 1 - (s.trail.length - previous) / duration
      const next = Math.max(0, previous - 6)
      for (let i = previous - 1; i > next; i -= 2) g.lineTo(s.trail[i].x, s.trail[i].y)
      const { x, y } = s.trail[next]
      g.lineTo(x, y).stroke({ color: hue, width: w * Math.sqrt(alpha), alpha, cap: 'round', join: 'round' })
      g.moveTo(x, y)
      previous = next
    }
  }
}

function fire(g: Graphics, stamp: Stamp, glow: Texture, s: Shot) {
  // Lay all the hot centers over the exhaust so the overlapping flames run together.
  for (const core of [false, true]) {
    for (let age = s.ticks % 3 || 3; age <= s.trail.length; age += 3) {
      const p = s.trail[s.trail.length - age]
      const f = 1 - age / TRAIL_TICKS
      const a = (s.ticks - age) * 1.3
      const size = (48 + Math.cos(a) * 9) * f + 16
      const x = p.x + Math.sin(a) * 3,
        y = p.y - age * 0.14
      if (core) stamp(glow, x, y, size * 0.74, 0, Math.sqrt(f), 0xfffef5)
      else {
        stamp(glow, x, y, size, 0, Math.sqrt(f), 0xff630a)
        const drift = 12 + age * 0.44
        g.circle(x + Math.cos(a) * drift, y + Math.sin(a) * drift, f * 3 + 1).fill({ color: 0xffe185, alpha: f })
      }
    }
  }
}

function bladeEchoes(stamp: Stamp, texture: Texture, s: Shot, size: number, lag: number, tint: number) {
  const sword = !!s.strike
  const angle = Math.atan2(s.vy, s.vx)
  for (; lag > 0; lag -= 4) {
    const p = s.trail[s.trail.length - lag]
    if (!p) continue
    const rotation = sword ? angle : (s.ticks - lag) * STEP * 19
    stamp(texture, p.x, p.y, size, rotation, (28 - lag) / (sword ? 68 : 36), tint)
  }
}

function fuse(g: Graphics, s: Shot, radius: number, durationTicks: number) {
  const remaining = Math.max(0, 1 - (s.ticks - s.groundedAt) / durationTicks)
  const top = -Math.PI / 2
  const ring = () => g.moveTo(s.x, s.y - radius).arc(s.x, s.y, radius, top, top + tau * remaining)
  ring().stroke({ color: 0x252346, width: 6, alpha: 0.6 })
  ring().stroke({ color: remaining < 0.3 ? 0xff4438 : 0xffeb6a, width: 3 })
}

export function drawOrdnance(g: Graphics, stamp: Stamp, art: Art, mobile: Mobile, shot: Shot, size: number) {
  const { x, y, vx, vy, ticks, trail, triggered, groundedAt, strike } = shot
  const { weapon } = shot.launch
  const basic = weapon === 'bolt'
  const burst = weapon === 'super'
  const texture = art.payloads[mobile][projectileWeapon(mobile, shot)]
  const { glow } = art.shots
  const angle = Math.atan2(vy, vx)
  const t = ticks * STEP
  let rotation = angle,
    tint = 0xffffff
  if (strike?.kind === 'dive') {
    drawDive(stamp, art, x, y, angle, size)
    return
  }
  if (groundedAt) fuse(g, shot, size * 0.54, groundFuse(mobile))
  switch (mobile) {
    case 'Bastion':
      if (!burst) smoke(g, shot, false)
      break
    case 'Tinker':
      if (basic) {
        rotation = t * 19
        tint = 0xff9169
        bladeEchoes(stamp, texture, shot, size, 16, 0xff5933)
      } else rotation = groundedAt ? 0.16 * Math.sin(t * 30) : Math.sin(t * 6) * 0.31
      break
    case 'Ruckus':
      if (weapon === 'signature') rotation = t * 8
      else {
        const length = size * (0.7 + Math.sin(t * 42) * 0.11)
        const px = x - length * Math.cos(angle),
          py = y - length * Math.sin(angle)
        stamp(glow, px, py, size * 1.45, 0, 1, burst ? 0xff461e : 0xffaf00)
        stamp(glow, px, py, size, angle, 1, 0xfff4af).scale.y *= 0.55
      }
      break
    case 'Quarry':
      if (burst) {
        rotation = 0.17 * Math.sin(t * 18)
        for (let age = 1; age <= trail.length; age++) {
          const p = trail[trail.length - age]
          const f = 1 - age / TRAIL_TICKS
          const born = ticks - age
          const a = born * 2.4
          g.circle(p.x + Math.sin(a) * 7, p.y + Math.cos(a) * (9 + age * 0.17), f * 3 + 1).fill({
            color: born % 2 ? 0xffb119 : 0xfff5a4,
            alpha: f,
          })
        }
        stamp(glow, x, y, size * 1.8, 0, 1, 0xff970d)
      } else {
        rotation = basic ? t * 7 : angle - 140 * RAD
        stamp(glow, x, y, size * 1.6, 0, 0.85, 0xe1edf5)
      }
      break
    case 'Beacon':
      rotation = basic ? t * 4 : 0.14 * Math.sin(t * 12)
      if (!basic) tint = 0xb5d5ff
      break
    case 'Squall':
      if (!burst) {
        rotation = 0.22 * Math.sin(t * 19)
        g.star(x, y, 8, size * (0.67 + 0.1 * Math.sin(t * 24)), size * 0.29, t).fill({ color: 0xffe74b, alpha: 0.76 })
      }
      stamp(glow, x, y, size * 1.7, 0, 0.9, burst ? 0xd7ffff : 0xffdc53)
      break
    case 'Rune':
      if (!burst) {
        const pink = shot.lane > 0
        const edge = pink ? 0x861248 : 0x00598a
        const hue = pink ? 0xff479d : 0x29ebff
        ribbon(g, shot, basic ? 15 : 11, edge, hue)
        if (!basic) {
          g.circle(x, y, size * 0.45)
            .fill(hue)
            .stroke({ color: edge, width: 2 })
          stamp(glow, x, y, size * 0.94)
          return
        }
      }
      rotation = t * 4
      break
    case 'Flux':
      rotation = t * (basic ? 3 : 8)
      stamp(glow, x, y, size * 1.9, 0, 0.86, 0x283cff)
      break
    case 'Helio':
      rotation = t * 3
      stamp(glow, x, y, size * 1.7, 0, 0.81, burst ? 0x38ff95 : 0xff8722)
      break
    case 'Sirocco':
      rotation = t * 19
      // The white flash travels with the blade before it turns gold.
      if (burst && !triggered && (ARM_TICKS - ticks) * STEP < 0.5) {
        const flash = Math.sin((ARM_TICKS - ticks) * STEP * tau)
        stamp(glow, x, y, size * (1 + 1.4 * flash), 0, 1, 0xffdeb7)
        g.star(x, y, 8, size * (0.3 + 0.64 * flash), size * 0.31, rotation).fill(0xfffcf0)
        return
      }
      bladeEchoes(stamp, texture, shot, size, weapon === 'signature' ? 12 : 24, tint)
      if (triggered) stamp(glow, x, y, size * 1.7, 0, 0.95, 0xffca00)
      break
    case 'Pip':
      if (burst) {
        for (let i = 0; i < 3; i++) {
          const a = t * 14 + (i * tau) / 3
          stamp(glow, x + 13 * Math.cos(a), y + 13 * Math.sin(a), size, 0, 1, [0xff365c, 0x49eeff, 0xffed3d][i])
        }
      } else rotation = t * 5
      break
    case 'Rill':
      if (!burst) {
        ribbon(g, shot, basic ? 19 : 13, 0x1877ab, 0xbcf5ff)
        // The tip turns with the helix even when its centerline is almost vertical.
        const last = trail.at(-1)
        if (last) rotation = Math.atan2(y - last.y, x - last.x)
      } else if (triggered) {
        g.circle(x, y, size * 0.46)
          .fill(0x8781fe)
          .stroke({ color: 0x4436b1, width: 2 })
          .circle(x - 3, y - 4, 4)
          .fill(0xf7faff)
        return
      } else rotation = Math.sin(t * 6) * 0.19
      break
    case 'Tumbler':
      rotation = (x - shot.launch.muzzle.x) / (size * 0.4)
      if (!basic) tint = 0xbdd2ff
      stamp(glow, x, y, size * 1.6, 0, 0.72, basic ? 0x0f69ff : 0x634dff)
      break
    case 'Floe':
      if (burst) {
        stamp(texture, x, y, size, t * 4).scale.y *= 0.16 + 0.84 * Math.abs(Math.cos(t * 9))
        return
      }
      if (!basic) {
        rotation = t * 4
        smoke(g, shot, true)
      }
      break
    case 'Flare':
      if (burst) rotation = t * 3
      else {
        if (!basic) rotation += 0.62
        fire(g, stamp, glow, shot)
        stamp(glow, x, y, size * 1.65, 0, 0.85, 0xff7011)
      }
      break
    case 'Sabre':
      if (strike) {
        tint = 0xffada0
        bladeEchoes(stamp, texture, shot, size, 24, 0xff5642)
        stamp(glow, x, y, size * 1.3, 0, 0.91, 0xff3119)
      } else rotation = Math.sin(t * 4) * 0.17
      break
  }
  const sprite = stamp(texture, x, y, size, rotation, 1, tint)
  if (mobile === 'Tinker' && !basic && vx < 0) sprite.scale.x *= -1
}
