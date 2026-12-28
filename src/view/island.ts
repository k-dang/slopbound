import { Container, Graphics, Mesh, MeshGeometry, Sprite, Texture } from 'pixi.js'
import { arenaIds, HEIGHT, MAP_SCALE, Terrain, WIDTH, type ArenaId, type Surface } from '../game/terrain'
import type { Art } from './atlas'

const columns = WIDTH / 2 + 1
// Each surface gets its own strip of quads. Never triangulate across the open air between them.
const strip = (columns - 1) * 6
const indices = new Uint32Array(strip * 2)
for (let row = 0; row < 2; row++) {
  for (let i = 0; i < columns - 1; i++) {
    const k = (row * columns + i) * 2
    indices.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], row * strip + i * 6)
  }
}

// The Canvas fallback and map picker sample the same texture interval as the mesh.
function paintColumn(
  ctx: CanvasRenderingContext2D,
  rock: Texture,
  x: number,
  y: number,
  height: number,
  top: number,
  bottom: number,
) {
  const f = rock.frame
  ctx.drawImage(
    rock.source.resource,
    f.x + (x * f.width) / WIDTH,
    f.y + top * f.height,
    (2 * f.width) / WIDTH,
    (bottom - top) * f.height,
    x,
    y,
    2,
    height,
  )
}

// Skip collinear samples so a long slope takes only one stroke segment.
function bends(line: Float32Array, i: number) {
  return Math.abs(line[i - 1] + line[i + 1] - 2 * line[i]) > 0.00025
}

// Outline each surviving stretch independently so even a narrow hole stays visible.
function outline(path: Graphics | CanvasRenderingContext2D, terrain: Surface) {
  const {
    heights,
    base: { bottom },
  } = terrain
  for (let i = 0; i < columns; i++) {
    if (heights[i] >= bottom[i]) continue
    const start = i
    while (i + 1 < columns && heights[i + 1] < bottom[i + 1]) i++
    path.moveTo(start * 2, heights[start] - 5)
    for (let j = start + 1; j <= i; j++) {
      if (j === i || bends(heights, j)) path.lineTo(j * 2, heights[j] - 5)
    }
    for (let j = i; j >= start; j--) {
      if (j === i || j === start || bends(bottom, j)) path.lineTo(j * 2, bottom[j] - 5)
    }
    path.closePath()
  }
}

export class Island {
  readonly root = new Container()
  private readonly cliff: Mesh<MeshGeometry> | Sprite
  private readonly line = new Graphics()
  private readonly maps: Art['maps']
  private readonly props: { id: ArenaId; image: Sprite; x: number; size: number; sway: boolean }[] = []
  private lastTerrain?: Terrain
  private revision = -1

  constructor(art: Art, canvasRenderer: boolean) {
    this.maps = art.maps
    for (const id of arenaIds) {
      for (const { texture, x, size, foot, center, sway } of art.maps[id].props) {
        const image = this.root.addChild(new Sprite(texture))
        image.anchor.set(center, foot)
        this.props.push({ id, image, x, size, sway })
      }
    }

    // Pixi's Canvas renderer skips meshes. Bake the same columns only when the ground changes.
    if (canvasRenderer) {
      const canvas = document.createElement('canvas')
      canvas.width = WIDTH
      canvas.height = 850 * MAP_SCALE
      this.cliff = new Sprite(Texture.from(canvas))
    } else {
      const geometry = new MeshGeometry({
        positions: new Float32Array(columns * 8),
        uvs: new Float32Array(columns * 8),
        indices,
      })
      this.cliff = new Mesh({ geometry, texture: art.maps.bay.cliff })
    }
    this.root.addChild(this.cliff, this.line)
  }

