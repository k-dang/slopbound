import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { RAD, STEP, type Match, type Point, type Shot } from '../game/match'
import type { Mobile, Weapon } from '../game/riders'
import { SWAP_TICKS } from '../game/flight'
import { TRACK_RANGE } from '../game/ground'
import type { Blast } from '../game/projectile'
import { emitter, previousEmitter } from '../game/support'
import { clamp } from '../game/terrain'
import type { Art } from './atlas'
import { UNDERCUT_FADE, type Camera } from './camera'
import { arc, glint, tau } from './effects'
import { itemActivation, itemTrail } from './itemEffects'
import { riderOpacity } from './rider'

const ink = 0x0b1c38
const palette = {
  teleport: { outer: 0x9a45ff, core: 0x7effff },
  Bastion: { outer: 0xd33131, core: 0xffda42, fragment: 'rock' },
  Tinker: { outer: 0xef6911, core: 0xffec47, fragment: 'rock' },
  Ruckus: { outer: 0xf0401f, core: 0xffca31, fragment: 'rock' },
  Quarry: { outer: 0x6e339a, core: 0xe9a572, fragment: 'rock' },
  Beacon: { outer: 0x853ce7, core: 0xffb4ff, fragment: 'glint' },
  Squall: { outer: 0x5c55f9, core: 0xfffa5e, fragment: 'glint' },
  Rune: { outer: 0x008bd7, core: 0x80ffff, fragment: 'glint' },
  Flux: { outer: 0x2249cf, core: 0x81faff, fragment: 'glint' },
  Helio: { outer: 0xff7023, core: 0xffed53, fragment: 'glint' },
  Sirocco: { outer: 0xee5918, core: 0xffef81, fragment: 'glint' },
  Pip: { outer: 0x4fa71d, core: 0xfff663, fragment: 'glint' },
  Rill: { outer: 0x2069ff, core: 0x7cfffe, fragment: 'drop' },
  Tumbler: { outer: 0x7324da, core: 0xff81fa, fragment: 'glint' },
  Floe: { outer: 0x148bfa, core: 0xbfffff, fragment: 'glint' },
  Flare: { outer: 0xf1213b, core: 0xffbf18, fragment: 'glint' },
  Sabre: { outer: 0xab092f, core: 0xffda55, fragment: 'glint' },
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
  private readonly art: Art['shots']
  private readonly payloads: Art['payloads']
  private count = 0
  private readonly shields = [0, 1].map(() => ({ value: 0, turn: -1, at: -Infinity, broken: false }))

  constructor(art: Art) {
    this.art = art.shots
    this.payloads = art.payloads
  }

  // Sprites are pooled across frames. The game clock and match ticks both freeze on pause.
  private stamp(texture: Texture, x: number, y: number, size: number, rotation = 0, alpha = 1, tint = 0xffffff) {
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
    if (!v.ambush && sinceLaunch < 0.28)
      this.launch(v.latest.muzzle, portal ? 'teleport' : kind, size, sinceLaunch, game)
    itemActivation(this.g, game, time, sinceLaunch)
    if (game.itemHP && age < 0.9) this.healthBurst(game, age)
    const rock = this.art.debris[game.terrain.id]
    const event = game.contact
    if (v.exit && age - v.exit.tick * STEP < UNDERCUT_FADE) {
      this.tunnel(v.exit.shot, fade((age - v.exit.tick * STEP) / UNDERCUT_FADE), rock)
    }
    if (event) {
      const since = age - event.tick * STEP
      if (event.kind === 'split' && v.burst && (kind === 'Bastion' || kind === 'Sirocco')) this.transform(event, since)
      else this.contact(event, kind, size, since, rock)
    }
    const latestCount = v.latestCount
    for (const s of v.shots) {
      if (portal) {
        this.portalShot(s, age)
        continue
      }
      const { weapon } = s.launch
      const count = s.launch === v.latest ? latestCount : v.shots.length - latestCount
      const scale =
        kind === 'Ruckus'
          ? weapon === 'super'
            ? 0.59
            : 0.67
          : kind === 'Sirocco' && weapon === 'signature'
            ? 0.61
            : (count > 1 ? 0.8 : 1) * (weapon === 'bolt' ? 0.8 : size)
      if (v.item === 'power' || v.item === 'blood' || v.item === 'dig' || v.item === 'spark') {
        const color =
          v.item === 'power' ? 0xffaa00 : v.item === 'blood' ? 0xff174e : v.item === 'dig' ? 0xffe37a : 0x6affff
        const r = scale * (29 + Math.sin(age * 23) * 3)
        this.stamp(this.art.glow, s.x, s.y, r * 3.7, 0, 0.8, color)
        this.g.circle(s.x, s.y, r).stroke({ color, width: 3, alpha: 0.9 })
        itemTrail(this.g, v.item, s, r, age)
      }
      if (s.tunnel) {
        this.tunnel(s, 1, rock)
        this.drill(s)
      } else this.fly(s, kind, scale, count)
    }
    let sourceShown = false
    for (const fuse of v.fuses) {
      const { x, y } = fuse
      const left = (fuse.tick - v.ticks) * STEP
      if ('from' in fuse) {
        const ring = 13 + Math.sin(age * 21) * 4
        this.g
          .ellipse(x, y, ring, ring * 0.42)
          .stroke({ color: palette[kind].outer, width: 4 })
          .ellipse(x, y, ring, ring * 0.42)
          .stroke({ color: 0xffffff, width: 1.8 })
        if (
          !fuse.weather &&
          !origin &&
          !priorOrigin &&
          fuse.kind !== 'lightning' &&
          (!sourceShown || kind !== 'Helio')
        ) {
          const prior = kind === 'Helio' ? v.blasts.findLast(b => b.effect === 'laser') : undefined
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
          sourceShown = true
        }
      } else if (fuse.kind === 'plant') {
        this.stamp(this.payloads.Tinker.signature, x, game.terrain.beneath(x, fuse.y).floor(x) - 11, 40, left)
      }
    }
    for (const b of v.blasts) {
      const since = age - b.tick * STEP
      if (since > 0.95) continue
      const type = b.effect === 'mine' ? 'Tinker' : kind
      if (b.from && b.effect === 'lightning') this.lightning(b.from, b, since)
      if (b.from && b.effect === 'laser') this.beam(b.from, b, b.weather ? 'Beacon' : type, since)
      if (b.effect === 'field') this.storm(b, since)
      else if (b.effect === 'pull' || b.effect === 'push' || b.effect === 'dispel' || b.effect === 'frost')
        this.field(b, since)
      if (b.effect === 'drain') {
        if (since < 0.24) this.stamp(this.art.glint, b.x, b.y, 79 * fade(since / 0.24), since * 4)
        continue
      }
      this.impact(b, type, Math.min(1.34, b.radius / 108), since, rock)
      if (v.item === 'dig' && !b.weather && b.effect !== 'mine') this.excavate(b, since, rock)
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
      this.stamp(this.art.glow, x, y - lift * 0.5, 225, 0, progress, color)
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
    this.stamp(this.art.glow, x, y - 54, repair ? 340 : 250, 0, f * 0.68, color)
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
      const mine = this.stamp(this.payloads.Tinker.signature, m.x, y, 40, 0.12 * Math.sin(t * rate))
      if (game.units[1 - m.owner].x < m.x) mine.scale.x *= -1
      const lamp = tracking ? 0xff283f : 0x63ff71
      this.stamp(this.art.glow, m.x, y - 15, 29, 0, pulse, lamp)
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
      if (game.turn < state.turn || (game.turn === 0 && game.phase === 'aim')) state.at = -Infinity
      else if (
        (state.value > 0 && !u.shield && game.hitAge(i) < 0.2) ||
        (state.turn >= 0 && state.turn !== game.turn && u.shield > state.value)
      ) {
        state.at = t
        state.broken = !u.shield
      }
      state.value = u.shield
      state.turn = game.turn
      if (game.dropTime[i] || !u.hp || riderOpacity(game, i) < 0.5) return
      const y = game.feet(i) - game.fall[i] - 59
      const age = t - state.at
      if (age < 0.55) {
        const f = fade(age / 0.55)
        const color = state.broken ? 0x78e9ff : 0xb1ffff
        for (let j = 0; j < 10; j++) {
          const a = (j * tau) / 10 + age * 1.7
          const r = 73 + (state.broken ? (1 - f) * (42 + (j % 3) * 18) : f * 46)
          const px = u.x + r * Math.cos(a),
            py = y + r * Math.sin(a)
          if (state.broken) {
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
        this.stamp(this.art.glow, u.x, y, 218 + 14 * pulse, 0, 0.16 + 0.03 * pulse, outer)
        for (let j = 0; j < 6; j++) {
          const a = t * 2.6 + (j * tau) / 6
          const px = u.x + 78 * Math.cos(a),
            py = y + 29 + 26 * Math.sin(a)
          ringSegment(g, u.x, y, 82 + 4 * pulse, a, 0.41).stroke({ color, width: 3, alpha: 0.6, cap: 'round' })
          this.stamp(this.art.glow, px, py, 49, 0, 0.54, color)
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
        this.stamp(this.payloads.Floe.super, u.x + (j - (u.frost - 1) / 2) * 22, y + 45, 25, t + j)
      }
    })
  }

  private source(p: Point, kind: Mobile, t: number) {
    const { x, y } = p
    const tint = palette[kind]
    const pulse = Math.sin(t * 6)
    const size = 56 + 3 * pulse
    this.stamp(this.art.glow, x, y, size * 2, 0, 0.7, tint.outer)
    if (kind === 'Sabre') {
      this.stamp(this.payloads.Sabre.signature, x, y, size, 1.65 + 0.15 * pulse)
    } else if (kind === 'Flare') {
      this.stamp(this.payloads.Flare.bolt, x, y, 42, Math.PI / 2)
    } else {
      this.stamp(kind === 'Helio' ? this.payloads.Helio.bolt : this.payloads.Beacon.super, x, y, size)
      this.g
        .ellipse(x, y, size * 0.63, size * 0.26)
        .stroke({ width: 4, color: tint.outer })
        .ellipse(x, y, size * 0.63, size * 0.26)
        .stroke({ width: 2, color: tint.core })
    }
  }

  private beam(from: Point, to: Point, kind: Mobile, age: number) {
    if (age >= 0.29) return
    const f = fade(age / 0.29)
    const { outer, core } = palette[kind]
    for (const [width, color] of [
      [22, outer],
      [11, core],
      [5, 0xffffff],
    ]) {
      this.effects
        .moveTo(from.x, from.y)
        .lineTo(to.x, to.y)
        .stroke({ width: width * Math.sqrt(f), color, alpha: f * (width > 16 ? 0.65 : 1) })
    }
    this.stamp(this.art.glow, from.x, from.y, 106 * f, 0, f, core)
  }

  private portalShot(s: Shot, t: number) {
    for (let i = 0; i < s.trail.length; i += 3) {
      const p = s.trail[i]
      const f = (i + 1) / s.trail.length
      this.stamp(this.art.glow, p.x, p.y, 42 * f, 0, f, 0xaf56ff)
      glint(this.g, p.x, p.y + 13 * Math.sin(i * 7 + t * 9), 11 * f, 0x75ffff, t + i)
    }
    this.stamp(this.art.glow, s.x, s.y, 110, 0, 0.92, 0xad62ff)
    this.stamp(this.art.portal, s.x, s.y, 49, 0.25 * Math.sin(9 * t))
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + t * 8
      glint(this.g, s.x + 32 * Math.cos(a), s.y + 29 * Math.sin(a), 9, 0x77fcff, a)
    }
  }

  private storm({ x, y, radius }: Blast, t: number) {
    if (t >= 0.66) return
    const f = fade(t / 0.66)
    const r = radius * (1 - f ** 8)
    const g = this.effects
    this.stamp(this.art.glow, x, y, r * 2.5, 0, f * 0.75, 0x485dff)
    g.circle(x, y, r)
      .fill({ color: 0x286eff, alpha: 0.19 * f })
      .stroke({ color: 0x93ffff, width: 6 * f, alpha: f })
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8 + t * 1.2
      const dx = r * Math.cos(a),
        dy = r * Math.sin(a)
      const seed = i * 13 + Math.floor(t * 22)
      const bx = 0.56 * dx - 0.17 * dy,
        by = 0.56 * dy + 0.17 * dx
      arc(g, x, y, bx, by, seed, 7, f)
      arc(g, x + bx, y + by, dx - bx, dy - by, seed + 1, 7, f)
      arc(g, x + bx, y + by, dx * 0.15 - dy * 0.34, dy * 0.15 + dx * 0.34, seed + 4, 4, f)
      glint(g, x + dx, y + dy, 15 * f, 0x8affff, a)
    }
  }

  private transform({ x, y }: Point, t: number) {
    if (t >= 0.35) return
    const f = fade(t / 0.35)
    this.stamp(this.art.glow, x, y, 256 * f, 0, f, 0xffd629)
    this.effects
      .circle(x, y, 22 + 99 * (1 - f * f))
      .stroke({ color: 0xfff9a9, width: 9 * f, alpha: f })
      .star(x, y, 8, 119 * f * f, 23 * f, t * 4)
      .fill({ color: 0xfffdf6, alpha: f })
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8
      glint(this.effects, x + Math.cos(a) * 110 * (1 - f), y + Math.sin(a) * 110 * (1 - f), 18 * f, 0xffd637, a + t, f)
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

  private field(b: Blast, t: number) {
    const { x, y, effect } = b
    const span = 0.51
    if (t >= span) return
    const g = this.g
    const f = fade(t / span)
    const hue = effect === 'pull' ? 0x75edff : effect === 'push' ? 0xb1fc60 : effect === 'dispel' ? 0xff8aec : 0xa6faff
    const r = effect === 'dispel' ? 190 : b.radius
    const k = effect === 'pull' ? f : 1 - f
    g.circle(x, y, r).stroke({ color: hue, width: 3, alpha: f * 0.8 })
    g.circle(x, y, r * k).stroke({ color: hue, width: 9 * f, alpha: f })
    const count = effect === 'frost' ? 6 : 12
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count + (effect === 'pull' ? t * 6 : -t * 2)
      const px = x + r * k * Math.cos(a),
        py = y + r * k * Math.sin(a)
      if (effect === 'frost') this.stamp(this.payloads.Floe.super, px, py, 44, a, f)
      else g.star(px, py, 4, 14 * f, 4 * f, a).fill({ color: 0xfaffff, alpha: f })
    }
  }

  private payload(mobile: Mobile, weapon: Weapon, s: Shot, scale: number, angle: number, t: number) {
    const { x, y } = s
    const superShot = weapon === 'super'
    const ammo = this.payloads[mobile]
    let texture = ammo[weapon],
      rotation = angle,
      size = 47 * scale
    if (s.strike) {
      texture = s.strike.kind === 'dive' ? this.payloads.Flare.bolt : this.payloads.Sabre.signature
      size = s.strike.kind === 'dive' ? 46 : 53
    } else if (mobile === 'Tinker') {
      rotation = weapon === 'bolt' ? t * 15 : s.groundedAt ? 0.17 * Math.sin(t * 30) : 0.14 * Math.sin(t * 7)
    } else if (mobile === 'Bastion') {
      if (superShot && !s.triggered) {
        texture = ammo.bolt
        size *= 0.68
      }
      if (weapon === 'signature' && s.triggered) {
        texture = ammo.bolt
        size *= 0.74
      }
    } else if (mobile === 'Sirocco') {
      if (superShot && !s.triggered) texture = ammo.bolt
      rotation = t * 17
      for (const lag of [21, 14, 7]) {
        const p = s.trail[s.trail.length - lag]
        if (p) this.stamp(texture, p.x, p.y, size * (1 - lag * 0.01), rotation - lag * STEP * 17, (1 - lag / 28) * 0.71)
      }
    } else if (mobile === 'Sabre') {
      texture = superShot ? ammo.super : ammo.bolt
      rotation = t * 3
      size *= 1.3
    } else if (mobile === 'Rill' && superShot && s.triggered) {
      texture = ammo.bolt
      size *= 0.77
    } else if (
      (mobile === 'Floe' && superShot) ||
      mobile === 'Flux' ||
      mobile === 'Tumbler' ||
      (mobile === 'Quarry' && !superShot) ||
      (mobile === 'Ruckus' && weapon === 'signature')
    ) {
      rotation = t * (mobile === 'Tumbler' && s.vx < 0 ? -8 : 8)
    } else if (mobile === 'Beacon' || mobile === 'Squall' || (mobile === 'Pip' && !superShot) || mobile === 'Helio') {
      rotation = 0.17 * Math.sin(t * 8)
    }
    if (s.groundedAt) {
      const remaining = fade(((s.ticks - s.groundedAt) * STEP) / (mobile === 'Tinker' ? 2.35 : superShot ? 2.1 : 1.55))
      ringSegment(this.effects, x, y, size * 0.5, -Math.PI / 2, tau * remaining).stroke({
        color: remaining < 0.3 ? 0xff4438 : 0xffeb6a,
        width: 3,
      })
    }
    if (superShot && s.triggered && (mobile === 'Bastion' || mobile === 'Sirocco')) {
      this.stamp(this.art.glow, x, y, size * 2, 0, 0.9, 0xffd42f)
      this.g.star(x, y, 8, size * 0.74, size * 0.39, t * 6).fill({ color: 0xffdf48, alpha: 0.78 })
    }
    const sprite = this.stamp(texture, x, y, size, rotation)
    if (mobile === 'Tinker' && weapon !== 'bolt' && s.vx < 0) sprite.scale.x *= -1
  }

  private lightning(from: Point, to: Point, t: number) {
    if (t >= 0.34) return
    const alpha = fade(t / 0.34)
    const dx = to.x - from.x,
      dy = to.y - from.y
    const length = Math.max(1, Math.hypot(dx, dy))
    const parts = Math.max(5, Math.floor(length / 13))
    for (const width of [16, 8, 3]) {
      this.effects.moveTo(from.x, from.y)
      for (let i = 1; i < parts; i++) {
        const offset = Math.sin(i * 46 + Math.floor(t * 28)) * 17
        this.effects.lineTo(
          from.x + (dx * i) / parts - (offset * dy) / length,
          from.y + (dy * i) / parts + (offset * dx) / length,
        )
      }
      this.effects
        .lineTo(to.x, to.y)
        .stroke({ width, color: width === 16 ? 0x8138f8 : width === 8 ? 0x58fdff : 0xffffff, alpha })
    }
    for (const p of [from, to]) this.stamp(this.art.glow, p.x, p.y, 104, 0, 0.7 * alpha, 0x60dfff)
  }

  private charge({ x, y }: Point, kind: keyof typeof palette, size: number, power: number, t: number) {
    const { core, outer } = palette[kind]
    const r = (8 + power * 13 + 1.2 * Math.sin(t * 23)) * size
    const peak = power ** 4
    this.stamp(this.art.glow, x, y, (5 + 2 * peak) * r, 0, 0.8, outer)
    this.stamp(this.art.glow, x, y, 2.6 * r, 0, 0.95, core)
    for (let i = 0; i < 8; i++) {
      const f = (i / 8 + t * 1.65) % 1
      const a = i * 2.4 + t * 2
      const d = r + (1 - f) * 32
      this.stamp(
        this.art.glint,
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
    this.stamp(this.art.glow, x, y, 4 * r * f, 0, f, core)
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
    const { core, outer, fragment } = palette[kind]
    const debris = fragment === 'rock' ? rock : this.art[fragment]
    const f = fade(t / 0.45)
    const r = size * (12 + 62 * (1 - f * f))
    this.g
      .ellipse(x, y, r, r * 0.22)
      .stroke({ color: outer, width: 8 * f, alpha: f })
      .ellipse(x, y, r, r * 0.22)
      .stroke({ color: 0xffffff, width: 3 * f, alpha: f })
    this.stamp(this.art.glow, x, y, 125 * size, 0, f, core)
    for (let i = -4; i <= 4; i++) {
      const v = 155 + ((i * i * 53) % 155)
      this.stamp(
        debris,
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
      [23, 0x21102e, 0.82],
      [16, 0x6624ae, 0.85],
      [7, 0xc385ff, 0.95],
    ]) {
      g.moveTo(trail[0].x, trail[0].y)
      for (let i = 3; i < trail.length; i += 3) g.lineTo(trail[i].x, trail[i].y)
      g.lineTo(x, y).stroke({ color, width, alpha: alpha * opacity, cap: 'round', join: 'round' })
    }
    // The newest section is hottest. Let the chips fall away as the shell advances.
    for (let i = 0; i < trail.length; i += 4) {
      const p = trail[i]
      const age = (trail.length - i) * STEP
      const f = fade(age / 0.6)
      if (!f) continue
      this.stamp(this.art.glow, p.x, p.y, 16 + 29 * f, 0, f * opacity, 0xed9bff)
      const a = i * 1.7
      const r = 14 + 32 * age
      const px = p.x + Math.cos(a) * r,
        py = p.y + Math.sin(a) * r + 76 * age * age
      const chip = i % 8 === 0
      this.stamp(chip ? rock : this.art.glint, px, py, (chip ? 16 : 12) * f, a + age * 9, f * opacity)
    }
  }

  private drill({ x, y, vx, vy, ticks }: Shot) {
    const angle = Math.atan2(vy, vx)
    const pulse = Math.sin(ticks * 0.31)
    this.stamp(this.art.glow, x, y, 106 + 8 * pulse, 0, 1, 0xeea3ff)
    this.stamp(this.art.glow, x, y, 75, 0, 1, 0xffffff)
    // The tip of the spiral shell points down and left in the sprite sheet.
    this.stamp(this.payloads.Quarry.signature, x, y, 55, angle - 140 * RAD)
    const tipX = x + 27 * Math.cos(angle),
      tipY = y + 27 * Math.sin(angle)
    this.stamp(this.art.glint, tipX, tipY, 23 + 6 * pulse, angle, 0.96)
  }

  private fly(shot: Shot, kind: Mobile, size: number, count: number) {
    const { x, y, vx, vy } = shot
    const { outer, core } = shot.charged
      ? { outer: 0x825aff, core: 0xc9ffff }
      : shot.force
        ? { outer: 0xff9817, core: 0xffff83 }
        : palette[kind]
    const t = shot.ticks * STEP
    if (shot.force || shot.charged) {
      const radius = (29 + Math.sin(t * 20) * 2 + 12 * shot.force) * size
      this.stamp(this.art.glow, x, y, radius * 4.6, 0, 0.84, outer)
      this.g.circle(x, y, radius).stroke({ color: core, width: 3.5, alpha: 0.9 })
      for (let i = 0; i < 3; i++) {
        const a = t * 11 + (i * tau) / 3
        this.g.star(x + Math.cos(a) * radius, y + Math.sin(a) * radius, 4, 8, 2.7, a).fill(0xffffff)
      }
    }
    const angle = Math.atan2(vy, vx)
    const trail = shot.trail
    let prior: Point = shot
    for (let i = trail.length - 1; i >= 0; i -= 2) {
      const p = trail[i]
      const f = (i + 1) / 22
      const width = 22 * f * size
      this.g
        .moveTo(prior.x, prior.y)
        .lineTo(p.x, p.y)
        .stroke({ color: outer, width, alpha: 0.76 * f, cap: 'round' })
      this.g
        .moveTo(prior.x, prior.y)
        .lineTo(p.x, p.y)
        .stroke({ color: core, width: width * 0.58, alpha: 0.95 * f, cap: 'round' })
      const a = (shot.ticks - trail.length + i) * 1.76
      const spread = (1 - f) * 21 * size
      const sx = p.x + spread * Math.cos(a),
        sy = p.y + spread * Math.sin(a)
      this.g.circle(sx, sy, 3.3 * f * size).fill(i % 3 ? core : 0xffffbb)
      prior = p
    }
    this.stamp(this.art.glow, x, y, 79 * size, 0, 0.68, outer)
    if (size > 1 && count === 1) {
      for (let i = 0; i < 3; i++) {
        const a = t * 9 + (i * tau) / 3
        this.stamp(this.art.glint, x + Math.cos(a) * 34, y + Math.sin(a) * 34, 22, a)
      }
    }
    this.payload(kind, shot.launch.weapon, shot, size, angle, t)
  }

  private splash(x: number, y: number, r: number, wave: number) {
    const g = this.g
    for (let i = -4; i <= 4; i++) {
      const reach = r * (1.06 + 0.25 * Math.sin(12 + 3.6 * i))
      const dx = i * reach * 0.26
      const dy = -reach * (1.35 - 0.23 * Math.abs(i))
      const bend = dx * 0.48
      const w = r * 0.24 * wave
      const base = y + r * 0.25
      g.moveTo(x - w, base)
        .quadraticCurveTo(x + bend - w, y + dy * 0.86, x + dx, y + dy)
        .quadraticCurveTo(x + bend + w, y + dy * 0.46, x + w, base)
        .fill({ color: i % 2 ? 0x029cfa : 0x47faff, alpha: wave })
      g.circle(x + dx, y + dy, w * 0.39).fill({ color: 0xbaffff, alpha: wave })
    }
    g.ellipse(x, y + 5, r * 1.15, r * 0.29)
      .stroke({ color: 0x1bcfee, width: 11 * wave, alpha: wave })
      .ellipse(x, y + 3, r * 1.15, r * 0.29)
      .stroke({ color: 0xffffff, width: 4 * wave, alpha: wave })
  }

  private eruption(x: number, y: number, r: number, wave: number) {
    const g = this.g
    const expansion = 1 - wave
    for (const [color, width] of [
      [0x532132, 0.47],
      [0xf34215, 0.41],
      [0xffae19, 0.32],
      [0xfff5a0, 0.23],
    ]) {
      for (let i = 0; i < 9; i++) {
        const a = (i * tau) / 9
        const d = r * (0.34 + 0.23 * Math.sin(i * 5 + expansion) + expansion * 0.38) * (width + 0.54)
        const radius = r * width * (1 + 0.36 * Math.cos(i * 2.3)) * Math.sqrt(wave)
        g.circle(x + d * Math.cos(a), y + d * Math.sin(a) - (20 + 8 * (i % 4)) * expansion, radius).fill({
          color,
          alpha: Math.min(1, wave * (width > 0.42 ? 1.55 : 1.25)),
        })
      }
    }
    g.star(x, y, 9, 1.5 * r * wave, 0.43 * r * wave, -0.3).fill({ color: 0xfff4ad, alpha: wave })
  }

  private impact({ x, y }: Point, kind: Mobile, size: number, t: number, rock: Texture) {
    if (t > 0.95) return
    const { outer, core, fragment } = palette[kind]
    const debris = fragment === 'rock' ? rock : this.art[fragment]
    const water = kind === 'Rill'
    const radius = 108 * size
    const flash = fade(t / 0.26)
    const wave = fade(t / 0.49)
    const r = radius * (1 - 0.86 * wave ** 3)
    const g = this.g
    if (wave > 0) {
      if (water) this.splash(x, y, r, wave)
      else if (['Flare', 'Bastion', 'Tinker', 'Ruckus'].includes(kind)) this.eruption(x, y, r, wave)
      else {
        g.circle(x, y, r)
          .fill({ color: outer, alpha: 0.36 * wave })
          .stroke({ color: core, width: 7 * wave, alpha: wave })
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8 + t
          const range = r * (0.6 + 0.22 * Math.sin(5 * i))
          const px = x + Math.cos(a) * range,
            py = y + Math.sin(a) * range
          if (kind === 'Pip') {
            g.circle(px, py, r * 0.26 * wave)
              .fill({ color: i % 2 ? core : outer, alpha: wave })
              .circle(px - r * 0.06, py - r * 0.08, r * 0.07 * wave)
              .fill({ color: 0xffffff, alpha: wave })
          } else g.star(px, py, 4, 26 * wave, 6 * wave, a).fill(i % 2 ? core : 0xffffff)
        }
      }
      if (size > 1) {
        g.circle(x, y, r).stroke({ color: core, width: 5 * wave, alpha: wave })
        g.circle(x, y, r * 0.9).stroke({ color: 0xffffff, width: 2 * wave, alpha: wave })
      }
      for (let i = 0; i < 11; i++) {
        const a = (i * tau) / 11
        const c = Math.cos(a),
          s = Math.sin(a)
        const inner = r * (1 - wave)
        const tip = r * (0.91 + 0.46 * Math.sin(i * 4.3))
        const w = radius * wave * 0.072
        g.poly([
          x + inner * c - w * s,
          y + inner * s + w * c,
          x + tip * c,
          y + tip * s,
          x + inner * c + w * s,
          y + inner * s - w * c,
        ]).fill({ color: i % 2 ? core : 0xfffee6, alpha: wave })
      }
    }
    if (flash > 0) {
      this.stamp(this.art.glow, x, y, radius * 2.5, 0, flash, core)
      g.circle(x, y, radius * flash * 0.54).fill({ color: 0xfffbd7, alpha: flash })
      this.stamp(this.art.glint, x, y, radius * 1.7 * flash, 0, flash)
    }
    // Fixed launch angles and velocities keep debris stable across frame rates.
    for (let i = 0; i < (size > 1 ? 24 : size < 0.9 ? 9 : 16); i++) {
      const f = t / (0.48 + 0.11 * (i % 5))
      if (f >= 1) continue
      const a = i * 2.4
      const speed = radius * (2.35 + 1.25 * Math.sin(i * 4.78 + 0.84))
      const distance = radius * (0.18 + 0.11 * Math.cos(i * 1.4)) + speed * t
      const px = x + Math.cos(a) * distance
      const py = y + Math.sin(a) * distance * 0.64 + (490 * t - radius * 1.5) * t
      const scale = size * (9 + (i % 4) * 4) * (1 - f * f)
      this.stamp(debris, px, py, scale, water ? Math.cos(a) * (1 - f) : a + t * 6, fade((f - 0.6) / 0.4))
    }
  }
}
