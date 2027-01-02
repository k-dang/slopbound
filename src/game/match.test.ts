import { expect, it, vi } from 'vite-plus/test'
import { HZ, Match } from './match'
import { collections, decodeRider, effects, effectSlots, mobiles, models, pilot, riderId, rival } from './riders'
import { Terrain } from './terrain'
import { skies, weatherSequence } from './weather'
import { windAt } from './wind'

function shoot(match: Match, ticks: number) {
  match.pressFire()
  for (let i = 0; i < ticks; i++) match.tick()
  match.releaseFire()
  for (let i = 0; match.phase === 'flight' && i < 850; i++) match.tick()
  expect(match.phase).toBe('impact')
}

it('resolves both charges, deforms the terrain and returns control after two quicker CPU shots', () => {
  const game = new Match('solo', 42)
  expect(game.wind).toEqual(windAt(5, 49))
  game.wind = windAt(5)
  shoot(game, 138)
  expect(game.damage).toEqual([0, 24])
  expect(game.contact?.kind).toBe('split')
  expect(game.contact!.tick).toBeLessThan(game.shot!.ticks)
  expect(game.contact!.x).toBeLessThan(game.shot!.x)
  expect(game.terrain.revision).toBe(2)
  for (let i = 0; i < 20 * HZ && !game.ready; i++) game.tick()
  expect(game.turn).toBe(3)
  expect(game.wind).toEqual(windAt(5))
  expect(game.units.map(p => p.hp)).toEqual([90, 76])
  expect(game.active.last?.power).toBeCloseTo(0.6325)
})

it('spreads the CPU reply over impact ticks without changing the live shot or delaying the turn', () => {
  const game = new Match('solo', 42, pilot, { ...rival, mobile: 'Quarry' })
  const wind = game.wind
  shoot(game, 132)
  const heights = game.terrain.heights.slice()
  // Each successful Undercut trial cuts a single crater on the scratch terrain.
  const craters = vi.spyOn(Terrain.prototype, 'crater')
  try {
    let busiestTick = 0
    for (let i = 0; i < 142; i++) {
      const before = craters.mock.calls.length
      game.tick()
      busiestTick = Math.max(busiestTick, craters.mock.calls.length - before)
      if (i < 141) expect([game.phase, game.side, game.wind]).toEqual(['impact', 0, wind])
    }
    expect(game.cpu).toBe(true)
    expect(game.terrain.heights).toEqual(heights)
    expect(craters.mock.calls.length).toBeGreaterThan(100)
    expect(busiestTick).toBeLessThanOrEqual(3)
  } finally {
    craters.mockRestore()
  }
})

it('breaks shuffled weather cycles with four clear turns after two or three effects', () => {
  const sequence = weatherSequence(1, [0, 100])
  const kinds = Object.keys(skies)
    .filter(k => k !== 'clear')
    .sort()
  const effects: string[] = []
  let end = 0
  let lastWind = 0
  let count = 0
  for (let i = 0; i < 24; i++) {
    const cell = sequence.next().value
    if (cell.gust) {
      expect(end - lastWind).toBeGreaterThanOrEqual(4)
      lastWind = end
    }
    if (cell.kind === 'clear') {
      if (i > 0) expect([2, 3]).toContain(count)
      count = 0
      end += 4
    } else {
      count++
      expect(count).toBeLessThanOrEqual(3)
      expect(cell.kind).not.toBe(effects.at(-1))
      effects.push(cell.kind)
      end += 2
    }
    expect(cell.endsAt).toBe(end)
  }
  expect(effects.slice(0, 7).sort()).toEqual(kinds)
  expect(effects.slice(7, 14).sort()).toEqual(kinds)
})

