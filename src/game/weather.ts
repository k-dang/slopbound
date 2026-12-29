import { displayPoints } from './points'
import { windAt, type Wind } from './wind'
import { HZ, type Shot } from './projectile'
import type { Mobile } from './riders'
import { MAP_SCALE } from './terrain'

export const skies = {
  clear: { name: 'Clear', tip: 'Shots fly without weather effects.' },
  force: { name: 'Force', tip: 'Time in the golden column adds up to 40% projectile damage.' },
  tornado: { name: 'Tornado', tip: 'Shots turn twice in the funnel. Aim farther to compensate.' },
  lightning: { name: 'Lightning', tip: 'Cross the column to call a bolt on impact. Cover can block it.' },
  orbit: { name: 'Orbit', tip: 'A satellite fires at each hit. Cover can block the beam.' },
  meteor: { name: 'Meteor', tip: 'Wind changes to strength 8 and stays until the next wind change.' },
  moon: {
    name: 'Moon',
    tip: `Heal ${displayPoints(5)} HP on your turn, or ${displayPoints(10)} HP for creature mobiles.`,
  },
  eclipse: { name: 'Eclipse', tip: 'Items are locked for both sides. Supers still work.' },
} as const

export type Weather = keyof typeof skies
export type Cell = { kind: Weather; x: number; gust?: Wind; endsAt: number }
export const orbitHeight = 284 * MAP_SCALE

// Use a separate stream so opening the forecast or running CPU trials never changes wind.
export function* weatherSequence(seed: number, spawn: readonly [number, number]): Generator<Cell, never> {
  const roll = (size: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 16) % size
  }
  const cycle: Weather[] = ['eclipse', 'moon', 'meteor', 'force', 'tornado', 'lightning', 'orbit']
  let remaining = [...cycle]
  let previous: Weather = 'clear'
  let endsAt = 0
  let lastWind = 0
  const changeWind = (turn: number) => {
    lastWind = turn
    return windAt(Math.abs(roll(17) - 8), roll(360))
  }
  while (true) {
    const gust = endsAt - lastWind >= 4 ? changeWind(endsAt) : undefined
    endsAt += 4
    yield { kind: 'clear', x: (spawn[0] + spawn[1]) / 2, endsAt, gust }
    const count = 2 + roll(2)
    const effects: Cell[] = []
    for (let i = 0; i < count; i++) {
      if (!remaining.length) remaining = [...cycle]
      let index = roll(remaining.length)
      if (remaining[index] === previous) index = (index + 1) % remaining.length
      const kind = remaining.splice(index, 1)[0]
      const fraction = 0.25 + roll(3) * 0.25
      const x = Math.round(spawn[0] + (spawn[1] - spawn[0]) * fraction)
      endsAt += 2
      effects.push({ kind, x, endsAt, gust: kind === 'meteor' ? windAt(8, roll(360)) : undefined })
      previous = kind
    }
    // Reserve this group's wind change for Meteor, even when it arrives mid-group.
    const meteor = effects.findLast(cell => cell.kind === 'meteor')
    if (meteor) lastWind = meteor.endsAt - 2
    else effects[0].gust = changeWind(effects[0].endsAt - 2)
    yield* effects
  }
}

export function moonRecovery(mobile: Mobile) {
  return ['Sirocco', 'Pip', 'Rill', 'Tumbler', 'Floe', 'Flare'].includes(mobile) ? 10 : 5
}

export function halfWidth(kind: Weather) {
  return (kind === 'force' ? 78 : kind === 'lightning' ? 54 : kind === 'tornado' ? 48 : 0) * MAP_SCALE
}

export function crossWeather(cell: Cell, s: Shot, previousX: number) {
  const half = halfWidth(cell.kind)
  if (!half || s.tunnel || s.groundedAt || s.strike) return
  if (cell.kind === 'tornado') {
    // Fold just the horizontal travel. Gravity, fuses and wind keep ticking inside the column.
    if (s.reflections >= 2 || Math.abs(previousX - cell.x) > half) return
    if (Math.abs(s.x - cell.x) > half) {
      const edge = cell.x + Math.sign(s.x - cell.x) * half
      s.x = 2 * edge - s.x
      s.vx *= -1
      s.reflections++
    }
  } else if (Math.abs(s.x - cell.x) <= half) {
    if (cell.kind === 'force') s.force = Math.min(0.4, s.force + 0.8 / HZ)
    else s.charged = true
  }
}
