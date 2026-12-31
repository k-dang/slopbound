import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { FlexFrame, flexMap } from './flex'
import { arc, glint } from './effects'
import type { Mobile } from '../game/riders'

type Joint = [pivotX: number, pivotY: number, outline: string]

// Outlines and hinges use Vanguard sheet coordinates. The saddle stays on the fixed chassis.
const joints: Record<Mobile, Joint[]> = {
  Bastion: [[249, 85, 'M218 59L272 0H363V108L290 102L246 102Z']],
  Tinker: [
    [492, 174, 'M401 256V205L439 190L477 156Q495 142 513 171L502 193L484 229L491 253Z'],
    [552, 178, 'M530 174Q551 144 573 175L605 233V256H528Z'],
    [618, 169, 'M594 172Q611 142 633 163L654 191L697 231V255H605Z'],
  ],
  Ruckus: [
    [877, 189, 'M821 189A56 56 0 1 0 933 189A56 56 0 1 0 821 189Z'],
    [1010, 196, 'M963 196A47 47 0 1 0 1057 196A47 47 0 1 0 963 196Z'],
    [884, 90, 'M822 106V8H1015V69L968 83L946 98L916 92L905 80L876 81L858 103Z'],
  ],
  Quarry: [
    [1272, 199, 'M1227 254L1220 211L1252 192L1308 178L1324 205L1338 223V254Z'],
    [1380, 192, 'M1334 253L1348 184L1386 162L1419 173L1447 187L1460 225L1469 253Z'],
  ],
  Beacon: [],
  Squall: [
    [487, 415, 'M403 510V445L427 423L455 407L489 395L506 428L493 470L510 504V512Z'],
    [614, 456, 'M579 510L569 469L565 435Q583 405 613 410L650 430L648 467Q664 472 664 492L673 507V512Z'],
  ],
  Rune: [
    [919, 447, 'M850 509L858 461L885 450L915 423L941 443L930 465L917 470L932 504V510Z'],
    [1010, 455, 'M976 432L1017 414L1026 454L1047 485L1049 510H988Z'],
  ],
  Flux: [[1376, 386, 'M1354 379Q1360 326 1411 292H1535V481H1443L1419 454Q1354 443 1354 379Z']],
  Helio: [
    [94, 705, 'M53 705A41 41 0 1 0 135 705A41 41 0 1 0 53 705Z'],
    [205, 708, 'M175 708A30 30 0 1 0 235 708A30 30 0 1 0 175 708Z'],
  ],
  Sirocco: [],
  Pip: [
    [927, 695, 'M881 762L893 675L919 660L951 678L955 711L948 730L968 747V765Z'],
    [1008, 709, 'M986 700L1001 686L1027 695L1049 730L1055 750V765H987Z'],
  ],
  Rill: [],
  Tumbler: [],
  Floe: [
    [469, 981, 'M426 1022L437 976L497 968L498 1022Z'],
    [590, 973, 'M552 1022L555 972L623 967L625 1022Z'],
    [520, 978, 'M498 1019L497 972L548 969L557 1019Z'],
    [652, 970, 'M624 1019L623 971L678 962L696 1019Z'],
  ],
  Flare: [],
  Sabre: [
    [1239, 939, 'M1171 1023L1192 937L1240 927L1258 958L1246 978L1251 1020Z'],
    [1340, 948, 'M1302 931L1344 919L1361 937L1369 970L1384 998L1386 1022H1308L1318 974Z'],
    [1270, 966, 'M1246 973L1274 947L1307 974L1327 1019H1258Z'],
    [1391, 967, 'M1368 970L1397 947L1468 1018H1388L1383 996Z'],
  ],
}

type Rig = {
  whole: Texture
  body: Texture
  flex: ReturnType<typeof flexMap>
  parts: { texture: Texture; x: number; y: number }[]
}

export function mountPieces(mounts: Record<Mobile, { texture: Texture }>) {
  const cache = new Map<Mobile, Rig>()
  return (name: Mobile) => {
    const cached = cache.get(name)
    if (cached) return cached
    const { texture } = mounts[name]
    const f = texture.frame
    const { x: left, y: top } = f
    const masks = joints[name].map(([, , path]) => new Path2D(path))
    function layer(mask?: Path2D) {
      const canvas = document.createElement('canvas')
      canvas.width = f.width
      canvas.height = f.height
      const ctx = canvas.getContext('2d')!
      ctx.translate(-left, -top)
      if (mask) ctx.clip(mask)
      else {
        // Leave a narrow overlap at the hinge so rotating a limb doesn't expose the sky.
        for (const path of masks) ctx.fill(path)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.lineWidth = name === 'Floe' || name === 'Tinker' || name === 'Sabre' ? 5 : 10
        for (const path of masks) ctx.stroke(path)
        ctx.globalCompositeOperation = 'source-out'
      }
      ctx.drawImage(texture.source.resource, f.x, f.y, f.width, f.height, left, top, f.width, f.height)
      const result = Texture.from(canvas)
      result.source.autoGenerateMipmaps = true
      return result
    }
    const parts = joints[name].map(([x, y], i) => ({ texture: layer(masks[i]), x: x - left, y: y - top }))
    const body = masks.length ? layer() : texture
    const rig = { whole: texture, body, flex: flexMap(name, texture, body), parts }
    cache.set(name, rig)
    return rig
  }
}