it('keeps the opening wind through Moon and carries Meteor wind into clear skies', () => {
  const game = new Match('local', 1)
  const openingWind = game.wind
  game.units.forEach(u => {
    u.hp = 80
  })
  const miss = () => {
    if (game.turn < 2) game.turnAround()
    game.select('bolt')
    game.aim(30)
    shoot(game, 180)
    for (let i = 0; i < 150 && !game.ready; i++) game.tick()
    expect(game.ready).toBe(true)
  }
  const [first, moon, meteor] = game.forecast
  expect([first.kind, moon.kind, meteor.kind]).toEqual(['clear', 'moon', 'meteor'])
  miss()
  expect(game.wind).toEqual(openingWind)
  expect(game.weather).toBe(first)
  const repeat = game.active
  miss()
  expect(game.active).toBe(repeat)
  expect(game.wind).toEqual(openingWind)
  expect(game.weather).toBe(first)
  miss()
  expect(game.wind).toEqual(openingWind)
  miss()
  expect(game.wind).toEqual(openingWind)
  expect(game.weather).toBe(moon)
  expect(game.units.map(u => u.hp)).toEqual([80, 90])
  miss()
  expect(game.units.map(u => u.hp)).toEqual([85, 90])
  miss()
  expect(game.weather).toBe(meteor)
  expect(game.wind).toEqual(meteor.gust)
  expect(game.wind.strength).toBe(8)
  game.arm('wind')
  expect(game.wind).toEqual(windAt(8, (meteor.gust!.angle + 180) % 360))
  miss()
  expect(game.wind).toEqual(meteor.gust)
  miss()
  expect(game.weather.kind).toBe('clear')
  expect(game.wind).toEqual(meteor.gust)
  expect(Match.restore(game.checkpoint()).wind).toEqual(game.wind)
})

it('preserves practice wind and disarms items during Eclipse without spending them', () => {
  const m = new Match('practice', 5)
  expect(m.wind).toEqual(windAt(0))
  m.setWeather('meteor')
  m.arm('wind')
  expect(m.wind).toEqual(windAt(8, 180))
  m.setWeather('eclipse')
  expect(m.item).toBeUndefined()
  expect(m.arm('power')).toContain('Eclipse')
  expect(m.active.items.every(p => !p.used)).toBe(true)
  m.select('super')
  expect(m.weapon).toBe('super')
  m.setWeather('clear')
  expect(m.wind).toEqual(windAt(0))
  m.arm('power')
  expect(m.item).toBe('power')
})

it('keeps practice wind fixed, resets HP, and allows a new target after a shot', () => {
  const game = new Match('practice', 42)
  const wind = windAt(5)
  game.wind = wind
  game.select('super')
  shoot(game, 144)
  expect(game.damage[1]).toBe(46)
  for (let i = 0; i < 150; i++) game.tick()
  game.positionTarget(900)
  expect([game.side, game.target.x, game.target.hp, game.wind]).toEqual([0, 900, 110, wind])
})

it('lets a practice rider move beyond a tank of fuel and repeat supers without reselecting', () => {
  const game = new Match('practice', 42)
  const start = game.active.x
  for (let i = 0; i < 360; i++) game.tick(1)
  expect(game.active.x).toBeGreaterThan(start + game.maxFuel)
  expect(game.fuel).toBe(game.maxFuel)
  game.select('super')
  for (let i = 0; i < 3; i++) {
    shoot(game, 98)
    for (let j = 0; j < 150; j++) game.tick()
    expect(game.ready).toBe(true)
    expect(game.active.weapon).toBe('super')
  }
})

it('keeps a legal angle and clamps to the new arc when switching shots or mobiles', () => {
  const game = new Match('practice', 1, pilot)
  game.terrain.heights.fill(game.feet(0))
  game.select('bolt')
  game.aim(90)
  expect(game.active.angle).toBe(55)
  game.select('signature')
  expect(game.active.angle).toBe(50)
  game.aim(15)
  game.select('super')
  expect(game.active.angle).toBe(15)
  game.outfit({ ...pilot, mobile: 'Rill' })
  expect(game.active.angle).toBe(25)
})

