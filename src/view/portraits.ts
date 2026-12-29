import { autoDetectRenderer, Container, Graphics, Sprite, type Renderer } from 'pixi.js'
import { effects, type Effect, type EffectLayers, type Outfit } from '../game/riders'
import type { Art } from './atlas'
import { arc, bubble, glint } from './effects'
import { Cosmetics, cosmeticTime, particle } from './cosmetics'
import { Rider } from './rider'

// The same illustrated scene sits behind a shop portrait or a single lobby seat.
export class Scenery {
  readonly back = new Container()
  readonly front = new Graphics()
  private readonly picture = this.back.addChild(new Container())
  private readonly sky = this.picture.addChild(new Sprite())
  private readonly lights = this.picture.addChild(new Graphics())
  private readonly clip = this.back.addChild(new Graphics())
  private readonly art: Art
  private width = 0
  private height = 0

  constructor(art: Art) {
    this.art = art
    this.picture.mask = this.clip
    this.sky.anchor.set(0.5, 0.18)
  }

  draw(look: EffectLayers, time: number, x: number, y: number, width: number, height: number) {
    const { backdrop, frame } = look
    this.back.visible = !!backdrop
    this.front.visible = !!frame || !!backdrop
    if (!this.front.visible) return
    const t = cosmeticTime(time)
    this.back.position.set(x - width / 2, y - height / 2)
    this.front.position.copyFrom(this.back.position)
    const radius = Math.min(width, height) * 0.1
    if (width !== this.width || height !== this.height) {
      this.clip.clear().roundRect(0, 0, width, height, radius).fill(0xffffff)
      this.width = width
      this.height = height
    }
    if (backdrop) {
      const g = this.lights.clear()
      const rift = effects.backdrop[backdrop] === 'Red Rift'
      this.sky.texture = this.art.scenes[rift ? 0 : backdrop - 1]
      this.sky.position.set(width / 2, height * 0.18)
      this.sky.setSize(Math.max(width, height))
      this.sky.tint = rift ? 0xff454c : 0xffffff
      if (rift) {
        const cx = width / 2
        for (let i = 0; i < 5; i++) {
          const h = height * (0.1 - i * 0.018)
          const side = h * (1 + 0.2 * Math.sin(t * 5 + i))
          g.poly([cx - side, 0, cx + side, 0, cx + h * 0.5, height, cx - h * 0.5, height]).fill({
            color: i === 4 ? 0xffffff : 0xff433f,
            alpha: i === 4 ? 1 : 0.45,
          })
        }
        arc(g, cx, 0, 0, height, Math.floor(t * 10), height * 0.017, 0.94, 0xffbbbb)
      }
      for (let i = 0; i < 20; i++) {
        const f = (i * 0.38 + t * (0.1 + (i % 5) * 0.02)) % 1
        const px = width * ((i * 0.618 + 0.09) % 1) + Math.sin(t + i) * width * 0.025
        const r = (1 + (i % 3)) * height * 0.005 * Math.sin(f * Math.PI)
        if (backdrop === 5) bubble(g, px, height * (1 - f), r, 0x84eaff, 0.69)
        else if (backdrop === 2) glint(g, px, (height * (i % 7)) / 10, 1.8 * r, 0xffeebb)
        else {
          const kind =
            backdrop === 3 ? 'Fireflies' : backdrop === 4 ? 'Snowfall' : backdrop === 6 ? 'Cherry petals' : 'Embers'
          particle(g, kind, px, height * (backdrop === 4 || backdrop === 6 ? f : 1 - f), r, t + i)
        }
      }
    }
    const border = this.front.clear()
    border
      .roundRect(0, 0, width, height, radius)
      .stroke({ color: 0x242339, width: radius * 0.14 })
      .roundRect(0, 0, width, height, radius)
      .stroke({ color: 0xffe699, width: radius * 0.07 })
    if (!frame) return
    for (let i = 0; i < 4; i++) {
      const a = i % 2 ? -1 : 1,
        b = i >= 2 ? -1 : 1
      const x = i % 2 ? width : 0,
        y = i >= 2 ? height : 0
      if (frame === 3) particle(border, 'Diamonds', x + a * radius * 0.47, y + b * radius * 0.47, radius * 0.41, t)
      if (frame === 1) {
        arc(
          border,
          x + a * radius * 2.2,
          y + b * radius * 0.24,
          -a * 1.92 * radius,
          b * radius * 0.06,
          i + Math.floor(t * 10),
          radius * 0.21,
        )
        arc(
          border,
          x + a * radius * 0.24,
          y + b * radius * 2.2,
          a * radius * 0.06,
          -b * radius * 1.92,
          i + Math.floor(t * 10),
          radius * 0.19,
        )
      }
      for (let j = 0; j < 6; j++) {
        const angle = j * 1.047 + t * 0.35
        const px = x + a * radius * (0.53 + 0.24 * Math.cos(angle))
        const py = y + b * radius * (0.53 + 0.24 * Math.sin(angle))
        if (frame === 2) particle(border, 'Cherry petals', px, py, 0.28 * radius, angle)
        else
          glint(
            border,
            x + a * radius * (j % 2 ? j * 0.62 : 0.29),
            y + b * radius * (j % 2 ? 0.29 : 0.55 + j * 0.62),
            radius * (0.21 + 0.12 * Math.sin(t * 3 + i + j)),
            frame === 1 ? 0x63efff : 0xffaaff,
            t,
          )
      }
    }
  }
}

