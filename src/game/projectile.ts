import type { Wind } from './wind'
import type { Weapon } from './riders'

export const HZ = 120
export const STEP = 1 / HZ
export const ARM_TICKS = 2 * HZ
export const TRAIL_TICKS = 54
export const BRAID_TICKS = 112
export const RAD = Math.PI / 180
export type Point = { x: number; y: number }

// A projectile and all its delayed effects belong to the same launch, even in Mix Shot.
export type Launch = {
  weapon: Weapon
  muzzle: Point
  tick: number
  damage: number[]
  weatherDamage: number[]
  bladeHit?: boolean
}
export type Payload = Point & { launch: Launch }

export type Beam = Payload & {
  weather?: boolean
  kind: 'laser' | 'lightning' | 'blade' | 'dive'
  from: Point
  damage: number
  tick: number
}
export type Mine = Point & { owner: number }
export type Burst = {
  weather?: boolean
  effect?: 'primer' | 'mine' | 'frost' | 'drain' | 'dispel' | 'field' | 'pull' | 'push' | 'laser' | 'lightning'
  from?: Point
}
export type Blast = Point & Burst & { tick: number; radius: number; crater: number; weapon: Weapon }
export type Fuse =
  | (Payload & {
      tick: number
      kind: 'echo' | 'chain' | 'plant'
    })
  | Beam

export class Shot {
  x: number
  y: number
  vx: number
  vy: number
  ticks = 0
  tunnel = false
  triggered = false
  hops = 0
  lane = 0
  offset = 0
  impactTick = 0
  offsetX = 0
  groundedAt = 0
  lastBite = -Infinity
  inside = 0
  force = 0
  charged = false
  reflections = 0
  weatherHit = false
  strike?: Beam
  readonly trail: Point[] = []
  readonly launch: Launch

  constructor(origin: Point, vx: number, vy: number, launch: Launch) {
    this.launch = launch
    this.x = origin.x
    this.y = origin.y
    this.vx = vx
    this.vy = vy
  }

  integrate(wind: Wind, gravity = 1, drift = 1) {
    const scale = 4.8 * drift
    this.vx = Math.fround(this.vx + wind.x * scale * STEP)
    this.vy = Math.fround(this.vy + (425 * gravity + wind.y * scale) * STEP)
    this.x = Math.fround(this.x + this.vx * STEP)
    this.y = Math.fround(this.y + this.vy * STEP)
  }
}
