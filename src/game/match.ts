import { displayPoints } from './points'
import { windAt, type Wind } from './wind'
import { clamp, Terrain, WIDTH, type ArenaId } from './terrain'
import { cpuPack, items, packItems, replacesShot, starter, type Item, type PackedItem } from './items'
import { kits, locomotion, mobiles, pilot, rival, type Outfit, type Weapon } from './riders'
import { HZ, RAD, STEP, Volley, muzzleFor } from './flight'
import type { Mine } from './projectile'
import { onMine } from './ground'
import { moonRecovery, weatherSequence, type Cell, type Weather } from './weather'

export { HZ, RAD, STEP, type Point, type Shot } from './flight'
export type { Weapon } from './riders'
const chargeRate = 0.55
export const FULL_CHARGE = Math.ceil(HZ / chargeRate)
const impactTicks = Math.ceil(1.18 * HZ)
export type Mode = 'solo' | 'practice' | 'local'
type Phase = 'aim' | 'charge' | 'flight' | 'impact' | 'finished'
export type Cue =
  | 'swap'
  | 'launch'
  | 'round'
  | 'skip'
  | 'dig'
  | 'stick'
  | 'bank'
  | 'split'
  | 'blast'
  | 'hit'
  | 'miss'
  | 'win'
  | 'lose'
  | 'chime'

export class Unit {
  x: number
  facing: 1 | -1
  loadout: Outfit
  hp: number
  shield: number
  onArch = false
  frost = 0
  readyAt = 0
  angle = 48
  weapon: Weapon = 'signature'
  energy = 0
  last?: { angle: number; power: number }

  readonly items: PackedItem[]

  constructor(x: number, loadout: Outfit, facing: 1 | -1, pack: readonly Item[] = starter) {
    this.items = packItems(pack)
    this.x = x
    this.facing = facing
    this.loadout = { ...loadout }
    const kit = kits[loadout.mobile]
    this.hp = kit.maxHp
    this.shield = kit.shield ?? 0
  }
}

export class Match {
  readonly units: [Unit, Unit]
  readonly mode: Mode
  readonly terrain: Terrain
  private seed: number
  private readonly initialSeed: number
  private readonly skies: Generator<Cell, never>
  readonly forecast: Cell[]
  healed = 0
  private planning?: Generator<void>
  private plan = {
    angle: 48,
    power: 0.5,
    weapon: 'signature' as Weapon,
    item: undefined as PackedItem | undefined,
  }
  turn = 0
  private current = 0
  mines: Mine[] = []
  private baseWind: Wind
  armed?: PackedItem
  itemHP = 0
  phase: Phase = 'aim'
  ticks = 0
  fuel: number
  power = 0
  volley?: Volley
  get shot() {
    return this.volley?.focus
  }
  get contact() {
    return this.volley?.contact
  }
  readonly damage = [0, 0]
  readonly fall = [0, 0]
  readonly dropTime = [0, 0]
  missed = false
  offset = 0

  constructor(
    mode: Mode,
    seed: number,
    first = pilot,
    second?: Outfit,
    packs: readonly [readonly Item[], readonly Item[]] = [starter, starter],
    map: ArenaId = 'bay',
    firstSide = 0,
  ) {
    this.mode = mode
    this.initialSeed = this.seed = seed
    this.current = firstSide
    const opponents = mobiles.filter(m => m !== first.mobile)
    const cpuMobile = opponents[(seed >>> 8) % opponents.length]
    const other = second ?? (mode === 'solo' ? { ...rival, mobile: cpuMobile } : rival)
    this.terrain = new Terrain(map)
    const [left, right] = this.terrain.spawn
    this.skies = weatherSequence(seed, this.terrain.spawn)
    this.forecast =
      mode === 'practice'
        ? [{ kind: 'clear', x: WIDTH / 2, endsAt: Infinity }]
        : Array.from({ length: 3 }, () => this.skies.next().value)
    this.units = [new Unit(left, first, 1, packs[0]), new Unit(right, other, -1, mode === 'solo' ? cpuPack : packs[1])]
    this.units.forEach((unit, side) => {
      unit.onArch = !!this.terrain.arch
      unit.angle = clamp(unit.angle, ...this.elevation(unit.weapon, false, side))
    })
    this.fuel = this.maxFuel
    if (mode === 'practice') this.refillPractice()
    this.baseWind = this.rollWind()
  }

