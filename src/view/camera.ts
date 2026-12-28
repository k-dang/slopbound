import tuning from '../game-feel.tuning.json'
import { RAD, STEP, type Match, type Point, type Shot } from '../game/match'
import { clamp, distance, MAP_SCALE, WIDTH } from '../game/terrain'
import { emitter, previousEmitter } from '../game/support'
import { orbitHeight } from '../game/weather'
import { replacesShot } from '../game/items'

export const RIDER_SIZE = 146
export const VIEW_WIDTH = 1600
export const FULL_MAP = VIEW_WIDTH / WIDTH
const groundLine = 620 * MAP_SCALE
export const UNDERCUT_FADE = 0.55

export class Camera {
  zoom = FULL_MAP
  requested = this.zoom
  center = WIDTH / 2
  lift = 0
  height = 900
  bottom = 760

  get markerInset() {
    return this.height > 1450 ? 168 : 88
  }

  get horizon() {
    return this.height < 1500 ? this.height * 0.57 : 855 + (this.height - 1500) * 0.39
  }

  reset(game: Match) {
    // In portrait, fit the opening pair with room for both health bars.
    this.zoom = this.requested = this.height > 1450 ? VIEW_WIDTH / (game.gap + 540) : FULL_MAP
    this.center = WIDTH / 2
    this.lift = 0
  }

  x(world: number) {
    return VIEW_WIDTH / 2 + (world - this.center) * this.zoom
  }
  y(world: number) {
    return this.horizon + (world - groundLine) * this.zoom + this.lift
  }
  worldX(x: number) {
    return this.center + (x - VIEW_WIDTH / 2) / this.zoom
  }

  adjust(delta: number) {
    // A long shot can limit the actual zoom. The first step back should still zoom out.
    const from = delta < 0 ? Math.min(this.requested, this.zoom) : this.requested
    this.requested = clamp(from + delta * FULL_MAP, FULL_MAP, 1.9 * FULL_MAP)
  }

