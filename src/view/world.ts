import { Application, Container, Graphics, RendererType, Sprite } from 'pixi.js'
import type { Match } from '../game/match'
import type { Outfit } from '../game/riders'
import { clamp, MAP_SCALE, Terrain, WIDTH, type ArenaId } from '../game/terrain'
import { type Art, loadArt } from './atlas'
import { Camera, FULL_MAP, RIDER_SIZE, VIEW_WIDTH } from './camera'
import { Island } from './island'
import { Rider } from './rider'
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
  private readonly shots: Shots
  private readonly atmosphere: Atmosphere
  private readonly ground = new Container()
  private readonly platforms = new Graphics()
  private seats: { x: number; y: number; size: number }[] = []
  private home = new Terrain()
  private hero = { x: 1120, y: 666, size: 450 }

  static async create(canvas: HTMLCanvasElement) {
    const app = new Application()
    await app.init({
      canvas, width: VIEW_WIDTH, height: 900, preference: 'webgl', autoStart: false,
      antialias: true, background: 0x323059, powerPreference: 'low-power',
    })
    return new World(app, await loadArt())
  }

  private constructor(app: Application, art: Art) {
    this.art = art
    this.app = app
    this.canvas = app.canvas
    this.sky = new Sprite(art.maps.bay.sky)
    this.sky.anchor.set(.5, 0)
    this.island = new Island(art, app.renderer.type === RendererType.CANVAS)
    this.riders = [new Rider(art), new Rider(art)]
    this.shots = new Shots(art)
    this.atmosphere = new Atmosphere(art.shots.glow)
    this.ground.addChild(this.atmosphere.root, this.island.root, this.platforms, ...this.riders.map(r => r.root))
    app.stage.addChild(this.sky, this.ground, this.shots.root)
  }

  resize(heroSlot: HTMLElement, controls: HTMLElement, id: ArenaId, seats: HTMLElement[]) {
    const bounds = this.canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const scale = VIEW_WIDTH / bounds.width
    const height = Math.round(bounds.height * scale)
    this.camera.height = height
    this.camera.bottom = (controls.getBoundingClientRect().top - bounds.top) * scale - 15
    this.app.renderer.resize(VIEW_WIDTH, height, clamp(devicePixelRatio / scale, .65, 1.8))
    this.platforms.clear()
    this.seats = seats.map((seat, i) => {
      const box = seat.getBoundingClientRect()
      const x = (box.left + box.width / 2 - bounds.left) * scale
      const size = Math.min(box.width, box.height) * scale
      const y = (box.bottom - bounds.top) * scale - size * .15
      const rx = size * .48, ry = size * .09
      this.platforms.ellipse(x, y + ry * .65, rx, ry).fill(0x241a2f)
        .ellipse(x, y + ry * .46, rx, ry).fill(0xbd5c1a)
        .ellipse(x, y, rx, ry).fill(0xffdf78).stroke({ color: 0x321a20, width: size * .012 })
        .ellipse(x, y, rx * .94, ry * .79).fill(i ? 0xc34928 : 0x166cb0)
        .ellipse(x, y, rx * .83, ry * .6).fill(i ? 0xff9260 : 0x5ccfff)
      return { x, y, size }
    })
    const slot = heroSlot.getBoundingClientRect()
    if (slot.width > 0) {
      if (id !== this.home.id) this.home = new Terrain(id)
      const homeScale = scale / FULL_MAP
      const size = Math.min(slot.width, slot.height) * homeScale
      const x = (slot.left + slot.width / 2 - bounds.left) * homeScale
      const y = (slot.top + slot.height / 2 - bounds.top) * homeScale + size * .433
      this.hero = { x, y, size }
      this.home.heights.forEach((_, i, heights) => {
        const dx = (i * 2 - x) / MAP_SCALE
        const slope = clamp(Math.abs(dx) / 850, 0, 1)
        heights[i] = y + MAP_SCALE * (120 * slope * slope + Math.sin(dx / 84) * 10)
      })
      this.home.revision++
    }
  }

  pointer(event: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * VIEW_WIDTH / rect.width, y: (event.clientY - rect.top) * VIEW_WIDTH / rect.width }
  }

  private backdrop(id: ArenaId, drift: number, lift: number) {
    this.sky.texture = this.art.maps[id].sky
    const h = this.camera.height
    const ratio = this.sky.texture.width / this.sky.texture.height
    const width = Math.max(VIEW_WIDTH + 144, (h - Math.min(0, lift)) * ratio)
    this.sky.setSize(width, width / ratio)
    // Keep the main landmark in the portrait crop.
    const focus = id === 'sunspire' || id === 'shoals' ? .18 : id === 'moonwake' ? -.18 : 0
    const offset = Math.max(0, width - VIEW_WIDTH * 1.2) * focus
    this.sky.position.set(VIEW_WIDTH / 2 + drift + offset, Math.min(0, lift))
  }

  lobby(outfit: Outfit, time: number) {
    const { x, y, size } = this.hero
    this.backdrop(this.home.id, 64, -50)
    this.ground.position.set(0, 0)
    this.ground.scale.set(FULL_MAP)
    this.shots.root.visible = false
    this.island.root.visible = this.riders[0].root.visible = true
    this.platforms.visible = false
    this.atmosphere.root.visible = false
    this.island.draw(this.home, time, [x], true)
    this.riders[1].root.visible = false
    this.riders[0].draw(outfit, x, y, size, time, 0)
    this.app.render()
  }

  room(id: ArenaId, players: Outfit[], time: number) {
    this.backdrop(id, 0, 0)
    this.ground.position.set(0, 0)
    this.ground.scale.set(1)
    this.shots.root.visible = this.atmosphere.root.visible = this.island.root.visible = false
    this.platforms.visible = !!players.length
    this.riders.forEach((rider, i) => {
      rider.root.visible = !!players[i]
      if (!players[i]) return
      const { x, y, size } = this.seats[i]
      rider.draw(players[i], x, y, size * .91, time + 1.7 * i, i, undefined, i ? -1 : 1)
    })
    this.app.render()
  }

  battle(match: Match, time: number, dragging: boolean, showAim = true) {
    const camera = this.camera
    this.platforms.visible = false
    this.island.root.visible = this.riders[0].root.visible = true
    this.backdrop(match.terrain.id, (WIDTH / 2 - camera.center) * FULL_MAP * .18, camera.lift * .24)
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
    this.shots.draw(match, camera, dragging, showAim)
    this.app.render()
  }
}

export function riderGround(match: Match, side: number) {
  const ground = match.feet(side)
  return ground - match.fall[side] + 1150 * match.dropTime[side] ** 2
}
