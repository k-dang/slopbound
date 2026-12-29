import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { RAD, STEP, type Match, type Point, type Shot } from '../game/match'
import type { Mobile } from '../game/riders'
import { SWAP_TICKS } from '../game/flight'
import { TRACK_RANGE } from '../game/ground'
import type { Beam, Blast } from '../game/projectile'
import { emitter, previousEmitter, rayContact } from '../game/support'
import { clamp } from '../game/terrain'
import type { Art } from './atlas'
import { UNDERCUT_FADE, type Camera } from './camera'
import { arc, glint, shockwave, tau } from './effects'
import { healthMark, itemActivation, itemTrail } from './itemEffects'
import { riderOpacity } from './rider'
import { drawImpact } from './impacts'
import { drawDive, drawOrdnance, projectileSize } from './ordnance'

export type Stamp = (
  texture: Texture,
  x: number,
  y: number,
  size: number,
  rotation?: number,
  alpha?: number,
  tint?: number,
) => Sprite

const ink = 0x0b1c38
const palette = {
  teleport: { outer: 0x9a45ff, core: 0x7effff },
  Bastion: { outer: 0xd33131, core: 0xffda42 },
  Tinker: { outer: 0xef6911, core: 0xffec47 },
  Ruckus: { outer: 0xf0401f, core: 0xffca31 },
  Quarry: { outer: 0x6e339a, core: 0xe9a572 },
  Beacon: { outer: 0x853ce7, core: 0xffb4ff },
  Squall: { outer: 0x5c55f9, core: 0xfffa5e },
  Rune: { outer: 0x008bd7, core: 0x80ffff },
  Flux: { outer: 0x2249cf, core: 0x81faff },
  Helio: { outer: 0xff7023, core: 0xffed53 },
  Sirocco: { outer: 0xee5918, core: 0xffef81 },
  Pip: { outer: 0x4fa71d, core: 0xfff663 },
  Rill: { outer: 0x2069ff, core: 0x7cfffe },
  Tumbler: { outer: 0x7324da, core: 0xff81fa },
  Floe: { outer: 0x148bfa, core: 0xbfffff },
  Flare: { outer: 0xf1213b, core: 0xffbf18 },
  Sabre: { outer: 0xab092f, core: 0xffda55 },
} as const
const fade = (t: number) => 1 - clamp(t, 0, 1)

// Start on the circumference so Pixi doesn't connect each arc to the world origin.
function ringSegment(g: Graphics, x: number, y: number, r: number, a: number, span: number) {
  return g.moveTo(x + r * Math.cos(a), y + r * Math.sin(a)).arc(x, y, r, a, a + span)
}

export class Shots {
  readonly root = new Container()
  private readonly world = this.root.addChild(new Container())
  private readonly g = this.world.addChild(new Graphics())
  private readonly effects = this.root.addChild(new Graphics())
  private readonly sprites: Sprite[] = []
  private readonly art: Art
  private count = 0

  constructor(art: Art) {
    this.art = art
  }

  // Sprites are pooled across frames. The game clock and match ticks both freeze on pause.
  private readonly stamp: Stamp = (texture, x, y, size, rotation = 0, alpha = 1, tint = 0xffffff) => {
    let sprite = this.sprites[this.count]
    if (!sprite) {
      sprite = this.world.addChild(new Sprite())
      sprite.anchor.set(0.5)
      this.sprites.push(sprite)
    }
    this.count++
    sprite.visible = true
    sprite.texture = texture
    sprite.position.set(x, y)
    sprite.scale.set(size / Math.max(texture.width, texture.height))
    sprite.rotation = rotation
    sprite.alpha = alpha
    sprite.tint = tint
    return sprite
  }