  follow(game: Match) {
    const a = game.active.x,
      b = game.target.x
    const flight = game.phase === 'flight' ? game.volley : undefined
    let high = Infinity,
      west = Infinity,
      east = -Infinity
    let sourceY = replacesShot(game.item)
      ? Infinity
      : (emitter(game.active.loadout.mobile, game.weapon, game.muzzle)?.y ?? Infinity)
    if (game.weather.kind === 'orbit') sourceY = Math.min(sourceY, orbitHeight)
    if (flight) {
      for (const targets of [flight.shots, flight.fuses]) {
        for (const { x, y } of targets) {
          high = Math.min(high, y)
          west = Math.min(west, x)
          east = Math.max(east, x)
        }
      }
      sourceY = Math.min(sourceY, previousEmitter(flight)?.y ?? Infinity)
      for (const fuse of flight.fuses) {
        if ('from' in fuse && fuse.kind !== 'lightning') sourceY = Math.min(sourceY, fuse.from.y)
      }
    }
    // Reserve the header and active marker above the higher rider on short screens.
    const surfaceA = game.feet(game.side),
      surfaceB = game.feet(1 - game.side)
    const head = Math.min(surfaceA, surfaceB) - RIDER_SIZE
    let feet = Math.max(surfaceA, surfaceB)
    let drilling = false
    if (game.volley?.mobile === 'Quarry' && (flight || game.phase === 'impact')) {
      const include = (s: Shot, live: boolean) => {
        drilling = true
        // Lead each drill by the camera's easing time and keep both trails in frame.
        const ahead = s.x + (live ? s.vx / 10 : 0)
        west = Math.min(west, s.x, ahead)
        east = Math.max(east, s.x, ahead)
        feet = Math.max(feet, s.y + 38 + Math.max(0, s.vy) / 13)
        if (s.tunnel) for (const p of s.trail) feet = Math.max(feet, p.y + 20)
      }
      if (flight) for (const s of flight.shots) if (s.launch.weapon === 'signature') include(s, true)
      const exit = game.volley.exit
      if (exit && (game.volley.ticks - exit.tick + (flight ? 0 : game.ticks)) * STEP < UNDERCUT_FADE)
        include(exit.shot, false)
    }
    // The source of an incoming strike is part of the player's aim information.
    const skyMargin = 166
    const overhead = sourceY < feet
    let clearance = 216
    if (game.terrain.arch && this.requested === FULL_MAP) {
      // On short screens use the space beside the wind dial to keep the landing deck in view.
      const nearest = Math.min(Math.abs(a - WIDTH / 2), Math.abs(b - WIDTH / 2))
      clearance -= clamp(nearest - 150, 0, 84)
      const deck = game.terrain.base.surface[WIDTH / 4]
      // Frame both riders and the satellite before reserving extra space for the lower deck.
      const room = Math.min(
        head + (this.bottom - clearance) / FULL_MAP,
        sourceY + (this.bottom - skyMargin - 70) / FULL_MAP,
      )
      feet = Math.max(feet, Math.min(deck + 50, room))
    }
    // An outward shot needs room for the dial beyond the active mobile.
    const aiming = game.phase === 'aim' || game.phase === 'charge'
    const outward = aiming && (a - b) * game.facing > 0
    const margin = this.markerInset
    const reach = 140
    const pair = (VIEW_WIDTH - 2 * margin) / game.gap
    const footRoom = overhead ? clamp(this.bottom - skyMargin - (feet - sourceY) * FULL_MAP, 0, 70) : 0
    const fit = Math.min(
      pair,
      outward ? (VIEW_WIDTH - margin) / (game.gap + reach) : Infinity,
      (this.bottom - clearance) / (feet - head),
      overhead ? (this.bottom - skyMargin - footRoom) / (feet - sourceY) : Infinity,
    )
    let target = Math.min(this.requested, Math.max(FULL_MAP, fit))
    const top = this.horizon
    const transforming = flight?.burst && (flight.mobile === 'Bastion' || flight.mobile === 'Sirocco')
    const shotMargin = transforming ? 202 : 157
    if (high < groundLine) target = clamp((top - shotMargin) / (groundLine - high), FULL_MAP, target)
    if (east > west) target = Math.min(target, Math.max(FULL_MAP, 1472 / (east - west)))
    this.zoom += (target - this.zoom) * 9 * STEP
    const half = VIEW_WIDTH / (2 * this.zoom)
    let focus = (a + b) * 0.5
    if (outward) {
      const aim = a + game.facing * reach
      focus = clamp(focus, aim - half, aim + half)
    }
    if (flight || drilling) {
      const pad = Math.min(drilling ? 245 / this.zoom : 64, Math.max(0, half - (east - west) / 2))
      focus = clamp(focus, east - half + pad, west + half - pad)
    }
    this.center = clamp(this.center + (focus - this.center) * 10 * STEP, half, WIDTH - half)
    const lower = clearance - top - (head - groundLine) * this.zoom
    const upper = this.bottom - footRoom - top - (feet - groundLine) * this.zoom
    const reserve = overhead ? skyMargin - top - (sourceY - groundLine) * this.zoom : 0
    let shift = clamp(Math.max(0, reserve), lower, upper)
    if (flight) shift = Math.max(shift, shotMargin - top - (high - groundLine) * this.zoom)
    this.lift += (shift - this.lift) * 13 * STEP
  }

  dial(game: Match) {
    const origin = game.muzzle
    const x = this.x(origin.x)
    const room = game.facing > 0 ? VIEW_WIDTH - x : x
    const desired = clamp(game.gap - 106, 44, 98) * this.zoom
    const radius = Math.max(16, Math.min(room - 10, this.height > 1450 ? Math.max(120, desired) : desired))
    return { x, y: this.y(origin.y), radius, facing: game.facing }
  }

  pickAngle(game: Match, cursor: Point, dragging: boolean) {
    const dial = this.dial(game)
    const dx = (cursor.x - dial.x) * dial.facing
    const dy = dial.y - cursor.y
    const r = distance(dx, dy)
    const angle = Math.atan2(dy, dx) / RAD
    const [min, max] = game.elevation()
    if (
      r < tuning.releaseAim.centerDeadZoneViewPx ||
      (!dragging && (angle < min - 6 || angle > max + 6 || r > dial.radius + 14))
    )
      return
    return angle
  }
}
