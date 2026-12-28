import { expect, it } from 'vite-plus/test'
import { Match } from '../game/match'
import { pilot, riderId, rival } from '../game/riders'
import { arenaIds } from '../game/terrain'
import { play, RECONNECT_MS, TURN_MS, type Fire, type Join } from './protocol'
import { command, disconnect, expire, join, listing, nextDeadline, type RoomData } from './room'

const host: Join = {
  type: 'join',
  profile: { name: 'Sun', rider: riderId(pilot), pack: ['double'] },
  settings: { name: 'Harbor', private: false, map: 'bay' },
}
const guest: Join = { type: 'join', profile: { name: 'Moon', rider: riderId(rival), pack: ['swap'] } }

function open() {
  const result = join(undefined, 'ABCDE23456', host, 0)
  if (typeof result === 'string') throw Error(result)
  return result.data
}

function duel() {
  const room = open()
  join(room, room.view.code, guest, 0)
  command(room, 1, { type: 'ready', ready: true, map: 'bay' }, 0)
  command(room, 0, { type: 'start' }, 0)
  return room
}

const shot: Fire = { type: 'fire', angle: 35, weapon: 'signature', charge: 138 }

it('replays Teleport from a saved room with the same landing, outfit and spent slot', () => {
  const look = { ...pilot, aura: 11, backdrop: 7, frame: 3, nameplate: 2 }
  const game = new Match('local', 42, look, rival, [['teleport'], []])
  const copy = Match.restore(JSON.parse(JSON.stringify(game.checkpoint())))
  const action = { ...shot, slot: 0, charge: 65 }
  expect(play(game, action)).toBe(true)
  expect(play(copy, action)).toBe(true)
  copy.resolveAction()
  while (game.phase === 'flight' || game.phase === 'impact') game.tick()
  expect(game.volley?.landing?.x).toBe(game.units[0].x)
  expect(copy.units[0].loadout).toEqual(look)
  expect(copy.units[0].items[0].used).toBe(true)
  expect(copy.checkpoint()).toEqual(game.checkpoint())
})

it('restores both terrain layers, riders and the weather stream and resolves the same shot as live playback', () => {
  for (const map of arenaIds) {
    const game = new Match('local', 187, pilot, rival, undefined, map)
    game.terrain.crater(600, game.terrain.floor(600), 80)
    if (game.terrain.arch) game.terrain.crater(800, game.terrain.arch.floor(800), 42)
    game.mines.push({ x: 1100, y: game.terrain.floor(1100) - 12, owner: 1 })
    for (let i = 0; i < 6; i++) {
      const copy = Match.restore(JSON.parse(JSON.stringify(game.checkpoint())))
      expect(copy.forecast).toEqual(game.forecast)
      expect(copy.wind).toEqual(game.wind)
      const action = { ...shot, angle: game.active.angle, slot: i ? undefined : 0 }
      expect(play(game, action)).toBe(true)
      expect(play(copy, action)).toBe(true)
      const duration = copy.resolveAction()
      let ticks = 0
      while (game.phase === 'flight' || game.phase === 'impact') {
        game.tick()
        ticks++
      }
      expect(duration).toBe(Math.ceil((ticks * 1000) / 120))
      expect(copy.checkpoint()).toEqual(game.checkpoint())
      if (game.phase === 'finished') break
    }
  }
})

it('allows one guest, protects the host controls, resets readiness and promotes the guest', () => {
  const data = open()
  const { view } = data
  expect(listing(view)?.status).toBe('open')
  view.private = true
  expect(listing(view)).toBeUndefined()
  join(data, view.code, guest, 0)
  expect(typeof join(data, view.code, guest, 0)).toBe('string')
  expect(typeof command(data, 1, { type: 'map', map: 'shoals' }, 0)).toBe('string')
  expect(typeof command(data, 0, { type: 'start' }, 0)).toBe('string')
  command(data, 1, { type: 'ready', ready: true, map: 'bay' }, 0)
  expect(typeof command(data, 1, { type: 'equip', loadout: host.profile }, 0)).toBe('string')
  command(data, 0, { type: 'map', map: 'random' }, 0)
  expect(view.ready).toBe(false)
  expect(typeof command(data, 1, { type: 'ready', ready: true, map: 'bay' }, 0)).toBe('string')
  const token = data.tokens[1]
  command(data, 0, { type: 'leave' }, 0)
  expect(view.players).toEqual([guest.profile])
  expect(data.tokens).toEqual([token])
})

it('checks the requested shot and both Mix Shot arcs before accepting an angle', () => {
  const game = new Match('local', 42, pilot, rival, [['combo'], []])
  game.select('bolt')
  game.aim(47)
  expect(game.arm('combo')).toBeUndefined()
  expect(game.active.angle).toBe(42)
  game.arm('combo')
  expect(play(game, { ...shot, angle: 47 })).toBe(false)
  expect(play(game, { ...shot, weapon: 'bolt', angle: 47, slot: 0 })).toBe(false)
  expect(play(game, { ...shot, weapon: 'bolt', angle: 47 })).toBe(true)
})

