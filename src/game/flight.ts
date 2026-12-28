import type { Match, Cue, Unit } from './match'
import type { Item } from './items'
import { kits, type Mobile, type Weapon } from './riders'
import { clamp, distance, MAP_SCALE, Terrain } from './terrain'
import {
  BRAID_TICKS,
  HZ,
  RAD,
  Shot,
  TRAIL_TICKS,
  type Point,
  type Blast,
  type Burst,
  type Mine,
  type Fuse,
  type Launch,
  type Payload,
} from './projectile'
import { advancePayload, deploy, physical } from './payloads'
import { resolveBeam } from './support'
import { advanceMines, plant, slideRiders } from './ground'

export { HZ, STEP, RAD, Shot, type Point } from './projectile'
export const SWAP_TICKS = 50
export const DISPEL_RADIUS = 190
const FOLLOW_UP_TICKS = HZ
export type Contact = Point & { tick: number; kind: 'skip' | 'dig' | 'exit' | 'split' | 'stick' | 'bank' }
type Battlefield = Pick<Match, 'units' | 'active' | 'target' | 'wind' | 'sudden' | 'terrain' | 'mines' | 'weather'> & {
  item?: Item
}

export function muzzleFor(
  unit: Unit,
  terrain: Terrain,
  weapon: Weapon | 'teleport',
  position = unit.x,
  onArch = unit.onArch,
): Point {
  const ground = terrain.layer(onArch)
  const x = position + unit.facing * 34
  const height = unit.loadout.mobile === 'Floe' && weapon !== 'teleport' ? (weapon === 'bolt' ? 65 : 20) : 32
  const y = ground.floor(position) - height
  return { x, y: ground.hasGround(x) ? Math.min(y, ground.floor(x) - 8) : y }
}

// A volley lasts until every projectile and fuse has resolved. CPU trials use a
// scratch copy of the ground so later rounds see exactly the same craters.
export class Volley {
  readonly shots: Shot[] = []
  private readonly queued: { tick: number; shot: Shot }[] = []
  muzzleTick = 0
  readonly blasts: Blast[] = []
  readonly fuses: Fuse[] = []
  readonly damage = [0, 0]
  readonly lastHit: { tick: number; launchTick: number; otherDamage: number }[] = []
  trick?: string
  readonly item?: Item
  readonly mobile: Mobile
  latest: Launch
  private followUp?: { weapon: Weapon; vx: number; vy: number; health: number[] }
  readonly burst: boolean
  readonly game: Battlefield
  readonly terrain: Terrain
  readonly facing: number
  private readonly angle: number
  readonly owner: number
  readonly ambush: boolean
  readonly mines: Mine[]
  readonly positions: number[]
  readonly onArch: boolean[]
  readonly shields: number[]
  readonly shieldBreak = [-Infinity, -Infinity]
  readonly frost: number[]
  readonly pull = [0, 0]
  planted = 0
  private readonly live: boolean
  private cue?: Cue
  private last: Shot
  private strike?: Point
  private striking = false
  contact?: Contact
  exit?: { shot: Shot; tick: number }
  landing?: Point
  ticks = 0
  closest = Infinity
  offset = 0

  constructor(game: Battlefield, angle: number, power: number, terrain = game.terrain, ambush = false) {
    this.game = game
    this.terrain = terrain
    this.live = terrain === game.terrain
    this.facing = game.active.facing
    this.angle = angle
    this.owner = game.units.indexOf(game.active)
    this.ambush = ambush
    this.item = ambush ? undefined : game.item
    this.mobile = ambush ? 'Tinker' : game.active.loadout.mobile
    const weapon = ambush ? 'signature' : this.item === 'teleport' ? 'bolt' : game.active.weapon
    this.mines = game.mines.map(m => ({ ...m }))
    this.positions = game.units.map(u => u.x)
    this.onArch = game.units.map(u => u.onArch)
    this.shields = game.units.map(u => u.shield)
    this.frost = game.units.map(u => u.frost)
    this.burst = weapon === 'super'
    const speed = 215 + power * 865
    const vx = this.facing * Math.cos(angle * RAD) * speed,
      vy = -Math.sin(angle * RAD) * speed
    this.latest = this.launch(weapon)
    this.last = new Shot(this.latest.muzzle, vx, vy, this.latest)
    if (this.item === 'teleport') this.shots.push(this.last)
    else if (!ambush && this.item !== 'swap') deploy(this, this.last)
    if (this.item === 'double' || this.item === 'combo') {
      const second = this.item === 'double' ? weapon : weapon === 'bolt' ? 'signature' : 'bolt'
      this.followUp = { weapon: second, vx, vy, health: game.units.map(u => u.hp + u.shield) }
    }
  }

