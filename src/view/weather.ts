import { Container, Graphics, Sprite, type Texture } from 'pixi.js'
import { RAD, type Match } from '../game/match'
import { halfWidth, orbitHeight } from '../game/weather'
import { WEATHER_BEAM_TICKS } from '../game/support'
import { clamp, HEIGHT, WIDTH } from '../game/terrain'
import type { Camera } from './camera'

const tau = Math.PI * 2
const ink = 0x142141

function vortex(g: Graphics, x: number, top: number, foot: number, half: number, time: number) {
  // Spin the ribbons up a tapered core. The two straight edges mark the actual reflection points.
  const pitch = 59
  const radius = (y: number) => half * (0.31 + 0.84 * clamp((foot - y) / 480, 0, 1))
  const center = (y: number) => x + 8 * Math.sin((foot - y) * 0.018 + time * 3)
  const outline: number[] = []
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 28; i++) {
      const y = top + ((foot - top) * (side < 0 ? i : 28 - i)) / 28
      outline.push(center(y) + radius(y) * side, y)
    }
  }
  g.poly(outline).fill({ color: 0x2376c4, alpha: 0.51 })
  for (let y = foot + pitch - ((time * 94) % pitch); y > top - 8; y -= pitch) {
    const left = center(y) - radius(y)
    const mid = y - pitch * 0.52
    const right = center(mid) + radius(mid)
    const next = center(y - pitch) - radius(y - pitch)
    g.moveTo(right, mid)
      .bezierCurveTo(right, mid - 20, next, y - pitch - 21, next, y - pitch)
      .stroke({ color: 0x195ea3, width: 12, alpha: 0.46, cap: 'round' })
    g.moveTo(left, y)
      .bezierCurveTo(left, y + 19, right, y - 4, right, mid)
      .bezierCurveTo(right + 3, y + 8, left + 7, y + 42, left, y)
      .fill({ color: 0x9affff, alpha: 0.92 })
    g.moveTo(left, y)
      .bezierCurveTo(left, y + 19, right, y - 4, right, mid)
      .stroke({ color: 0xffffff, width: 3, alpha: 0.94, cap: 'round' })
  }
}

// This layer sits behind the terrain and follows the same camera as the riders.
export class Atmosphere {
  readonly root = new Container()
  private readonly veil = this.root.addChild(new Graphics())
  private readonly light: Sprite
  private readonly g = this.root.addChild(new Graphics())

  constructor(glow: Texture) {
    this.light = this.root.addChildAt(new Sprite(glow), 1)
    this.light.anchor.set(0.5)
  }