it('restores a cut slope before validating the angle and reverses it on a stationary turn', () => {
  const game = new Match('local', 42)
  const x = game.active.x
  game.terrain.crater(x - 17, game.feet(0), 24)
  game.aim(90)
  const high = game.active.angle
  expect(high).toBeGreaterThan(50)
  const copy = Match.restore(game.checkpoint())
  expect(copy.active.angle).toBe(high)
  expect(play(copy, { type: 'move', steps: 0, facing: -1 })).toBe(true)
  expect(copy.active.angle).toBeLessThan(50)
  expect(play(copy, { ...shot, angle: high })).toBe(false)
  expect(play(game, { ...shot, angle: high })).toBe(true)
})

it('rejects wrong seats, stale shots, excessive movement, and unavailable items without changing the board', () => {
  const data = duel()
  const { id, board } = data.view.battle!
  const fire = { ...shot, match: id, turn: 0 }
  const before = structuredClone(data)
  for (const bad of [
    { ...fire, turn: 1 },
    { ...fire, charge: -1 },
    { ...fire, angle: 84 },
    { ...fire, match: 'old' },
    { ...fire, slot: 2 },
    { ...fire, weapon: 'super' as const },
  ]) {
    expect(typeof command(data, board.side, bad, 2000)).toBe('string')
  }
  expect(typeof command(data, 1 - board.side, fire, 2000)).toBe('string')
  expect(typeof command(data, board.side, { type: 'move', steps: 99, facing: 1, turn: 0, match: id }, 2000)).toBe(
    'string',
  )
  expect(data).toEqual(before)
  expect(command(data, board.side, fire, 2000)).toHaveProperty('replay')
  const battle = data.view.battle!
  expect(battle.deadline).toBe(battle.opens + TURN_MS)
  expect(battle.board.turn).toBe(1)
  expect(typeof command(data, battle.board.side, { ...fire, turn: 1 }, 2010)).toBe('string')
  expect(typeof command(data, board.side, fire, battle.opens + 3000)).toBe('string')
})

it('closes an idle lobby 15 minutes after the last join or accepted lobby action', () => {
  const data = open()
  const idle = 15 * 60_000
  expect(nextDeadline(data)).toBe(idle)
  join(data, data.view.code, guest, 1000)
  expect(nextDeadline(data)).toBe(idle + 1000)
  command(data, 1, { type: 'ready', ready: true, map: 'bay' }, 2000)
  command(data, 1, { type: 'map', map: 'random' }, 3000)
  disconnect(data, 0, 4000)
  join(data, data.view.code, { type: 'resume', token: data.tokens[0] }, 5000)
  expect(nextDeadline(data)).toBe(idle + 2000)
  expect(expire(data, idle + 1999)).toBeUndefined()
  expect(expire(data, idle + 2000)?.closed).toBe('Room closed due to inactivity')
  expect(data.tokens).toEqual([])
  expect(listing(data.view)).toBeUndefined()
})

it('ignores lobby inactivity during a match and starts a fresh timer when it ends', () => {
  const data = duel()
  const idle = 15 * 60_000
  const battle = data.view.battle!
  battle.deadline = idle + TURN_MS
  expect(nextDeadline(data)).toBe(battle.deadline)
  expect(expire(data, idle)).toBeUndefined()
  command(data, 0, { type: 'surrender', match: battle.id }, idle + 1000)
  expect(nextDeadline(data)).toBe(2 * idle + 1000)
})

it('holds a disconnected seat and resumes from the saved movement with the same time left', () => {
  const data = duel()
  const battle = data.view.battle!
  const side = battle.board.side
  const token = data.tokens[side]
  const old = battle.board
  command(data, side, { type: 'move', steps: 8, facing: 1, turn: 0, match: battle.id }, 500)
  expect(battle.board.fuel).toBeLessThan(old.fuel)
  disconnect(data, side, 1000)
  expect(nextDeadline(data)).toBe(1000 + RECONNECT_MS)
  expect(expire(data, TURN_MS + 1)).toBeUndefined()
  expect(typeof join(data, data.view.code, { type: 'resume', token: 'wrong' }, TURN_MS + 1)).toBe('string')
  const restored: RoomData = JSON.parse(JSON.stringify(data))
  join(restored, data.view.code, { type: 'resume', token }, 31_000)
  expect(restored.view.battle!.board.fuel).toBe(battle.board.fuel)
  expect(nextDeadline(restored)).toBe(TURN_MS + 30_000)
  disconnect(restored, side, 32_000)
  expire(restored, 32_000 + RECONNECT_MS)
  expect(restored.view.battle).toBeUndefined()
  expect(restored.view.result?.message).toContain('Disconnected')
  expect(restored.tokens).toEqual([data.tokens[1 - side]])
})

it('forfeits after three missed turns and alternates the opener on a rematch', () => {
  const data = duel()
  const opener = data.view.battle!.board.side
  for (let i = 1; i <= 5; i++) {
    const now = i * TURN_MS
    expect(expire(data, now - 1)).toBeUndefined()
    expire(data, now)
    expect(expire(data, now)).toBeUndefined()
  }
  expect(data.view.result?.message).toBe(data.view.players[1 - opener].name + ' wins · Three timeouts')
  command(data, 1, { type: 'ready', ready: true, map: 'bay' }, 101_000)
  command(data, 0, { type: 'start' }, 102_000)
  expect(data.view.battle!.board.side).toBe(1 - opener)
})