  private dial(game: Match, camera: Camera, dragging: boolean) {
    const g = this.effects
    const { x, y, radius: r, facing } = camera.dial(game)
    const angle = game.active.angle * RAD
    g.position.set(x, y)
    g.scale.set(facing, 1)
    const [min, max] = game.elevation()
    const lo = -max * RAD,
      hi = -min * RAD
    g.moveTo(0, 0)
      .arc(0, 0, r, lo, hi)
      .closePath()
      .fill({ color: 0xffe6a5, alpha: dragging ? 0.48 : 0.26 })
      .stroke({ color: 0x403521, alpha: 0.58, width: 1.8 })
    if (-angle < hi) {
      g.moveTo(0, 0)
        .arc(0, 0, r - 1, -angle, hi)
        .closePath()
        .fill({ color: 0x33ee45, alpha: dragging ? 0.75 : 0.57 })
    }
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const k = Math.min(camera.zoom, 1.5)
    const w = Math.min(3.5 * k, r * 0.065)
    const neck = r - 6 * w
    const point = (along: number, across: number) => [c * along + s * across, -s * along + c * across]
    g.poly([
      ...point(0, -w),
      ...point(neck, -w),
      ...point(neck - w, -2.5 * w),
      ...point(r + 2, 0),
      ...point(neck - w, 2.5 * w),
      ...point(neck, w),
      ...point(0, w),
    ])
      .fill(0xff361d)
      .stroke({ width: 2, color: 0x771511, join: 'round' })
    g.moveTo(0, 0)
      .lineTo(neck * c, -neck * s)
      .stroke({ color: 0xffcb85, width: 1.7 })
    g.circle(0, 0, 6 * k)
      .fill(0xffca31)
      .stroke({ width: 2, color: ink })
      .circle(0, 0, 2.3 * k)
      .fill(0x8b3128)
  }