  // Each sample spans a cliff column. Keep the bottom UV fixed as craters remove the surface.
  private rebuild(terrain: Terrain) {
    const rock = this.maps[terrain.id].cliff
    if (this.cliff instanceof Mesh) this.cliff.texture = rock
    const geometry = this.cliff instanceof Mesh ? this.cliff.geometry : undefined
    const ctx: CanvasRenderingContext2D | undefined = geometry
      ? undefined
      : this.cliff.texture.source.resource.getContext('2d')
    const layers = terrain.arch ? [terrain, terrain.arch] : [terrain]
    if (ctx) {
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      this.cliff.y = Math.floor(Math.min(...layers.map(layer => Math.min(...layer.heights)))) - 5
    }
    const world = terrain.id !== 'bay'
    if (geometry && layers.length === 1) geometry.positions.fill(0, columns * 4)
    layers.forEach((layer, row) => {
      for (let i = 0; i < columns; i++) {
        const x = i * 2
        const uncut = layer.base.surface[i]
        const depth = layer.base.depth[i]
        const solid = layer.hasGround(x)
        const base = uncut + depth
        const surface = solid ? layer.heights[i] : base
        const topUV = world ? surface / HEIGHT : (surface - uncut) / depth
        const bottomUV = world ? base / HEIGHT : 1
        if (geometry) {
          const offset = (row * columns + i) * 4
          geometry.positions.set([x, surface - 5, x, base - 5], offset)
          geometry.uvs.set([x / WIDTH, topUV, x / WIDTH, bottomUV], offset)
        } else if (ctx && solid && x < WIDTH) {
          paintColumn(ctx, rock, x, surface - 5 - this.cliff.y, base - surface, topUV, bottomUV)
        }
      }
    })
    if (geometry) {
      geometry.getBuffer('aPosition').update()
      geometry.getBuffer('aUV').update()
    } else this.cliff.texture.source.update()
    this.line.clear()
    if (world) {
      for (const layer of layers) outline(this.line, layer)
      this.line.stroke({ width: 3.75, color: 0x1a132a, alpha: 0.92, join: 'round' })
    }
    for (const { id, image, x, size } of this.props) {
      image.visible = id === terrain.id
      if (!image.visible) continue
      image.width = size
      image.scale.y = image.scale.x
      image.position.set(x, terrain.floor(x))
    }
    this.lastTerrain = terrain
    this.revision = terrain.revision
  }

  draw(terrain: Terrain, time: number, riders: number[]) {
    if (terrain !== this.lastTerrain || terrain.revision !== this.revision) this.rebuild(terrain)
    for (const { id, image, x, size, sway } of this.props) {
      if (id !== terrain.id) continue
      image.visible =
        terrain.hasGround(x) &&
        terrain.floor(x) < terrain.base.surface[Math.round(x / 2)] + 10 &&
        !riders.some(u => Math.abs(image.x - u) < Math.max(60, size / 2))
      if (sway) image.rotation = Math.sin(time * 1.35 + image.x) * 0.023
    }
  }
}

// Use real spawn points and cliff depths, including open channels and the ends of the deck.
export function paintArena(canvas: HTMLCanvasElement, art: Art, id: ArenaId | 'random') {
  const ctx = canvas.getContext('2d')!
  if (id === 'random') {
    const { width, height } = canvas
    const slice = width / arenaIds.length
    ctx.save()
    arenaIds.forEach((name, i) => {
      const { sky } = art.maps[name]
      const crop = sky.width / arenaIds.length
      ctx.drawImage(sky.source.resource, (sky.width - crop) / 2, 0, crop, sky.height, i * slice, 0, slice, height)
    })
    ctx.fillStyle = '#06174655'
    ctx.fillRect(0, 0, width, height)
    ctx.font = height * 0.77 + 'px "Lilita One", sans-serif'
    ctx.textAlign = 'center'
    ctx.strokeStyle = '#061746'
    ctx.lineWidth = height * 0.09
    ctx.lineJoin = 'round'
    ctx.strokeText('?', width / 2, height * 0.735)
    ctx.fillStyle = '#d8fa39'
    ctx.fillText('?', width / 2, height * 0.735)
    ctx.restore()
    return
  }
  const { sky, cliff, props } = art.maps[id]
  const terrain = new Terrain(id)
  ctx.save()
  ctx.scale(canvas.width / WIDTH, canvas.height / HEIGHT)
  ctx.drawImage(sky.source.resource, 0, 0, WIDTH, HEIGHT)
  for (const { texture, x, size, foot, center } of props) {
    const f = texture.frame
    const h = (size * f.height) / f.width
    ctx.drawImage(
      texture.source.resource,
      f.x,
      f.y,
      f.width,
      f.height,
      x - size * center,
      terrain.floor(x) - foot * h,
      size,
      h,
    )
  }
  for (const layer of terrain.arch ? [terrain, terrain.arch] : [terrain]) {
    const { surface, depth, bottom } = layer.base
    for (let i = 0; i < columns - 1; i++) {
      if (!depth[i]) continue
      const top = id === 'bay' ? 0 : surface[i] / HEIGHT
      const end = id === 'bay' ? 1 : bottom[i] / HEIGHT
      paintColumn(ctx, cliff, i * 2, surface[i] - 5, depth[i], top, end)
    }
    if (id !== 'bay') {
      ctx.beginPath()
      outline(ctx, layer)
      ctx.strokeStyle = '#1a132a'
      ctx.lineWidth = 5
      ctx.stroke()
    }
  }
  terrain.spawn.forEach((x, i) => {
    ctx.save()
    ctx.translate(x, (terrain.arch ?? terrain).floor(x) - 6)
    ctx.scale(i ? -MAP_SCALE : MAP_SCALE, MAP_SCALE)
    ctx.lineWidth = 10
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.strokeStyle = '#241b32'
    ctx.fillStyle = i ? '#ff7442' : '#44cbff'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -124)
    ctx.lineTo(94, -90)
    ctx.lineTo(0, -56)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  })
  ctx.restore()
}