  private launch(weapon: Weapon): Launch {
    const muzzle = muzzleFor(
      this.game.active,
      this.terrain,
      this.item === 'teleport' ? 'teleport' : weapon,
      this.positions[this.owner],
      this.onArch[this.owner],
    )
    return { weapon, muzzle, tick: this.ticks, damage: [0, 0], weatherDamage: [0, 0] }
  }

  get weapon() {
    return this.latest.weapon
  }

  // All rounds in a salvo share the launch's muzzle and damage allowance.
  release(shot: Shot, delay = 0) {
    if (delay) this.queued.push({ tick: this.ticks + delay, shot })
    else {
      this.shots.push(shot)
      this.muzzleTick = this.ticks
    }
  }

  get focus() {
    return this.shots[0] ?? this.last
  }
  get done() {
    if (this.item === 'swap' && this.ticks < SWAP_TICKS) return false
    return !this.followUp && this.settled && (!this.ambush || this.ticks > 0)
  }

  private get settled() {
    return !this.shots.length && !this.queued.length && !this.fuses.length && !this.pull[0] && !this.pull[1]
  }

  ground(i: number) {
    return this.terrain.layer(this.onArch[i])
  }

  separation(s: Point, unit: Unit) {
    const i = unit === this.game.units[0] ? 0 : 1
    const x = this.positions[i],
      ground = this.ground(i)
    if (!ground.hasGround(x)) return Infinity
    return distance(s.x - x, s.y - ground.floor(x) + 40)
  }

  direct(s: Payload) {
    // Each round needs time to leave its own muzzle. Secondary strikes and
    // droplets are already downrange when they form and can hit either rider.
    const age = s instanceof Shot && !s.strike && !s.triggered ? s.ticks : this.ticks - s.launch.tick
    return this.separation(s, this.game.target) < 39 || (age > 0.32 * HZ && this.separation(s, this.game.active) < 38)
  }

  mark(p: Point, kind: Contact['kind']) {
    this.contact = { x: p.x, y: p.y, tick: this.ticks, kind }
    if (kind !== 'exit') this.cue = kind
    if (kind === 'stick' && this.item === 'spark') this.strike ??= { x: p.x, y: p.y }
  }

  private trickShot(p: Point, launch: Launch) {
    if (p instanceof Shot && !p.strike && p.vx * this.facing < 0) {
      if ((this.positions[1 - this.owner] - launch.muzzle.x) * this.facing < 0) return 'Backshot!'
      if (this.mobile === 'Sirocco') return 'Boomerang!'
    }
    if (this.angle >= 66 && this.ticks - launch.tick >= HZ) return this.angle >= 80 ? 'Ultra high!' : 'High arc!'
  }

  blast(p: Point & { launch?: Launch }, damage: number, radius: number, crater: number, burst: Burst = {}) {
    const { effect } = burst
    const launch = p.launch ?? this.latest
    const { x, y } = p
    const game = this.game
    // A pre-existing mine can go off during any shot. It never inherits the shooter's item.
    const item = effect === 'mine' || burst.weather ? undefined : this.item
    if (item === 'spark') this.strike ??= { x, y }
    const force = p instanceof Shot ? p.force : 0
    const boost = (item === 'power' || item === 'blood' ? 1.33 : 1) * (1 + force)
    // Rider hitboxes and splash stay in world units. Excavation follows the scale of the rock layers.
    const cut = crater * MAP_SCALE * (item === 'dig' ? 1.25 : 1)
    this.blasts.push({ x, y, radius, crater: cut, tick: this.ticks, weapon: launch.weapon, ...burst })
    this.cue = 'blast'
    game.units.forEach((unit, i) => {
      const d = this.separation(p, unit)
      if (unit === game.target && d < this.closest) {
        this.closest = d
        this.offset = Math.round((x - unit.x) * this.facing)
      }
      const strength = clamp((radius - d) / (radius - 39), 0, 1)
      let armor = 1 - (kits[unit.loadout.mobile].armor - 3) * 0.04
      if (this.frost[i] && (effect === 'mine' || physical(this.mobile, launch.weapon)))
        armor *= 1 + 0.12 * this.frost[i]
      if (effect === 'frost' && strength > 0) this.frost[i] = Math.min(3, this.frost[i] + (this.burst ? 2 : 1))
      const stripped = effect === 'dispel' && d < DISPEL_RADIUS ? this.shields[i] : 0
      const multiplier = game.sudden ? 2 : 1
      // The first weather bolt must not eat into the rest of a volley’s damage allowance.
      const spent = burst.weather ? launch.weatherDamage[i] : launch.damage[i] - launch.weatherDamage[i]
      const cap = burst.weather ? 16 : Math.round((this.burst ? 65 : 50) * boost) + (this.striking ? 16 : 0)
      const amount = Math.min(
        Math.max(0, cap * multiplier - spent),
        stripped + Math.round(damage * strength * armor * boost * multiplier),
      )
      if (this.shields[i] && amount >= this.shields[i]) this.shieldBreak[i] = this.ticks
      this.shields[i] = Math.max(0, this.shields[i] - amount)
      if (burst.weather) launch.weatherDamage[i] += amount
      launch.damage[i] += amount
      this.damage[i] += amount
      if (amount) {
        if (this.live && unit.hp > 0) {
          if (i !== this.owner && effect !== 'mine' && !burst.weather) this.trick ??= this.trickShot(p, launch)
          this.lastHit[i] = {
            tick: this.ticks,
            launchTick: launch.tick,
            otherDamage: this.damage[i] - launch.damage[i],
          }
        }
        this.cue = 'hit'
      }
    })
    if (cut) {
      this.terrain.crater(x, y, cut)
      // Resolve the drop now so the next projectile in the volley can reach the deck.
      if (this.terrain.arch)
        for (let i = 0; i < 2; i++) {
          if (this.onArch[i] && !this.terrain.arch.hasGround(this.positions[i])) this.onArch[i] = false
        }
    }
  }

