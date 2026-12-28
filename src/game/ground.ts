import type { Volley } from './flight'
import { HZ, STEP, type Mine, type Payload, type Shot } from './projectile'
import type { Mobile } from './riders'
import { clamp, distance, type Terrain, WIDTH } from './terrain'

export const TRACK_RANGE = 215

export function groundFuse(mobile: Mobile) {
  return HZ * (mobile === 'Tinker' ? 2.35 : 2.1)
}

export function onMine(terrain: Terrain, m: Mine, x: number, onArch: boolean) {
  const ground = terrain.beneath(m.x, m.y)
  return (
    ground === terrain.layer(onArch) &&
    ground.hasGround(m.x) &&
    ground.hasGround(x) &&
    distance(x - m.x, ground.floor(x) - 40 - (ground.floor(m.x) - 12)) < 49
  )
}

export function plant(v: Volley, p: Payload) {
  const ground = v.terrain.beneath(p.x, p.y)
  if (!ground.hasGround(p.x)) return
  const mine = { x: p.x, y: ground.floor(p.x) - 12, owner: v.owner }
  // A rider can maintain three pairs. Replace their oldest walker first.
  const own = v.mines.filter(m => m.owner === v.owner)
  if (own.length >= 6) v.mines.splice(v.mines.indexOf(own[0]), 1)
  v.planted++
  v.mines.push(mine)
  v.mark(mine, 'stick')
  if (onMine(v.terrain, mine, v.positions[1 - mine.owner], v.onArch[1 - mine.owner]))
    explode(v, v.mines.length - 1, p.launch)
}

function explode(v: Volley, index: number, launch = v.latest) {
  const [mine] = v.mines.splice(index, 1)
  v.blast({ ...mine, launch }, 22, 98, 56, { effect: 'mine' })
}

export function advanceMines(v: Volley) {
  for (let i = v.mines.length - 1; i >= 0; i--) {
    const m = v.mines[i]
    const ground = v.terrain.beneath(m.x, m.y)
    if (!ground.hasGround(m.x)) {
      v.mines.splice(i, 1)
      continue
    }
    const x = v.positions[1 - m.owner]
    const dx = x - m.x
    if (!v.ambush && v.ticks - v.latest.tick <= 0.4 * HZ && Math.abs(dx) < TRACK_RANGE) {
      const next = m.x + Math.sign(dx) * Math.min(Math.abs(dx), 135 * STEP)
      if (ground.hasGround(next) && ground.floor(next) > ground.floor(m.x) - 8) m.x = next
    }
    m.y = ground.floor(m.x) - 12
    if (onMine(v.terrain, m, x, v.onArch[1 - m.owner])) explode(v, i)
  }
}

export function magnet(v: Volley, p: Payload) {
  const reach = v.burst ? 216 : 192
  v.game.units.forEach((unit, i) => {
    const d = v.separation(p, unit)
    if (d >= reach) return
    const dx = p.x - v.positions[i]
    const strength = 1 - Math.max(0, d - 40) / (reach - 40)
    v.pull[i] = v.burst
      ? -(Math.sign(dx) || (i === v.owner ? v.facing : -v.facing)) * 188 * strength
      : Math.sign(dx) * Math.min(Math.abs(dx), strength * 182)
  })
  v.blast(p, v.burst ? 42 : 27, reach, v.burst ? 71 : 42, { effect: v.burst ? 'push' : 'pull' })
}

// Sample the whole slide so even a two-pixel hole can catch a passing rider.
export function slideRiders(v: Volley) {
  for (let i = 0; i < 2; i++) {
    const x = v.positions[i],
      other = v.positions[1 - i]
    if (!v.pull[i] || !v.ground(i).hasGround(x)) {
      v.pull[i] = 0
      continue
    }
    const dx = clamp(v.pull[i], -430 * STEP, 430 * STEP)
    const end = clamp(x + dx, x < other ? 60 : other + 150, x < other ? other - 150 : WIDTH - 60)
    v.pull[i] = end === x + dx ? v.pull[i] - dx : 0
    const steps = Math.ceil(Math.abs(end - x))
    for (let d = 1; d <= steps; d++) {
      const sample = d === steps ? end : x + Math.sign(dx) * d
      const onArch = v.terrain.step(v.positions[i], sample, v.onArch[i])
      if (onArch !== undefined) {
        const landing = v.onArch[i] && !onArch
        v.positions[i] = sample
        v.onArch[i] = onArch
        if (!landing && v.ground(i).hasGround(sample)) continue
      }
      v.pull[i] = 0
      break
    }
  }
}

// The big walker and the rolling orbs both count their fuse from first contact.
export function walk(v: Volley, s: Shot) {
  const ground = v.terrain.beneath(s.x, s.y)
  if (!s.groundedAt) {
    s.groundedAt = s.ticks
    s.vx = v.facing * 191
    v.mark(s, 'stick')
  }
  const next = s.x + s.vx * STEP
  if (next < 0 || next >= WIDTH || !ground.hasGround(next)) return true
  if (ground.floor(s.x) - ground.floor(next) > 5) {
    s.vx *= -1
    v.mark(s, 'bank')
  } else s.x = next
  s.y = ground.floor(s.x) - 17
  if (!v.direct(s) && s.ticks - s.groundedAt < groundFuse(v.mobile)) return false
  v.blast(s, 59, 146, 95)
  return true
}

export function bite(v: Volley, s: Shot) {
  if (s.ticks - s.lastBite < 14) return
  s.lastBite = s.ticks
  v.blast(s, 6, 53, 0, { effect: 'drain' })
}

export function roll(v: Volley, s: Shot) {
  const ground = v.terrain.beneath(s.x, s.y)
  if (!s.groundedAt) {
    s.groundedAt = s.ticks
    s.vx = clamp(s.vx * 0.55, -190, 190)
  }
  if (ground === v.terrain.arch && s.vy < 0 && s.y >= ground.floor(s.x)) {
    s.y = ground.bottom(s.x) + 1
    s.vy *= -0.36
  } else if (ground.hasGround(s.x) && s.y >= ground.floor(s.x) - 13) {
    s.y = ground.floor(s.x) - 12
    const slope = (ground.floor(s.x + 6) - ground.floor(s.x - 6)) / 12
    if (s.hops < 2 && s.vy > 66) {
      s.hops++
      s.vy *= -0.36
      s.vx *= 0.82
      v.mark(s, 'skip')
    } else {
      s.vy = 0
      s.vx = clamp((s.vx + clamp(slope, -1, 1) * 485 * STEP) * 0.991, -260, 260)
    }
  }
  const hit = v.direct(s)
  if (v.burst && hit) bite(v, s)
  if ((!v.burst && hit) || s.ticks - s.groundedAt >= groundFuse(v.mobile)) {
    v.blast(s, v.burst ? 32 : 14, v.burst ? 117 : 91, v.burst ? 64 : 38)
    return true
  }
  return false
}
