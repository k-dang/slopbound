import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import type { Mobile } from '../game/riders'
import { fleet } from './fleet'

type Joint = [pivotX: number, pivotY: number, outline: string]

// Hinges and outlines use absolute sheet coordinates. The rider always stays on the fixed chassis.
const joints: Record<Mobile, Joint[]> = {
  Bastion: [
    [220, 98, 'M204 73L339 2H372V77L263 111L231 104L229 125L213 118Z'],
    [90, 106, 'M6 22H99L103 99L91 110L79 102L74 81H6Z'],
  ],
  Tinker: [
    [475, 168, 'M396 252L443 188L466 157L487 161L490 184L455 233L454 252Z'],
    [535, 183, 'M523 182L546 175L563 213L580 254H533L530 213Z'],
    [598, 176, 'M586 172L611 159L665 253H612L612 220Z'],
  ],
  Ruckus: [
    [842, 196, 'M784 196A58 58 0 1 0 900 196A58 58 0 1 0 784 196Z'],
    [1011, 206, 'M963 206A48 48 0 1 0 1059 206A48 48 0 1 0 963 206Z'],
    [862, 87, 'M798 86L845 25L910 5H1001V40L958 86L905 82L890 93L850 84L818 110Z'],
  ],
  Quarry: [
    [1249, 213, 'M1220 251L1239 204L1274 177L1291 200L1315 251Z'],
    [1381, 203, 'M1338 218L1365 178L1434 191L1451 216V255H1373Z'],
    [1241, 182, 'M1155 242V164L1217 134L1263 171L1227 224Z'],
  ],
  Beacon: [[85, 405, 'M6 304H80L102 353L88 401L99 439L68 491H5Z']],
  Squall: [
    [454, 449, 'M403 503V456L441 422L476 439L482 503Z'],
    [604, 442, 'M559 503L559 440L588 419L640 445L668 503Z'],
    [460, 389, 'M380 311H469V376L454 391L443 418H380Z'],
  ],
  Rune: [
    [909, 440, 'M840 503L862 447L906 425L925 451L895 503Z'],
    [1004, 445, 'M980 443L1009 421L1047 503H1001Z'],
    [907, 411, 'M762 309H893L899 384L920 405L875 461H762Z'],
  ],
  Flux: [[1358, 383, 'M1344 364L1376 307H1524V454H1388L1346 434Z']],
  Helio: [
    [74, 691, 'M29 691A45 45 0 1 0 119 691A45 45 0 1 0 29 691Z'],
    [193, 705, 'M160 705A33 33 0 1 0 226 705A33 33 0 1 0 160 705Z'],
    [276, 616, 'M183 612L205 559L212 508H370V708H222L203 670Z'],
  ],
  Sirocco: [
    [565, 652, 'M414 731L427 699L530 675L548 646L603 617L665 649L583 699L495 731Z'],
    [526, 633, 'M379 587H484L530 616L539 650L379 625Z'],
  ],
  Pip: [
    [948, 682, 'M880 735L916 672L949 645L977 672L970 700L943 735Z'],
    [1017, 678, 'M994 665L1023 661L1075 735H1009Z'],
    [908, 686, 'M781 516H951L949 610L913 652L902 702H822L780 670Z'],
  ],
  Rill: [
    [1216, 612, 'M1154 527H1280V570L1230 605L1216 629L1193 608H1154Z'],
    [1354, 653, 'M1235 735L1253 703L1302 687L1323 648L1355 635L1385 647L1367 702L1326 735Z'],
  ],
  Tumbler: [
    [168, 945, 'M101 945A67 67 0 1 0 235 945A67 67 0 1 0 101 945Z'],
    [194, 833, 'M134 758H180L205 808L205 842L187 840L178 813L135 805Z'],
  ],
  Floe: [
    [440, 971, 'M398 1017L410 977L440 945L460 967L477 1017Z'],
    [562, 969, 'M527 1017L541 962L563 942L589 965L610 1017Z'],
    [476, 961, 'M469 1008L473 952L500 950L536 1008Z'],
    [630, 963, 'M600 1007L611 958L643 945L677 1008Z'],
  ],
  Flare: [
    [981, 894, 'M767 747H924L981 845L971 865L989 899L930 920L884 898L786 848Z'],
    [942, 931, 'M716 1017V917L794 864L852 908L945 913L935 952L807 1014Z'],
  ],
  Sabre: [
    [1239, 939, 'M1158 1016L1172 964L1212 930L1245 914L1253 952L1218 980V1016Z'],
    [1341, 942, 'M1314 941L1353 921L1389 1016H1322Z'],
    [1270, 948, 'M1236 940L1275 930L1310 1008H1262Z'],
    [1390, 941, 'M1371 943L1416 929L1449 1008H1405Z'],
  ],
}

