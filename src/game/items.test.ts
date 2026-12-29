import { expect, it } from 'vite-plus/test'
import { HZ, Match } from './match'
import { readPack, starter, type Item } from './items'
import { pilot, rival } from './riders'
import { windAt } from './wind'

function duel(...pack: Item[]) {
  const m = new Match('local', 42, pilot, rival, [pack, ['wind']])
  m.wind = windAt(5)
  return m
}

function release(game: Match, ticks = 138) {
  game.pressFire()
  for (let i = 0; i < ticks; i++) game.tick()
  game.releaseFire()
}

function resolve(game: Match) {
  const weapons = [game.volley!.weapon]
  for (let i = 0; i < 2000 && !game.ready && game.phase !== 'finished'; i++) {
    if (game.tick() === 'launch') weapons.push(game.volley!.weapon)
  }
  expect(game.ready || game.phase === 'finished').toBe(true)
  return weapons
}

it('fits duplicate items into six slots, keeps their keys stable and spends only the chosen copy', () => {
  const pack = ['double', 'wind', 'wind', 'repair'] as const
  expect(readPack(JSON.stringify(pack))).toEqual([...pack])
  expect(readPack(JSON.stringify([...pack, 'wind']))).toEqual([...starter])
  expect(readPack('["unknown"]')).toEqual([...starter])
  const m = duel(...pack)
  m.wind = windAt(5, 49)
  const rider = m.active
  expect(rider.items.map(p => p.slot)).toEqual([0, 2, 3, 4])
  m.arm('wind', 3)
  expect([m.wind, m.delay]).toEqual([windAt(5, 229), 121])
  m.pressFire()
  m.arm('double')
  m.cancelCharge()
  expect(rider.items.some(p => p.used)).toBe(false)
  m.arm('wind', 3)
  expect(m.wind).toEqual(windAt(5, 49))
  m.arm('wind', 2)
  release(m)
  resolve(m)
  expect(rider.items.map(p => p.used)).toEqual([false, true, false, false])
  expect(m.item).toBeUndefined()
  expect(m.active.items[0].used).toBe(false)
  expect(rider.readyAt).toBe(121)
})

it('launches the second shot one second after release while the first keeps flying', () => {
  for (const item of ['double', 'combo'] as const) {
    const m = duel(item)
    m.arm(item)
    release(m)
    const v = m.volley!
    const first = v.shots[0]
    const { x, y, vx, vy } = first
    for (let tick = 1; tick < HZ; tick++) m.tick()
    expect(v.shots).toHaveLength(1)
    expect(m.tick()).toBe('launch')
    expect(m.volley).toBe(v)
    expect(v.blasts).toHaveLength(0)
    expect(v.shots).toHaveLength(2)
    expect(v.shots[0]).toBe(first)
    expect(first.ticks).toBe(HZ)
    expect(first.launch.weapon).toBe('signature')
    expect(v.shots[1]).toMatchObject({
      x,
      y,
      vx,
      vy,
      ticks: 0,
      launch: { weapon: item === 'double' ? 'signature' : 'bolt' },
    })
  }
})

it('fires both salvos into the live terrain with a single delay and energy gain', () => {
  const m = duel('double')
  m.arm('double')
  release(m)
  expect(resolve(m)).toEqual(['signature', 'signature'])
  expect(m.terrain.revision).toBe(4)
  expect([m.damage[1], m.active.hp, m.target.energy, m.target.readyAt]).toEqual([37, 73, 1, 176])
  const n = duel('combo')
  n.arm('combo')
  release(n)
  expect(resolve(n)).toEqual(['signature', 'bolt'])
  expect([n.damage[1], n.target.readyAt, n.target.weapon]).toEqual([39, 141, 'signature'])
})

it('prevents Double Tap with a super in either selection order', () => {
  const m = duel('double')
  m.active.energy = 2
  m.arm('double')
  m.select('super')
  expect(m.item).toBeUndefined()
  expect(m.arm('double')).toContain('weapon 1 or 2')
  expect(m.active.items[0].used).toBe(false)
})

