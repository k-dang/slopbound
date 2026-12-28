import type { Item } from '../game/items'
import { FULL_CHARGE, type Match, type Weapon } from '../game/match'
import type { ArenaId } from '../game/terrain'

export const TURN_MS = 20_000
export const RECONNECT_MS = 60_000
export const MOVE_TICKS = 8
export const CODE_LENGTH = 10
export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export type MapChoice = ArenaId | 'random'
export type Loadout = { rider: number; pack: Item[] }
export type Profile = Loadout & { name: string }
export type Settings = { name: string; private: boolean; map: MapChoice }
export type Join = { type: 'join'; profile: Profile; settings?: Settings } | { type: 'resume'; token: string }
export type Move = { type: 'move'; steps: number; facing: 1 | -1 }
export type Fire = { type: 'fire'; weapon: Weapon; slot?: number; angle: number; charge: number }
export type Action = Move | Fire
export type Command =
  | { type: 'leave' }
  | { type: 'start' }
  | { type: 'surrender'; match: string }
  | { type: 'ready'; ready: boolean; map: MapChoice }
  | { type: 'map'; map: MapChoice }
  | { type: 'equip'; loadout: Loadout }
  | (Action & { match: string; turn: number })

export type Listing = {
  code: string
  name: string
  host: string
  map: MapChoice
  status: 'open' | 'full' | 'playing'
}
export type Battle = {
  id: string
  board: ReturnType<Match['checkpoint']>
  opens: number
  deadline: number
  misses: number[]
}
export type RoomView = Settings & {
  code: string
  players: (Profile & { awayUntil?: number })[]
  ready: boolean
  battle?: Battle
  result?: { winner?: number; message: string }
}
export type Update = {
  type: 'state'
  room: RoomView
  you: number
  now: number
  token?: string
  replay?: { action: Action; duration: number }
  notice?: string
}
export type ServerMessage = Update | Move | { type: 'error'; message: string }

// Both the room and the watching browser run the same fixed steps for an accepted action.
export function play(game: Match, action: Action) {
  if (!game.ready) return false
  if (action.type === 'move') {
    if (
      !Number.isInteger(action.steps) ||
      Math.abs(action.steps) > MOVE_TICKS ||
      (action.facing !== 1 && action.facing !== -1)
    )
      return false
    if (game.facing !== action.facing) game.turnAround()
    for (let i = 0; i < Math.abs(action.steps) && game.ready; i++) game.tick(Math.sign(action.steps))
    return true
  }
  const { angle, charge, weapon, slot } = action
  if (
    !Number.isInteger(angle) ||
    !Number.isInteger(charge) ||
    charge < 0 ||
    charge > FULL_CHARGE ||
    !(weapon === 'bolt' || weapon === 'signature' || (weapon === 'super' && game.superReady))
  )
    return false
  const entry = game.active.items.find(p => p.slot === slot && !p.used)
  if (slot !== undefined && !entry) return false
  const [min, max] = game.elevation(weapon, entry?.id === 'combo')
  if (angle < min || angle > max) return false
  game.select(weapon)
  if (entry && game.arm(entry.id, slot)) return false
  game.aim(angle)
  game.pressFire()
  for (let i = 0; i < charge; i++) game.tick()
  game.releaseFire()
  return true
}
