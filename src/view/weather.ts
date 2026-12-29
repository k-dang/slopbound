import { Container, Graphics, Sprite } from 'pixi.js'
import { RAD, type Match } from '../game/match'
import { halfWidth, orbitHeight } from '../game/weather'
import { WEATHER_BEAM_TICKS } from '../game/support'
import { clamp, HEIGHT, WIDTH } from '../game/terrain'
import type { Art } from './atlas'
import type { Camera } from './camera'
import { arc, glint, shockwave, tau } from './effects'
import { cosmeticTime } from './cosmetics'

function vortex(g: Graphics, x: number, top: number, foot: number, half: number, time: number) {
  // Spin the ribbons up a tapered core. The two straight edges mark the actual reflection points.
  const pitch = 101
  const radius = (y: number) =>
    half * (0.26 + 0.64 * clamp((foot - y) / 520, 0, 1)) * (0.94 + 0.06 * Math.cos(y * 0.036 - time * 3))
  const center = (y: number) => x + 7 * Math.sin((foot - y) * 0.018 + time * 3)
  const outline: number[] = []
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 28; i++) {
      const y = top + ((foot - top) * (side < 0 ? i : 28 - i)) / 28
      outline.push(center(y) + radius(y) * side, y)
    }
  }
  g.poly(outline).fill({ color: 0x255b9b, alpha: 0.59 })
  for (let y = foot + pitch - ((time * 107) % pitch); y > top - pitch; y -= pitch) {
    const left = center(y) - radius(y)
    const mid = y - pitch * 0.41
    const right = center(mid) + radius(mid)
    const next = center(y - pitch) - radius(y - pitch)
    const w = right - left
    g.moveTo(right, mid)
      .bezierCurveTo(right, mid - 28, next, y - pitch - 25, next, y - pitch)
      .stroke({ color: 0x143670, width: 21, alpha: 0.47, cap: 'round' })
      .moveTo(left, y - 22)
      .bezierCurveTo(left + 0.12 * w, y - 4, right - 0.11 * w, mid - 15, right, mid - 28)
      .bezierCurveTo(right + 0.21 * w, mid + 21, left + 0.38 * w, y + 17, left + 0.08 * w, y + 12)
      .quadraticCurveTo(left - 0.13 * w, y + 6, left, y - 22)
      .fill({ color: 0x37bbf1, alpha: 0.93 })
      .stroke({ color: 0x1b476c, width: 3.5, alpha: 0.84, join: 'round' })
      .moveTo(left, y - 22)
      .bezierCurveTo(left + 0.12 * w, y - 4, right - 0.11 * w, mid - 15, right, mid - 28)
      .bezierCurveTo(right + 0.08 * w, mid + 2, left - 0.03 * w, y + 24, left, y - 22)
      .fill({ color: 0xe5ffff, alpha: 0.95 })
      .moveTo(left + 0.26 * w, y + 5)
      .quadraticCurveTo(left + 0.95 * w, y - 18, right - 1, mid - 3)
      .stroke({ color: 0xbbf9ff, width: 3, alpha: 0.81, cap: 'round' })
    const a = y * 0.044 + time * 9
    const px = center(y) + Math.cos(a) * half * 0.85
    glint(g, px, y - 24, 9 + 4 * Math.sin(a), 0x83f9ff, a)
  }
}

function sunlight(g: Graphics, x: number, top: number, span: number, half: number, time: number) {
  for (let i = 0; i < 13; i++) {
    const u = (i * 0.618 + time * (0.31 + 0.037 * (i % 4))) % 1
    const px = x + Math.cos(i * 5.7 + time * 0.34) * half * 0.83
    const py = top + span * (1 - u)
    const f = Math.sin(u * Math.PI)
    const r = (7 + (i % 3) * 2) * f
    g.moveTo(px, py - 18)
      .quadraticCurveTo(px + 2 * r, py, px, py + 139)
      .quadraticCurveTo(px - 2 * r, py, px, py - 18)
      .fill({ color: 0xffdd50, alpha: f * 0.79 })
      .moveTo(px, py - 10)
      .lineTo(px, py + 87)
      .stroke({ color: 0xffffce, width: 4, alpha: f * 0.85 })
    glint(g, px, py, 1.74 * r, 0xffad16, 0.08, f)
  }
}

