import { Container, Graphics, Sprite } from 'pixi.js'
import type { Mobile, Outfit } from '../game/riders'
import { type Match, STEP } from '../game/match'
import { SWAP_TICKS } from '../game/flight'
import { clamp } from '../game/terrain'
import { Mount } from './mount'
import { type Art, riderLayers } from './atlas'

function locomotion(mobile: Mobile) {
  switch (mobile) {
    case 'Bastion':
    case 'Ruckus':
    case 'Helio':
    case 'Tumbler':
      return 'roll'
    case 'Rill':
      return 'swim'
    case 'Beacon':
    case 'Sirocco':
    case 'Flux':
    case 'Flare':
      return 'hover'
    default:
      return 'walk'
  }
}

export class Rider {
  readonly root = new Container()
  private readonly shadow = new Graphics().ellipse(0, -3, 157, 17).fill({ color: 0x28173b, alpha: 0.38 })
  private readonly parts = new Container()
  private readonly mount: Mount
  private readonly pilot = new Container()
  private readonly wake = new Graphics()
  private readonly motes: { x: number; y: number; age: number; direction: number; index: number }[] = []
  private lastGame?: Match
  private lastMobile?: Outfit['mobile']
  private lastTime = 0
  private lastX = 0
  private travel = 0
  private strokes = 0
  private speed = 0
  private lean = 0
  private step = 0
  private readonly layers
  private readonly art: Art

  constructor(art: Art) {
    this.art = art
    this.mount = new Mount(art.pieces)
    this.root.addChild(this.shadow, this.wake, this.parts)
    this.parts.pivot.set(256, 475)
    this.parts.addChild(this.mount.root, this.pilot)
    this.layers = Array.from({ length: 5 }, () => this.pilot.addChild(new Sprite()))
  }