it('tilts Rill and its aim together on a steep crater wall in either direction', () => {
  const game = new Match('practice', 1, { ...pilot, mobile: 'Rill' })
  const center = game.active.x / 2
  for (let i = center - 12; i <= center + 12; i++) game.terrain.heights[i] = 600 - (i - center) * 4
  expect(game.stance(0).tilt).toBeCloseTo((-35 * Math.PI) / 180)
  expect(game.elevation()).toEqual([60, 85])
  game.turnAround()
  expect(game.elevation()).toEqual([-10, 15])
  expect(game.active.angle).toBe(15)
})

it('shifts the whole arc when turning on a slope and preserves legal world angles', () => {
  const game = new Match('practice', 1)
  const ground = game.terrain
  for (let i = 210; i <= 240; i++) ground.heights[i] = 600 - (i - 225) * 0.5
  expect(game.elevation()).toEqual([24, 64])
  game.aim(35)
  game.turnAround()
  expect(game.elevation()).toEqual([-4, 36])
  expect(game.active.angle).toBe(35)
  game.aim(0)
  game.turnAround()
  expect(game.active.angle).toBe(24)
  game.select('bolt')
  game.arm('combo')
  expect(game.elevation()).toEqual([24, 64])
})

it('bounds movement, cancels a charge, and locks the barrel while charging', () => {
  const game = new Match('local', 1, { ...pilot, mobile: 'Ruckus' })
  for (let i = 0; i < 300; i++) game.tick(1)
  expect(game.active.x).toBeCloseTo(650)
  expect(game.active.angle).toBe(32)
  game.aim(90)
  game.pressFire()
  game.aim(12)
  game.tick()
  game.cancelCharge()
  expect(game.active.angle).toBe(36)
  expect(game.ready).toBe(true)
  expect(game.power).toBe(0)
})

it('hands a local duel to the other rider after a miss and clears the miss on launch', () => {
  const game = new Match('local', 42)
  game.wind = windAt(4)
  game.aim(38)
  shoot(game, 210)
  expect(game.missed).toBe(true)
  expect(game.terrain.revision).toBe(0)
  for (let i = 0; i < 150; i++) game.tick()
  expect(game.ready).toBe(true)
  expect([game.side, game.facing, game.active.angle, game.active.energy]).toEqual([1, -1, 40, 0])
  expect(game.target.energy).toBe(1)
  expect(game.fuel).toBe(200)
  game.pressFire()
  game.tick()
  game.releaseFire()
  expect(game.missed).toBe(false)
  expect(game.shot!.vx).toBeLessThan(0)
})

it('preserves original outfit IDs and keeps cosmetics on a replacement mobile', () => {
  const first = 1296
  const end = first + mobiles.length * 108
  for (let i = first; i < end; i++) expect(riderId(decodeRider(i))).toBe(i)
  const gear = { model: 'Male', hat: 2, coat: 2, eyes: 2, wings: 3 }
  expect(decodeRider(323)).toEqual({ mobile: pilot.mobile, ...gear })
  expect(decodeRider(first - 1, rival)).toEqual({ mobile: rival.mobile, ...gear })
  expect(decodeRider(3023)).toEqual({ mobile: 'Sabre', ...gear })
  expect(decodeRider(end)).toEqual(pilot)
  expect(decodeRider(NaN, rival)).toEqual(rival)
})

it('round trips collections and mixed pieces without shifting mobile or slot IDs', () => {
  const looks = [pilot, ...collections.map(c => c.look)]
  for (const mobile of mobiles) {
    for (const model of models) {
      for (const look of looks) {
        const outfit = { ...look, mobile, model }
        expect(decodeRider(riderId(outfit))).toEqual(outfit)
      }
    }
  }
  const mixed = { mobile: 'Quarry', model: 'Male', hat: 2, coat: 10, eyes: 3, wings: 12 } as const
  expect(riderId(mixed)).toBe(402_100_312)
  expect(decodeRider(402_100_312)).toEqual(mixed)
  expect(decodeRider(402_109_912, rival)).toEqual(rival)
})