// This layer sits behind the terrain and follows the same camera as the riders.
export class Atmosphere {
  readonly root = new Container()
  private readonly veil = this.root.addChild(new Graphics())
  private readonly light: Sprite
  private readonly satellite: Sprite
  private readonly skyDisc: Sprite
  private readonly meteors = new Container()
  private readonly shots: Art['shots']
  private readonly g = this.root.addChild(new Graphics())

  constructor(shots: Art['shots']) {
    this.shots = shots
    const { glow, satellite, meteor } = shots
    this.light = this.root.addChildAt(new Sprite(glow), 1)
    this.light.anchor.set(0.5)
    this.satellite = this.root.addChildAt(new Sprite(satellite), 2)
    // The lens is the source of the orbital beam.
    this.satellite.anchor.set(0.35, 0.6)
    this.satellite.setSize(111)
    this.skyDisc = this.root.addChildAt(new Sprite(), 2)
    this.skyDisc.anchor.set(0.5)
    this.root.addChild(this.meteors)
    for (let i = 0; i < 7; i++) {
      const stone = this.meteors.addChild(new Sprite(meteor))
      stone.anchor.set(0.32, 0.68)
      stone.rotation = -Math.PI * 0.75
      stone.setSize(35 + 13 * (i % 3))
    }
  }

