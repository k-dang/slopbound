import { Application, Container, Graphics, RendererType, Sprite } from 'pixi.js'
import { STEP, type Match } from '../game/match'
import type { Outfit } from '../game/riders'
import { clamp, WIDTH, type ArenaId } from '../game/terrain'
import { type Art, loadArt } from './atlas'
import { Camera, FULL_MAP, RIDER_SIZE, VIEW_WIDTH } from './camera'
import { Island } from './island'
import { Rider } from './rider'
import { Scenery } from './portraits'
import { Shots } from './shots'
import { Atmosphere } from './weather'

export class World {
  readonly art: Art
  readonly camera = new Camera()
  readonly canvas: HTMLCanvasElement
  private readonly app: Application
  private readonly sky: Sprite
  private readonly island: Island
  private readonly riders: Rider[]
  private readonly scenes: Scenery[]
  private readonly shots: Shots
  private readonly atmosphere: Atmosphere
  private readonly ground = new Container()
  private readonly platforms = new Graphics()
  private seats: { x: number; y: number; size: number }[] = []

  static async create(canvas: HTMLCanvasElement, onArtProgress?: (loaded: number, total: number) => void) {
    const app = new Application()
    const [art] = await Promise.all([
      loadArt(onArtProgress),
      app.init({
        canvas,
        width: VIEW_WIDTH,
        height: 900,
        preference: 'webgl',
        autoStart: false,
        antialias: true,
        background: 0x323059,
        powerPreference: 'low-power',
      }),
    ])
    return new World(app, art)
  }

  private constructor(app: Application, art: Art) {
    this.art = art
    this.app = app
    this.canvas = app.canvas
    this.sky = new Sprite(art.maps.bay.sky)
    this.sky.anchor.set(0.5, 0)
    this.island = new Island(art, app.renderer.type === RendererType.CANVAS)
    this.riders = [new Rider(art), new Rider(art)]
    this.scenes = this.riders.map(() => new Scenery(art))
    this.shots = new Shots(art)
    this.atmosphere = new Atmosphere(art.shots)
    this.ground.addChild(
      this.atmosphere.root,
      this.island.root,
      ...this.scenes.map(s => s.back),
      this.platforms,
      ...this.riders.map(r => r.root),
      ...this.scenes.map(s => s.front),
    )
    app.stage.addChild(this.sky, this.ground, this.shots.root)
  }

  resize(hudTop: HTMLElement, seats: HTMLElement[]) {
    const bounds = this.canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const scale = VIEW_WIDTH / bounds.width
    const height = Math.round(bounds.height * scale)
    this.camera.height = height
    this.camera.bottom = (hudTop.getBoundingClientRect().top - bounds.top) * scale - 15
    this.app.renderer.resize(VIEW_WIDTH, height, clamp(devicePixelRatio / scale, 0.65, 1.8))
    this.platforms.clear()
    this.seats = seats.map((seat, i) => {
      const box = seat.getBoundingClientRect()
      const x = (box.left + box.width / 2 - bounds.left) * scale
      const size = Math.min(box.width, box.height) * scale * 0.91
      const y = (box.top + box.height / 2 - bounds.top) * scale + size * 0.4
      const rx = size * 0.51,
        ry = size * 0.085
      this.platforms
        .ellipse(x, y + ry * 0.45, rx, ry)
        .fill(0x1a1c34)
        .ellipse(x, y + ry * 0.28, rx, ry)
        .fill(i ? 0x9f4327 : 0x354d70)
        .ellipse(x, y, rx, ry)
        .fill(0xffe699)
        .stroke({ color: 0x1a1c34, width: size * 0.009 })
        .ellipse(x, y, rx * 0.96, ry * 0.86)
        .fill(i ? 0xe3894d : 0x609ac3)
        .ellipse(x, y, rx * 0.86, ry * 0.68)
        .fill(i ? 0xffdda2 : 0xc2e0e6)
      return { x, y, size }
    })
  }