  draw(game: Match, camera: Camera, time: number, sky: Sprite) {
    const { kind, x } = game.weather
    this.root.visible = kind !== 'clear'
    if (!this.root.visible) return
    const g = this.g.clear()
    const veil = this.veil.clear()
    const glow = this.light
    glow.visible = kind !== 'meteor'
    const top = -camera.y(0) / camera.zoom
    const height = camera.height / camera.zoom
    const half = halfWidth(kind)
    if (half) {
      const hue = kind === 'force' ? 0xff9717 : kind === 'lightning' ? 0x7140ff : 0x46e8ff
      const edge = kind === 'force' ? 0xfff9a0 : kind === 'lightning' ? 0xc1ceff : 0xe3ffff
      const bottom = Math.min(HEIGHT, top + height)
      const span = bottom - top
      glow.position.set(x, top + span / 2)
      glow.setSize(half * 3.4, span * 2.4)
      glow.tint = hue
      glow.alpha = 0.42 + 0.07 * Math.sin(time * 4.7)
      veil.rect(x - half, top, half * 2, span).fill({ color: hue, alpha: 0.18 })
      for (const side of [-1, 1]) {
        g.rect(x + side * half - 1, top, 2, span).fill({ color: edge, alpha: 0.76 })
      }
      if (kind === 'force') {
        for (let i = -3; i <= 3; i++) {
          const u = time * 2.5 + i * 4.9
          g.rect(x + i * 21 - 5 + 4 * Math.cos(u), top, 10, span).fill({
            color: 0xfffeac,
            alpha: 0.14 + 0.12 * Math.cos(u),
          })
        }
      } else if (kind === 'lightning') {
        const pulse = time * 2.8
        const bolt: number[] = []
        for (let i = 0; top + i * 31 < bottom + 40; i++) {
          bolt.push(x + half * (0.42 * Math.sin(i * 17 + pulse * 4) + 0.31 * Math.sin(i * 12.3)), top + i * 31)
        }
        g.poly(bolt, false).stroke({ width: 12, color: 0x6685ff, alpha: 0.45, join: 'round' })
        g.poly(bolt, false).stroke({ width: 3.6, color: 0xedffff, alpha: 0.9, join: 'round' })
      } else {
        const foot = game.terrain.hasGround(x) ? game.terrain.floor(x) : HEIGHT
        vortex(g, x, top, foot, half, time)
      }
      for (let i = 0; i < 22; i++) {
        const u = (i * 0.618 + time * (0.13 + 0.02 * (i % 5))) % 1
        const angle = time * 6 + i * 41
        const px = x + half * 0.89 * Math.cos(kind === 'tornado' ? angle : i * 76 + time * 0.25)
        g.star(px, bottom - u * span, 4, 4 + 4 * Math.sin(i * 2 + time * 2), 1.8, angle * 0.2).fill({
          color: i % 3 ? 0xffffff : edge,
          alpha: 0.84,
        })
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
      for (const side of [-1, 1]) {
        const start = x + side * 36 - 15
        g.roundRect(start, orbitHeight - 14, 30, 25, 3)
          .fill(0x367be8)
          .stroke({ color: ink, width: 3.5 })
        for (const dx of [10, 20]) g.rect(start + dx, orbitHeight - 12, 1.6, 22).fill(0x94dcff)
        g.rect(start + 1, orbitHeight - 2, 28, 2).fill(0x94dcff)
      }
      g.circle(x, orbitHeight - 2, 23)
        .fill(0xffbb30)
        .stroke({ color: ink, width: 4 })
        .circle(x, orbitHeight, 18)
        .fill(0xe3f7ff)
        .stroke({ color: ink, width: 2 })
        .circle(x, orbitHeight, 12)
        .fill(0x00c8f9)
        .stroke({ color: 0x1f548c, width: 3 })
        .circle(x - 3, orbitHeight - 3, 5 + pulse * 1.5)
        .fill(0xffffff)
      const a = time * 2.7
      g.star(x + Math.cos(a) * 49, orbitHeight + Math.sin(a) * 26, 4, 8, 3).fill(0xffffff)
      if (charge) {
        const r = 86 - charge * 68
        g.circle(x, orbitHeight, r)
          .stroke({ color: 0xd4ffff, width: 5, alpha: 0.83 })
          .star(x, orbitHeight, 8, 12 + charge * 42, 4 + charge * 14, time * 5)
          .fill(0xffffff)
        for (let i = 0; i < 6; i++) {
          const angle = a + (i * tau) / 6
          g.circle(x + r * Math.cos(angle), orbitHeight + r * Math.sin(angle), 6).fill(0xffffff)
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
      g.save()
        .rotateTransform(-angle * RAD)
        .translateTransform(WIDTH / 2, top + height / 2)
      for (let i = 0; i < 7; i++) {
        const f = (i * 0.47 + time * (0.37 + 0.035 * (i % 5))) % 1
        const px = (f - 0.5) * (travel + 320)
        const py = (i - 3) * spread * 0.13
        g.poly([px, py - 5, px - 152, py, px, py + 5])
          .fill({ color: 0xff692c, alpha: 0.7 })
          .moveTo(px, py)
          .lineTo(px - 92, py)
          .stroke({ color: 0xffdd6c, width: 3, alpha: 0.93 })
          .circle(px, py, 5)
          .fill(0xfff4b2)
      }
      g.restore()
      return
    }
    const moon = kind === 'moon'
    // Moonwake.webp already has a crescent at (586, 147) on its 1672 px backdrop.
    const scale = sky.width / 1672
    const paintedX = sky.x - 250 * scale
    const painted = game.terrain.id === 'moonwake' && paintedX + 56 * scale > 0
    const cx = camera.worldX(painted ? paintedX : 485)
    const y = top + (painted ? (sky.y + 147 * scale) / camera.zoom : Math.min(height * 0.25, 216))
    const radius = painted ? (56 * scale) / camera.zoom : moon ? 34 : 43
    glow.position.set(cx, y)
    glow.tint = moon ? 0xa5ffeb : 0xff8731
    glow.alpha = 0.8
    glow.setSize(radius * 5 + Math.sin(time * 2) * 12)
    if (moon && painted) {
      g.star(cx - radius * 0.88, y + 8, 4, 13 + Math.sin(time * 3) * 5, 4).fill(0xecfff7)
    } else if (moon) {
      g.moveTo(cx + 9, y - radius)
        .arc(cx, y, radius, -1.31, -5.96, true)
        .bezierCurveTo(cx - 7, y + 19, cx - 13, y - 16, cx + 9, y - radius)
        .fill(0xe2fff4)
    } else {
      for (let i = 0; i < 20; i++) {
        const a = (tau * i) / 20 + time * 0.08
        g.moveTo(cx, y)
          .lineTo(cx + Math.cos(a) * radius * 1.38, y + Math.sin(a) * radius * 1.38)
          .stroke({ width: 3, color: 0xffdfa1, alpha: 0.25 })
      }
      g.circle(cx, y, radius)
        .fill(0x221732)
        .stroke({ color: 0xffd05b, width: 4.5 })
        .star(cx - radius * 0.7, y - radius * 0.72, 4, 18, 5)
        .fill(0xfff9c1)
    }
    for (let i = 0; i < 30; i++) {
      const px = ((i * 0.618) % 1) * WIDTH
      g.star(px, top + ((i * 0.23713) % 1) * height * 0.68, 4, 3 + (i % 4), 1.6).fill({
        color: moon ? 0xb1ffe8 : 0xffddb1,
        alpha: 0.54 + 0.4 * Math.sin(i * 6.1 + time * 1.8),
      })
    }
  }
}