  // Online checkpoints are always between actions. Animations and private aim drafts stay local.
  checkpoint() {
    return {
      map: this.terrain.id,
      initialSeed: this.initialSeed,
      seed: this.seed,
      wind: this.baseWind.strength,
      windAngle: this.baseWind.angle,
      turn: this.turn,
      side: this.side,
      fuel: this.fuel,
      healed: this.healed,
      units: structuredClone(this.units),
      mines: structuredClone(this.mines),
      cuts: this.terrain.cuts(),
      arch: this.terrain.arch?.cuts(),
    }
  }

  static restore(state: ReturnType<Match['checkpoint']>) {
    const [left, right] = state.units
    const game = new Match('local', state.initialSeed, left.loadout, right.loadout, [[], []], state.map, state.side)
    game.seed = state.seed
    game.turn = state.turn
    game.fuel = state.fuel
    game.healed = state.healed
    game.units.forEach((unit, i) => Object.assign(unit, structuredClone(state.units[i])))
    game.mines = structuredClone(state.mines)
    game.terrain.applyCuts(state.cuts)
    if (state.arch) game.terrain.arch?.applyCuts(state.arch)
    game.clampAim()
    game.advanceForecast()
    // Earlier checkpoints stored signed horizontal strength.
    game.baseWind = windAt(Math.abs(state.wind), state.windAngle ?? (state.wind < 0 ? 180 : 0))
    return game
  }

  private advanceForecast() {
    while (this.turn >= this.weather.endsAt) {
      this.forecast.shift()
      this.forecast.push(this.skies.next().value)
      if (this.weather.gust) this.baseWind = this.weather.gust
    }
  }

  private refillPractice() {
    this.units.forEach(unit => {
      const kit = kits[unit.loadout.mobile]
      unit.hp = kit.maxHp
      unit.shield = kit.shield ?? 0
    })
    if (this.active.loadout.mobile === 'Rune') this.target.shield = kits.Rune.shield ?? 0
  }

