import { expect, it } from 'vite-plus/test'
import { HZ, Volley } from './flight'
import { resolveBeam } from './support'
import { Match } from './match'
import { pilot, rival, mobiles, type Mobile, type Weapon } from './riders'
import { arenaIds, MAP_SCALE, Terrain, WIDTH, type ArenaId } from './terrain'
import { windAt } from './wind'

function practice(mobile: Mobile, weapon: Weapon = 'signature', map: ArenaId = 'bay') {
  const m = new Match('practice', 42, { ...pilot, mobile }, rival, undefined, map)
  m.wind = windAt(0)
  m.select(weapon)
  return m
}

function finish(v: Volley) {
  while (!v.done && v.ticks < 9 * HZ) v.tick()
  expect(v.done).toBe(true)
  return v
}

function fire(m: Match, angle: number, power: number) {
  m.aim(angle)
  m.pressFire()
  m.power = power
  m.releaseFire()
  while (m.phase === 'flight' && m.ticks < 9 * HZ) m.tick()
  expect(m.phase).toBe('impact')
  return m.volley!
}

function recover(m: Match) {
  for (let i = 0; i < 150 && m.phase === 'impact'; i++) m.tick()
}

it.each(arenaIds)('matches CPU trials to live flight for all 48 weapons on %s', map => {
  for (const mobile of mobiles) {
    for (const weapon of ['bolt', 'signature', 'super'] as const) {
      const m = practice(mobile, weapon, map)
      const arena = new Terrain(map)
      m.mines.push({ x: 560, y: m.terrain.floor(560) - 12, owner: 1 })
      const snapshot = structuredClone([m.units, m.mines])
      const angle = m.active.angle
      const trial = finish(new Volley(m, angle, 0.64, arena))
      expect(m.terrain.revision).toBe(0)
      expect([m.units, m.mines]).toEqual(snapshot)
      const actual = fire(m, angle, 0.64)
      expect(actual.blasts).toEqual(trial.blasts)
      expect(actual.damage).toEqual(trial.damage)
      expect(actual.positions).toEqual(trial.positions)
      expect(m.mines).toEqual(trial.mines)
      expect(m.terrain.heights).toEqual(arena.heights)
      expect(m.terrain.arch?.heights).toEqual(arena.arch?.heights)
      expect(m.units.map(u => u.onArch)).toEqual(trial.onArch)
      recover(m)
      expect(m.ready && m.superReady && m.active.weapon === weapon).toBe(true)
    }
  }
})

it('changes a shot only after it enters the weather column', () => {
  const shoot = (kind: 'clear' | 'force' | 'tornado' | 'lightning', power = 0.67) => {
    const m = practice('Bastion', 'bolt')
    m.setWeather(kind)
    return fire(m, 48, power)
  }
  const normal = shoot('clear')
  const force = shoot('force')
  expect(force.blasts).toEqual(normal.blasts)
  expect(normal.damage[1]).toBe(18)
  expect(force.damage[1]).toBeGreaterThan(normal.damage[1])
  expect(force.damage[1]).toBeLessThanOrEqual(Math.round(normal.damage[1] * 1.4))
  const folded = shoot('tornado')
  expect(folded.focus?.reflections).toBe(2)
  expect(folded.blasts[0].x).toBeLessThan(normal.blasts[0].x)
  expect(folded.damage[1]).toBe(0)
  const short = shoot('clear', 0.1)
  for (const sky of ['force', 'tornado', 'lightning'] as const) {
    const shot = shoot(sky, 0.1)
    expect(shot.blasts).toEqual(short.blasts)
    expect(shot.focus?.force).toBe(0)
  }
})

it('adds one delayed strike per projectile and leaves room for later chain blasts', () => {
  const base = fire(practice('Pip', 'super'), 32, 0.77)
  const charged = practice('Pip', 'super')
  charged.setWeather('lightning')
  const chain = fire(charged, 32, 0.77)
  const bolts = chain.blasts.filter(b => b.weather)
  expect(bolts).toHaveLength(1)
  expect(bolts[0].effect).toBe('lightning')
  expect(bolts[0].tick).toBeGreaterThan(chain.blasts[0].tick)
  expect(bolts[0].tick).toBeLessThan(chain.blasts.at(-1)!.tick)
  expect(base.damage[1]).toBe(49)
  expect(chain.latest.weatherDamage[1]).toBe(16)
  expect(chain.damage[1]).toBe(base.damage[1] + 16)

  const rack = practice('Ruckus')
  rack.setWeather('lightning')
  const volley = fire(rack, 37, 0.71)
  expect(volley.blasts.filter(b => b.weather)).toHaveLength(6)
  expect(volley.latest.weatherDamage[1]).toBe(16)
})

