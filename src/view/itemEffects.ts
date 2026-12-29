import type { Graphics } from 'pixi.js'
import { RAD, type Match, type Shot } from '../game/match'
import type { Item } from '../game/items'
import { WIDTH, clamp } from '../game/terrain'
import { arc, bubble, flame, glint, shockwave, tau } from './effects'

export function healthMark(g: Graphics, x: number, y: number, r: number, heal: boolean, alpha: number) {
  if (r < 0.5) return
  const w = r * 0.36
  if (heal) {
    g.poly([
      x - w,
      y - r,
      x + w,
      y - r,
      x + w,
      y - w,
      x + r,
      y - w,
      x + r,
      y + w,
      x + w,
      y + w,
      x + w,
      y + r,
      x - w,
      y + r,
      x - w,
      y + w,
      x - r,
      y + w,
      x - r,
      y - w,
      x - w,
      y - w,
    ])
  } else g.roundRect(x - r, y - w, r * 2, w * 2, w * 0.4)
  g.fill({ color: heal ? 0x58ff8c : 0xff3d46, alpha })
    .stroke({ color: heal ? 0x104437 : 0x62142d, width: r * 0.19, alpha, join: 'round' })
    .moveTo(x - r * 0.72, y - w * 0.43)
    .lineTo(x + r * 0.72, y - w * 0.43)
    .stroke({ color: 0xfffee2, width: r * 0.17, alpha, cap: 'round' })
}

function drill(g: Graphics, x: number, y: number, radius: number, t: number, angle: number, alpha: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  for (let i = 0; i < 3; i++) {
    const u = (i / 3 + t * 2.3) % 1
    const along = radius * (u * 1.7 - 0.8)
    const r = radius * (1.1 - u * 0.44)
    const px = x + along * c,
      py = y + along * s
    for (const [width, color] of [
      [8, 0x622c16],
      [5, 0xffb51d],
      [2, 0xfff8b8],
    ]) {
      g.moveTo(px - s * r, py + c * r)
        .quadraticCurveTo(px + 0.62 * r * c, py + 0.62 * r * s, px + s * r, py - c * r)
        .stroke({ color, width, alpha, cap: 'round' })
    }
    glint(g, px + s * r, py - c * r, 6, 0xfffd99, t, alpha)
  }
}

export function itemTrail(g: Graphics, item: Item, shot: Shot, r: number, t: number) {
  const { x, y, vx, vy } = shot
  if (item === 'power' || item === 'blood') {
    for (let i = 0; i < 3; i++) {
      const a = t * 8 + (i * tau) / 3
      const px = x + r * Math.cos(a),
        py = y + r * Math.sin(a)
      if (item === 'power') glint(g, px, py, r * 0.46, 0xffae21, a)
      else bubble(g, px, py, r * 0.25, 0xf72d4b, 0.93)
    }
  }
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
      bubble(g, px, py, 14 * scale, color, 0.97)
      glint(g, px + scale * 9, py - scale * 9, 7 * scale, 0xffed6f, tau * scale)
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
        .quadraticCurveTo(px, py - 24, px + r, py)
        .bezierCurveTo(px + r + 23, py + 6, px + r - 4, py + 31, px + r - 6, py + 12)
        .bezierCurveTo(px + r - 1, py + 18, px + r + 7, py + 9, px + r - 7, py + 7)
        .quadraticCurveTo(px, py - 12, px - r, py + 6)
        .fill({ color: 0xc5fff8, alpha: 0.91 })
        .stroke({ color: 0x206179, width: 2, alpha: 0.78, join: 'round' })
      glint(g, px + r * 0.5, py, 9, 0x6cefff, time + i)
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
        bubble(g, px, py, r, 0xf52b49, f)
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
        healthMark(g, px, py, 11, true, f)
      }
      break
    case 'teleport':
      for (let i = 0; i < 2; i++) {
        const a = time * 4 + i * Math.PI
        shockwave(g, x, y + 43 - i * 9, 75, 0.23, i ? 0x78fff9 : 0xd971ff, f)
        glint(g, x + 75 * Math.cos(a), y + 43 - i * 9 + 17 * Math.sin(a), 12, 0xffceff, a, f)
      }
  }
}
