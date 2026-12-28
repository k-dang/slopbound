import { HZ, type Match } from '../src/game/match'

export type ShotEvent = keyof ReturnType<typeof measureFlight>['events']

// Measure a real launch so changes to aim or physics also move the comparison points.
export function measureFlight(game: Match) {
  const volley = game.volley!
  const lead = volley.shots[0]
  let highest = lead.y
  let crest = 0
  let contact, split, strike, crossing, merge, passThrough
  let inside = false
  while (game.phase === 'flight') {
    for (const shot of volley.shots) highest = Math.min(highest, shot.y)
    const offset = lead.offset
    game.tick()
    const t = volley.ticks
    if (!crest && lead.vy >= 0) crest = t
    if (volley.contact) {
      contact ??= volley.contact.tick
      if (volley.contact.kind === 'split') split ??= volley.contact.tick
    }
    if (volley.shots[0]?.strike) strike ??= t
    if (offset && lead.offset === 0) merge ??= t
    if (crest && offset * lead.offset < 0) crossing ??= t
    if (volley.mobile === 'Beacon' && volley.burst && contact) {
      const solid = !!game.terrain.solidAt(lead.x, lead.y)
      if (inside && !solid) passThrough ??= t
      inside = solid
    }
  }

  // A weather beam is separate from the weapon's own hits.
  const impacts = volley.blasts.filter(b => !b.weather)
  const first = impacts[0]?.tick
  const last = impacts.at(-1)?.tick
  const drains = impacts.filter(b => b.effect === 'drain')
  const events = {
    crest,
    contact,
    first,
    last,
    split,
    crossing,
    merge,
    passThrough,
    end: volley.ticks,
    // Pause between events when the motion itself is the point of comparison.
    groundTravel: lead.groundedAt && last ? Math.round((lead.groundedAt + last) / 2) : undefined,
    drain: drains[Math.floor(drains.length / 2)]?.tick,
    // The reference camera sees the blades only as they approach the target.
    incoming: strike && first ? Math.max(strike, first - Math.round(HZ * 0.1)) : undefined,
    strikeStart: strike,
    pulse: first === undefined ? undefined : first + Math.round(HZ * 0.2),
  }
  return { events, highest }
}