it('calls Orbit from the satellite even on a short shot', () => {
  const m = practice('Bastion', 'bolt')
  m.setWeather('orbit')
  const [hit, beam] = fire(m, 48, 0.1).blasts
  expect(hit.x).toBeLessThan(m.weather.x)
  expect(beam).toMatchObject({ weather: true, effect: 'laser', from: { x: m.weather.x } })
  expect(beam.tick).toBeGreaterThan(hit.tick)
})

it('calls Orbit once from the first blade hit instead of the sword marker', () => {
  const m = practice('Sabre', 'bolt')
  m.setWeather('orbit')
  const v = fire(m, 33, 0.68)
  const first = v.blasts[0]
  const rays = v.blasts.filter(b => b.weather)
  expect(first.weather).toBeFalsy()
  expect(first.tick).toBeGreaterThan(v.contact!.tick)
  expect(rays).toHaveLength(1)
  expect(rays[0].tick).toBeGreaterThan(first.tick)
})

it('keeps both wings standing after four deep craters on Ember Roost', () => {
  const m = practice('Bastion', 'bolt', 'roost')
  for (const x of m.terrain.spawn) {
    for (let i = 0; i < 4; i++) m.terrain.crater(x, m.terrain.floor(x), 72 * MAP_SCALE)
    expect(m.terrain.hasGround(x)).toBe(true)
    m.terrain.crater(x, m.terrain.floor(x), 72 * MAP_SCALE)
    expect(m.terrain.hasGround(x)).toBe(false)
  }
})

it('drops a rider through the lanterns and lets a high shot reach the deck through the opening', () => {
  const m = practice('Floe', 'bolt', 'moonwake')
  const x = m.target.x,
    deck = m.terrain.floor(x)
  expect(m.feet(1)).toBeLessThan(deck)
  expect(fire(m, 38, 0.59).damage[1]).toBeGreaterThan(0)
  expect(m.target.onArch).toBe(false)
  expect(m.feet(1)).toBe(deck)
  expect(m.fall[1]).toBeGreaterThan(150)
  expect(m.dropTime[1]).toBe(0)
  recover(m)
  expect(m.fall[1]).toBe(0)
  expect(fire(m, 65, 0.69).damage[1]).toBeGreaterThan(0)
})

it('shields a lower rider until the arch above is cut, independently of damage to the hull', () => {
  const m = practice('Squall', 'bolt', 'moonwake')
  const x = m.target.x
  m.positionTarget(x, false)
  m.terrain.crater(x, m.feet(1), 48)
  const strike = () => {
    const v = new Volley(m, 45, 0.6)
    resolveBeam(v, {
      x,
      y: m.feet(1) - 40,
      launch: v.latest,
      from: { x, y: 200 },
      kind: 'lightning',
      damage: 32,
      tick: 0,
    })
    return v.damage[1]
  }
  expect(strike()).toBe(0)
  expect(strike()).toBeGreaterThan(0)
})

it('leaves the Sunspire furnace standing when the same blasts break a shoulder', () => {
  const deck = new Terrain('sunspire')
  const shoulder = 577 * MAP_SCALE,
    furnace = WIDTH / 2
  for (const x of [shoulder, furnace]) {
    for (let i = 0; i < 2; i++) deck.crater(x, deck.floor(x), 72 * MAP_SCALE)
  }
  expect(deck.hasGround(shoulder)).toBe(false)
  expect(deck.hasGround(furnace)).toBe(true)
  expect(fire(practice('Bastion', 'bolt', 'sunspire'), 40, 0.67).damage[1]).toBe(18)
})

it('cuts a low shot through the center stone on Shell Shoals, while a high arc clears it', () => {
  const m = practice('Bastion', 'bolt', 'shoals')
  expect(fire(m, 18, 1).damage[1]).toBe(0)
  expect(m.terrain.floor(WIDTH / 2)).toBeGreaterThan(m.terrain.base.surface[WIDTH / 4])
  recover(m)
  expect(fire(m, 18, 1).damage[1]).toBe(18)
  expect(fire(practice('Bastion', 'bolt', 'shoals'), 40, 0.73).damage[1]).toBe(18)
})