  private random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed >>> 16
  }

  private rollWind() {
    const strength = Math.abs((this.random() % 17) - 8)
    return windAt(strength, (this.seed >>> 8) % 360)
  }

  get side() {
    return this.current
  }
  get maxFuel() {
    return kits[this.active.loadout.mobile].maxFuel
  }
  get item() {
    return this.armed?.id
  }
  get weather() {
    return this.forecast[0]
  }
  get wind() {
    const wind = this.mode === 'practice' ? (this.weather.gust ?? this.baseWind) : this.baseWind
    return this.item === 'wind' ? windAt(wind.strength, (wind.angle + 180) % 360) : wind
  }
  set wind(value: Wind) {
    this.baseWind = value
  }
  get delay() {
    if (replacesShot(this.item)) return items[this.item].delay
    return kits[this.active.loadout.mobile][this.active.weapon].delay + (this.item ? items[this.item].delay : 0)
  }
  get secondShot() {
    return (this.phase === 'flight' || this.phase === 'impact') && !!this.volley?.latest.tick
  }
  get weapon(): Weapon {
    return this.secondShot ? this.volley!.weapon : this.active.weapon
  }
  get nextSide() {
    if (this.mode === 'practice') return 0
    return this.active.readyAt + this.delay < this.target.readyAt ? this.side : 1 - this.side
  }
  get facing() {
    return this.active.facing
  }
  get gap() {
    return Math.abs(this.target.x - this.active.x)
  }
  get active() {
    return this.units[this.side]
  }
  get target() {
    return this.units[1 - this.side]
  }
  get cpu() {
    return this.mode === 'solo' && this.side === 1
  }
  get ready() {
    return this.phase === 'aim' && !this.cpu && !this.fall[this.side]
  }
  get round() {
    return Math.floor(this.turn / 2) + 1
  }
  get sudden() {
    return this.mode !== 'practice' && this.round > 5
  }
  get superReady() {
    return this.mode === 'practice' || this.active.energy === 2
  }

  ground(side: number) {
    return this.terrain.layer(this.units[side].onArch)
  }
  feet(side: number) {
    return this.ground(side).floor(this.units[side].x)
  }

  stance(side: number) {
    const { x, facing, loadout } = this.units[side]
    const motion = locomotion(loadout.mobile)
    const offset = loadout.mobile === 'Helio' ? -11 : 0
    const half = motion === 'roll' ? 17 : 24
    const ground = this.ground(side)
    const front = ground.floor(x + facing * (offset + half))
    const back = ground.floor(x + facing * (offset - half))
    const limit = motion === 'hover' ? 0.43 : Math.tan(35 * RAD)
    const slope = clamp((front - back) / (2 * half), -limit, limit)
    const tilt = Math.atan(slope) * (motion === 'hover' ? 0.54 : 1)
    return { offset, slope, tilt }
  }

  hitAge(side: number) {
    const v = this.volley
    const hit = v?.lastHit[side]
    if (!v || !hit || (this.phase !== 'flight' && this.phase !== 'impact')) return Infinity
    return (v.ticks - hit.tick + (this.phase === 'impact' ? this.ticks : 0)) * STEP
  }

  setWeather(kind: Weather) {
    if (this.mode !== 'practice' || !this.ready) return
    this.forecast[0] = {
      kind,
      x: WIDTH / 2,
      endsAt: Infinity,
      gust: kind === 'meteor' ? windAt(8, this.baseWind.strength ? (this.baseWind.angle + 180) % 360 : 0) : undefined,
    }
    if (this.item && this.itemIssue(this.item)) this.armed = undefined
  }

  itemIssue(id: Item) {
    if (this.weather.kind === 'eclipse') return 'Eclipse locks items'
    if (id === 'wind' && !this.wind.strength) return 'No wind to reverse'
    if (id === 'blood' && this.active.hp <= 8) return `Blood Rush needs at least ${displayPoints(9)} HP`
    if ((id === 'patch' || id === 'repair') && this.active.hp >= kits[this.active.loadout.mobile].maxHp)
      return 'Already at full HP'
    if ((id === 'combo' || id === 'double') && this.active.weapon === 'super')
      return items[id].name + ' needs weapon 1 or 2'
    if (
      (id === 'blood' || id === 'power' || id === 'dig') &&
      this.active.loadout.mobile === 'Tinker' &&
      this.active.weapon === 'signature'
    )
      return 'Pick a weapon that explodes on impact'
  }

  arm(id: Item, slot?: number) {
    if (!this.ready) return
    if (this.armed?.id === id && (slot === undefined || this.armed.slot === slot)) {
      this.armed = undefined
      return
    }
    const entry = this.active.items.find(p => !p.used && p.id === id && (slot === undefined || p.slot === slot))
    if (!entry && this.mode !== 'practice') return 'No copies left'
    const issue = this.itemIssue(id)
    if (issue) return issue
    this.armed = entry ?? { id, slot: -1, used: false }
    this.clampAim()
  }

  outfit(look: Outfit) {
    if (!this.ready) return
    const unit = this.active
    const changed = unit.loadout.mobile !== look.mobile
    unit.loadout = { ...look }
    if (!changed) return
    if (this.mode === 'practice') {
      this.refillPractice()
      this.fuel = this.maxFuel
    } else {
      // A chassis swap can lower the limits, but never repairs or refuels a rider.
      const kit = kits[look.mobile]
      unit.hp = Math.min(unit.hp, kit.maxHp)
      unit.shield = Math.min(unit.shield, kit.shield ?? 0)
      this.fuel = Math.min(this.fuel, kit.maxFuel)
    }
    this.select('signature')
  }

  select(weapon: Weapon) {
    if (!this.ready || (weapon === 'super' && !this.superReady)) return
    this.active.weapon = weapon
    this.clampAim()
    if (this.item && this.itemIssue(this.item)) this.armed = undefined
  }

  elevation(weapon = this.active.weapon, combo = this.item === 'combo', side = this.side): [number, number] {
    const kit = kits[this.units[side].loadout.mobile]
    let [min, max] = kit[weapon].elevation
    if (combo && weapon !== 'super') {
      min = Math.max(kit.bolt.elevation[0], kit.signature.elevation[0])
      max = Math.min(kit.bolt.elevation[1], kit.signature.elevation[1])
    }
    // Screen Y grows down, while positive launch angles point up.
    const rise = Math.round(-this.stance(side).tilt / RAD)
    return [min + rise, max + rise]
  }

  private clampAim(degrees = this.active.angle) {
    this.active.angle = clamp(Math.round(degrees), ...this.elevation())
  }

  aim(degrees: number) {
    if (this.ready) this.clampAim(degrees)
  }

  turnAround() {
    if (!this.ready) return
    this.active.facing = this.facing === 1 ? -1 : 1
    this.clampAim()
  }

  positionTarget(x: number, onArch = !!this.terrain.arch?.hasGround(x)) {
    if (this.mode !== 'practice' || !this.ready) return
    const dest = clamp(x, 60, WIDTH - 60)
    if (!this.terrain.canPlace(dest, onArch, this.active.x)) return
    this.target.onArch = onArch && !!this.terrain.arch
    this.target.x = dest
    this.target.facing = dest < this.active.x ? 1 : -1
  }

  private move(direction: number): Cue | undefined {
    if (!direction || this.fuel <= 0 || this.fall[this.side]) return
    const unit = this.active
    const targetLeft = this.target.x < unit.x
    const limit = this.target.x + (targetLeft ? 150 : -150)
    const speed = 89 + (kits[unit.loadout.mobile].speed - 4) * 9
    // Charge for horizontal distance traveled, including partial steps at a boundary.
    const x = unit.x + Math.sign(direction) * Math.min(speed * STEP, this.fuel)
    const dest = clamp(x, targetLeft ? limit : 60, targetLeft ? WIDTH - 60 : limit)
    const onArch = this.terrain.step(unit.x, dest, unit.onArch)
    if (onArch === undefined) return
    if (this.mode !== 'practice') {
      this.fuel -= Math.abs(dest - unit.x)
      if (this.fuel < 1e-6) this.fuel = 0
    }
    const start = this.feet(this.side)
    const landing = unit.onArch && !onArch
    unit.x = dest
    unit.onArch = onArch
    if (!this.ground(this.side).hasGround(dest)) {
      this.volley = undefined
      this.missed = false
      this.damage.fill(0)
      this.phase = 'impact'
      this.ticks = 0
      this.settle(this.side, start)
      return 'hit'
    }
    this.clampAim()
    if (landing) this.settle(this.side, start)
    if (this.mines.some(m => m.owner !== this.side && onMine(this.terrain, m, dest, unit.onArch))) {
      this.volley = new Volley(this, 0, 0, this.terrain, true)
      this.damage.fill(0)
      this.phase = 'flight'
      this.ticks = 0
      return this.fly()
    }
  }

  private settle(side: number, previous: number) {
    const unit = this.units[side]
    this.fall[side] += this.feet(side) - previous
    if (!this.ground(side).hasGround(unit.x) && !this.dropTime[side]) {
      this.dropTime[side] = STEP
      unit.hp = unit.shield = 0
    }
  }

  get muzzle() {
    if (this.phase === 'flight' && this.volley) return this.volley.latest.muzzle
    return muzzleFor(this.active, this.terrain, this.item === 'teleport' ? 'teleport' : this.weapon)
  }

  private fly(): Cue | undefined {
    const v = this.volley!
    const before = v.blasts.length
    const left = this.feet(0),
      right = this.feet(1)
    const cue = v.tick()
    this.mines = v.mines
    for (let i = 0; i < 2; i++) {
      const unit = this.units[i]
      if (this.dropTime[i] || (v.blasts.length === before && unit.x === v.positions[i] && unit.onArch === v.onArch[i]))
        continue
      const delta = Math.min(unit.hp + unit.shield, v.damage[i] - this.damage[i])
      const blocked = unit.shield - v.shields[i]
      unit.shield = v.shields[i]
      unit.hp -= delta - blocked
      unit.frost = v.frost[i]
      unit.x = v.positions[i]
      unit.onArch = v.onArch[i]
      this.damage[i] += delta
      if (v.landing && i === v.owner) {
        unit.facing = unit.x < v.positions[1 - i] ? 1 : -1
        this.settle(i, v.landing.y)
      } else if (v.item === 'swap') {
        unit.facing = unit.x < v.positions[1 - i] ? 1 : -1
        // A mine may have removed the destination under the arriving rider.
        this.settle(i, i ? left : right)
      } else this.settle(i, i ? right : left)
    }
    if (!v.done) return cue
    this.phase = 'impact'
    this.ticks = 0
    this.missed = v.item === 'teleport' ? !v.landing : !v.blasts.length && !v.planted && v.item !== 'swap'
    this.offset = v.offset
    if (v.ambush) return 'hit'
    const unit = this.active
    if (!replacesShot(v.item)) unit.energy = v.burst ? 0 : Math.min(2, unit.energy + 1)
    if (this.mode === 'solo' && this.nextSide === 1 && this.units.every(u => u.hp)) this.planning = this.planTurn()
    if (v.item === 'swap' || v.landing) return this.damage.some(Boolean) ? 'hit' : 'swap'
    if (this.missed) return 'miss'
    if (v.blasts.length === before) return
    return this.damage.some(Boolean) ? 'hit' : 'blast'
  }

  private *planTurn() {
    // Simulate the next side of this round without changing the visible shooter or wind.
    const turn = this.turn + 1
    const weather = turn < this.weather.endsAt ? this.weather : this.forecast[1]
    const [target, cpu] = this.units
    const hp = this.startHP(cpu, weather)
    const weapon: Weapon = cpu.energy === 2 ? 'super' : cpu.energy ? 'bolt' : 'signature'
    const available = (id: Item) => weather.kind !== 'eclipse' && cpu.items.find(p => p.id === id && !p.used)
    const item =
      (hp <= kits[cpu.loadout.mobile].maxHp * 0.4 && available('repair')) ||
      (target.hp <= kits[target.loadout.mobile].maxHp * 0.35 && weapon !== 'super' && available('double')) ||
      (turn >= 4 && available('spark')) ||
      undefined
    const active = Object.assign({}, cpu, { hp, weapon, shield: this.recharge(cpu) })
    const units: [Unit, Unit] = [target, active]
    const next = {
      units,
      active,
      target,
      item: item?.id,
      wind: weather.gust ?? this.baseWind,
      weather,
      sudden: turn >= 10,
      terrain: this.terrain,
      mines: this.mines,
    }
    const preferred = 33 + (this.random() % 29)
    const ground = new Terrain(this.terrain.id)
    let best = Infinity
    const [min, max] = this.elevation(weapon, false, 1)
    let choice = { angle: clamp(45, min, max), power: 0.85 }
    let trials = 0
    for (let i = 0; i <= 8; i++) {
      const angle = Math.round(min + ((max - min) * i) / 8)
      for (let power = 8; power <= 100; power += 2) {
        // Three trials per tick fit up to 423 into the 142-tick impact animation.
        if (trials && trials % 3 === 0) yield
        trials++
        ground.copyFrom(this.terrain)
        const v = new Volley(next, angle, power / 100, ground)
        while (!v.done) v.tick()
        if (!v.blasts.length && !v.planted) continue
        const knockout = v.ground(0).hasGround(v.positions[0]) ? 0 : 200
        const selfDrop = v.ground(1).hasGround(v.positions[1]) ? 0 : 500
        let miss = v.closest
        if (v.planted)
          for (const mine of v.mines) {
            if (mine.owner === 1) miss = Math.min(miss, Math.abs(mine.x - target.x))
          }
        const score =
          miss + selfDrop - knockout - v.damage[0] * 4 + v.damage[1] * 7 + 0.25 * Math.abs(preferred - angle)
        if (score < best) {
          best = score
          choice = { angle, power: power / 100 }
        }
      }
    }
    // Give the computer a little more margin for error in the opening rounds.
    const error = ((this.random() % 101) - 50) * 0.001
    choice.power = clamp(choice.power + error * (turn < 6 ? 2.2 : 1.35), 0.06, 1)
    this.plan = { ...choice, weapon, item }
  }

  private startHP(unit: Unit, cell: Cell) {
    if (cell.kind !== 'moon') return unit.hp
    return Math.min(kits[unit.loadout.mobile].maxHp, unit.hp + moonRecovery(unit.loadout.mobile))
  }

  private recharge(unit: Unit) {
    return Math.min(kits[unit.loadout.mobile].shield ?? 0, unit.shield + 3)
  }

  skipTurn() {
    // A timeout yields the turn even when the opponent has accumulated a long delay.
    this.volley = undefined
    this.armed = undefined
    this.active.weapon = 'bolt'
    this.clampAim()
    this.active.readyAt = Math.max(this.active.readyAt, this.target.readyAt - this.delay)
    this.nextTurn()
  }

  resolveAction() {
    let ticks = 0
    while (this.phase === 'flight' || (this.phase === 'aim' && this.fall[this.side])) {
      this.tick()
      ticks++
    }
    if (this.phase === 'impact') {
      ticks += impactTicks
      this.nextTurn()
    }
    this.fall.fill(0)
    return Math.ceil((ticks * 1000) / HZ)
  }

  private nextTurn(): Cue | undefined {
    if (this.mode !== 'practice' && this.units.some(unit => !unit.hp)) {
      this.phase = 'finished'
      return this.units[0].hp || this.mode === 'local' ? 'win' : 'lose'
    }
    if (this.mode === 'practice') {
      this.refillPractice()
      if (this.dropTime.some(Boolean)) {
        this.terrain.restore()
        // A reset can close an opening above a rider or leave a natural gap.
        if (this.terrain.arch || this.units.some(unit => !this.terrain.hasGround(unit.x))) {
          this.units.forEach((unit, i) => {
            unit.x = this.terrain.spawn[i]
            unit.onArch = !!this.terrain.arch
            unit.facing = i === 0 ? 1 : -1
          })
        }
        this.mines = []
        this.units.forEach(unit => {
          unit.frost = 0
        })
        this.dropTime.fill(0)
        this.fall.fill(0)
      }
    }
    this.phase = 'aim'
    this.ticks = this.power = 0
    if (this.volley?.ambush) {
      this.clampAim()
      if (this.item && this.itemIssue(this.item)) this.armed = undefined
      return
    }
    const next = this.nextSide
    this.active.readyAt += this.delay
    if (this.mode !== 'practice' && this.active.weapon === 'super' && !replacesShot(this.item)) {
      this.active.weapon = 'signature'
      this.clampAim()
    }
    this.armed = undefined
    this.itemHP = 0
    this.current = next
    this.turn++
    this.healed = 0
    if (this.mode !== 'practice') {
      this.advanceForecast()
      this.healed = this.startHP(this.active, this.weather) - this.active.hp
      this.active.hp += this.healed
      this.active.shield = this.recharge(this.active)
    }
    this.fuel = this.maxFuel
    if (this.cpu) {
      this.active.weapon = this.plan.weapon
      this.armed = this.plan.item
    }
    this.clampAim()
  }

  pressFire() {
    if (this.ready) this.charge()
  }

  cancelCharge() {
    if (this.cpu || this.phase !== 'charge') return
    this.phase = 'aim'
    this.power = this.ticks = 0
  }

  private charge() {
    this.phase = 'charge'
    this.ticks = this.power = 0
  }

  releaseFire(): Cue | undefined {
    if (!this.cpu && this.phase === 'charge') return this.fire()
  }

  sampleCharge(seconds: number) {
    if (this.phase !== 'charge' || this.cpu || this.item === 'swap') return
    this.ticks = Math.min(FULL_CHARGE, Math.floor(seconds * HZ))
    this.updatePower()
  }

  private updatePower() {
    this.power = Math.min(this.ticks * STEP * (this.cpu ? 1.37 : chargeRate), 1)
  }

  private fire(): Cue {
    const unit = this.active
    this.missed = false
    this.damage.fill(0)
    this.fall.fill(0)
    if (this.armed && this.mode !== 'practice') this.armed.used = true
    const health = this.item === 'patch' ? 12 : this.item === 'repair' ? 25 : this.item === 'blood' ? -8 : 0
    this.itemHP = Math.min(kits[unit.loadout.mobile].maxHp - unit.hp, health)
    unit.hp += this.itemHP
    if (this.item !== 'swap') unit.last = { angle: unit.angle, power: this.power }
    this.volley = new Volley(this, unit.angle, this.power)
    this.phase = 'flight'
    this.ticks = 0
    return this.item === 'swap' ? 'swap' : 'launch'
  }

  tick(move = 0): Cue | undefined {
    if (this.phase === 'finished') return
    this.ticks++
    for (let i = 0; i < 2; i++) {
      if (this.dropTime[i]) this.dropTime[i] += STEP
      else this.fall[i] = Math.max(0, this.fall[i] - (this.fall[i] > 120 ? 450 : 260) * STEP)
    }
    switch (this.phase) {
      case 'aim':
        if (this.cpu) {
          this.active.angle += clamp(this.plan.angle - this.active.angle, -75 * STEP, 75 * STEP)
          if (this.ticks >= 1.05 * HZ) this.charge()
        } else return this.move(move)
        break
      case 'charge': {
        if (this.item === 'swap') return
        this.updatePower()
        if (this.cpu && this.power >= this.plan.power) {
          this.power = this.plan.power
          return this.fire()
        }
        break
      }
      case 'flight':
        return this.fly()
      case 'impact':
        if (this.planning?.next().done) this.planning = undefined
        if (!this.planning && this.ticks >= impactTicks) return this.nextTurn()
    }
  }
}
