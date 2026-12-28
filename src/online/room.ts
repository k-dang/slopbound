import { isPack } from '../game/items'
import { HZ, Match } from '../game/match'
import { decodeRider, riderId } from '../game/riders'
import { arenaIds } from '../game/terrain'
import {
  play,
  RECONNECT_MS,
  TURN_MS,
  type Action,
  type Command,
  type Join,
  type Listing,
  type Loadout,
  type MapChoice,
  type Move,
  type Profile,
  type RoomView,
  type Update,
} from './protocol'

const IDLE_MS = 15 * 60_000

// Only the view is broadcast. Tokens stay with the room and their individual owners.
export type RoomData = {
  view: RoomView
  tokens: string[]
  lastActivity: number
  first?: number
  spent: number
  pausedAt?: number
}
type Change = { replay?: Update['replay']; notice?: string; move?: Move }

function validName(name: string, max: number) {
  return typeof name === 'string' && name.length <= max && !!name.trim() && !/[\p{Cc}\p{Cf}]/u.test(name)
}

function validMap(map: MapChoice) {
  return map === 'random' || arenaIds.includes(map)
}

function validLoadout(value: Loadout) {
  return value && riderId(decodeRider(value.rider)) === value.rider && isPack(value.pack)
}

function player(profile: Profile) {
  if (!profile || !validName(profile.name, 16) || !validLoadout(profile)) return
  return { name: profile.name.trim(), rider: profile.rider, pack: profile.pack }
}

export function join(
  data: RoomData | undefined,
  code: string,
  request: Join,
  now: number,
): { data: RoomData; token: string } | string {
  if (request.type === 'resume') {
    const index = data?.tokens.indexOf(request.token) ?? -1
    if (!data || index < 0) return 'Your seat has expired.'
    const view = data.view
    delete view.players[index].awayUntil
    if (view.battle && data.pausedAt !== undefined && !view.players.some(p => p.awayUntil)) {
      const pause = now - data.pausedAt
      view.battle.deadline += pause
      view.battle.opens += pause
      delete data.pausedAt
    }
    return { data, token: request.token }
  }
  const seat = player(request.profile)
  if (!seat) return 'Check your name and loadout.'
  const token = crypto.randomUUID()
  if (request.settings) {
    if (data) return 'Could not create a room. Try again.'
    const { name, map, private: unlisted } = request.settings
    if (!validName(name, 32) || !validMap(map) || typeof unlisted !== 'boolean') return 'Check your room settings.'
    const view = { code, name: name.trim(), private: unlisted, map, players: [seat], ready: false }
    return { data: { view, tokens: [token], spent: 0, lastActivity: now }, token }
  }
  if (!data || data.view.players[0].awayUntil) return 'Room unavailable. Check the code or try another room.'
  if (data.view.players.length === 2) return 'Room full. Try another room.'
  data.view.players.push(seat)
  data.tokens.push(token)
  data.lastActivity = now
  delete data.view.result
  return { data, token }
}

export function listing(view: RoomView): Listing | undefined {
  if (view.private || !view.players.length || view.players[0].awayUntil) return
  return {
    name: view.name,
    code: view.code,
    host: view.players[0].name,
    map: view.battle?.board.map ?? view.map,
    status: view.battle ? 'playing' : view.players.length === 2 ? 'full' : 'open',
  }
}

function finish(data: RoomData, winner: number | undefined, reason: string, now: number) {
  const view = data.view
  data.lastActivity = now
  const name = winner === undefined ? '' : view.players[winner].name
  const team = view.players[0].name === view.players[1].name ? (winner ? ' (Orange)' : ' (Blue)') : ''
  view.result = { winner, message: (winner === undefined ? 'Draw' : name + team + ' wins') + ' · ' + reason }
  delete view.battle
  delete data.pausedAt
  view.ready = false
}

function leave(data: RoomData, side: number, reason: string, now: number) {
  if (data.view.battle) finish(data, 1 - side, reason, now)
  data.tokens.splice(side, 1)
  data.view.players.splice(side, 1)
  data.view.ready = false
  delete data.first
}

export function disconnect(data: RoomData, side: number, now: number) {
  const view = data.view
  view.players[side].awayUntil = now + RECONNECT_MS
  view.ready = false
  if (view.battle) data.pausedAt ??= now
}

export function nextDeadline(data: RoomData) {
  const { players, battle } = data.view
  return Math.min(
    ...players.map(p => p.awayUntil ?? Infinity),
    battle ? Infinity : data.lastActivity + IDLE_MS,
    data.pausedAt === undefined && battle ? battle.deadline : Infinity,
  )
}