it('shares the damage limit across both launches of a sudden-death double shot', () => {
  const m = duel('double')
  m.turn = 10
  const defender = m.target
  m.arm('double')
  release(m, 136)
  expect(resolve(m)).toEqual(['signature', 'signature'])
  expect(m.damage[1]).toBe(80)
  expect(defender.hp).toBe(30)
})

it('keeps a mixed follow-up visible after firing out of bounds', () => {
  const m = new Match('practice', 42)
  m.select('bolt')
  m.arm('combo')
  m.turnAround()
  m.aim(25)
  release(m, 220)
  for (let i = 1; i < HZ; i++) m.tick()
  expect(m.volley!.shots).toHaveLength(0)
  expect(m.phase).toBe('flight')
  expect(m.tick()).toBe('launch')
  expect([m.phase, m.weapon, m.missed]).toEqual(['flight', 'signature', false])
  resolve(m)
  expect(m.missed).toBe(true)
})

it('cancels only an unlaunched shot on knockout', () => {
  const near = duel('double')
  near.target.hp = 10
  near.target.x = 605
  near.select('bolt')
  near.aim(10)
  near.arm('double')
  release(near, 61)
  expect(resolve(near)).toEqual(['bolt'])
  expect(near.volley!.ticks).toBeLessThan(HZ)
  expect(near.phase).toBe('finished')

  const far = duel('double')
  far.target.hp = 10
  far.arm('double')
  release(far)
  expect(resolve(far)).toEqual(['signature', 'signature'])
  expect(far.volley!.blasts[0].tick).toBeGreaterThan(HZ)
  expect(far.damage[1]).toBe(10)
  expect(far.phase).toBe('finished')
})

it('keeps the first weapon’s effects and muzzle when Mix Shot switches to the other weapon', () => {
  const m = new Match('practice', 42, { ...pilot, mobile: 'Floe' })
  m.wind = windAt(0)
  m.arm('combo')
  release(m, 146)
  const v = m.volley!
  const first = v.latest
  for (let i = 0; i < HZ; i++) m.tick()
  expect(v.latest.muzzle.y).toBeLessThan(first.muzzle.y)
  resolve(m)
  expect(v.blasts.map(b => b.effect)).toEqual(['frost', undefined])
  expect(v.damage[1]).toBe(40)
})

it('trades HP or delay for extra damage and applies recovery only on release', () => {
  const m = duel('blood', 'patch', 'repair')
  m.arm('patch')
  expect(m.item).toBeUndefined()
  m.active.hp = 8
  m.arm('blood')
  expect(m.item).toBeUndefined()
  for (const [id, expected] of [
    ['blood', 72],
    ['power', 80],
    ['patch', 92],
    ['repair', 100],
  ] as const) {
    const g = duel(id)
    g.active.hp = 80
    g.arm(id)
    expect(g.active.hp).toBe(80)
    release(g, 140)
    expect(g.active.hp).toBe(expected)
    resolve(g)
    expect(g.damage[1]).toBe(id === 'power' || id === 'blood' ? 36 : 27)
  }
})

it('caps repairs at the mobile’s HP limit without refilling a shield', () => {
  for (const [mobile, max] of [
    ['Rune', 85],
    ['Pip', 110],
  ] as const) {
    const m = new Match('local', 42, { ...pilot, mobile }, rival, [['repair'], []])
    m.arm('repair')
    expect(m.item).toBeUndefined()
    m.active.hp = max - 7
    m.active.shield = 0
    m.arm('repair')
    release(m)
    expect([m.active.hp, m.itemHP, m.active.shield]).toEqual([max, 7, 0])
  }
})

it('enlarges craters independently of damage and adds one delayed strike per volley', () => {
  const run = (id?: Item) => {
    const m = new Match('practice', 42)
    if (id) m.arm(id)
    release(m)
    resolve(m)
    return m
  }
  const plain = run(),
    dig = run('dig'),
    storm = run('spark')
  expect(dig.damage).toEqual(plain.damage)
  expect(dig.terrain.floor(dig.target.x)).toBeGreaterThan(plain.terrain.floor(plain.target.x))
  const blasts = storm.volley!.blasts
  expect(blasts.map(b => b.effect)).toEqual(['primer', undefined, 'lightning'])
  expect(blasts[2].tick).toBeGreaterThan(blasts[1].tick)
  expect(storm.damage[1]).toBe(plain.damage[1] + 16)
  expect(storm.active.items.some(p => p.used)).toBe(false)
})