type Pieces = ReturnType<typeof mountPieces>

export class Mount {
  readonly root = new Container()
  private readonly body = this.root.addChild(new Sprite())
  private readonly parts = Array.from({ length: 4 }, () => this.root.addChild(new Sprite()))
  private readonly accents = this.root.addChild(new Graphics())
  private readonly pieces: Pieces
  private rig?: Rig
  private frame?: FlexFrame

  constructor(pieces: Pieces) {
    this.pieces = pieces
  }

  private select(rig: Rig) {
    this.rig = rig
    this.parts.forEach((sprite, i) => {
      const p = rig.parts[i]
      sprite.angle = 0
      if (!p) return
      sprite.texture = p.texture
      sprite.pivot.set(p.x, p.y)
      sprite.position.copyFrom(sprite.pivot)
    })
  }

  private tracks(travel: number) {
    const g = this.accents
    for (const hub of [126, 194, 261]) {
      for (const sign of [-1, 1]) {
        g.circle(hub + sign * 9 * Math.cos(travel / 19), 197 + sign * 9 * Math.sin(travel / 19), 2.3)
          .fill(0xffda8b)
          .stroke({ color: 0x180d2b, width: 1 })
      }
    }
    const pitch = 16
    const offset = ((-travel % pitch) + pitch) % pitch
    for (let x = 99 + offset; x < 291; x += pitch) {
      g.rect(x, 231, 10, 5).fill(0x736781).stroke({ color: 0x1e102a, width: 1.5 })
    }
  }

  draw(mobile: Mobile, time: number, travel: number, effort: number, stroke: number, charge: number, recoil: number) {
    const rig = this.pieces(mobile)
    if (this.rig !== rig) this.select(rig)
    const g = this.accents.clear()
    const [first, second, third, fourth] = this.parts
    const stride = Math.sin(travel / 32) * effort
    const wave = Math.sin(stroke)
    const sway = wave * effort
    let flex = wave
    const pulse = 0.5 + 0.5 * Math.sin(time * 6)
    switch (mobile) {
      case 'Bastion':
        this.tracks(travel)
        first.angle = -5 * charge + 5 * recoil
        flex = wave - 0.6 * effort
        break
      case 'Tinker':
        first.angle = 7 * stride + 2 * sway
        second.angle = -first.angle
        third.angle = first.angle - 5 * recoil
        glint(g, 86, 83, 4 + 8 * pulse, 0xffc635, 0.25, 0.85)
        break
      case 'Ruckus':
        first.rotation = travel / 56
        second.rotation = travel / 47
        third.angle = -5 * charge + 4 * recoil
        break
      case 'Quarry':
      case 'Squall':
      case 'Rune':
      case 'Pip':
        first.angle = stride * 6 + 2 * recoil
        second.angle = -first.angle
        flex = wave + 0.5 * (charge - recoil)
        break
      case 'Beacon':
        flex = wave - 0.5 * recoil
        glint(g, 285, 80, 10 + 12 * pulse, 0xffdd62, time * 0.61, 0.5 + 0.4 * pulse)
        break
      case 'Flux':
        first.angle = -3 * charge + 3 * recoil
        for (const x of [97, 230]) {
          const length = 18 + pulse * 6 + effort * 22 + charge * 9
          g.moveTo(x - 17, 236)
            .quadraticCurveTo(x - 16, 236 + length * 0.78, x, 236 + length)
            .quadraticCurveTo(x + 16, 236 + length * 0.78, x + 17, 236)
            .fill(0x19ceff)
            .stroke({ color: 0x30265e, width: 2 })
            .moveTo(x - 10, 236)
            .quadraticCurveTo(x, 236 + length * 1.35, x + 10, 236)
            .fill(0xeaffff)
        }
        if (charge) arc(g, 332, 102, -3, 44, Math.floor(time * 14), 5)
        break
      case 'Helio':
        first.rotation = travel / 50
        second.rotation = travel / 44
        flex = wave - 0.5 * charge + 0.5 * recoil
        break
      case 'Flare':
        flex = wave + 0.3 * recoil
        break
      case 'Tumbler':
        flex = wave + 0.5 * effort - 0.8 * recoil
        // The fork crosses the tire. Roll the hub bolts inside the fixed rim.
        for (let i = 0; i < 3; i++) {
          const angle = travel / 56 + (i * Math.PI * 2) / 3
          g.circle(182 + 21 * Math.cos(angle), 181 + 21 * Math.sin(angle), 3)
            .fill(0xfdb6f5)
            .stroke({ color: 0x401838, width: 1.5 })
        }
        break
      case 'Floe':
      case 'Sabre':
        first.angle = fourth.angle = stride * 6 + 2 * sway + 3 * recoil
        second.angle = third.angle = -first.angle
        break
    }
    // Even aligned cutouts double the antialiased edges. Use the uncut frame at rest.
    const moving = this.parts.some(part => Math.abs(part.angle) > 0.01)
    if (rig.flex) {
      this.frame ??= new FlexFrame(rig.whole.width, rig.whole.height)
      this.body.texture = this.frame.draw(rig.flex, moving, Math.max(-1, Math.min(1, flex)))
    } else this.body.texture = moving ? rig.body : rig.whole
    this.parts.forEach((part, i) => {
      part.visible = moving && i < rig.parts.length
    })
  }
}