export function expire(data: RoomData, now: number): (Change & { closed?: string }) | undefined {
  if (now < nextDeadline(data)) return
  const { players, battle } = data.view
  if (!battle && now >= data.lastActivity + IDLE_MS) {
    data.tokens.length = players.length = 0
    return { closed: 'Room closed due to inactivity' }
  }
  if (players.some(p => p.awayUntil)) {
    for (let i = players.length - 1; i >= 0; i--) {
      if ((players[i].awayUntil ?? Infinity) <= now) leave(data, i, 'Disconnected', now)
    }
    return {}
  }
  if (!battle) return
  const game = Match.restore(battle.board)
  const side = game.side
  if (++battle.misses[side] === 3) {
    finish(data, 1 - side, 'Three timeouts', now)
    return {}
  }
  game.skipTurn()
  battle.board = game.checkpoint()
  battle.opens = now
  battle.deadline = now + TURN_MS
  data.spent = 0
  return { notice: players[side].name + ' timed out (' + battle.misses[side] + '/3)' }
}

function start(data: RoomData, now: number) {
  const view = data.view
  const [host, guest] = view.players
  const map = view.map === 'random' ? arenaIds[Math.floor(Math.random() * arenaIds.length)] : view.map
  data.first = data.first === undefined ? Math.floor(Math.random() * 2) : 1 - data.first
  const game = new Match(
    'local',
    crypto.getRandomValues(new Uint32Array(1))[0],
    decodeRider(host.rider),
    decodeRider(guest.rider),
    [host.pack, guest.pack],
    map,
    data.first,
  )
  data.spent = 0
  view.ready = false
  delete view.result
  view.battle = {
    id: crypto.randomUUID(),
    board: game.checkpoint(),
    opens: now,
    deadline: now + TURN_MS,
    misses: [0, 0],
  }
}

export function command(data: RoomData, side: number, input: Command, now: number): Change | string {
  const view = data.view
  const { players, battle } = view
  if (input.type === 'leave') {
    leave(data, side, 'Opponent left', now)
    return {}
  }
  if (!battle) {
    if (input.type === 'map' && side === 0 && validMap(input.map)) {
      if (view.map !== input.map) view.ready = false
      view.map = input.map
    } else if (input.type === 'equip' && !(side && view.ready) && validLoadout(input.loadout)) {
      players[side].rider = input.loadout.rider
      players[side].pack = input.loadout.pack
    } else if (input.type === 'ready' && side === 1 && typeof input.ready === 'boolean' && input.map === view.map) {
      view.ready = input.ready
    } else if (
      input.type === 'start' &&
      side === 0 &&
      view.ready &&
      players.length === 2 &&
      !players.some(p => p.awayUntil)
    ) {
      start(data, now)
    } else return 'Room settings changed. Check the lobby.'
    data.lastActivity = now
    return {}
  }
  if (!('match' in input) || input.match !== battle.id) return 'That match is no longer active.'
  if (input.type === 'surrender') {
    finish(data, 1 - side, 'Surrender', now)
    return {}
  }
  if (
    (input.type !== 'move' && input.type !== 'fire') ||
    data.pausedAt !== undefined ||
    now < battle.opens ||
    now >= battle.deadline ||
    input.turn !== battle.board.turn ||
    side !== battle.board.side
  )
    return 'Wait for your turn.'
  const game = Match.restore(battle.board)
  const action: Action =
    input.type === 'move'
      ? { type: 'move', facing: input.facing, steps: input.steps }
      : { type: 'fire', angle: input.angle, weapon: input.weapon, slot: input.slot, charge: input.charge }
  if (!Number.isInteger(action.type === 'move' ? action.steps : action.charge)) return 'Invalid action.'
  const ticks = action.type === 'move' ? Math.abs(action.steps) : action.charge
  // Allow a short burst of batched input, but never more than the elapsed turn budget.
  if (data.spent + ticks > ((now - battle.opens + 200) * HZ) / 1000 || !play(game, action)) return 'Invalid action.'
  data.spent += ticks
  const duration = game.resolveAction()
  battle.board = game.checkpoint()
  if (action.type === 'move' && !duration) return { move: action }
  battle.opens = now + duration
  if (action.type === 'fire') {
    battle.misses[side] = 0
    battle.deadline = battle.opens + TURN_MS
  } else battle.deadline += duration
  data.spent = 0
  if (game.phase === 'finished') {
    const [left, right] = game.units
    const winner = left.hp ? 0 : right.hp ? 1 : undefined
    finish(data, winner, game.dropTime.some(Boolean) ? 'Ring out' : 'Knockout', now)
  }
  return { replay: { action, duration } }
}