  draw(game: Match, camera: Camera, dragging: boolean, showAim: boolean, time: number) {
    this.effects.clear()
    this.g.clear()
    while (this.count) this.sprites[--this.count].visible = false
    this.world.position.set(camera.x(0), camera.y(0))
    this.world.scale.set(camera.zoom)
    const { loadout } = game.active
    const weapon = game.weapon
    const kind = game.phase === 'impact' && game.volley?.ambush ? 'Tinker' : loadout.mobile
    const aiming = game.phase === 'aim' || game.phase === 'charge'
    const item = aiming ? game.item : game.volley?.item
    const portal = item === 'teleport'
    const size = weapon === 'super' && !portal ? 1.4 : 1
    const t = game.ticks * STEP
    this.hazards(game, time)
    if (game.healed && game.phase === 'aim' && t < 0.9) this.healthBurst(game, t, true)
    if (!showAim && aiming) return
    if (item === 'swap' && game.phase !== 'finished') {
      this.gates(game, t)
      return
    }
    const origin = !portal && emitter(loadout.mobile, weapon, game.muzzle)
    if (origin && game.phase !== 'finished') this.source(origin, kind, t)
    if (aiming) {
      itemActivation(this.g, game, time)
      this.dial(game, camera, dragging)
      if (game.phase === 'charge') this.charge(game.muzzle, portal ? 'teleport' : kind, size, game.power, t)
      return
    }
    // Draw electrical arcs above the glow sprites in world coordinates.
    this.effects.position.copyFrom(this.world.position)
    this.effects.scale.set(camera.zoom)
    const v = game.volley
    if (!v || game.phase === 'finished') return
    if (portal) this.gates(game, t)
    const priorOrigin = previousEmitter(v)
    if (priorOrigin) this.source(priorOrigin, kind, t)
    const age = v.ticks * STEP + (game.phase === 'flight' ? 0 : t)
    const sinceLaunch = age - v.latest.tick * STEP
    const sinceRound = age - v.muzzleTick * STEP
    if (!v.ambush && sinceRound < 0.28) {
      const scale = v.muzzleTick === v.latest.tick ? size : 0.55
      this.launch(v.latest.muzzle, portal ? 'teleport' : kind, scale, sinceRound, game)
    }
    itemActivation(this.g, game, time, sinceLaunch)
    if (game.itemHP && age < 0.9) this.healthBurst(game, age)
    const rock = this.art.shots.debris[game.terrain.id]
    const event = game.contact
    if (v.exit && age - v.exit.tick * STEP < UNDERCUT_FADE) {
      this.tunnel(v.exit.shot, fade((age - v.exit.tick * STEP) / UNDERCUT_FADE), rock)
    }
    if (event) {
      const since = age - event.tick * STEP
      if (event.kind === 'split' && kind === 'Rill') this.bubbleBreak(event, since)
      else if (event.kind === 'split' && (kind === 'Sirocco' || kind === 'Bastion') && v.burst && since < 0.27) {
        const f = fade(since / 0.27)
        shockwave(this.g, event.x, event.y, 23 + 53 * (1 - f), 1, 0xffc541, f)
        this.stamp(this.art.shots.spark, event.x, event.y, 108 * f, age, f, 0xffec88)
      } else if (
        event.kind === 'stick' &&
        kind === 'Squall' &&
        !v.burst &&
        v.fuses.some(f => f.kind === 'lightning' && !f.weather)
      ) {
        this.stamp(this.art.shots.glow, event.x, event.y, 84, 0, 0.9, 0xffd544)
        glint(this.effects, event.x, event.y, 26 + 6 * Math.sin(since * 40), 0xffdc54, since * 5)
      } else if (event.kind === 'bank' || event.kind === 'skip' || event.kind === 'dig')
        this.contact(event, kind, size, since, rock)
    }
    for (const s of v.shots) {
      if (portal) {
        this.portalShot(s, age)
        continue
      }
      const width = projectileSize(kind, s)
      const scale = width / 47
      if (v.item === 'power' || v.item === 'blood' || v.item === 'dig' || v.item === 'spark') {
        const color =
          v.item === 'power' ? 0xffaa00 : v.item === 'blood' ? 0xff174e : v.item === 'dig' ? 0xffe37a : 0x6affff
        const r = scale * (29 + Math.sin(age * 23) * 3)
        this.stamp(this.art.shots.glow, s.x, s.y, r * 3.7, 0, 0.8, color)
        if (v.item === 'power' || v.item === 'blood') shockwave(this.g, s.x, s.y, r, 1, color, 0.86)
        itemTrail(this.g, v.item, s, r, age)
      }
      if (s.tunnel) {
        this.tunnel(s, 1, rock)
        this.drill(s)
      } else {
        if (s.charged || s.force) this.weatherCharge(s, scale)
        drawOrdnance(this.g, this.stamp, this.art, kind, s, width)
      }
    }
    let sourceShown = false
    for (const fuse of v.fuses) {
      const { x, y } = fuse
      const left = (fuse.tick - v.ticks) * STEP
      if (fuse.kind === 'dive') {
        drawDive(this.stamp, this.art, fuse.from.x, fuse.from.y, Math.atan2(y - fuse.from.y, x - fuse.from.x))
      } else if ('from' in fuse) {
        if (kind === 'Helio' && fuse.kind === 'laser' && !fuse.weather && left <= 0.1) {
          this.sunbeam(fuse, rayContact(v, fuse) ?? fuse, 1 - left / 0.1)
        }
        if (fuse.weather || fuse.kind === 'lightning' || sourceShown) continue
        const ring = 13 + Math.sin(age * 21) * 4
        this.g
          .ellipse(x, y, ring, ring * 0.42)
          .stroke({ color: palette[kind].outer, width: 4 })
          .ellipse(x, y, ring, ring * 0.42)
          .stroke({ color: 0xffffff, width: 1.8 })
        if (!origin && !priorOrigin) {
          const prior = kind === 'Helio' ? v.blasts.findLast(b => b.effect === 'laser' && !b.weather) : undefined
          if (prior?.from) {
            const u = clamp((v.ticks - prior.tick) / (fuse.tick - prior.tick), 0, 1)
            this.source(
              {
                x: prior.from.x + (fuse.from.x - prior.from.x) * u,
                y: prior.from.y + (fuse.from.y - prior.from.y) * u,
              },
              kind,
              age,
            )
          } else this.source(fuse.from, kind, age)
        }
        sourceShown = true
      } else if (fuse.kind === 'plant') {
        this.stamp(this.art.payloads.Tinker.signature, x, game.terrain.beneath(x, fuse.y).floor(x) - 11, 40, left)
      }
    }
    for (const b of v.blasts) {
      const since = age - b.tick * STEP
      if (since > 0.95) continue
      const type = b.effect === 'mine' ? 'Tinker' : kind
      if (b.from && b.effect === 'lightning') this.lightning(b.from, b, since)
      if (b.from && b.effect === 'laser') this.beam(b.from, b, type, since)
      drawImpact(this.g, this.effects, this.stamp, this.art, b, type, since, rock)
      if (b.crater && v.item === 'dig' && !b.weather && b.effect !== 'mine') this.excavate(b, since, rock)
    }
  }