it('lets rounds fall through a channel and repairs the central ledge without filling either channel', () => {
  const m = practice('Bastion', 'bolt', 'shoals')
  expect(fire(m, 40, 0.56).blasts).toHaveLength(0)
  recover(m)
  const channel = 1200 * MAP_SCALE,
    ledge = 1160 * MAP_SCALE
  m.positionTarget(channel)
  expect(m.target.x).toBe(m.terrain.spawn[1])
  m.positionTarget(ledge)
  fire(m, 40, 0.56)
  expect(m.target.hp).toBe(0)
  expect(m.terrain.hasGround(ledge)).toBe(false)
  recover(m)
  expect(m.terrain.hasGround(ledge)).toBe(true)
  expect(m.target.x).toBe(ledge)
  expect(m.terrain.hasGround(390 * MAP_SCALE)).toBe(false)
  expect(m.terrain.hasGround(channel)).toBe(false)
})

it('lets the rear charge travel through the first crater and rewards late arming', () => {
  const [a, b] = finish(new Volley(practice('Bastion'), 25, 0.5)).blasts
  expect(b.tick - a.tick).toBeGreaterThan(8)
  expect(b.x).toBeGreaterThan(a.x + 15)
  expect(b.y).toBeGreaterThan(a.y)
  for (const mobile of ['Bastion', 'Sirocco'] as const) {
    const low = finish(new Volley(practice(mobile, 'super'), 22, 0.86))
    const high = finish(new Volley(practice(mobile, 'super'), 54, 0.69))
    expect(low.focus.triggered).toBe(false)
    expect(high.focus.triggered).toBe(true)
    expect(high.damage[1]).toBeGreaterThan(low.damage[1])
  }
})

it('keeps planted mines through the handoff, pursues an enemy, and detects stepping onto a mine', () => {
  const m = new Match('local', 42, { ...pilot, mobile: 'Tinker' })
  m.wind = windAt(0)
  fire(m, 25, 0.72)
  expect(m.mines).toHaveLength(2)
  recover(m)
  const [first, second] = m.mines.map(mine => mine.x)
  const hp = m.active.hp
  for (let i = 0; i < 85 && m.ready; i++) m.tick(-1)
  expect(m.active.x).toBeGreaterThan(second)
  expect(m.active.hp).toBeLessThan(hp)
  expect(m.mines).toHaveLength(1)
  const fuel = m.fuel
  recover(m)
  expect([m.side, m.active.energy, m.fuel]).toEqual([1, 0, fuel])
  m.turnAround()
  fire(m, 30, 0.8)
  expect(m.mines.length === 0 || m.mines[0].x > first).toBe(true)
})

it('reverses a walking bomb at a vertical face and bounds its lifetime', () => {
  const m = practice('Tinker', 'super')
  m.terrain.heights.fill(635)
  m.terrain.heights.fill(460, 410, 430)
  const v = new Volley(m, 25, 0.16)
  while (v.contact?.kind !== 'bank' && !v.done) v.tick()
  expect(v.focus.vx).toBeLessThan(0)
  expect(finish(v).blasts).toHaveLength(1)
})

it('fires rockets in sequence, grenades in two groups, and flame pairs along two paths', () => {
  for (const [mobile, weapon, group, count] of [
    ['Ruckus', 'bolt', 1, 4],
    ['Ruckus', 'signature', 3, 6],
    ['Ruckus', 'super', 1, 9],
    ['Flare', 'signature', 2, 4],
  ] as const) {
    const v = new Volley(practice(mobile, weapon), 35, 0.6)
    expect(v.shots).toHaveLength(group)
    for (let i = 0; i < HZ; i++) v.tick()
    expect(v.shots).toHaveLength(count)
    expect(new Set(v.shots.map(s => s.ticks)).size).toBe(count / group)
    expect(new Set(v.shots.map(s => s.vx)).size).toBe(group > 1 ? group : count)
    expect(v.shots.every(s => s.launch === v.latest)).toBe(true)
    expect(finish(v).blasts).toHaveLength(count)
  }
})

