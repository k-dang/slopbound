import type { Volley } from './flight'
import type { Mobile, Weapon } from './riders'
import { ARM_TICKS, HZ, RAD, Shot, STEP } from './projectile'
import { bite, magnet, roll, walk } from './ground'
import { support, weatherImpact } from './support'
import { crossWeather } from './weather'
import { clamp, HEIGHT, WIDTH } from './terrain'

const WATER_CHANGE = 2.4

export function physical(mobile: Mobile, weapon: Weapon) {
  if (mobile === 'Floe') return weapon === 'bolt'
  return ['Bastion', 'Tinker', 'Ruckus', 'Quarry', 'Sirocco', 'Pip', 'Sabre'].includes(mobile)
}

export function deploy(v: Volley, origin: Shot) {
  const { mobile, burst } = v
  const { weapon } = origin.launch
  const basic = weapon === 'bolt'
  const heavy = mobile === 'Quarry' || mobile === 'Pip'
  const speed = Math.hypot(origin.vx, origin.vy) * (heavy ? 1.07 : 1)
  const aim = Math.atan2(origin.vy, origin.vx * v.facing)
  let count = 1,
    spread = 0,
    scatter = 0,
    interval = 0,
    group = 1
  switch (mobile) {
    case 'Tinker':
      count = basic ? 3 : burst ? 1 : 2
      if (!basic) scatter = 0.062
      break
    case 'Ruckus':
      count = basic ? 4 : burst ? 9 : 6
      group = weapon === 'signature' ? 3 : 1
      interval = burst ? 12 : 24
      // Each grenade trio leaves on the same heading at three different speeds.
      spread = basic ? 2.4 : burst ? 1.15 : 0
      scatter = basic ? 0.033 : burst ? 0 : 0.076
      break
    case 'Flare':
      if (weapon === 'signature') {
        count = 4
        group = 2
        interval = 42
      }
      break
    case 'Sirocco':
      if (weapon === 'signature') {
        count = 4
        interval = 5
      }
      break
    case 'Tumbler':
      if (weapon === 'signature') count = 4
      break
    case 'Beacon':
      if (weapon === 'signature') {
        count = 3
        interval = 24
      }
      break
    case 'Pip':
      if (weapon === 'signature') count = 3
      break
    case 'Rune':
    case 'Rill':
      if (weapon === 'signature') count = 2
  }
  // Grenades repeat the same three-way fan. The two fire streams each get a follow-up.
  const lanes = group > 1 ? group : count
  for (let i = 0; i < count; i++) {
    // Interleave the three rows of the rocket rack as it empties.
    const index = mobile === 'Ruckus' && burst ? (i % 3) * 3 + Math.floor(i / 3) : i
    const lane = (index % lanes) - (lanes - 1) / 2
    const angle = aim + lane * spread * RAD
    const velocity = speed * (1 + lane * scatter)
    const s = new Shot(origin, v.facing * velocity * Math.cos(angle), velocity * Math.sin(angle), origin.launch)
    s.lane = lane
    if (mobile === 'Flare') s.vx *= 1 + lane * 0.14
    if (mobile === 'Tumbler') s.vy *= 1 + lane * 0.046
    v.release(s, Math.floor(i / group) * interval)
  }
}

// Displace the path incrementally. A strand can hit rock while its partner keeps flying.
function weave(v: Volley, s: Shot) {
  const t = s.ticks * STEP
  let x = 0,
    y = 0
  if (v.mobile === 'Tinker') {
    const a = t * 15 + (s.lane * Math.PI * 2) / 3
    const r = 16 * Math.min(1, t * 6)
    x = Math.cos(a) * r
    y = Math.sin(a) * r
  } else if (v.mobile === 'Pip') {
    // The seeds open along the firing direction, then stack vertically.
    const r = 82 * s.lane * Math.min(1, t / 0.64)
    x = Math.cos(t * 2.7) * r
    y = Math.sin(t * 2.7) * r
  } else {
    // Weave across the flight path, so a steep shot winds from side to side too.
    let halfTurns = t / 0.235
    let radius = 33
    if (v.mobile === 'Rill') {
      // One long opening loop, then quick crossings and a smooth final convergence.
      halfTurns = Math.min(1, t / 0.44) + clamp((t - 0.44) / 0.22, 0, 6.5)
      radius = 53 * clamp((WATER_CHANGE - t) / 0.55, 0, 1)
    }
    const wave = s.lane * 2 * radius * Math.sin(Math.PI * halfTurns)
    const speed = Math.max(1, Math.hypot(s.vx, s.vy))
    x = (-s.vy * wave) / speed
    y = (Math.abs(s.vx) * wave) / speed
  }
  s.x += v.facing * (x - s.offsetX)
  s.y += y - s.offset
  s.offsetX = x
  s.offset = y
}

