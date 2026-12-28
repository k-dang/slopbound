import type { Graphics } from 'pixi.js'
import { RAD, type Match, type Shot } from '../game/match'
import type { Item } from '../game/items'
import { WIDTH, clamp } from '../game/terrain'
import { arc, flame, glint, tau } from './effects'

function drill(g: Graphics, x: number, y: number, radius: number, t: number, angle: number, alpha: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (let i = 0; i < 3; i++) {
    const u = (i / 3 + t * 2.3) % 1
    const along = radius * (u * 1.7 - 0.8)
    const r = radius * (1.1 - u * 0.44)
    const px = x + along * c,
      py = y + along * s
    g.moveTo(px - s * r, py + c * r)
      .quadraticCurveTo(px + 0.62 * r * c, py + 0.62 * r * s, px + s * r, py - c * r)
      .stroke({ color: 0xffbd22, width: 5, alpha, cap: 'round' })
    glint(g, px + s * r, py - c * r, 6, 0xfffd99, t, alpha)
  }
}

export function itemTrail(g: Graphics, item: Item, shot: Shot, r: number, t: number) {
  const { x, y, vx, vy } = shot
  if (item === 'dig') drill(g, x, y, r, t, Math.atan2(vy, vx), 1)
  if (item === 'spark') {
    const angle = t * 8
    for (const a of [angle, angle + Math.PI]) {
      const dx = Math.cos(a) * r,
        dy = Math.sin(a) * r
      arc(g, x + dx, y + dy, -dx - dy, dx - dy, Math.floor(t * 23), 4)
    }
  }
}

// During aim only the shooter sees this. Replays start at release with the same launch gesture.
export function itemActivation(g: Graphics, game: Match, time: number, age?: number) {
  const released = age !== undefined
  const item = released ? game.volley?.item : game.item
  if (!item || item === 'swap') return
  const x = game.active.x,
    y = game.feet(game.side) - 55
  const muzzle = released ? game.volley!.latest.muzzle : game.muzzle
  const f = released ? clamp(1 - age / 0.4, 0, 1) : 1
  if (item === 'double' || item === 'combo') {
    const current = game.secondShot ? 1 : 0
    for (let i = current; i < 2; i++) {
      const scale = i === current ? f : 1
      if (!scale || (i !== current && game.phase === 'impact')) continue
      const a = time * 4 + i * Math.PI
      const px = muzzle.x + (x + 81 * Math.cos(a) - muzzle.x) * scale
      const py = muzzle.y + (y + 36 * Math.sin(a) - muzzle.y) * scale
      const color = i && item === 'combo' ? 0x29c9ff : 0xff4b25
      g.circle(px, py, 21 * scale)
        .fill({ color, alpha: 0.32 })
        .circle(px, py, 12 * scale)
        .fill(color)
        .stroke({ color: 0xfff6b2, width: 2.5 * scale })
        .circle(px - 3, py - 3, 5 * scale)
        .fill(0xffffff)
    }
    return
  }
  if (item === 'wind') {
    const u = (age ?? 0) / 0.88
    if (u >= 1) return
    g.save()
      .rotateTransform(-game.wind.angle * RAD)
      .translateTransform(released ? WIDTH / 2 : x, y)
    for (let i = 0; i < (released ? 15 : 3); i++) {
      const px = released ? (u - 0.5) * (WIDTH + 750) + Math.sin(i * 4) * 220 : Math.sin(time * 6 + i) * 46
      const py = released ? (i - 7) * 49 : (i - 1) * 35
      const r = released ? 164 : 42
      g.moveTo(px - r, py + 6)
        .quadraticCurveTo(px, py - 18, px + r, py)
        .quadraticCurveTo(px + r * 1.24, py + 18, px + r * 0.87, py + 18)
        .stroke({ width: 4, color: 0xe4ffff, alpha: 0.82, cap: 'round' })
    }
    g.restore()
    return
  }
  if (!f) return
  switch (item) {
    case 'blood':
      for (let i = 0; i < 9; i++) {
        const u = (time * 1.3 + i / 9) % 1
        const a = i * 2.4 + u * 1.7
        const px = muzzle.x + (x + 79 * Math.cos(a) - muzzle.x) * (1 - u)
        const py = muzzle.y + (y + 63 * Math.sin(a) - muzzle.y) * (1 - u)
        const r = 8 * Math.sin(u * Math.PI) * f
        g.circle(px, py, r)
          .fill(0xef1246)
          .stroke({ color: 0xffb5ae, width: 1.6 * f })
      }
      break
    case 'power':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * tau + time * 1.4
        flame(
          g,
          x + Math.cos(a) * 72,
          y + 28 + Math.sin(a) * 21,
          (44 + 14 * Math.sin(i * 8 + time * 7)) * f,
          8 * Math.sin(a),
          0xff8d0c,
          0xffff74,
          0.84 * f,
        )
      }
      break
    case 'spark':
      for (let i = 0; i < 3; i++) {
        const a = (i * tau) / 3 + time * 4
        arc(
          g,
          muzzle.x,
          muzzle.y,
          x + 62 * Math.cos(a) - muzzle.x,
          y + 42 * Math.sin(a) - muzzle.y,
          Math.floor(time * 16) + i,
          4.5,
          f,
        )
      }
      break
    case 'dig':
      drill(
        g,
        muzzle.x,
        muzzle.y,
        32,
        time,
        (game.facing === 1 ? 0 : Math.PI) - game.facing * game.active.angle * RAD,
        f,
      )
      break
    case 'patch':
    case 'repair':
      for (let i = 0; i < (item === 'patch' ? 3 : 6); i++) {
        const a = time * 2 + i * 2.4
        const px = x + 73 * Math.cos(a),
          py = y + 38 * Math.sin(a)
        g.rect(px - 9, py - 3, 18, 6)
          .rect(px - 3, py - 9, 6, 18)
          .fill({ color: 0x6dff8f, alpha: f })
      }
      break
    case 'teleport':
      for (let i = 0; i < 2; i++) {
        const a = time * 4 + i * Math.PI
        g.ellipse(x, y + 43 - i * 9, 75, 17).stroke({ width: 4, color: i ? 0x78fff9 : 0xd971ff, alpha: f })
        glint(g, x + 75 * Math.cos(a), y + 43 - i * 9 + 17 * Math.sin(a), 12, 0xffceff, a, f)
      }
  }
}