  // Spawn by distance, keep the wake in world space as the rider changes speed or reverses.
  private trail(
    mobile: Outfit['mobile'],
    x: number,
    feet: number,
    dx: number,
    dt: number,
    facing: number,
    scale: number,
    steel: boolean,
  ) {
    const g = this.wake.clear()
    const motion = locomotion(mobile)
    const dust = motion === 'roll' || motion === 'walk'
    if (Math.floor(this.travel / 6) !== Math.floor((this.travel - dx) / 6)) {
      const direction = Math.sign(dx)
      const offset = dust ? -17 * facing - 18 * direction : -direction * 37
      this.motes.push({ x: x + offset, y: feet - (dust ? 3 : 22), age: 0, direction, index: this.step++ })
    }
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i]
      m.age += dt
      const t = m.age / (dust ? 0.36 : 0.48)
      if (t >= 1) {
        this.motes.splice(i, 1)
        continue
      }
      const px = ((m.x - x - m.direction * 13 * t) * facing) / scale
      const py = (m.y - feet - t * (15 + (m.index % 3) * 7)) / scale
      const r = ((3 + (m.index % 3)) * (1 - t ** 2)) / scale
      if (dust) {
        g.circle(px, py, r * 1.55).fill({ color: steel ? 0xb7a799 : 0xffdf9b, alpha: 0.8 * (1 - t) })
        g.circle(px - 10, py - 8, r).fill({ color: steel ? 0xffebc4 : 0xfff4ce, alpha: 0.75 * (1 - t) })
      } else if (motion === 'swim') {
        g.circle(px, py, r)
          .fill({ color: 0x32cced, alpha: 0.7 * (1 - t) })
          .stroke({ color: 0xd5ffff, width: 4, alpha: 1 - t })
        g.circle(px - r * 0.3, py - r * 0.35, r * 0.26).fill(0xffffff)
      } else {
        g.star(px, py, 4, r * 1.65, r * 0.6, t)
          .fill(0xffd549)
          .stroke({ color: 0xffffff, width: 3, alpha: 1 - t })
      }
    }
  }

  draw(
    outfit: Outfit,
    x: number,
    feet: number,
    size: number,
    time: number,
    side: number,
    game?: Match,
    facing = game?.units[side].facing ?? -1,
  ) {
    const age = game ? game.ticks * STEP : 0
    const hitAge = game?.hitAge(side) ?? Infinity
    const swapping = game?.volley?.item === 'swap'
    this.root.alpha =
      swapping && game.phase === 'flight'
        ? 1 - game.ticks / SWAP_TICKS
        : swapping && game.phase === 'impact'
          ? Math.min(1, age * 4)
          : 1
    const firing = game?.side === side && game.phase === 'flight' && !game.volley?.ambush && !swapping
    const charge = game?.side === side && game.phase === 'charge' ? game.power : 0
    const kick = firing ? (0.6 + game.power * 0.65) * (game.active.weapon === 'super' ? 1.4 : 1) : 0
    const sinceLaunch = age - (game?.volley?.latest.tick ?? 0) * STEP
    const recoil = kick * Math.exp(-sinceLaunch * 9) * Math.sin(sinceLaunch * 20) * 1.85
    const hop = hitAge < 0.52 ? Math.sin(hitAge * 6) * 51 : 0
    const mobile = outfit.mobile
    const scale = (size / 512) * (game ? 1 : 1.06)
    const dt = Math.max(0, time - this.lastTime)
    const reset =
      game !== this.lastGame ||
      mobile !== this.lastMobile ||
      Math.sign(this.root.scale.x) !== facing ||
      Math.abs(x - this.lastX) > 12
    if (reset) {
      this.travel = this.strokes = this.speed = this.lean = 0
      this.motes.length = 0
    }
    const dx = !reset && game?.side === side ? x - this.lastX : 0
    this.lastGame = game
    this.lastMobile = mobile
    this.lastX = x
    this.lastTime = time
    this.travel += dx
    this.strokes += Math.abs(dx)
    const target = dx ? Math.sign(dx) * facing : 0
    if (dt > 0) {
      this.speed += (target - this.speed) * (1 - Math.exp(-dt * 14))
      this.lean += (this.speed - this.lean) * (1 - Math.exp(-dt * 8))
    }

    const effort = Math.abs(this.speed)
    const brake = this.speed - this.lean
    const motion = locomotion(mobile)
    const tank = motion === 'roll',
      fish = motion === 'swim',
      walker = motion === 'walk'
    const ground = game?.ground(side)
    const center = mobile === 'Helio' ? x - facing * 11 : x
    const half = tank ? 17 : 24
    const front = ground?.floor(center + facing * half) ?? feet
    const back = ground?.floor(center - facing * half) ?? feet
    const slope = clamp((front - back) / (2 * half), -0.43, 0.43)
    const stride = (this.travel * facing) / (scale * this.art.cast.mounts[mobile].scale)
    const stroke = time * 3.6 + this.strokes / 7.5
    const swim = Math.sin(stroke)
    const brace = charge * (tank ? 3 : fish ? 9 : walker ? 3 : -15)
    const step = Math.abs(Math.sin(stride / 32))
    const rise = tank
      ? effort * (2 + 2 * Math.sin(stride / 9))
      : fish
        ? 11 + swim * (7 + effort * 9) + 10 * effort
        : walker
          ? effort * step * 8
          : 32 + 9 * swim + 24 * effort
    const pitch = tank
      ? -brake * 5
      : fish
        ? swim * (1.3 + effort * 4) - brake * 7
        : walker
          ? 3 * Math.sin(stride / 32) * effort - 4 * brake
          : 1.7 * Math.sin(time * 3) - 6 * Math.cos(stride / 65 + 0.5) * this.speed
    this.root.position.set(x, feet)
    this.root.scale.set(facing * scale, scale)
    const shadowX = ((center - x) * facing) / scale
    const dropping = game?.dropTime[side] ?? 0
    this.shadow.visible = !dropping
    this.shadow.position.set(shadowX, -3 + shadowX * slope)
    this.shadow.rotation = Math.atan(slope)
    this.shadow.scale.set(1 - (rise + hop) * 0.003, 1)
    this.shadow.alpha = 1 - (rise + hop) * 0.006
    this.parts.position.set(
      -hop * 0.52 - recoil * (tank ? 41 : 30),
      -hop - rise + brace + recoil * (fish ? 8 : tank ? 0 : 22),
    )
    this.parts.rotation =
      dropping * 1.6 +
      Math.atan(slope) * (tank || walker ? 1 : 0.54) +
      ((pitch +
        2 * charge -
        (tank ? 4 : 9) * recoil +
        (hitAge < 0.5 ? 4 * Math.sin(hitAge * 31) * (1 - hitAge * 2) : 0)) *
        Math.PI) /
        180

    const [base, ...layers] = riderLayers(this.art, outfit)
    const rig = this.mount.root
    rig.pivot.set(base.part.px, base.part.py)
    rig.scale.set(base.part.scale)
    rig.position.set(base.x, base.y)
    this.mount.draw(mobile, time, stride, effort, stroke, charge, recoil)
    const bob = Math.sin(time * 3.4) * 3 - recoil * 12 + (tank ? effort * Math.sin(stride / 15) * 3 : -rise * 0.08)
    this.pilot.pivot.set(layers[1].x, layers[1].y)
    this.pilot.position.copyFrom(this.pilot.pivot)
    this.pilot.angle = 7 * this.speed - 5 * brake + 7 * charge - 12 * recoil - this.parts.angle * 0.45
    layers.forEach(({ part, x, y }, i) => {
      const layer = this.layers[i]
      layer.visible = !!part
      if (!part) return
      layer.texture = part.texture
      layer.pivot.set(part.px, part.py)
      layer.scale.set(part.scale)
      layer.position.set(x, y + (i < 3 ? bob : bob * 1.35))
    })
    this.layers[2].angle = 16 * recoil - 13 * charge + (6 + effort * 9) * Math.sin(time * 4.2 + this.strokes / 22)
    this.trail(mobile, x, feet, dx, dt, facing, scale, game?.terrain.id === 'sunspire')
  }
}
