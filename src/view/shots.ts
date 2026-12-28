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
import { arc, glint, tau } from './effects'
import { itemActivation, itemTrail } from './itemEffects'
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
  private lastGame?: Match
  private readonly shields = [0, 1].map(() => ({ value: 0, turn: -1, at: -Infinity }))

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
      else if (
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
        this.g.circle(s.x, s.y, r).stroke({ color, width: 3, alpha: 0.9 })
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
        this.g
          .ellipse(x, y - h, 82, 17)
          .stroke({ color: 0x342072, width: 9, alpha })
          .ellipse(x, y - h, 82, 17)
          .stroke({ color, width: 5, alpha })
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
        this.g
          .star(x + 82 * Math.cos(a), y - (lift * (i % 4)) / 3 + 17 * Math.sin(a), 4, 7, 2.6, a)
          .fill({ color: 0xffffff, alpha })
      }
    }
  }

  private healthBurst(game: Match, age: number, heal = game.itemHP > 0) {
    const x = game.active.x,
      y = game.feet(game.side)
    const f = fade(age / 0.9)
    const color = heal ? 0x62ff96 : 0xff3059
    const repair = game.item === 'repair' && game.phase !== 'aim'
    this.stamp(this.art.shots.glow, x, y - 54, repair ? 340 : 250, 0, f * 0.68, color)
    if (repair)
      for (const offset of [0, 35]) {
        this.g
          .ellipse(x, y - 18 - 145 * (1 - f) + offset, 65 + 46 * (1 - f), 24)
          .stroke({ color: 0xb6ffcd, width: 6 * f, alpha: f })
      }
    for (let i = 0; i < (repair ? 11 : 6); i++) {
      const px = x + Math.cos(i * 2.4) * 84
      const py = y - (1 - f) * 125 - 27 * (i % 3)
      const r = f * 12
      this.g.rect(px - r, py - r * 0.34, 2 * r, r * 0.68).fill({ color, alpha: f })
      if (heal) this.g.rect(px - r * 0.34, py - r, r * 0.68, 2 * r).fill({ color, alpha: f })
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
      g.ellipse(m.x, y + 8, 18, 4).stroke({ color: light, width: 3 })
      g.circle(m.x, y - 18, 4)
        .fill(lamp)
        .stroke({ color: ink, width: 1.5 })
      if (tracking)
        for (let i = 0; i < 4; i++) {
          const a = (i * tau) / 4 + 0.26
          const r = 17 + 6 * Math.sin(t * 9)
          ringSegment(g, m.x, y - 9, r, a, 1.06).stroke({ color: 0xff323c, width: 3.7 })
        }
    }
    game.units.forEach((u, i) => {
      const state = this.shields[i]
      if (game !== this.lastGame || t < state.at || game.turn < state.turn || (game.turn === 0 && game.phase === 'aim'))
        state.at = -Infinity
      else if (state.turn >= 0 && state.turn !== game.turn && u.shield > state.value) state.at = t
      state.value = u.shield
      state.turn = game.turn
      if (game.dropTime[i] || !u.hp || riderOpacity(game, i) < 0.5) return
      const y = game.feet(i) - game.fall[i] - 59
      // Read shield breaks from the volley, even if playback jumped across the hit.
      const v = game.volley
      const broken = !u.shield
      const age = broken
        ? v
          ? (v.ticks + (game.phase === 'impact' ? game.ticks : 0) - v.shieldBreak[i]) * STEP
          : Infinity
        : t - state.at
      if (age < 0.55) {
        const f = fade(age / 0.55)
        const color = broken ? 0x78e9ff : 0xb1ffff
        for (let j = 0; j < 10; j++) {
          const a = (j * tau) / 10 + age * 1.7
          const r = 73 + (broken ? (1 - f) * (42 + (j % 3) * 18) : f * 46)
          const px = u.x + r * Math.cos(a),
            py = y + r * Math.sin(a)
          if (broken) {
            const dx = 15 * f * Math.cos(a + age * 9),
              dy = 15 * f * Math.sin(a + age * 9)
            g.poly([px + dx, py + dy, px - dy * 0.6, py + dx * 0.6, px - dx, py - dy])
              .fill({ color, alpha: f })
              .stroke({ color: 0xffffff, width: 2, alpha: f })
          } else ringSegment(g, u.x, y, r, a, 0.38).stroke({ color, width: 6 * f, alpha: f })
          glint(g, px, py, 14 * f, color, a)
        }
      }
      if (u.energy === 2 || (game.mode === 'practice' && i === game.side)) {
        const { core: color, outer } = palette[u.loadout.mobile]
        const pulse = Math.sin(t * 3.2)
        this.stamp(this.art.shots.glow, u.x, y, 218 + 14 * pulse, 0, 0.16 + 0.03 * pulse, outer)
        for (let j = 0; j < 6; j++) {
          const a = t * 2.6 + (j * tau) / 6
          const px = u.x + 78 * Math.cos(a),
            py = y + 29 + 26 * Math.sin(a)
          ringSegment(g, u.x, y, 82 + 4 * pulse, a, 0.41).stroke({ color, width: 3, alpha: 0.6, cap: 'round' })
          this.stamp(this.art.shots.glow, px, py, 49, 0, 0.54, color)
          glint(g, px, py, 6 + 2 * Math.sin(a * 2), color, a)
        }
      }
      if (u.shield) {
        g.ellipse(u.x, y, 75, 73)
          .fill({ color: 0x6cfbff, alpha: 0.065 })
          .stroke({ color: 0x96ffff, width: 2.4, alpha: 0.63 })
        const a = t * 1.7
        ringSegment(g, u.x, y, 73, a, 1).stroke({ color: 0xf1ffff, width: 4, alpha: 0.83 })
      }
      for (let j = 0; j < u.frost; j++) {
        this.stamp(this.art.payloads.Floe.super, u.x + (j - (u.frost - 1) / 2) * 22, y + 45, 25, t + j)
      }
    })
    this.lastGame = game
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
    for (const width of [10, 5]) {
      this.effects
        .moveTo(from.x + dx * tail, from.y + dy * tail)
        .lineTo(x, y)
        .stroke({ color, width, alpha: width === 10 ? 0.35 : 1, cap: 'round' })
    }
    this.stamp(this.art.shots.glow, x, y, 34, 0, 1, 0xffffff)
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
    const width = pulse ? 6 : 14
    for (const [weight, hue, alpha] of [
      [2, color, 0.38],
      [1, color, 1],
      [0.46, 0xffffff, f],
    ]) {
      this.effects
        .moveTo(x, y)
        .lineTo(to.x, to.y)
        .stroke({ width: width * weight * Math.sqrt(f), color: hue, alpha: f * alpha, cap: 'round' })
    }
    if (!pulse) this.stamp(this.art.shots.glow, from.x, from.y, 106 * f, 0, f, color)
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
    this.g.circle(x, y, 24 + 42 * (1 - f)).stroke({ color: 0xc9caff, width: 4 * f, alpha: f })
    for (let i = 0; i < 14; i++) {
      const angle = (tau * i) / 14
      const d = 21 + (160 + 83 * Math.sin(4 * i)) * t
      const px = x + d * Math.cos(angle)
      const py = y + d * Math.sin(angle) + 275 * t * t
      this.g.circle(px, py, (3 + (i % 4)) * f).fill({ color: i % 2 ? 0x9587ff : 0xffffff, alpha: f })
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
    const length = Math.max(1, Math.hypot(dx, dy))
    const parts = Math.max(5, Math.floor(length / 15))
    const seed = Math.floor(t * 21) + from.x * 0.17
    const path = [from.x, from.y]
    for (let i = 1; i < parts; i++) {
      const offset = (Math.sin(i * 2.3 + seed) * 9 + Math.sin(i * 0.69 - seed) * 14) / length
      const x = from.x + (dx * i) / parts - offset * dy,
        y = from.y + (dy * i) / parts + offset * dx
      path.push(x, y)
      if (i % 7 === 4) {
        const along = Math.min(0.16, 1 - i / parts)
        const side = i % 2 ? 0.09 : -0.09
        arc(this.effects, x, y, along * dx - side * dy, along * dy + side * dx, seed + i, 5, alpha * 0.8)
      }
    }
    path.push(to.x, to.y)
    for (const [width, color, opacity] of [
      [26, 0x5256ff, 0.32],
      [13, 0x98dfff, 0.9],
      [7, 0xffffff, 1],
    ]) {
      this.effects.poly(path, false).stroke({ width, color, alpha: alpha * opacity, join: 'round', cap: 'round' })
    }
    for (const p of [from, to]) this.stamp(this.art.shots.glow, p.x, p.y, 104, 0, 0.7 * alpha, 0x60dfff)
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
    this.g.circle(x, y, r).stroke({ color: core, width: 2, alpha: 0.88 })
    glint(this.g, x, y, r * peak * 1.95, core, t * 4, peak)
    if (size > 1) this.g.circle(x, y, r + 6).stroke({ color: 0xffed8b, width: 2 })
  }

  private launch({ x, y }: Point, kind: keyof typeof palette, size: number, t: number, game: Match) {
    const { outer, core } = palette[kind]
    const a = game.active.angle * RAD
    const dx = game.facing * Math.cos(a),
      dy = -Math.sin(a)
    const f = fade(t / 0.28)
    const r = (27 + 20 * game.power) * size
    this.stamp(this.art.shots.glow, x, y, 4 * r * f, 0, f, core)
    this.g.circle(x, y, r * (1.2 - f * f)).stroke({ color: outer, width: 7 * f, alpha: f })
    this.g.circle(x, y, r * (1.2 - f * f)).stroke({ color: 0xfffbe4, width: 3 * f, alpha: f })
    for (let i = -3; i <= 3; i++) {
      const d = r * (1.7 - 0.36 * Math.abs(i)) * (1 - f * 0.5)
      const offset = r * i * 0.36 * (1 - f)
      this.g
        .poly([
          x - dy * 9 * f,
          y + dx * 9 * f,
          x + d * dx - offset * dy,
          y + d * dy + offset * dx,
          x + dy * 9 * f,
          y - dx * 9 * f,
        ])
        .fill({ color: i % 2 ? core : 0xffffff, alpha: f })
    }
  }

  private contact(point: NonNullable<Match['contact']>, kind: Mobile, size: number, t: number, rock: Texture) {
    if (t >= 0.45) return
    const { x, y } = point
    const { core, outer } = palette[kind]
    const f = fade(t / 0.45)
    const r = size * (12 + 62 * (1 - f * f))
    this.g
      .ellipse(x, y, r, r * 0.22)
      .stroke({ color: outer, width: 8 * f, alpha: f })
      .ellipse(x, y, r, r * 0.22)
      .stroke({ color: 0xffffff, width: 3 * f, alpha: f })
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
      g.circle(px, py, r).fill({ color: i % 2 ? 0x988e81 : 0xd8c8bc, alpha: f * opacity * 0.5 })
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
    this.g.circle(x, y, radius).stroke({ color: core, width: 3.5, alpha: 0.9 })
    for (let i = 0; i < 3; i++) {
      const a = t * 11 + (i * tau) / 3
      this.g.star(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 4, 8, 2.7, a).fill(0xffffff)
    }
  }
}
