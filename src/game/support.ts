import type { Volley } from './flight'
import { Shot, type Beam, type Point, type Payload } from './projectile'
import type { Mobile, Weapon } from './riders'
import { clamp, distance, MAP_SCALE, WIDTH } from './terrain'
import { orbitHeight } from './weather'

export const WEATHER_BEAM_TICKS = 19

export function emitter(mobile: Mobile, weapon: Weapon, muzzle: Point): Point | undefined {
  if (mobile === 'Beacon' && weapon !== 'bolt') return { x: WIDTH / 2, y: 336 * MAP_SCALE }
  if ((mobile === 'Helio' || mobile === 'Sabre') && weapon !== 'super') {
    return { x: muzzle.x, y: muzzle.y - (weapon === 'bolt' ? 208 : 290) * MAP_SCALE }
  }
}

// A Mix Shot marker can still have a beam pending when the other weapon fires.
export function previousEmitter(v: Volley) {
  if (v.item !== 'combo' || !v.latest.tick) return
  const first = v.shots.find(s => s.launch !== v.latest) ?? v.fuses.find(f => f.launch !== v.latest)
  if (first) return emitter(v.mobile, first.launch.weapon, first.launch.muzzle)
}

// A physical projectile can call the sky once. Its beam, echoes and planted mines cannot.
export function weatherImpact(v: Volley, s: Shot) {
  const { weather } = v.game
  const satellite = weather.kind === 'orbit'
  if ((!satellite && !s.charged) || s.weatherHit || s.strike) return
  s.weatherHit = true
  const { x, y, launch } = s
  v.fuses.push({
    x,
    y,
    launch,
    weather: true,
    tick: v.ticks + WEATHER_BEAM_TICKS,
    from: satellite ? { x: weather.x, y: orbitHeight } : { x, y: 0 },
    kind: satellite ? 'laser' : 'lightning',
    damage: satellite ? 13 : 16,
  })
}

export function support(v: Volley, p: Payload) {
  const { x, y } = p
  const origin = emitter(v.mobile, p.launch.weapon, p.launch.muzzle)
  const basic = p.launch.weapon === 'bolt'
  function add(kind: Beam['kind'], from: Point, damage: number, delay: number, target = { x, y }) {
    if (target.x < 0 || target.x >= WIDTH) return
    v.fuses.push({ ...target, launch: p.launch, from, kind, damage, tick: v.ticks + delay })
  }
  v.mark(p, 'stick')
  switch (v.mobile) {
    case 'Beacon':
      add('laser', origin!, v.burst ? 41 : 17, 17)
      break
    case 'Squall':
      if (basic) add('lightning', { x, y: y - 480 }, 31, 16)
      else if (!v.burst) {
        for (const sign of [-1, 1]) add('lightning', { x: x + sign * 370, y: y - 340 }, 23, sign < 0 ? 17 : 27)
      } else {
        const radius = 210
        v.blast(p, 12, radius, 45, { effect: 'field' })
        v.game.units.forEach((unit, i) => {
          if (v.separation(p, unit) < radius) {
            const u = v.positions[i]
            add('lightning', { x: u, y: y - 480 }, 48, 28, { x: u, y: v.ground(i).floor(u) - 40 })
          }
        })
      }
      break
    case 'Helio':
      if (basic) add('laser', origin!, 34, 17)
      else if (!v.burst) {
        for (let i = 0; i < 3; i++) add('laser', origin!, 16, 15 + i * 13, { x: x + (i - 1) * 12, y })
      } else {
        for (let i = -2; i <= 2; i++) {
          add('laser', { x: clamp(x + i * 106 * v.facing, 0, WIDTH), y: y - 336 + i * 24 }, 15, 20 + (i + 2) * 14, {
            x: x + i * 22 * v.facing,
            y,
          })
        }
      }
      break
    case 'Flare':
      for (const a of [-1.04, -0.35, 0.35, 1.04]) {
        add('dive', { x: x + Math.sin(a) * 344, y: y - Math.cos(a) * 344 }, 17, 22)
      }
      break
    case 'Sabre':
      if (v.burst) {
        for (let i = -3; i <= 3; i++) {
          const u = x + i * 32 * v.facing
          add('blade', { x: u, y: y - 324 }, 16, 18 + (i + 3) * 6, { x: u, y })
        }
      } else {
        const count = basic ? 3 : 4
        for (let i = 0; i < count; i++) {
          add('blade', origin!, 12, 12 + i * 6, { x: x + (i - (count - 1) / 2) * (basic ? 22 : 8), y })
        }
      }
  }
}

// A marker chooses a direction, not a guaranteed hit. Trace each ray again
// after the previous one has changed the terrain. Blades and fireballs travel.
export function resolveBeam(v: Volley, beam: Beam) {
  const { kind, from, damage } = beam
  const dx = beam.x - from.x,
    dy = beam.y - from.y
  const length = Math.max(1, distance(dx, dy))
  if (kind === 'blade' || kind === 'dive') {
    const speed = kind === 'blade' ? 1380 : 850
    const s = new Shot(from, (dx / length) * speed, (dy / length) * speed, beam.launch)
    s.strike = beam
    v.shots.push(s)
    return
  }

  const p = { ...from, launch: beam.launch }
  const reach = length + 240
  for (let d = 0; d <= reach; d += 2) {
    p.x = from.x + (dx * d) / length
    p.y = from.y + (dy * d) / length
    if (p.x < 0 || p.x >= WIDTH) continue
    const rock = v.terrain.solidAt(p.x, p.y)
    const hit = v.direct(p)
    if (rock || hit) {
      v.blast(p, damage, kind === 'laser' ? 90 : 102, damage > 25 ? 57 : 34, {
        from,
        effect: kind,
        weather: beam.weather,
      })
      return
    }
  }
  // Keep the missed ray visible when the previous beam has opened a hole.
  v.blast(beam, 0, 40, 0, { from, effect: kind, weather: beam.weather })
}