  schedule(p: Payload, kind: Exclude<Fuse, { from: Point }>['kind'], delay: number) {
    this.fuses.push({ x: p.x, y: p.y, launch: p.launch, tick: this.ticks + delay, kind })
  }

  private detonate(f: Fuse) {
    if ('from' in f) return resolveBeam(this, f)
    switch (f.kind) {
      case 'plant':
        plant(this, f)
        break
      case 'echo':
        this.blast(f, 11, 124, 0)
        break
      case 'chain': {
        const ground = this.terrain.beneath(f.x, f.y)
        if (ground.hasGround(f.x)) {
          f.y = Math.min(ground.floor(f.x), f.y + 48)
          this.blast(f, 16, 109, 54)
        }
        break
      }
    }
  }

  tick() {
    this.ticks++
    this.cue = undefined
    if (this.item === 'swap') {
      if (this.ticks < SWAP_TICKS) return
      this.positions.reverse()
      this.onArch.reverse()
    }
    if (this.pull[0] || this.pull[1]) slideRiders(this)
    if (this.mines.length && this.item !== 'teleport') advanceMines(this)
    for (let i = this.fuses.length - 1; i >= 0; i--) {
      const f = this.fuses[i]
      if (this.ticks >= f.tick) {
        this.fuses.splice(i, 1)
        this.detonate(f)
      }
    }
    // A child begins moving on the next tick, regardless of its parent's index.
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]
      if (this.live) {
        // Undercut shows the whole path from entry until the exit flash fades.
        const braid = s.launch.weapon === 'signature' && (this.mobile === 'Rune' || this.mobile === 'Rill')
        const length = this.item === 'teleport' ? 36 : braid ? BRAID_TICKS : TRAIL_TICKS
        if (s.trail.length >= length && !s.tunnel) s.trail.shift()
        s.trail.push({ x: s.x, y: s.y })
      }
      s.ticks++
      if (advancePayload(this, s)) {
        this.shots.splice(i, 1)
        this.last = s
      }
    }
    while (this.queued[0]?.tick === this.ticks) {
      this.release(this.queued.shift()!.shot)
      this.cue ??= 'round'
    }
    // Check the destination on the landing tick, before the turn can end.
    if (this.mines.length && this.item === 'teleport') advanceMines(this)
    // Wait for the original volley so the bolt can strike inside the new crater.
    if (this.strike && !this.striking && this.settled) {
      const { x, y } = this.strike
      this.striking = true
      this.fuses.push({
        x,
        y,
        launch: this.latest,
        from: { x, y: y - 480 },
        kind: 'lightning',
        damage: 16,
        tick: this.ticks + 24,
      })
    }
    // A short shot can settle or knock someone out before the next launch.
    const next = this.followUp
    if (next && (this.ticks === FOLLOW_UP_TICKS || this.settled)) {
      if (next.health.some((hp, i) => this.damage[i] >= hp || !this.ground(i).hasGround(this.positions[i]))) {
        this.followUp = undefined
      } else if (this.ticks === FOLLOW_UP_TICKS) {
        this.followUp = undefined
        this.latest = this.launch(next.weapon)
        deploy(this, new Shot(this.latest.muzzle, next.vx, next.vy, this.latest))
        return 'launch'
      }
    }
    return this.cue
  }
}