  private gates(game: Match, t: number) {
    const teleport = game.item === 'teleport'
    const entering = game.phase === 'flight'
    const exiting = game.phase === 'impact'
    if (teleport && entering && t > 0.28) return
    const progress = entering
      ? teleport
        ? Math.sin((t / 0.28) * Math.PI)
        : game.ticks / SWAP_TICKS
      : exiting
        ? fade(t / 0.47)
        : 0
    if (exiting && !progress) return
    const spin = (exiting ? SWAP_TICKS * STEP + t : t) * 6
    for (const unit of game.units) {
      if (teleport && unit !== game.active) continue
      const x = unit.x,
        y = game.terrain.layer(unit.onArch).floor(x)
      const color = teleport ? 0xb67aff : x === Math.min(game.active.x, game.target.x) ? 0x47edff : 0xff79e6
      const alpha = exiting ? progress : 0.8
      const lift = 125 * progress
      this.stamp(this.art.shots.glow, x, y - lift * 0.5, 225, 0, progress, color)
      for (const h of lift ? [0, lift] : [0]) {
        shockwave(this.g, x, y - h, 82, 0.21, color, alpha)
        this.g.ellipse(x, y - h, 70, 11).fill({ color: 0x402070, alpha: 0.53 * progress })
      }
      if (teleport) {
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j <= 16; j++) {
            const u = j / 16
            const a = spin + (i * tau) / 3 + 4 * u
            const r = 91 - u * 53
            const px = x + Math.cos(a) * r,
              py = y - lift * u + Math.sin(a) * r * 0.2
            if (!j) this.g.moveTo(px, py)
            else this.g.lineTo(px, py)
          }
          this.g.stroke({ color: i === 0 ? 0x7effff : 0xffd9ff, width: 4, alpha: progress, cap: 'round' })
        }
      }
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10 + spin
        glint(
          this.g,
          x + 82 * Math.cos(a),
          y - (lift * (i % 4)) / 3 + 17 * Math.sin(a),
          7 + 3 * Math.sin(a * 2),
          color,
          a,
          alpha,
        )
      }
    }
  }

  private healthBurst(game: Match, age: number, heal = game.itemHP > 0) {
    const x = game.active.x,
      y = game.feet(game.side)
    const f = fade(age / 0.9)
    const color = heal ? 0x62ff96 : 0xff3059
    const repair = game.item === 'repair' && game.phase !== 'aim'
    this.stamp(this.art.shots.glow, x, y - 54, repair ? 286 : 220, 0, f * 0.46, color)
    if (repair) {
      for (const offset of [0, 35]) {
        shockwave(this.g, x, y - 18 - 145 * (1 - f) + offset, 65 + 46 * (1 - f), 0.29, 0x7affb6, f)
      }
    }
    const count = repair ? 9 : 6
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count + age * 1.6
      const px = x + Math.cos(a) * 86
      const py = y - (1 - f) * 135 + Math.sin(a) * 29 - 29
      healthMark(this.g, px, py, (12 + (i % 3)) * Math.sqrt(f), heal, f)
    }
  }

  private hazards(game: Match, t: number) {
    const g = this.g
    for (const m of game.mines) {
      const ground = game.terrain.beneath(m.x, m.y)
      if (!ground.hasGround(m.x)) continue
      const y = ground.floor(m.x) - 11
      const light = m.owner === 0 ? 0x2efff6 : 0xff4266
      const tracking = Math.abs(m.x - game.units[1 - m.owner].x) < TRACK_RANGE
      const rate = tracking ? 21 : 7
      const pulse = 0.7 + Math.sin(t * rate) * 0.3
      const mine = this.stamp(this.art.payloads.Tinker.signature, m.x, y, 40, 0.12 * Math.sin(t * rate))
      if (game.units[1 - m.owner].x < m.x) mine.scale.x *= -1
      const lamp = tracking ? 0xff283f : 0x63ff71
      this.stamp(this.art.shots.glow, m.x, y - 15, 29, 0, pulse, lamp)
      shockwave(g, m.x, y + 8, 20, 0.23, light, 1)
      glint(g, m.x, y - 19, 6 + 5 * pulse, lamp, 0.23)
      if (tracking)
        for (let i = 0; i < 4; i++) {
          const a = (i * tau) / 4 + 0.26
          const r = 17 + 6 * Math.sin(t * 9)
          ringSegment(g, m.x, y - 9, r, a, 1.06).stroke({ color: 0xff323c, width: 3.7 })
        }
    }
    game.units.forEach((u, i) => {
      if (game.dropTime[i] || !u.hp || riderOpacity(game, i) < 0.5) return
      const y = game.feet(i) - game.fall[i] - 59
      for (let j = 0; j < u.frost; j++) {
        this.stamp(this.art.payloads.Floe.super, u.x + (j - (u.frost - 1) / 2) * 22, y + 45, 25, t + j)
      }
    })
  }

  private source(p: Point, kind: Mobile, t: number) {
    const { x, y } = p
    const tint = palette[kind]
    const pulse = Math.sin(t * 6)
    const size = 56 + 3 * pulse
    this.stamp(this.art.shots.glow, x, y, size * 2, 0, 0.7, tint.outer)
    if (kind === 'Sabre') {
      this.stamp(this.art.payloads.Sabre.signature, x, y, size, 1.65 + 0.15 * pulse)
    } else {
      this.stamp(kind === 'Helio' ? this.art.payloads.Helio.bolt : this.art.payloads.Beacon.super, x, y, size)
      this.g
        .ellipse(x, y, size * 0.63, size * 0.26)
        .stroke({ width: 4, color: tint.outer })
        .ellipse(x, y, size * 0.63, size * 0.26)
        .stroke({ width: 2, color: tint.core })
    }
  }

  private sunbeam(beam: Beam, to: Point, progress: number) {
    const { from } = beam
    const dx = to.x - from.x,
      dy = to.y - from.y
    const tail = Math.max(0, progress - 0.27)
    const x = from.x + dx * progress,
      y = from.y + dy * progress
    const color = beam.launch.weapon === 'bolt' ? 0x75ff51 : 0xffdc28
    this.ray(from.x + dx * tail, from.y + dy * tail, x, y, color, 7, 1)
    glint(this.effects, x, y, 15, color, progress * 2)
    this.stamp(this.art.shots.glow, x, y, 34, 0, 1, 0xffffff)
  }

  private ray(x: number, y: number, tx: number, ty: number, color: number, width: number, alpha: number) {
    for (const [weight, hue, opacity] of [
      [2.35, color, 0.32],
      [1.38, 0x302044, 0.78],
      [1, color, 1],
      [0.44, 0xfffff4, 1],
    ]) {
      this.effects
        .moveTo(x, y)
        .lineTo(tx, ty)
        .stroke({ width: width * weight, color: hue, alpha: alpha * opacity, cap: 'round' })
    }
  }

  private beam(from: Point, to: Blast, kind: Mobile, age: number) {
    // The satellite fires short pulses. A lantern or weather beam stays connected.
    const pulse = kind === 'Helio' && !to.weather
    const f = fade(age / (pulse ? 0.09 : 0.43))
    if (!f) return
    const green = to.weather || to.weapon === 'super'
    const color = pulse ? (to.weapon === 'bolt' ? 0x75ff51 : 0xffdc28) : green ? 0x3dfa82 : 0x408aff
    const reach = pulse ? 0.27 * f : 1
    const x = to.x + reach * (from.x - to.x),
      y = to.y + reach * (from.y - to.y)
    this.ray(x, y, to.x, to.y, color, (pulse ? 7 : 14) * Math.sqrt(f), f)
    if (!pulse) {
      this.stamp(this.art.shots.glow, from.x, from.y, 106 * f, 0, f, color)
      glint(this.effects, x, y, 43 * f, color, age * 5, f)
      for (let i = 0; i < 3; i++) {
        const u = (age * 3.7 + i / 3) % 1
        glint(this.effects, x + (to.x - x) * u, y + (to.y - y) * u, 17 * Math.sin(Math.PI * u), color, age * 9 + i, f)
      }
    }
  }

  private portalShot(s: Shot, t: number) {
    for (let i = 0; i < s.trail.length; i += 3) {
      const p = s.trail[i]
      const f = (i + 1) / s.trail.length
      this.stamp(this.art.shots.glow, p.x, p.y, 42 * f, 0, f, 0xaf56ff)
      glint(this.g, p.x, p.y + 13 * Math.sin(i * 7 + t * 9), 11 * f, 0x75ffff, t + i)
    }
    this.stamp(this.art.shots.glow, s.x, s.y, 110, 0, 0.92, 0xad62ff)
    this.stamp(this.art.shots.portal, s.x, s.y, 49, 0.25 * Math.sin(9 * t))
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + t * 8
      glint(this.g, s.x + 32 * Math.cos(a), s.y + 29 * Math.sin(a), 9, 0x77fcff, a)
    }
  }

  private bubbleBreak({ x, y }: Point, t: number) {
    if (t >= 0.32) return
    const f = fade(t / 0.32)
    shockwave(this.g, x, y, 24 + 42 * (1 - f), 1, 0xb398ff, f)
    for (let i = 0; i < 10; i++) {
      const angle = (tau * i) / 10
      const d = 21 + (160 + 83 * Math.sin(4 * i)) * t
      const px = x + d * Math.cos(angle)
      const py = y + d * Math.sin(angle) + 275 * t * t
      if (i % 2) this.stamp(this.art.shots.bubble, px, py, (14 + (i % 4) * 3) * f, angle * 0.1, f)
      else glint(this.g, px, py, 12 * f, 0x9aefff, angle, f)
    }
  }

  private excavate({ x, y }: Point, t: number, rock: Texture) {
    const f = fade(t / 0.8)
    if (!f) return
    for (let i = -4; i <= 4; i++) {
      const v = 320 + ((i * i * 83) % 170)
      this.stamp(rock, x + i * 91 * t, y + (626 * t - v) * t, (43 + (i % 3) * 6) * f, i + 7 * t, f)
    }
  }

  private lightning(from: Point, to: Point, t: number) {
    const alpha = fade(t / 0.35)
    if (!alpha) return
    const dx = to.x - from.x,
      dy = to.y - from.y
    const seed = Math.floor(t * 16) + from.x * 0.17
    const pulse = 0.88 + Math.sin(seed * 8) * 0.12
    arc(this.effects, from.x, from.y, dx, dy, seed, 19 * pulse * Math.sqrt(alpha), alpha, 0x70dfff)
    for (const p of [from, to]) this.stamp(this.art.shots.glow, p.x, p.y, 114, 0, 0.84 * alpha, 0x60dfff)
  }

  private charge({ x, y }: Point, kind: keyof typeof palette, size: number, power: number, t: number) {
    const { core, outer } = palette[kind]
    const r = (8 + power * 13 + 1.2 * Math.sin(t * 23)) * size
    const peak = power ** 4
    this.stamp(this.art.shots.glow, x, y, (5 + 2 * peak) * r, 0, 0.8, outer)
    this.stamp(this.art.shots.glow, x, y, 2.6 * r, 0, 0.95, core)
    for (let i = 0; i < 8; i++) {
      const f = (i / 8 + t * 1.65) % 1
      const a = i * 2.4 + t * 2
      const d = r + (1 - f) * 32
      this.stamp(
        this.art.shots.glint,
        x + d * Math.cos(a),
        y + d * Math.sin(a),
        (6 + 9 * power) * Math.sin(f * Math.PI),
        a,
        0.95,
        i % 2 ? core : 0xffffff,
      )
    }
    this.stamp(this.art.shots.orb, x, y, 1.75 * r, t * 6, 0.94, core)
    glint(this.g, x, y, r * peak * 2.1, core, t * 4, peak)
    if (size > 1) {
      for (const a of [t * 5, t * 5 + Math.PI]) this.stamp(this.art.shots.slash, x, y, 3.1 * r, a, 0.9, core)
    }
  }

  private launch({ x, y }: Point, kind: keyof typeof palette, size: number, t: number, game: Match) {
    const { outer, core } = palette[kind]
    const a = game.active.angle * RAD
    const dx = game.facing * Math.cos(a),
      dy = -Math.sin(a)
    const f = fade(t / 0.28)
    const r = (26 + 19 * game.power) * size
    const shell = kind === 'Bastion' || kind === 'Ruckus' || kind === 'Tinker' || kind === 'Quarry'
    const flash = fade(t / 0.17)
    const shots = this.art.shots
    if (flash) {
      const d = r * (1.16 - 0.71 * flash)
      const flashSprite = this.stamp(
        shell ? shots.flash : shots.spark,
        x + d * dx,
        y + d * dy,
        r * (2.3 - flash),
        Math.atan2(dy, dx),
        flash,
        shell ? 0xffffff : core,
      )
      flashSprite.scale.y *= 0.64
      this.stamp(shots.glow, x + d * dx, y + d * dy, r * 2.7, 0, flash, core)
    }
    for (let i = -2; i <= 2; i++) {
      const along = r * (1.5 - 0.32 * Math.abs(i)) * (1 - f * f)
      const across = r * i * 0.49 * (1 - f)
      const px = x + along * dx - across * dy,
        py = y + along * dy + across * dx
      if (shell) this.stamp(shots.smoke, px, py - t * 47, r * (0.84 - 0.55 * f), i + t * 2, 0.67 * f, 0xffedcd)
      else if (kind === 'Pip') this.stamp(shots.leaf, px, py, 19 * size * f, i + t * 7, f)
      else if (kind === 'Rill') this.stamp(shots.drop, px, py, 18 * size * f, i * 0.45, f)
      else glint(this.g, px, py, 13 * size * f, i % 2 ? outer : core, t * 4 + i, f)
    }
  }

  private contact(point: NonNullable<Match['contact']>, kind: Mobile, size: number, t: number, rock: Texture) {
    if (t >= 0.45) return
    const { x, y } = point
    const { core, outer } = palette[kind]
    const f = fade(t / 0.45)
    const r = size * (12 + 62 * (1 - f * f))
    shockwave(this.g, x, y, r, 0.22, outer, f)
    this.stamp(this.art.shots.spark, x, y, r * 1.45, t * 2, f, core)
    this.stamp(this.art.shots.glow, x, y, 125 * size, 0, f, core)
    for (let i = -4; i <= 4; i++) {
      const v = 155 + ((i * i * 53) % 155)
      this.stamp(
        rock,
        x + i * t * 52 * size,
        y + (405 * t - v) * t * size,
        (18 + ((i + 4) % 3) * 6) * f * size,
        i * (0.2 + t),
        f,
      )
    }
  }

  private tunnel(shot: Shot, opacity: number, rock: Texture) {
    const { trail, x, y } = shot
    if (!opacity || !trail.length) return
    const g = this.g
    for (const [width, color, alpha] of [
      [27, 0x241d24, 0.66],
      [15, 0x584f52, 0.62],
      [5, 0xd2c3b3, 0.55],
    ]) {
      g.moveTo(trail[0].x, trail[0].y)
      for (let i = 3; i < trail.length; i += 3) g.lineTo(trail[i].x, trail[i].y)
      g.lineTo(x, y).stroke({ color, width, alpha: alpha * opacity, cap: 'round', join: 'round' })
    }
    // Billows stay anchored to the cut, even when the shell changes direction.
    for (let i = 0; i < trail.length; i += 5) {
      const p = trail[i]
      const age = (trail.length - i) * STEP
      const f = fade(age / 0.72)
      if (!f) continue
      const a = i * 1.7
      const r = 11 + 24 * age
      const px = p.x + Math.cos(a) * r,
        py = p.y + Math.sin(a) * r
      this.stamp(this.art.shots.smoke, px, py, r * 2.36, a * 0.3, f * opacity * 0.74, i % 2 ? 0xb29c8b : 0xfbe1c8)
      this.stamp(rock, px, py + 80 * age * age, 14 * f, a + age * 9, f * opacity)
    }
  }

  private drill({ x, y, vx, vy, ticks }: Shot) {
    const angle = Math.atan2(vy, vx)
    const pulse = Math.sin(ticks * 0.31)
    this.stamp(this.art.shots.glow, x, y, 84 + 8 * pulse, 0, 1, 0xf5d3ab)
    this.stamp(this.art.shots.glow, x, y, 75, 0, 1, 0xffffff)
    // The tip of the spiral shell points down and left in the sprite sheet.
    this.stamp(this.art.payloads.Quarry.signature, x, y, 55, angle - 140 * RAD)
    const tipX = x + 27 * Math.cos(angle),
      tipY = y + 27 * Math.sin(angle)
    this.stamp(this.art.shots.glint, tipX, tipY, 23 + 6 * pulse, angle, 0.96)
  }

  private weatherCharge(shot: Shot, size: number) {
    const { x, y } = shot
    const { outer, core } = shot.charged ? { outer: 0x825aff, core: 0xc9ffff } : { outer: 0xff9817, core: 0xffff83 }
    const t = shot.ticks * STEP
    const radius = (29 + Math.sin(t * 20) * 2 + 12 * shot.force) * size
    this.stamp(this.art.shots.glow, x, y, radius * 4.6, 0, 0.84, outer)
    if (shot.charged) {
      const dx = radius * Math.cos(t * 6),
        dy = radius * Math.sin(t * 6)
      arc(this.g, x - dx, y - dy, 2 * dx, 2 * dy, Math.floor(t * 16), 6)
    } else shockwave(this.g, x, y, radius, 1, outer, 0.85)
    for (let i = 0; i < 3; i++) {
      const a = t * 11 + (i * tau) / 3
      glint(this.g, x + Math.cos(a) * radius, y + Math.sin(a) * radius, 9, core, a)
    }
  }
}