  pointer(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: ((event.clientX - rect.left) * VIEW_WIDTH) / rect.width,
      y: ((event.clientY - rect.top) * VIEW_WIDTH) / rect.width,
    }
  }

  private backdrop(id: ArenaId, drift: number, lift: number) {
    this.sky.texture = this.art.maps[id].sky
    const h = this.camera.height
    const ratio = this.sky.texture.width / this.sky.texture.height
    const width = Math.max(VIEW_WIDTH + 144, (h - Math.min(0, lift)) * ratio)
    this.sky.setSize(width, width / ratio)
    // Keep the main landmark in the portrait crop.
    const focus = id === 'sunspire' || id === 'shoals' ? 0.18 : id === 'moonwake' ? -0.18 : 0
    const offset = Math.max(0, width - VIEW_WIDTH * 1.2) * focus
    this.sky.position.set(VIEW_WIDTH / 2 + drift + offset, Math.min(0, lift))
  }

  showcase(id: ArenaId, players: Outfit[], time: number) {
    // Frame the rider against open sky, with the central landmark behind the menu.
    this.sky.texture = this.art.maps[id].sky
    const ratio = this.sky.texture.width / this.sky.texture.height
    const width = Math.max(VIEW_WIDTH * 1.8, this.camera.height * ratio)
    this.sky.setSize(width, width / ratio)
    this.sky.position.set(VIEW_WIDTH - width / 2, (this.camera.height - this.sky.height) / 2)
    this.sky.tint = 0xffffff
    this.ground.position.set(0, 0)
    this.ground.scale.set(1)
    this.shots.root.visible = this.atmosphere.root.visible = this.island.root.visible = false
    this.platforms.visible = !!players.length
    this.riders.forEach((rider, i) => {
      const scene = this.scenes[i]
      rider.root.visible = !!players[i] && !!this.seats[i]
      if (!rider.root.visible) {
        scene.back.visible = scene.front.visible = false
        return
      }
      const { x, y, size } = this.seats[i]
      scene.draw(players[i], time + i, x, y - size * 0.4, size * 1.06, size * 1.06)
      rider.draw(players[i], x, y, size * 0.87, time + 1.7 * i, i, undefined, i ? -1 : 1)
    })
    this.app.render()
  }

  battle(match: Match, time: number, dragging: boolean, showAim = true) {
    const camera = this.camera
    this.platforms.visible = false
    for (const scene of this.scenes) scene.back.visible = scene.front.visible = false
    this.island.root.visible = this.riders[0].root.visible = true
    this.backdrop(match.terrain.id, (WIDTH / 2 - camera.center) * FULL_MAP * 0.18, camera.lift * 0.24)
    // Keep both riders and the projectiles lit as the scenery darkens during a super.
    const volley = match.volley
    const shade =
      volley?.burst && (match.phase === 'flight' || match.phase === 'impact')
        ? clamp((volley.ticks * STEP) / 0.46, 0, 1) *
          (match.phase === 'impact' ? clamp((0.91 - match.ticks * STEP) / 0.5, 0, 1) : 1)
        : 0
    this.sky.tint = this.island.root.tint = [1 - 0.6 * shade, 1 - 0.57 * shade, 1 - 0.48 * shade]
    this.ground.position.set(camera.x(0), camera.y(0))
    this.ground.scale.set(camera.zoom)
    this.atmosphere.draw(match, camera, time, this.sky)
    this.island.draw(match.terrain, time, [match.units[0].x, match.units[1].x])
    this.riders[1].root.visible = true
    match.units.forEach((unit, side) => {
      const feet = riderGround(match, side)
      this.riders[side].draw(unit.loadout, unit.x, feet, RIDER_SIZE, time + 1.7 * side, side, match)
    })
    this.shots.root.visible = true
    this.shots.draw(match, camera, dragging, showAim, time)
    this.app.render()
  }
}

export function riderGround(match: Match, side: number) {
  const ground = match.feet(side)
  return ground - match.fall[side] + 1150 * match.dropTime[side] ** 2
}