it('gives each delayed round time to clear the muzzle at low power', () => {
  for (const [mobile, weapon, rounds] of [
    ['Ruckus', 'bolt', 4],
    ['Ruckus', 'super', 9],
    ['Beacon', 'signature', 3],
    ['Flare', 'signature', 4],
  ] as const) {
    const v = fire(practice(mobile, weapon), 30, 0.25)
    expect(v.blasts).toHaveLength(rounds)
    expect(v.damage[v.owner]).toBe(0)
    expect(v.blasts.every(b => b.x > v.latest.muzzle.x + 150)).toBe(true)
  }
})

it('rolls downhill and separates contact bites from detonation', () => {
  const roll = finish(new Volley(practice('Tumbler'), 25, 0.5))
  expect(roll.blasts).toHaveLength(4)
  expect(roll.focus.hops).toBeGreaterThan(0)
  const drain = finish(new Volley(practice('Tumbler', 'super'), 48, 0.6))
  expect(drain.blasts.filter(b => b.effect === 'drain').length).toBeGreaterThan(1)
  expect(drain.blasts.at(-1)!.radius).toBeGreaterThan(100)
})

it('passes Undercut through a rider without damage and blasts only where it exits rock', () => {
  const m = practice('Quarry')
  const v = new Volley(m, 54, 0.72)
  while (!v.done && !v.contact && !v.direct(v.focus)) v.tick()
  expect(v.separation(v.focus, m.target)).toBeLessThan(39)
  while (!v.contact && !v.done) v.tick()
  expect(v.contact?.kind).toBe('dig')
  expect(v.contact!.x).toBeGreaterThan(m.target.x)
  expect(v.blasts).toHaveLength(0)
  expect(m.terrain.revision).toBe(0)
  const exit = finish(v).contact!
  expect(exit.kind).toBe('exit')
  expect(v.blasts).toMatchObject([{ x: exit.x, y: exit.y, tick: exit.tick }])
  expect(v.damage[1]).toBe(0)
})

it('keeps Undercut inside a bank until it reaches the first gap', () => {
  const m = practice('Quarry')
  m.terrain.heights.fill(640)
  m.terrain.heights.fill(460, 300, 450)
  m.terrain.heights[330] = 900
  const v = new Volley(m, 20, 0.85)
  while (!v.contact && !v.done) v.tick()
  expect(v.contact?.kind).toBe('dig')
  expect(v.contact!.y).toBeGreaterThan(540)
  expect(v.focus.vy).toBeLessThan(0)
  const exit = finish(v).contact!
  expect(exit.kind).toBe('exit')
  expect(Math.abs(exit.x - 660)).toBeLessThan(2)
  expect(v.blasts).toHaveLength(1)
})

it('hits from below when Quarry aims short, and lets only the phase shot hit through a wall', () => {
  const v = new Volley(practice('Quarry'), 50, 0.56)
  while (!v.contact && !v.done) v.tick()
  const entry = v.contact!
  expect(entry.kind).toBe('dig')
  expect(finish(v).contact?.kind).toBe('exit')
  expect(v.focus.trail[0]).toEqual({ x: entry.x, y: entry.y })
  expect(v.focus.trail.some(p => p.y > entry.y + 50)).toBe(true)
  expect(v.blasts[0].x).toBeGreaterThan(entry.x + 120)
  expect(v.damage[1]).toBe(29)
  const blocked = (weapon: Weapon) => {
    const m = practice('Quarry', weapon)
    m.terrain.heights.fill(350, 350, 410)
    return finish(new Volley(m, 25, 0.83))
  }
  expect(blocked('bolt').damage[1]).toBe(0)
  expect(blocked('super').damage[1]).toBe(46)
})