it('packs all visual layers without changing legacy IDs or accepting unknown choices', () => {
  const look = { ...pilot, model: 'Female' as const, mobile: 'Sabre' as const, ...collections.at(-1)!.look }
  expect(riderId({ ...pilot, model: 'Female' })).toBe(10_100_000_001)
  expect(decodeRider(10_100_000_001)).toEqual({ ...pilot, model: 'Female' })
  expect(decodeRider(riderId({ ...pilot, nameplate: 1 }))).toEqual({ ...pilot, nameplate: 1 })
  const styled = { ...look, ...Object.fromEntries(effectSlots.map(s => [s, effects[s].length - 1])) }
  const id = riderId(styled)
  expect(Number.isSafeInteger(id)).toBe(true)
  expect(decodeRider(Number(JSON.stringify(id)))).toEqual(styled)
  expect(riderId({ ...pilot, aura: 0 })).toBe(riderId(pilot))
  expect(decodeRider(riderId({ ...look, aura: effects.aura.length }), rival)).toEqual(rival)
  expect(decodeRider(Number.MAX_SAFE_INTEGER, rival)).toEqual(rival)
})

it('limits flat travel by tank size even at identical movement speeds', () => {
  const short = new Match('local', 42, { ...pilot, mobile: 'Tumbler' })
  const long = new Match('local', 42, { ...pilot, mobile: 'Rune' })
  for (const m of [short, long]) {
    for (let i = 0; i < HZ; i++) m.tick(1)
    expect(m.active.x).toBeCloseTo(539)
    for (let i = 0; i < 3 * HZ; i++) m.tick(-1)
    expect(m.fuel).toBe(0)
    expect(m.ready).toBe(true)
  }
  expect(short.active.x).toBeCloseTo(508)
  expect(long.active.x).toBeCloseTo(388)
})

it('only charges for distance traveled and prevents free refills when changing mobiles', () => {
  const game = new Match('local', 42, rival)
  game.active.x = 62
  for (let i = 0; i < HZ; i++) game.tick(-1)
  expect([game.active.x, game.fuel, game.active.hp]).toEqual([60, 198, 110])
  game.outfit({ ...pilot, mobile: 'Squall' })
  expect([game.active.hp, game.active.shield, game.fuel]).toEqual([85, 0, 160])
  game.outfit(rival)
  expect([game.active.hp, game.fuel]).toEqual([85, 160])
  for (let i = 0; i < 3 * HZ; i++) game.tick(1)
  game.outfit({ ...rival, mobile: 'Rune' })
  expect([game.active.hp, game.fuel, game.maxFuel]).toEqual([85, 0, 240])
})

it('turns in place with no fuel, locks facing on charge and remembers each player separately', () => {
  const game = new Match('local', 42, pilot, pilot)
  game.aim(37)
  game.fuel = 0
  game.turnAround()
  expect([game.facing, game.muzzle.x, game.active.x, game.active.angle, game.fuel]).toEqual([-1, 416, 450, 37, 0])
  game.pressFire()
  game.turnAround()
  game.releaseFire()
  expect(game.shot!.vx).toBeLessThan(0)
  game.turnAround()
  expect(game.facing).toBe(-1)
  for (let i = 0; i < 1000 && !game.ready; i++) game.tick()
  expect(game.side).toBe(1)
  game.turnAround()
  expect(game.facing).toBe(1)
  shoot(game, 30)
  expect(game.shot!.vx).toBeGreaterThan(0)
  for (let i = 0; i < 150; i++) game.tick()
  expect([game.side, game.facing, game.target.facing]).toEqual([0, -1, 1])
})

