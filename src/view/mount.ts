import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import type { Mobile } from '../game/riders'
import { fleet } from './fleet'

type Joint = [pivotX: number, pivotY: number, outline: string]

// Hinges and outlines use absolute sheet coordinates. The rider always stays on the fixed chassis.
const joints: Record<Mobile, Joint[]> = {
  Bastion: [
    [220, 98, 'M204 73L322 -10H388V95L292 122L238 109L221 127L211 113Z'],
    [90, 106, 'M-6 10H111L103 99L91 110L79 102L74 87H-6Z'],
  ],
  Tinker: [
    [475, 168, 'M381 270L420 206L469 161L483 171L479 203L464 226L459 270Z'],
    [535, 183, 'M523 179L548 174L580 224L590 269H519L516 205Z'],
    [598, 176, 'M585 176L607 160L649 200L669 243L681 268H602L591 213Z'],
  ],
  Ruckus: [
    [842, 196, 'M784 196A58 58 0 1 0 900 196A58 58 0 1 0 784 196Z'],
    [1011, 206, 'M963 206A48 48 0 1 0 1059 206A48 48 0 1 0 963 206Z'],
    [862, 87, 'M776 90L840 14L900 -10H1020V47L958 86L905 82L890 93L850 84L808 121L783 110Z'],
  ],
  Quarry: [
    [1249, 213, 'M1210 270L1228 205L1274 177L1310 199L1325 271Z'],
    [1381, 203, 'M1325 229L1356 175L1402 177L1435 209L1466 270H1347Z'],
    [1241, 182, 'M1140 261V164L1217 134L1263 171L1227 224Z'],
  ],
  Beacon: [[85, 405, 'M-8 294H100L106 349Q77 404 114 453L89 510H-8Z']],
  Squall: [
    [454, 449, 'M388 520V442L440 416L485 445L498 520Z'],
    [604, 442, 'M550 520V429L603 411L649 447L690 520Z'],
    [460, 389, 'M360 285H484V370L451 389L445 430H360Z'],
  ],
  Rune: [
    [909, 440, 'M835 520L850 458L902 419L928 454L909 520Z'],
    [1004, 445, 'M971 443L1009 421L1060 518H987Z'],
    [907, 411, 'M750 288H905L906 390L918 403L866 467H750Z'],
  ],
  Flux: [[1358, 383, 'M1344 364L1365 293H1537V454H1388L1346 434Z']],
  Helio: [
    [74, 691, 'M29 691A45 45 0 1 0 119 691A45 45 0 1 0 29 691Z'],
    [193, 705, 'M160 705A33 33 0 1 0 226 705A33 33 0 1 0 160 705Z'],
    [276, 616, 'M184 610L206 495H385V732H280L262 696L218 679Z'],
  ],
  Sirocco: [
    [572, 654, 'M395 744V680L482 673L526 653L541 636Q572 625 610 637Q641 649 611 678L583 712L495 744Z'],
    [526, 633, 'M368 575H484L530 616L539 650L480 656L368 625Z'],
  ],
  Pip: [
    [948, 682, 'M861 752L891 690L940 647L972 670L969 753Z'],
    [1017, 678, 'M986 669L1023 652L1062 698L1083 714L1095 753H997Z'],
    [913, 652, 'M760 505H966L957 596Q902 630 902 715H760Z'],
  ],
  Rill: [
    [1216, 592, 'M1142 514H1282V584L1244 604L1231 600Q1221 560 1198 605L1186 612H1142Z'],
    [1333, 667, 'M1220 748V698L1279 693L1302 666Q1334 622 1367 644L1351 662Q1363 675 1382 676L1375 705V748Z'],
  ],
  Tumbler: [
    [161, 950, 'M129 950A32 32 0 1 0 193 950A32 32 0 1 0 129 950Z'],
    [194, 833, 'M120 744H194L205 808L205 842L187 840L178 813L135 805Z'],
  ],
  Floe: [
    [440, 971, 'M393 1030L400 958L443 941L473 962V1030Z'],
    [562, 969, 'M532 1030V959L566 943L606 961V1030Z'],
    [476, 961, 'M473 1030V951L510 944L532 966V1030Z'],
    [630, 963, 'M606 1030V968L642 940L702 1030Z'],
  ],
  Flare: [[981, 894, 'M700 730H1004V845L967 848L992 898L946 924L910 963L879 1035H700Z']],
  Sabre: [
    [1239, 939, 'M1141 1030L1153 956L1211 924L1249 910L1228 958L1226 1030Z'],
    [1341, 942, 'M1301 941L1351 915L1404 1031H1310Z'],
    [1270, 948, 'M1236 938L1282 921L1315 1024H1240Z'],
    [1390, 941, 'M1369 944L1411 931L1472 1021H1403Z'],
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
        // Overlap the hinges, keeping the strip narrower than the gaps between adjacent feet.
        for (const path of masks) ctx.fill(path)
        ctx.globalCompositeOperation = 'destination-out'
        ctx.lineWidth = name === 'Floe' || name === 'Tinker' ? 6 : 14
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
        first.angle = -5 * charge + 5 * recoil
        second.angle = 4 * sway - 6 * effort
        break
      case 'Tinker':
        first.angle = 10 * stride + 2 * sway
        second.angle = -first.angle
        third.angle = first.angle - 5 * recoil
        g.circle(58, 61, 7 + 4 * pulse).fill({ color: 0xffeb8e, alpha: 0.65 })
        break
      case 'Ruckus':
        first.rotation = travel / 58
        second.rotation = travel / 48
        third.angle = -5 * charge + 4 * recoil
        break
      case 'Quarry':
      case 'Squall':
      case 'Rune':
      case 'Pip':
        first.angle = stride * 8 + 2 * recoil
        second.angle = -first.angle
        third.angle = sway * (3 + 3 * effort) + 3 * charge - 3 * recoil
        break
      case 'Beacon':
        first.angle = sway * (3 + 4 * effort) - 3 * recoil
        g.circle(280, 72, 12 + pulse * 8).fill({ color: 0xfffecc, alpha: 0.3 + 0.55 * pulse })
        break
      case 'Flux':
        first.angle = -4 * charge + 4 * recoil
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
        third.angle = 2 * sway - 3 * charge + 2 * recoil
        break
      case 'Sirocco':
        first.angle = Math.min(14, sway * (7 + 7 * effort) + 8 * recoil)
        second.angle = -sway * (4 + 8 * effort)
        break
      case 'Flare':
        first.angle = sway * (4 + 3 * effort) + 2 * recoil
        break
      case 'Rill':
        first.angle = sway * (7 + 4 * effort)
        // The painted flipper is fully extended. Swing inward to keep the belly covered.
        second.angle = (1 + Math.sin(stroke - 1)) * (3 + 2 * effort)
        break
      case 'Tumbler':
        first.rotation = travel / 64
        second.angle = 5 * sway + 7 * effort - 8 * recoil
        break
      case 'Floe':
      case 'Sabre':
        first.angle = fourth.angle = stride * 6 + 2 * sway + 3 * recoil
        second.angle = third.angle = -first.angle
        break
    }
  }
}