it('teleports to the same open ground with any weapon, keeping the selected super and checking arrival mines', () => {
  const m = duel('teleport')
  const unit = m.active
  unit.energy = 2
  m.select('super')
  m.arm('teleport')
  const before = m.checkpoint()
  release(m, 65)
  expect(m.volley!.shots).toHaveLength(1)
  resolve(m)
  expect(unit.x).toBeGreaterThan(m.terrain.spawn[0] + 200)
  expect(m.volley!.landing).toEqual({ x: unit.x, y: m.feet(0) })
  expect(m.damage).toEqual([0, 0])
  expect(m.terrain.revision).toBe(0)
  expect([unit.weapon, unit.energy, unit.readyAt, unit.items[0].used]).toEqual(['super', 2, 100, true])

  const replay = Match.restore(before)
  replay.active.loadout.mobile = 'Floe'
  replay.select('signature')
  replay.mines.push({ x: unit.x, y: m.feet(0) - 12, owner: 1 })
  replay.arm('teleport')
  release(replay, 65)
  replay.resolveAction()
  expect(replay.units[0].x).toBe(unit.x)
  expect(replay.damage[0]).toBeGreaterThan(0)
  expect(replay.mines).toHaveLength(0)
})

it('spends Teleport on a blocked or out-of-bounds landing without moving either rider', () => {
  for (const backwards of [false, true]) {
    const m = duel('teleport')
    if (backwards) m.turnAround()
    m.arm('teleport')
    release(m)
    resolve(m)
    expect(m.missed).toBe(true)
    expect(m.units.map(u => u.x)).toEqual(m.terrain.spawn)
    expect(m.units[0].items[0].used).toBe(true)
    expect(m.units[0].energy).toBe(0)
  }
})

it('lands on Moonwake’s arch or the deck beneath a hole without firing a weather beam', () => {
  const m = new Match('practice', 42, pilot, rival, [[], []], 'moonwake')
  m.setWeather('orbit')
  m.arm('teleport')
  release(m, 65)
  resolve(m)
  const landing = m.volley!.landing!
  expect(m.active.onArch).toBe(true)
  expect(m.volley!.blasts).toHaveLength(0)
  m.terrain.arch!.cut(landing.x, landing.y, 160)
  m.active.x = m.terrain.spawn[0]
  m.arm('teleport')
  release(m, 65)
  resolve(m)
  expect(m.active.onArch).toBe(false)
  expect(m.volley!.landing?.y).toBe(m.terrain.floor(m.active.x))
})

it('swaps riders, checks mines at their destinations and preserves a charged super', () => {
  const m = duel('swap')
  const first = m.active
  first.energy = 2
  m.select('super')
  m.mines.push({ x: m.target.x, y: m.terrain.floor(m.target.x) - 12, owner: 1 })
  m.arm('swap')
  release(m)
  expect(m.volley!.shots).toHaveLength(0)
  resolve(m)
  expect(m.units.map(u => [u.x, u.facing])).toEqual([
    [m.terrain.spawn[1], -1],
    [m.terrain.spawn[0], 1],
  ])
  expect([m.side, first.readyAt, first.energy, first.last]).toEqual([1, 150, 2, undefined])
  expect(first.hp).toBeLessThan(100)
  expect(m.mines).toHaveLength(0)

  const thin = duel('swap')
  const x = thin.target.x
  for (let i = 0; i < 2; i++) thin.terrain.crater(x, thin.terrain.floor(x), 120)
  expect(thin.terrain.hasGround(x)).toBe(true)
  thin.mines.push({ x, y: thin.terrain.floor(x) - 12, owner: 1 })
  thin.arm('swap')
  release(thin)
  resolve(thin)
  expect(thin.phase).toBe('finished')
  expect(thin.dropTime[0]).toBeGreaterThan(0)
})