it('hits a target on the left in Practice and bounds movement by position regardless of facing', () => {
  const game = new Match('practice', 42)
  game.wind = windAt(0)
  game.turnAround()
  game.positionTarget(150)
  expect(game.target.facing).toBe(1)
  game.select('bolt')
  shoot(game, 40)
  expect(game.damage).toEqual([0, 18])
  for (let i = 0; i < 150; i++) game.tick()
  game.turnAround()
  for (let i = 0; i < 300; i++) game.tick(-1)
  expect(game.gap).toBe(150)
  expect(game.active.x).toBe(300)
  game.positionTarget(900)
  game.turnAround()
  for (let i = 0; i < 950; i++) game.tick(1)
  expect(game.active.x).toBe(750)
})

it('knocks out a healthy rider when a second salvo breaks through the island', () => {
  const game = new Match('local', 42, pilot, pilot)
  game.wind = windAt(5)
  shoot(game, 133)
  expect(game.terrain.hasGround(game.target.x)).toBe(true)
  for (let i = 0; i < 150; i++) game.tick()
  game.turnAround()
  shoot(game, 210)
  for (let i = 0; i < 150; i++) game.tick()
  const hp = game.target.hp
  game.wind = windAt(1, 180)
  shoot(game, 134)
  expect(game.damage[1]).toBeLessThan(hp)
  expect(game.terrain.hasGround(game.target.x)).toBe(false)
  expect(game.target.hp).toBe(0)
  for (let i = 0; i < 150; i++) game.tick()
  expect(game.phase).toBe('finished')
  expect(game.dropTime[1]).toBeGreaterThan(1)
})

it('lets a shot pass through a hole and restores the practice island after driving into it', () => {
  const game = new Match('practice', 42)
  const x = 520
  const ground = game.terrain.floor(x)
  for (let i = 0; i < 3; i++) game.terrain.crater(x, game.terrain.floor(x), 108)
  expect(game.terrain.hasGround(x)).toBe(false)
  game.select('bolt')
  game.pressFire()
  game.releaseFire()
  Object.assign(game.shot!, { x, y: ground, vx: 0, vy: 600 })
  for (let i = 0; i < 220; i++) game.tick()
  expect(game.missed).toBe(true)
  expect(game.terrain.hasGround(x)).toBe(false)
  for (let i = 0; i < 100 && game.ready; i++) game.tick(1)
  expect(game.active.hp).toBe(0)
  expect(game.phase).toBe('impact')
  for (let i = 0; i < 150; i++) game.tick()
  expect(game.ready).toBe(true)
  expect(game.active.hp).toBe(100)
  expect(game.terrain.floor(x)).toBe(ground)
  expect(game.dropTime).toEqual([0, 0])
})

it('walks back onto the arch at the bow but stays below the lights after falling through a gap', () => {
  const game = new Match('practice', 42, pilot, rival, undefined, 'moonwake')
  while (game.active.x > 175 && game.ticks < 600) game.tick(-1)
  expect(game.active.onArch).toBe(false)
  for (let i = 0; i < 480; i++) game.tick(1)
  expect(game.active.onArch).toBe(true)
  const x = 500
  game.terrain.crater(x, game.terrain.arch!.floor(x), 72)
  for (let i = 0; i < 600; i++) game.tick(1)
  expect(game.active.x).toBeGreaterThan(x + 100)
  expect(game.active.onArch).toBe(false)
  expect(game.feet(0)).toBe(game.terrain.floor(game.active.x))
})

it('ends the duel at a ledge and returns both practice riders to safe ground after a fall', () => {
  for (const mode of ['local', 'practice'] as const) {
    const game = new Match(mode, 42, rival, pilot, undefined, 'shoals')
    for (let i = 0; i < HZ * 3 && game.ready; i++) game.tick(1)
    expect(game.active.hp).toBe(0)
    for (let i = 0; i < 150; i++) game.tick()
    if (mode === 'local') expect(game.phase).toBe('finished')
    else {
      expect(game.ready).toBe(true)
      expect(game.units.map(u => u.x)).toEqual([...game.terrain.spawn])
      expect(game.units.every(u => u.hp && game.terrain.hasGround(u.x))).toBe(true)
    }
  }
})
