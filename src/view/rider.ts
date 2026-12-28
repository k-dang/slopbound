import { Container, Graphics, Sprite } from 'pixi.js'
import { gear, locomotion, type Outfit } from '../game/riders'
import { type Match, STEP } from '../game/match'
import { SWAP_TICKS } from '../game/flight'
import { Mount } from './mount'
import { type Art, riderLayers } from './atlas'
import { seats } from './fleet'
import { Cosmetics, cosmeticTime, particle } from './cosmetics'
import { flame, glint } from './effects'

// Keep the health marker and status effects with the rider through both kinds of warp.
export function riderOpacity(game: Match, side: number) {
  const item = game.volley?.item
  if (item !== 'swap' && !(item === 'teleport' && side === game.side)) return 1
  if (game.phase === 'impact') return Math.min(1, game.ticks * STEP * 4)
  if (game.phase !== 'flight') return 1
  return item === 'swap' ? 1 - game.ticks / SWAP_TICKS : Math.max(0, 1 - game.ticks * STEP * 4)
}

export class Rider {
  readonly root = new Container()
  private readonly shadow = new Graphics().ellipse(0, -3, 157, 17).fill({ color: 0x28173b, alpha: 0.38 })
  private readonly parts = new Container()
  private readonly mount: Mount
  private readonly pilot = new Container()
  private readonly fitting = new Sprite()
  private readonly cosmetics: Cosmetics
  private readonly shine = new Graphics()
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
    this.cosmetics = new Cosmetics(art)
    const { behind, front, floor } = this.cosmetics
    this.root.addChild(this.shadow, this.wake, floor, this.parts)
    this.parts.pivot.set(256, 475)
    behind.position.set(256, 246)
    front.position.copyFrom(behind.position)
    this.parts.addChild(behind, this.mount.root, this.pilot, this.fitting, front)
    this.layers = Array.from({ length: 4 }, () => this.pilot.addChild(new Sprite()))
    this.pilot.addChild(this.shine)
  }

  private accessories(look: Outfit, t: number, swing: number) {
    const [coat, back, head, eyes] = this.layers
    const g = this.shine.clear()
    const blink = Math.max(0, Math.cos(t * 2.6)) ** 12
    const kind = gear.wings[look.wings]
    const flap = [
      'Celestial',
      'Nightwing',
      'Monarch',
      'Solar wings',
      'Scarab wings',
      'Burning wings',
      'Crystal wings',
    ].includes(kind)
    back.angle = swing + (flap ? 12 : 3) * Math.sin(t * 4.2 + this.strokes / 22)
    if (kind === 'Floating drone') {
      back.y += Math.sin(t * 3.6) * 16
      back.x += Math.cos(t * 1.7) * 10
    }
    // Keep highlights on the illustrated detail as its sprite pivots.
    const spot = (part: Sprite, x: number, y: number) => {
      part.updateLocalTransform()
      return part.localTransform.apply({ x, y })
    }
    const shine = (part: Sprite, x: number, y: number, light: number, color = 0xffdb57) => {
      const p = spot(part, x, y)
      glint(g, p.x, p.y, light * 21, color, t * 0.72)
    }
    if (kind === 'Floating drone') {
      const p = spot(back, 247, 174)
      const dx = 52 + 9 * Math.sin(t * 4)
      g.poly([p.x, p.y, p.x + dx, p.y + 22, p.x + dx, p.y + 43]).fill({ color: 0x38efff, alpha: 0.12 + blink * 0.3 })
      glint(g, p.x, p.y, 6 + blink * 8, 0x44ffff)
    } else if (kind === 'Ghostly flames' || kind === 'Burning wings') {
      const ghost = kind === 'Ghostly flames'
      for (let i = 0; i < 4; i++) {
        const p = spot(back, 71 + i * 36, 104 + i * 21)
        const u = (i * 0.37 + t * 0.83) % 1
        particle(
          g,
          ghost ? 'Lost souls' : 'Embers',
          p.x - 17 * Math.sin(4 * u),
          p.y - 70 * u,
          7 * Math.sin(u * Math.PI),
          t,
        )
        flame(
          g,
          p.x,
          p.y,
          30 + 12 * Math.sin(i * 3 + t * 6),
          -13,
          ghost ? 0x65fff8 : 0xff620b,
          ghost ? 0xbdfffa : 0xffef58,
          0.63,
        )
      }
    } else if (kind === 'Crossed swords') {
      const u = (t * 0.57) % 1
      shine(back, 50 + 239 * u, 305 - u * 266, Math.sin(Math.PI * u))
    } else if (kind === 'Bamboo staff' || kind === 'Feather mantle') {
      const u = (t * 0.45) % 1
      const p = spot(back, 67, 69)
      particle(
        g,
        kind === 'Bamboo staff' ? 'Bamboo leaves' : 'Feathers',
        p.x + 11 * Math.cos(t * 3),
        p.y + u * 108,
        10 * Math.sin(u * Math.PI),
        t,
      )
    } else if (flap) {
      shine(back, 82, 74, blink, kind === 'Crystal wings' ? 0x5bdaff : 0xfff49b)
      shine(back, 152, 151, Math.max(0, Math.cos(t * 2.6 - 0.5)) ** 12)
    }
    const jewel = jewels[gear.hat[look.hat]]?.[look.model]
    if (jewel) shine(head, ...jewel, Math.max(0, Math.sin(t * 2.1)) ** 14, 0xbaffff)
    const gem = coatGems[gear.coat[look.coat]]?.[seats[look.mobile].pose]
    if (gem) shine(coat, ...gem, blink)
    if (gear.eyes[look.eyes] === 'Monocle') shine(eyes, 139, 99, blink, 0xfff397)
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
    this.root.alpha = game ? riderOpacity(game, side) : 1
    const firing = game?.side === side && game.phase === 'flight' && !game.volley?.ambush && !swapping
    const charge = game?.side === side && game.phase === 'charge' ? game.power : 0
    const kick = firing ? (0.6 + game.power * 0.65) * (game.volley?.burst ? 1.4 : 1) : 0
    const sinceLaunch = age - (game?.volley?.muzzleTick ?? 0) * STEP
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
    const { slope, tilt, offset } = game?.stance(side) ?? { slope: 0, tilt: 0, offset: 0 }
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
    const shadowX = offset / scale
    const dropping = game?.dropTime[side] ?? 0
    this.shadow.visible = !dropping
    this.cosmetics.floor.visible = !dropping
    this.cosmetics.floor.rotation = Math.atan(slope)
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
      tilt +
      ((pitch +
        2 * charge -
        (tank ? 4 : 9) * recoil +
        (hitAge < 0.5 ? 4 * Math.sin(hitAge * 31) * (1 - hitAge * 2) : 0)) *
        Math.PI) /
        180

    const { base, layers, seat } = riderLayers(this.art, outfit)
    const rig = this.mount.root
    rig.pivot.set(base.part.px, base.part.py)
    rig.scale.set(base.part.scale)
    rig.position.set(base.x, base.y)
    this.mount.draw(mobile, time, stride, effort, stroke, charge, recoil)
    const bob = Math.sin(time * 3.4) * 3 - recoil * 12 + (tank ? effort * Math.sin(stride / 15) * 3 : -rise * 0.08)
    this.pilot.pivot.set(layers[0].x, layers[0].y)
    this.pilot.position.copyFrom(this.pilot.pivot)
    this.pilot.angle = (7 * this.speed - 5 * brake + 7 * charge - 12 * recoil - this.parts.angle * 0.45) * 0.3
    this.fitting.visible = !!seat?.front
    if (seat?.front) {
      const { texture, px, py, scale } = seat.front
      this.fitting.texture = texture
      this.fitting.pivot.set(px, py)
      this.fitting.scale.set(scale)
      this.fitting.position.copyFrom(this.pilot.pivot)
    }
    layers.forEach(({ part, x, y }, i) => {
      const layer = this.layers[i]
      layer.visible = !!part
      if (!part) return
      layer.texture = part.texture
      layer.pivot.set(part.px, part.py)
      layer.scale.set(part.scale)
      layer.position.set(x, y + (i === 0 ? 0 : bob * 0.35))
    })
    const t = cosmeticTime(time)
    this.accessories(outfit, t, 16 * recoil - 13 * charge + effort * 9 * Math.sin(t * 4.2 + this.strokes / 22))
    this.cosmetics.draw(outfit, t, game ? 'battle' : 'portrait')
    this.trail(mobile, x, feet, dx, dt, facing, scale, game?.terrain.id === 'sunspire')
  }
}

const coatGems: Record<string, Record<(typeof seats)[Outfit['mobile']]['pose'], [number, number]>> = {
  'Gilded plate': { forward: [144, 132], cockpit: [132, 134], straddle: [131, 86] },
  'Jeweled robes': { forward: [184, 129], cockpit: [171, 137], straddle: [163, 88] },
}

// Highlight positions within the different-sized head cells in the two atlases.
const jewels: Record<string, Record<Outfit['model'], [number, number]>> = {
  'Plumed helm': { Male: [191, 84], Female: [215, 89] },
  'Spectral hood': { Male: [115, 124], Female: [144, 121] },
  'Horned kabuto': { Male: [221, 94], Female: [233, 96] },
  'Royal headdress': { Male: [234, 111], Female: [255, 111] },
  'Cyber helmet': { Male: [62, 214], Female: [75, 214] },
  'Demon horns': { Male: [224, 115], Female: [240, 116] },
  'Feather crest': { Male: [155, 127], Female: [166, 129] },
  'Ice crown': { Male: [230, 105], Female: [242, 99] },
  'Top hat': { Male: [140, 126], Female: [160, 131] },
}