// A single 2D renderer reuses the battle rig without disturbing the paused WebGL scene.
export class Portraits {
  private readonly renderer: Renderer
  private readonly root = new Container()
  private readonly tile = new Container()
  private readonly scene: Scenery
  private readonly rider: Rider
  private readonly sample: Cosmetics
  private readonly platform = new Graphics()

  static async create(art: Art) {
    const renderer = await autoDetectRenderer({
      preference: 'canvas',
      width: 512,
      height: 512,
      backgroundAlpha: 0,
      antialias: true,
    })
    return new Portraits(art, renderer)
  }

  private constructor(art: Art, renderer: Renderer) {
    this.renderer = renderer
    this.scene = new Scenery(art)
    this.rider = new Rider(art)
    this.sample = new Cosmetics(art)
    this.sample.floor.scale.y = 2.5
    this.tile.position.set(256)
    this.tile.addChild(this.sample.floor, this.sample.behind, this.sample.front)
    this.root.addChild(this.scene.back, this.platform, this.rider.root, this.tile, this.scene.front)
  }

  private paint(canvas: HTMLCanvasElement, look: Outfit | EffectLayers, time: number) {
    const display = 'mobile' in look
    const ratio = display ? canvas.clientWidth / Math.max(1, canvas.clientHeight) : 1
    const width = Math.max(1, Math.round(512 * ratio))
    if (this.renderer.width !== width) this.renderer.resize(width, 512)
    const middle = width / 2
    const size = Math.min(512, width)
    const foot = 256 + size * 0.37
    this.rider.root.visible = display
    this.tile.visible = !display
    this.platform.clear()
    this.scene.draw(look, time, middle, 256, width - 8, 504)
    if (display) {
      this.platform
        .ellipse(middle, foot + 7, size * 0.43, size * 0.063)
        .fill(0x354d70)
        .stroke({ color: 0x1a1c34, width: 6 })
        .ellipse(middle, foot - 2, size * 0.43, size * 0.063)
        .fill(0xb7dbe7)
        .stroke({ color: 0xffe699, width: 5 })
      this.rider.draw(look, middle, foot, 0.78 * size, cosmeticTime(time), 0, undefined, 1)
    } else this.sample.draw(look, time, 'tile')
    this.renderer.render(this.root)
    const ctx = canvas.getContext('2d')!
    if (display && canvas.width !== width) canvas.width = width
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(this.renderer.canvas, 0, 0, canvas.width, canvas.height)
  }

  sampleEffect(canvas: HTMLCanvasElement, slot: Effect, index: number) {
    this.paint(canvas, { [slot]: index }, 1.4)
  }

  show(panel: HTMLDialogElement, looks: Outfit[]) {
    const canvases = panel.querySelectorAll<HTMLCanvasElement>('.portrait')
    let last = -Infinity
    function active() {
      return panel.open && canvases[0].isConnected
    }
    const frame = (now: number) => {
      if (!active()) return
      if (now - last >= 1000 / 30) {
        canvases.forEach((canvas, i) => this.paint(canvas, looks[i], now / 1000))
        last = now
      }
      requestAnimationFrame(frame)
    }
    frame(performance.now())
  }
}