// Portals stop at the first surface. Undercut keeps going until the next exit.
function traceTerrain(v: Volley, s: Shot, fromX: number, fromY: number) {
  // Check the path between ticks so a fast shot can't skip a narrow hole or ledge.
  const dx = s.x - fromX,
    dy = s.y - fromY
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
  for (let i = 1; i <= steps; i++) {
    const x = fromX + (dx * i) / steps,
      y = fromY + (dy * i) / steps
    if (x < 0 || x >= WIDTH || y > HEIGHT) return true
    const rock = v.terrain.solidAt(x, y)
    if (!!rock === s.tunnel) continue
    s.x = x
    s.y = y
    if (rock && v.item === 'teleport') {
      const upper = rock === v.terrain.arch
      if (
        fromY <= rock.bottom(x) &&
        v.terrain.canPlace(x, upper, v.positions[1 - v.owner]) &&
        v.game.active.hp &&
        v.ground(v.owner).hasGround(v.positions[v.owner])
      ) {
        v.positions[v.owner] = x
        v.onArch[v.owner] = upper
        v.landing = { x, y: rock.floor(x) }
      }
      return true
    }
    if (s.tunnel) {
      v.exit = { shot: s, tick: v.ticks }
      v.mark(s, 'exit')
      weatherImpact(v, s)
      v.blast(s, 48, 119, 83)
      return true
    }
    // Keep the entry height and direction when shooting up through a bank.
    s.tunnel = true
    s.trail.length = 0
    s.vy = clamp(s.vy * 0.67, -365, 365)
    s.vx *= 0.81
    v.mark(s, 'dig')
    return false
  }
  return false
}

function splitWater(v: Volley, s: Shot) {
  for (let i = 0; i < 6; i++) {
    const lane = i - 2.5
    const drop = new Shot(s, s.vx - v.facing * lane * 18, s.vy + lane * 48, s.launch)
    drop.triggered = true
    drop.charged = s.charged
    drop.force = s.force
    drop.reflections = s.reflections
    v.shots.push(drop)
  }
  v.mark(s, 'split')
}

function scan(v: Volley, s: Shot) {
  v.game.units.forEach((unit, i) => {
    const mask = 1 << i
    const inside = v.separation(s, unit) < 42
    if (inside && !(s.inside & mask) && (i !== v.owner || s.ticks > 0.32 * HZ)) {
      weatherImpact(v, s)
      support(v, s)
    }
    if (inside) s.inside |= mask
    else s.inside &= ~mask
  })
}

export function advancePayload(v: Volley, s: Shot) {
  const { mobile, burst } = v
  const { weapon } = s.launch
  const basic = weapon === 'bolt'
  if (v.ticks - s.launch.tick > 7 * HZ) return true
  if (mobile === 'Tinker' && s.groundedAt) return walk(v, s)
  const { x, y } = s
  if (v.item === 'teleport') {
    // The same arc on every mobile. Only wind and the tornado move the portal.
    s.integrate(v.game.wind)
    if (v.game.weather.kind === 'tornado') crossWeather(v.game.weather, s, x)
    return traceTerrain(v, s, x, y)
  }
  if (s.tunnel) s.integrate(v.game.wind, -2.25, 0)
  else if (s.strike) s.integrate(v.game.wind, 0, 0)
  else {
    const drift = mobile === 'Sirocco' ? 3.8 : mobile === 'Flare' ? 1.65 : 1
    const heavy = mobile === 'Quarry' || mobile === 'Pip'
    s.integrate(v.game.wind, heavy ? 1.22 : 1, s.groundedAt ? 0 : drift)
    if (
      (mobile === 'Tinker' && basic) ||
      (weapon === 'signature' && (mobile === 'Pip' || mobile === 'Rune' || mobile === 'Rill'))
    )
      weave(v, s)
    crossWeather(v.game.weather, s, x)
  }
  if (mobile === 'Quarry' && weapon === 'signature') return traceTerrain(v, s, x, y)
  if (s.y > HEIGHT || (!s.strike && (s.x < 0 || s.x >= WIDTH))) return true
  // A fireball summoned just outside the map can still enter from the side.
  if (s.x < 0 || s.x >= WIDTH) return false
  if (burst && !s.triggered) {
    if ((mobile === 'Bastion' || mobile === 'Sirocco') && s.ticks >= ARM_TICKS) {
      s.triggered = true
      v.mark(s, 'split')
    } else if (mobile === 'Rill' && s.ticks >= HZ * WATER_CHANGE) {
      splitWater(v, s)
      return true
    } else if (mobile === 'Beacon') {
      scan(v, s)
      return false
    }
  }

  const rear = mobile === 'Bastion' && s.triggered && !burst
  const direct = (!rear || s.ticks - s.impactTick >= 13) && v.direct(s)
  const rock = v.terrain.solidAt(s.x, s.y)
  const ceiling = rock && rock === v.terrain.arch && y > rock.bottom(s.x)
  if (mobile === 'Quarry' && burst && !direct) return false
  if (rock || direct) weatherImpact(v, s)
  if (mobile === 'Tumbler' && !basic && (rock || s.groundedAt)) return roll(v, s)
  if (mobile === 'Tumbler' && burst && direct) {
    bite(v, s)
    return false
  }
  if (!rock && !direct) return false
  if (!direct && rock) s.y = ceiling ? rock.bottom(s.x) + 1 : rock.floor(s.x)
  if (s.strike) {
    const blade = s.strike.kind === 'blade'
    v.blast(s, s.strike.damage, blade ? 86 : 95, blade ? 29 : 41)
    return true
  }
  if (mobile === 'Bastion' && weapon === 'signature' && !s.triggered) {
    v.blast(s, 19, 94, 58, { effect: 'primer' })
    s.triggered = true
    s.impactTick = s.ticks
    s.vx *= 0.72
    s.vy *= 0.72
    v.mark(s, 'split')
    return false
  }
  if (mobile === 'Tinker' && burst && !direct && !ceiling) return walk(v, s)
  impact(v, s, basic)
  return true
}