it('tests secondary paths against cover and uses a different origin for each support weapon', () => {
  const m = practice('Helio', 'bolt')
  const v = new Volley(m, 25, 0.7)
  while (!v.fuses.length && !v.done) v.tick()
  m.terrain.heights.fill(400, 390, 400)
  expect(finish(v).blasts[0].x).toBeLessThan(805)
  expect(v.damage[1]).toBe(0)
  const beams = (mobile: Mobile, weapon: Weapon) => finish(new Volley(practice(mobile, weapon), 25, 0.7)).blasts
  const relay = beams('Beacon', 'signature')
  expect(relay).toHaveLength(3)
  expect(relay[1].tick - relay[0].tick).toBeGreaterThanOrEqual(24)
  expect(relay[2].tick - relay[1].tick).toBeGreaterThanOrEqual(24)
  expect(new Set(relay.map(b => b.from?.x))).toEqual(new Set([WIDTH / 2]))
  expect(new Set(beams('Helio', 'super').map(b => b.from?.x)).size).toBe(5)
  const [left, right] = beams('Squall', 'signature')
  expect(left.tick).toBe(right.tick)
  expect(left.from!.x).toBeLessThan(left.x)
  expect(right.from!.x).toBeGreaterThan(right.x)
  const flare = new Volley(practice('Flare', 'super'), 25, 0.7)
  while (!flare.fuses.length && !flare.done) flare.tick()
  const arc = flare.fuses.flatMap(f => (f.kind === 'dive' ? [f.from.x - f.x] : []))
  expect(arc).toHaveLength(5)
  expect(arc[2]).toBe(0)
  expect(arc[0]).toBeCloseTo(-arc[4])
  expect(arc[1]).toBeCloseTo(-arc[3])
  expect(finish(flare).blasts).toHaveLength(5)
  expect(beams('Sabre', 'signature')).toHaveLength(5)
  const rain = new Volley(practice('Sabre', 'super'), 25, 0.7)
  while (!rain.fuses.length && !rain.done) rain.tick()
  expect(rain.fuses).toHaveLength(7)
  expect(rain.fuses.every(f => f.kind === 'blade' && Math.abs(f.from.x - f.x) < 60)).toBe(true)
  expect(finish(new Volley(practice('Sabre', 'super'), 55, 0.7)).blasts).toHaveLength(7)
})

it('celebrates damaging high shots and distinguishes a returning blade from a backshot', () => {
  for (const [angle, wind, reverse, gap, power, label] of [
    [48, 0, false, 760, 0.35, undefined],
    [67, 0, false, 610, 0.4, 'High arc!'],
    [82, 0, false, 440, 0.65, 'Ultra high!'],
    [67, -8, false, 260, 0.75, 'Boomerang!'],
    [82, 8, true, 590, 0.65, 'Backshot!'],
  ] as const) {
    const m = practice('Sirocco', 'bolt')
    m.positionTarget(m.active.x + gap)
    m.wind = windAt(Math.abs(wind), wind < 0 ? 180 : 0)
    if (reverse) m.turnAround()
    const v = fire(m, angle, power)
    expect(v.damage[1]).toBeGreaterThan(0)
    expect(v.trick).toBe(label)
  }
  expect(fire(practice('Sirocco', 'bolt'), 82, 0.65).trick).toBeUndefined()
})

it('lifts and pushes a shot along the wind direction without adding sideways drift in vertical wind', () => {
  const m = practice('Bastion', 'bolt')
  function afterOneSecond(strength: number, angle = 0) {
    m.wind = windAt(strength, angle)
    const volley = new Volley(m, 48, 0.6)
    for (let i = 0; i < HZ; i++) volley.tick()
    return volley.focus
  }
  const calm = afterOneSecond(0)
  const up = afterOneSecond(8, 90)
  const down = afterOneSecond(8, 270)
  expect(up.x).toBe(calm.x)
  expect(down.x).toBe(calm.x)
  expect(up.y).toBeLessThan(calm.y)
  expect(down.y).toBeGreaterThan(calm.y)
  const diagonal = afterOneSecond(8, 45)
  expect(diagonal.x).toBeGreaterThan(calm.x)
  expect(diagonal.x - calm.x).toBeCloseTo(calm.y - diagonal.y, 2)
})

it('lets the wind reverse a high blade and closes Rill’s pair before its timed bomb bursts', () => {
  const m = practice('Sirocco', 'bolt')
  m.wind = windAt(8, 180)
  const blade = finish(new Volley(m, 67, 0.88))
  expect(blade.focus.vx).toBeLessThan(0)
  const pair = new Volley(practice('Rill'), 70, 0.98)
  for (let i = 0; i < 2.41 * HZ; i++) pair.tick()
  expect(pair.shots[0].x).toBeCloseTo(pair.shots[1].x, 2)
  const bomb = new Volley(practice('Rill', 'super'), 70, 0.98)
  while (!bomb.contact && !bomb.done) bomb.tick()
  expect(bomb.ticks).toBe(2.4 * HZ)
  expect(bomb.shots).toHaveLength(6)
  expect(new Set(bomb.shots.map(s => s.vy)).size).toBe(6)
})