  draw(game: Match, camera: Camera, time: number, sky: Sprite) {
    time = cosmeticTime(time)
    const { kind, x } = game.weather
    this.root.visible = kind !== 'clear'
    if (!this.root.visible) return
    const g = this.g.clear()
    const veil = this.veil.clear()
    const glow = this.light
    glow.visible = kind !== 'meteor'
    this.satellite.visible = kind === 'orbit'
    this.skyDisc.visible = false
    this.meteors.visible = kind === 'meteor'
    const top = -camera.y(0) / camera.zoom
    const height = camera.height / camera.zoom
    const half = halfWidth(kind)
    if (half) {
      const hue = kind === 'force' ? 0xff9717 : kind === 'lightning' ? 0x7140ff : 0x46e8ff
      const edge = kind === 'force' ? 0xfff9a0 : kind === 'lightning' ? 0xc1ceff : 0xe3ffff
      const bottom = top + height
      glow.position.set(x, top + height / 2)
      glow.setSize(half * 3.4, height * 2.4)
      glow.tint = hue
      glow.alpha = 0.42 + 0.07 * Math.sin(time * 4.7)
      veil.rect(x - half, top, half * 2, height).fill({ color: hue, alpha: 0.18 })
      for (const side of [-1, 1]) {
        g.rect(x + side * half - 1, top, 2, height).fill({ color: edge, alpha: 0.76 })
      }
      if (kind === 'force') {
        for (const u of [-0.7, -0.31, 0.02, 0.51, 0.78]) {
          const w = 13 + 9 * Math.sin(time * 2 + u * 13)
          veil.rect(x + u * half - w / 2, top, w, height).fill({ color: 0xfff487, alpha: 0.21 })
        }
        sunlight(g, x, top, height, half, time)
      } else if (kind === 'lightning') {
        // Anchor the bolt to the map so following a high shot doesn't drag it up the sky.
        const phase = Math.floor(time * 7)
        for (let y = Math.floor(top / 240) * 240; y < bottom; y += 240) {
          const seed = phase + y * 0.14
          const start = x + half * 0.3 * Math.sin(seed)
          const end = x + half * 0.3 * Math.sin(phase + (y + 240) * 0.14)
          arc(g, start, y, end - start, 240, seed, 11, 0.87, 0x9784ff)
          arc(g, start, y, Math.sin(y + seed) * half * 0.56, 91, seed + 3, 4, 0.83)
          glint(g, start, y, 13, 0xb1f5ff, seed, 0.86)
        }
      } else {
        const foot = game.terrain.hasGround(x) ? game.terrain.floor(x) : HEIGHT
        vortex(g, x, top, foot, half, time)
      }
      return
    }
    if (kind === 'orbit') {
      const pulse = Math.sin(time * 5)
      let charge = 0
      const v = game.volley
      if (v && game.phase === 'flight') {
        for (const fuse of v.fuses)
          if (fuse.kind === 'laser' && fuse.weather)
            charge = Math.max(charge, 1 - (fuse.tick - v.ticks) / WEATHER_BEAM_TICKS)
      }
      glow.position.set(x, orbitHeight)
      glow.setSize(168 + pulse * 13 + charge * 100)
      glow.tint = 0x31eaff
      glow.alpha = 0.65 + charge * 0.35
      this.satellite.position.set(x, orbitHeight)
      this.satellite.rotation = -0.47 + 0.08 * Math.sin(time * 2)
      g.circle(x, orbitHeight, 4 + pulse + charge * 8).fill({ color: 0xf0ffff, alpha: 0.6 + 0.4 * charge })
      const a = time * 2.7
      glint(g, x + Math.cos(a) * 49, orbitHeight + Math.sin(a) * 26, 11, 0x8dffef, a)
      if (charge) {
        const r = 86 - charge * 68
        shockwave(g, x, orbitHeight, r, 1, 0x9cffad, 0.86)
        glint(g, x, orbitHeight, 14 + charge * 42, 0x82ff97, time * 5)
        for (let i = 0; i < 6; i++) {
          const angle = a + (i * tau) / 6
          glint(g, x + r * Math.cos(angle), orbitHeight + r * Math.sin(angle), 9, 0x6fffed, angle)
        }
      }
      return
    }
    const tint = kind === 'meteor' ? 0xf7642d : kind === 'moon' ? 0x15296c : 0x211036
    const alpha = kind === 'meteor' ? 0.18 : kind === 'moon' ? 0.38 : 0.58
    veil.rect(0, top, WIDTH, height).fill({ color: tint, alpha })
    if (kind === 'meteor') {
      const { angle, x: wx, y: wy, strength } = game.wind
      const travel = (Math.abs(wx) * WIDTH + Math.abs(wy) * height) / strength
      const spread = (Math.abs(wy) * WIDTH + Math.abs(wx) * height) / strength
      this.meteors.position.set(WIDTH / 2, top + height / 2)
      this.meteors.rotation = -angle * RAD
      g.save()
        .rotateTransform(-angle * RAD)
        .translateTransform(WIDTH / 2, top + height / 2)
      this.meteors.children.forEach((stone, i) => {
        const f = (i * 0.47 + time * (0.37 + 0.035 * (i % 5))) % 1
        const px = (f - 0.5) * (travel + 440)
        const py = (i - 3) * spread * 0.13
        stone.position.set(px, py)
        const length = 118 + 31 * (i % 3)
        g.poly([px, py - 9, px - length, py, px, py + 9])
          .fill({ color: 0xff692c, alpha: 0.66 })
          .moveTo(px, py)
          .lineTo(px - length * 0.71, py)
          .stroke({ color: 0xffef91, width: 4, alpha: 0.96 })
        glint(g, px - length * 0.6, py + Math.sin(i + time * 9) * 15, 9, 0xffb043, time)
      })
      g.restore()
      return
    }
    const moon = kind === 'moon'
    // Align the lunar effects with the crescent painted at (572, 162) on Moonwake.
    const scale = sky.width / 1672
    const paintedX = sky.x - 264 * scale
    const painted = game.terrain.id === 'moonwake' && paintedX + 56 * scale > 0
    const cx = camera.worldX(painted ? paintedX : 485)
    const y = top + (painted ? (sky.y + 162 * scale) / camera.zoom : Math.min(height * 0.25, 216))
    const radius = painted ? (56 * scale) / camera.zoom : moon ? 34 : 43
    glow.position.set(cx, y)
    glow.tint = moon ? 0xa5ffeb : 0xff8731
    glow.alpha = 0.8
    glow.setSize(radius * 5 + Math.sin(time * 2) * 12)
    if (!moon || !painted) {
      this.skyDisc.visible = true
      this.skyDisc.texture = moon ? this.shots.moon : this.shots.eclipse
      this.skyDisc.position.set(cx, y)
      this.skyDisc.setSize(radius * 2.47)
    }
    if (!moon) {
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12 + time * 0.22
        const size = 9 + 4 * Math.cos(3 * time + i)
        glint(g, cx + Math.cos(a) * radius * 1.19, y + Math.sin(a) * radius * 1.19, size, 0xff9b29, a, 0.84)
      }
    }
    glint(g, cx - radius * 0.88, y + 8, 15 + Math.sin(time * 3) * 6, moon ? 0xbfffe7 : 0xffb535, time * 0.28)
    for (let i = 0; i < 24; i++) {
      const px = ((i * 0.618) % 1) * WIDTH
      const py = top + ((i * 0.23713) % 1) * height * 0.68
      glint(g, px, py, 5 + (i % 5), moon ? 0xb1ffe8 : 0xffddb1, i, 0.55 + 0.42 * Math.sin(i * 6.1 + time * 1.8))
    }
  }
}