function impact(v: Volley, s: Shot, basic: boolean) {
  const { mobile, burst } = v
  switch (mobile) {
    case 'Bastion':
      if (basic) v.blast(s, 32, 131, 94)
      else if (burst) v.blast(s, s.triggered ? 62 : 34, s.triggered ? 149 : 100, s.triggered ? 106 : 65)
      else v.blast(s, 26, 108, 70)
      break
    case 'Tinker':
      if (basic) v.blast(s, 12, 92, 62)
      else if (burst) v.blast(s, 59, 146, 95)
      else {
        v.schedule(s, 'plant', 23)
        v.mark(s, 'stick')
      }
      break
    case 'Ruckus':
      v.blast(s, basic ? 11 : burst ? 10 : 9, basic ? 87 : 94, basic ? 40 : burst ? 42 : 38)
      break
    case 'Quarry':
      v.blast(s, burst ? 61 : 33, burst ? 133 : 99, burst ? 78 : 64)
      break
    case 'Beacon':
    case 'Flux':
      if (basic) {
        v.blast(s, mobile === 'Beacon' ? 20 : 18, 99, 49)
        v.schedule(s, 'echo', 25)
      } else if (mobile === 'Flux') magnet(v, s)
      else support(v, s)
      break
    case 'Squall':
    case 'Helio':
    case 'Sabre':
      support(v, s)
      break
    case 'Rune':
      if (burst) v.blast(s, 47, 112, 63, { effect: 'dispel' })
      else v.blast(s, basic ? 31 : 23, basic ? 101 : 89, basic ? 75 : 48)
      break
    case 'Sirocco':
      if (burst) v.blast(s, s.triggered ? 64 : 34, s.triggered ? 134 : 96, s.triggered ? 75 : 49)
      else v.blast(s, basic ? 35 : 13, 93, basic ? 57 : 33)
      break
    case 'Pip':
      if (burst) {
        v.blast(s, 17, 116, 54)
        for (let i = 1; i <= 3; i++) v.schedule(s, 'chain', i * 34)
      } else v.blast(s, basic ? 32 : 17, 97, basic ? 62 : 40)
      break
    case 'Rill':
      if (burst) v.blast(s, s.triggered ? 12 : 33, 99, s.triggered ? 34 : 56)
      else v.blast(s, basic ? 31 : 23, basic ? 108 : 96, basic ? 66 : 51)
      break
    case 'Tumbler':
      v.blast(s, basic ? 29 : 14, basic ? 103 : 91, basic ? 53 : 38)
      break
    case 'Floe':
      if (basic) v.blast(s, 34, 100, 78)
      else v.blast(s, burst ? 49 : 30, burst ? 137 : 101, burst ? 73 : 48, { effect: 'frost' })
      break
    case 'Flare':
      if (burst) support(v, s)
      else v.blast(s, basic ? 36 : 13, 100, basic ? 67 : 44)
  }
}