it('distinguishes the seed orbit from a braid and times all four chain blasts', () => {
  const pip = new Volley(practice('Pip'), 55, 0.75)
  const rune = new Volley(practice('Rune'), 55, 0.75)
  while (pip.ticks < HZ / 4) pip.tick()
  expect(pip.shots).toHaveLength(3)
  const [left, center, right] = pip.shots
  expect(left.x).toBeLessThan(center.x)
  expect(right.x).toBeGreaterThan(center.x)
  while (pip.ticks < 0.6 * HZ) pip.tick()
  expect(Math.abs(right.x - left.x)).toBeLessThan(10)
  expect(right.y - left.y).toBeGreaterThan(140)
  while (pip.ticks < 1.2 * HZ) pip.tick()
  expect(left.x - right.x).toBeGreaterThan(150)
  while (rune.ticks < HZ / 8) rune.tick()
  expect(rune.shots).toHaveLength(2)
  const [a, b] = rune.shots
  const dx = b.x - a.x,
    dy = b.y - a.y
  expect(Math.hypot(dx, dy)).toBeGreaterThan(50)
  const alongFlight = (dx * a.vx + dy * a.vy) / Math.hypot(a.vx, a.vy)
  expect(alongFlight).toBeCloseTo(0, 3)
  while (rune.ticks < HZ / 4) rune.tick()
  expect(b.y - a.y).toBeLessThan(0)
  const chain = finish(new Volley(practice('Pip', 'super'), 25, 0.76))
  expect(new Set(chain.blasts.map(b => b.tick)).size).toBe(4)
})

it('pulls toward a landing, and knocks a healthy rider through a narrow hole along a push', () => {
  const m = practice('Flux')
  const before = m.target.x
  fire(m, 40, 0.64)
  expect(m.target.x).toBeLessThan(before - 50)
  const n = practice('Flux', 'super')
  const hole = (n.target.x + 88) / 2
  n.terrain.heights[hole] = n.terrain.base.bottom[hole]
  fire(n, 48, 0.67)
  expect(n.dropTime[1]).toBeGreaterThan(0)
  expect(n.target.hp).toBe(0)
  expect(n.damage[1]).toBeLessThan(100)
  recover(n)
  expect(n.terrain.hasGround(n.target.x)).toBe(true)
})

it('strips shields outside direct damage range and restores only three points on the next turn', () => {
  const m = new Match('local', 42, { ...pilot, mobile: 'Rune' }, { ...rival, mobile: 'Helio' })
  m.active.energy = 2
  m.select('super')
  m.wind = windAt(0)
  fire(m, 48, 0.61)
  expect([m.target.shield, m.target.hp, m.active.shield]).toEqual([0, 85, 20])
  recover(m)
  expect([m.side, m.active.shield]).toEqual([1, 3])
  m.outfit({ ...rival, mobile: 'Rune' })
  expect(m.active.shield).toBe(3)
})

it('stacks frost for later physical shots and changes Floe’s release height', () => {
  const m = practice('Floe')
  const low = m.muzzle.y
  fire(m, 25, 0.76)
  expect(m.target.frost).toBe(1)
  recover(m)
  m.select('super')
  fire(m, 25, 0.76)
  expect(m.target.frost).toBe(3)
  recover(m)
  m.select('bolt')
  expect(m.muzzle.y).toBeLessThan(low - 32)
  const v = new Volley(m, 25, 0.7)
  v.blast({ x: m.target.x, y: m.terrain.floor(m.target.x) - 40 }, 20, 100, 0)
  expect(v.damage[1]).toBe(27)
})

it('allows consecutive CPU shots when the opening super costs more time, then returns control', () => {
  const m = new Match('solo', 42, { ...pilot, mobile: 'Bastion' }, { ...rival, mobile: 'Squall' })
  m.active.energy = 2
  m.select('super')
  m.turnAround()
  fire(m, 30, 0.95)
  recover(m)
  expect(m.cpu).toBe(true)
  expect(m.nextSide).toBe(1)
  for (let i = 0; i < 2200 && !m.ready; i++) m.tick()
  expect([m.side, m.turn, m.units[1].energy]).toEqual([0, 3, 2])
})
