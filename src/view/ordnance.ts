import type { Graphics, Texture } from 'pixi.js'
import { groundFuse } from '../game/ground'
import { ARM_TICKS, BRAID_TICKS, RAD, STEP, TRAIL_TICKS, type Shot } from '../game/projectile'
import type { Mobile, Weapon } from '../game/riders'
import type { Art } from './atlas'
import { arc, glint, tau } from './effects'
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
function smoke(stamp: Stamp, puff: Texture, s: Shot, tint: number) {
  for (let age = s.ticks % 8 || 8; age <= s.trail.length; age += 8) {
    const p = s.trail[s.trail.length - age]
    const r = 5 + age * 0.34
    const y = p.y - age * 0.32 + 3 * Math.sin(s.ticks - age)
    const alpha = (1 - age / TRAIL_TICKS) * 0.7
    stamp(puff, p.x, y, 2.55 * r, 0.18 * Math.sin(s.ticks - age), alpha, tint)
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

// A fleck belongs to its emission tick even when the projectile reverses direction.
function flecks(stamp: Stamp, s: Shot, texture: Texture, size: number, tint = 0xffffff) {
  const interval = s.launch.weapon === 'signature' ? 13 : 9
  const duration = Math.min(TRAIL_TICKS, s.trail.length)
  for (let age = s.ticks % interval || interval; age <= duration; age += interval) {
    const p = s.trail[s.trail.length - age]
    const a = (s.ticks - age) * 2.4 + s.lane
    const f = 1 - age / TRAIL_TICKS
    const x = p.x + Math.cos(a) * age * 0.45
    const y = p.y + Math.sin(a) * age * 0.51
    stamp(texture, x, y, size * Math.sqrt(f), a + age * 0.07, f, tint)
  }
}

function fire(g: Graphics, stamp: Stamp, art: Art, s: Shot, size: number) {
  for (let age = s.ticks % 5 || 5; age <= s.trail.length; age += 5) {
    const p = s.trail[s.trail.length - age]
    const f = 1 - age / TRAIL_TICKS
    const a = (s.ticks - age) * 1.3
    const drift = 12 + age * 0.44
    stamp(art.shots.glow, p.x, p.y, size * f * 1.32, 0, f, 0xff650c)
    glint(g, p.x + Math.cos(a) * drift, p.y + Math.sin(a) * drift, 10 * f, 0xffaf18, a, f)
  }
  const angle = Math.atan2(s.vy, s.vx)
  const length = size * (1.54 + 0.19 * Math.sin(s.ticks * 0.35))
  const tail = stamp(
    art.shots.exhaust,
    s.x - Math.cos(angle) * length * 0.42,
    s.y - Math.sin(angle) * length * 0.42,
    length,
    angle,
  )
  tail.scale.y *= 0.84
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
  ring().stroke({ color: 0x281632, width: 7, alpha: 0.85 })
  const color = remaining < 0.3 ? 0xff4438 : 0xffeb6a
  ring().stroke({ color, width: 4 })
  const a = top + tau * remaining
  glint(g, s.x + Math.cos(a) * radius, s.y + Math.sin(a) * radius, 8 + Math.sin(s.ticks * 0.29) * 2, color, a)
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
    fire(g, stamp, art, shot, size * 0.72)
    drawDive(stamp, art, x, y, angle, size)
    return
  }
  if (groundedAt) fuse(g, shot, size * 0.54, groundFuse(mobile))
  switch (mobile) {
    case 'Bastion':
      if (burst && triggered) fire(g, stamp, art, shot, size * 0.69)
      else smoke(stamp, art.shots.smoke, shot, 0xfff4df)
      break
    case 'Tinker':
      if (basic) {
        rotation = t * 19
        tint = 0xff9169
        bladeEchoes(stamp, texture, shot, size, 12, 0xff9b53)
      } else rotation = groundedAt ? 0.16 * Math.sin(t * 30) : Math.sin(t * 6) * 0.31
      break
    case 'Ruckus':
      if (weapon === 'signature') {
        rotation = t * 8
        glint(
          g,
          x + Math.sin(rotation) * size * 0.44,
          y - Math.cos(rotation) * size * 0.44,
          8 + 2 * Math.sin(t * 33),
          0xffbc22,
          t,
        )
      } else {
        const length = size * (0.98 + Math.sin(t * 42) * 0.14)
        const px = x - length * Math.cos(angle),
          py = y - length * Math.sin(angle)
        stamp(glow, px, py, size * 1.45, 0, 0.68, burst ? 0xff461e : 0xffaf00)
        stamp(art.shots.exhaust, px, py, length * 1.35, angle)
      }
      break
    case 'Quarry':
      if (burst) {
        rotation = 0.17 * Math.sin(t * 18)
        flecks(stamp, shot, art.shots.glint, 17)
        stamp(glow, x, y, size * 1.8, 0, 1, 0xff970d)
      } else {
        rotation = basic ? t * 7 : angle - 140 * RAD
        stamp(glow, x, y, size * 1.6, 0, 0.85, 0xe1edf5)
      }
      break
    case 'Beacon':
      rotation = basic ? t * 4 : 0.14 * Math.sin(t * 12)
      if (!basic) tint = 0xb5d5ff
      flecks(stamp, shot, art.shots.spark, 19, burst ? 0xaaff8e : 0xffbcfa)
      break
    case 'Squall':
      if (!burst) {
        rotation = 0.22 * Math.sin(t * 19)
        glint(g, x, y, size * (0.8 + 0.11 * Math.sin(t * 24)), 0xffd64f, t)
      }
      if (trail.length) {
        const p = trail[Math.max(0, trail.length - 12)]
        arc(g, x, y, p.x - x, p.y - y, Math.floor(t * 16), 6, 0.93, burst ? 0x8ceeff : 0xffdd48)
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
          stamp(art.shots.orb, x, y, size, t * 7, 1, hue)
          stamp(glow, x, y, size * 0.7)
          return
        }
      }
      if (burst) flecks(stamp, shot, art.shots.crystal, 20)
      rotation = t * 4
      break
    case 'Flux':
      rotation = t * (basic ? 3 : 8)
      stamp(glow, x, y, size * 1.9, 0, 0.86, 0x283cff)
      if (!basic) stamp(art.shots.slash, x, y, size * 1.62, rotation, 0.91, burst ? 0x7aff87 : 0x74eaff)
      break
    case 'Helio':
      rotation = t * 3
      flecks(stamp, shot, art.shots.glint, 14)
      stamp(glow, x, y, size * 1.7, 0, 0.81, burst ? 0x38ff95 : 0xff8722)
      break
    case 'Sirocco':
      rotation = t * 19
      // The white flash travels with the blade before it turns gold.
      if (burst && !triggered && (ARM_TICKS - ticks) * STEP < 0.5) {
        const flash = Math.sin((ARM_TICKS - ticks) * STEP * tau)
        stamp(glow, x, y, size * (1 + 1.4 * flash), 0, 1, 0xffdeb7)
        stamp(art.shots.spark, x, y, size * (1 + flash), rotation)
        return
      }
      bladeEchoes(stamp, texture, shot, size, weapon === 'signature' ? 12 : 24, tint)
      if (triggered) {
        stamp(glow, x, y, size * 1.7, 0, 0.95, 0xffca00)
        flecks(stamp, shot, art.shots.glint, 19)
      }
      break
    case 'Pip':
      if (burst) {
        fire(g, stamp, art, shot, size * 0.81)
        for (let i = 0; i < 3; i++) {
          const a = t * 14 + (i * tau) / 3
          glint(g, x + 25 * Math.cos(a), y + 25 * Math.sin(a), 11, [0xff365c, 0x49eeff, 0xffed3d][i], a)
        }
      } else {
        rotation = t * 5
        flecks(stamp, shot, art.shots.leaf, 20)
      }
      break
    case 'Rill':
      if (!burst) {
        ribbon(g, shot, basic ? 17 : 12, 0x19467d, 0x65e7ff)
        flecks(stamp, shot, art.shots.drop, 15)
        // The tip turns with the helix even when its centerline is almost vertical.
        const last = trail.at(-1)
        if (last) rotation = Math.atan2(y - last.y, x - last.x)
      } else if (triggered) {
        stamp(art.shots.bubble, x, y, size)
        return
      } else {
        rotation = Math.sin(t * 6) * 0.19
        flecks(stamp, shot, art.shots.bubble, 16)
      }
      break
    case 'Tumbler':
      rotation = (x - shot.launch.muzzle.x) / (size * 0.4)
      if (!basic) tint = 0xbdd2ff
      if (!groundedAt) flecks(stamp, shot, art.shots.spark, 17, basic ? 0x64dbff : 0xf791ff)
      stamp(glow, x, y, size * 1.6, 0, 0.72, basic ? 0x0f69ff : 0x634dff)
      break
    case 'Floe':
      flecks(stamp, shot, art.shots.crystal, 18)
      if (burst) {
        stamp(texture, x, y, size, t * 4).scale.y *= 0.16 + 0.84 * Math.abs(Math.cos(t * 9))
        return
      }
      if (!basic) {
        rotation = t * 4
        smoke(stamp, art.shots.smoke, shot, 0xbdeaff)
      }
      break
    case 'Flare':
      if (burst) {
        rotation = t * 3
        flecks(stamp, shot, art.shots.spark, 20, 0xff64a5)
      } else {
        if (!basic) rotation += 0.62
        fire(g, stamp, art, shot, size)
        stamp(glow, x, y, size * 1.65, 0, 0.85, 0xff7011)
      }
      break
    case 'Sabre':
      if (strike) {
        tint = 0xffada0
        bladeEchoes(stamp, texture, shot, size, 24, 0xff5642)
        stamp(glow, x, y, size * 1.3, 0, 0.91, 0xff3119)
      } else {
        rotation = Math.sin(t * 4) * 0.17
        flecks(stamp, shot, art.shots.spark, 18, burst ? 0xffdf49 : 0xff7047)
      }
      break
  }
  const sprite = stamp(texture, x, y, size, rotation, 1, tint)
  if (mobile === 'Tinker' && !basic && vx < 0) sprite.scale.x *= -1
}