export function mountPieces(mounts: Record<Mobile, { texture: Texture }>) {
  const cache = new Map<Mobile, { body: Texture; parts: { texture: Texture; x: number; y: number }[] }>()
  return (name: Mobile) => {
    const cached = cache.get(name)
    if (cached) return cached
    const { texture } = mounts[name]
    const f = texture.frame
    const [left, top] = fleet[name]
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
        ctx.lineWidth = 14
        for (const path of masks) ctx.stroke(path)
        ctx.globalCompositeOperation = 'source-out'
      }
      ctx.drawImage(texture.source.resource, f.x, f.y, f.width, f.height, left, top, f.width, f.height)
      const result = Texture.from(canvas)
      result.source.autoGenerateMipmaps = true
      return result
    }
    const parts = joints[name].map(([x, y], i) => ({ texture: layer(masks[i]), x: x - left, y: y - top }))
    const rig = { body: layer(), parts }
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
  private mobile?: Mobile

  constructor(pieces: Pieces) {
    this.pieces = pieces
  }

  private select(mobile: Mobile) {
    this.mobile = mobile
    const rig = this.pieces(mobile)
    this.body.texture = rig.body
    this.parts.forEach((sprite, i) => {
      const p = rig.parts[i]
      sprite.visible = !!p
      if (!p) return
      sprite.texture = p.texture
      sprite.pivot.set(p.x, p.y)
      sprite.position.copyFrom(sprite.pivot)
      sprite.angle = 0
    })
  }

  private tracks(travel: number) {
    const g = this.accents
    for (const hub of [80, 157, 233]) {
      for (const sign of [-1, 1]) {
        g.circle(hub + sign * 9 * Math.cos(travel / 19), 200 + sign * 9 * Math.sin(travel / 19), 2.3)
          .fill(0xffda8b)
          .stroke({ color: 0x180d2b, width: 1 })
      }
    }
    const pitch = 16
    const offset = ((-travel % pitch) + pitch) % pitch
    for (let x = 39 + offset; x < 270; x += pitch) {
      g.rect(x, 235, 10, 5).fill(0x736781).stroke({ color: 0x1e102a, width: 1.5 })
    }
  }

  draw(mobile: Mobile, time: number, travel: number, effort: number, stroke: number, charge: number, recoil: number) {
    if (this.mobile !== mobile) this.select(mobile)
    const g = this.accents.clear()
    const [first, second, third, fourth] = this.parts
    const stride = Math.sin(travel / 32) * effort
    const sway = Math.sin(stroke)
    const pulse = 0.5 + 0.5 * Math.sin(time * 6)
    switch (mobile) {
      case 'Bastion':
        this.tracks(travel)
        first.angle = -7 * charge + 12 * recoil
        second.angle = 4 * sway - 6 * effort
        break
      case 'Tinker':
        first.angle = 21 * stride + 4 * sway
        second.angle = -first.angle
        third.angle = first.angle - 10 * recoil
        g.circle(58, 61, 7 + 4 * pulse).fill({ color: 0xffeb8e, alpha: 0.65 })
        break
      case 'Ruckus':
        first.rotation = travel / 58
        second.rotation = travel / 48
        third.angle = -8 * charge + 13 * recoil
        break
      case 'Quarry':
      case 'Squall':
      case 'Rune':
      case 'Pip':
        first.angle = stride * 16 + 4 * recoil
        second.angle = -first.angle
        third.angle = sway * (3 + 6 * effort) + 6 * charge - 12 * recoil
        break
      case 'Beacon':
        first.angle = sway * (4 + 10 * effort) - 12 * recoil
        g.circle(280, 72, 12 + pulse * 8).fill({ color: 0xfffecc, alpha: 0.3 + 0.55 * pulse })
        break
      case 'Flux':
        first.angle = -6 * charge + 9 * recoil
        for (const x of [76, 213]) {
          const length = 18 + pulse * 6 + effort * 22 + charge * 9
          g.poly([x - 17, 166, x, 166 + length, x + 17, 166]).fill(0x10daff)
          g.poly([x - 8, 166, x, 166 + length * 0.7, x + 8, 166]).fill(0xfaffff)
        }
        if (charge)
          g.moveTo(319, 45).lineTo(305, 68).lineTo(333, 75).lineTo(329, 98).stroke({ color: 0xbfffff, width: 4 })
        break
      case 'Helio':
        first.rotation = travel / 45
        second.rotation = travel / 33
        third.angle = 4 * sway - 12 * charge + 10 * recoil
        break
      case 'Sirocco':
      case 'Flare':
        first.angle = sway * (mobile === 'Flare' ? 12 : 7) + 11 * effort * sway + 8 * recoil
        second.angle = -sway * (4 + 8 * effort)
        break
      case 'Rill':
        first.angle = 10 * sway + 15 * effort * sway
        second.angle = Math.sin(stroke - 1) * (9 + 16 * effort) - 22 * recoil
        break
      case 'Tumbler':
        first.rotation = travel / 67
        second.angle = 6 * sway + 12 * effort - 22 * recoil
        break
      case 'Floe':
      case 'Sabre':
        first.angle = fourth.angle = stride * 15 + 2 * sway + 6 * recoil
        second.angle = third.angle = -first.angle
        break
    }
  }
}
