import { Rectangle, Texture } from 'pixi.js'
import { MAP_SCALE } from '../game/terrain'
import { gear as wardrobe, mobiles, type Mobile, type Outfit, type Weapon } from '../game/riders'
import { mountFrame, payloadFrame, seats } from './fleet'
import { mountPieces } from './mount'
import skyURL from '../assets/Bay.webp'
import cliffURL from '../assets/BayCliff.webp'
import sunURL from '../assets/Sunspire.webp'
import seaURL from '../assets/Shoals.webp'
import foundryURL from '../assets/Foundry.webp'
import sandstoneURL from '../assets/Sandstone.webp'
import decorURL from '../assets/Landmarks.webp'
import roostURL from '../assets/Roost.webp'
import wingsURL from '../assets/Wings.webp'
import moonURL from '../assets/Moonwake.webp'
import ferryURL from '../assets/Ferry.webp'
import headsURL from '../assets/Heads.webp'
import impactsURL from '../assets/Impacts.svg'
import iconsURL from '../assets/Icons.webp'
import vanguardURL from '../assets/Vanguard.webp'
import ordnanceURL from '../assets/Ordnance.webp'
import arcanaURL from '../assets/Arcana.webp'
import backsURL from '../assets/BackGear.webp'
import ridingURL from '../assets/Riding.webp'
import backdropsURL from '../assets/Backdrops.webp'

// Frames are registered at the ground, hips, chin, wing pin and bridge of the glasses.
function part(sheet: Texture, x: number, y: number, w: number, h: number, px: number, py: number, scale: number) {
  const texture = new Texture({ source: sheet.source, frame: new Rectangle(x, y, w, h) })
  return { texture, px, py, scale }
}

// Eight frames across, with the three riding poses and an unmounted portrait for each coat.
function bodies(sheet: Texture, column: number, px: number, py: number, scale: number) {
  return wardrobe.coat.map((_, coat) => {
    const i = coat * 4 + column
    return part(sheet, (i % 8) * 256, Math.floor(i / 8) * 256, 256, 256, px, py, scale)
  })
}

function cast(sheet: Texture, faces: Texture, riding: Texture, backs: Texture) {
  const mounts = {} as Record<Mobile, ReturnType<typeof part>>
  for (const name of mobiles) {
    const { x, y, width, height } = mountFrame(name)
    mounts[name] = part(sheet, x, y, width, height, width / 2, 244, seats[name].scale)
  }
  // Both models share an eye line. Eyewear follows the two sets of hat choices.
  const face = (i: number, px: number, py: number, scale: number) =>
    part(faces, (i % 5) * 336, Math.floor(i / 5) * 336, 336, 336, px, py, scale)
  const heads = (offset: number) => wardrobe.hat.map((_, i) => face(offset + i, 183, 295, 0.93))
  const male = heads(0)
  const female = heads(wardrobe.hat.length)
  const accessory = (i: number, px: number, py: number, scale: number) =>
    part(backs, (i % 4) * 336, Math.floor(i / 4) * 336, 336, 336, px, py, scale)
  return {
    mounts,
    coats: bodies(riding, 3, 104, 158, 0.73),
    heads: (model: Outfit['model']) => (model === 'Female' ? female : male),
    wings: [
      accessory(0, 266, 249, 0.55),
      accessory(1, 266, 249, 0.55),
      accessory(2, 266, 249, 0.55),
      accessory(3, 266, 249, 0.55),
      accessory(4, 304, 249, 0.55),
      accessory(5, 303, 175, 0.42),
      accessory(6, 266, 249, 0.55),
      accessory(7, 304, 189, 0.55),
      accessory(8, 610, 412, 0.28),
      accessory(9, 266, 249, 0.55),
      accessory(10, 266, 249, 0.55),
      accessory(11, 266, 249, 0.55),
    ],
    glasses: [face(26, 168, 168, 0.38), face(27, 168, 168, 0.38), face(28, 291, 130, 0.27)],
  }
}

// Draw the cockpit rim and rein in saddle coordinates, independently of the pilot's lean.
function fitting(path: string, colors: string[], width: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 576
  canvas.height = 320
  const ctx = canvas.getContext('2d')!
  ctx.scale(2, 2)
  ctx.translate(88, 56)
  ctx.lineCap = 'round'
  const shape = new Path2D(path)
  colors.forEach((color, i) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width - i * 4
    ctx.stroke(shape)
    ctx.translate(0, -1.5)
  })
  return part(Texture.from(canvas), 0, 0, 576, 320, 176, 112, 0.5)
}

// Scale the pilot around the saddle, leaving the mount and its fittings at full size.
export const mountedScale = 0.8

function ridingPoses(sheet: Texture) {
  const pose = (column: number, px: number, py: number, scale: number, headX: number, headY: number) => ({
    bodies: bodies(sheet, column, px, py, scale),
    headX,
    headY,
  })
  const styles = {
    forward: pose(0, 118, 182, 0.77, 21, -56),
    cockpit: pose(1, 120, 192, 0.76, 19, -65),
    straddle: pose(2, 102, 144, 0.72, 19, -55),
  }
  const rim = fitting('M-62 -7 Q-55 12 -36 12 H39 Q60 12 67 -7', ['#1c1021', '#743412', '#c97b28', '#ffd77a'], 17)
  const poses = {} as Record<Mobile, ReturnType<typeof pose> & { front?: ReturnType<typeof part> }>
  for (const mobile of mobiles) {
    const { pose, rein } = seats[mobile]
    let front = pose === 'cockpit' ? rim : undefined
    if (rein) {
      const [x, y] = rein
      front = fitting(
        `M${77 * mountedScale} ${-22 * mountedScale} Q${106 * mountedScale} ${y * 0.52} ${x} ${y} a7 7 0 1 0 1 -1`,
        ['#241125', '#894427', '#ecad60'],
        11,
      )
    }
    poses[mobile] = { ...styles[pose], front }
  }
  return poses
}

export function riderLayers(art: Art, look: Outfit, mounted = true) {
  const { mounts, coats, heads, wings, glasses } = art.cast
  const mount = mounts[look.mobile]
  const saddle = seats[look.mobile]
  const x = 256 + (saddle.x - mount.px) * mount.scale
  const y = 475 + (saddle.y - mount.py) * mount.scale
  const seat = mounted ? art.poses[look.mobile] : undefined
  const headX = x + (seat?.headX ?? 16)
  const headY = y + (seat?.headY ?? -71)
  return {
    base: { part: mount, x: 256, y: 475 },
    layers: [
      { part: (seat?.bodies ?? coats)[look.coat], x, y },
      { part: wings[look.wings - 1], x: headX - 50, y: headY + 22 },
      { part: heads(look.model)[look.hat], x: headX, y: headY },
      { part: glasses[look.eyes - 1], x: headX + 27, y: headY - 50 },
    ] as const,
    seat,
  }
}

export function paintPortrait(
  canvas: HTMLCanvasElement,
  look: Outfit,
  art: Art,
  crop: 'full' | 'face' | 'rider' = 'full',
) {
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.save()
  ctx.imageSmoothingQuality = 'high'
  const { base, layers: pilot, seat } = riderLayers(art, look, crop === 'full')
  const [hips, back, head] = pilot
  const left = back.part ? (back.part.px * back.part.scale + hips.x - back.x) * mountedScale - hips.x + 4 : 0
  const top = (head.part.py * head.part.scale + hips.y - head.y) * mountedScale - hips.y + 8
  const extra = Math.max(0, top, left * 2)
  const size = crop === 'face' ? 304 : crop === 'rider' ? 420 : 512 + extra
  ctx.scale(canvas.width / size, canvas.height / size)
  if (crop === 'face') ctx.translate(165 - head.x, 263 - head.y)
  else if (crop === 'rider') ctx.translate((look.wings ? 237 : 200) - hips.x, 334 - hips.y)
  else ctx.translate(extra / 2, extra)
  const draw = ({ part, x, y }: { part: typeof base.part | undefined; x: number; y: number }) => {
    if (!part) return
    const { texture, px, py, scale } = part
    const f = texture.frame
    ctx.drawImage(
      texture.source.resource,
      f.x,
      f.y,
      f.width,
      f.height,
      x - px * scale,
      y - py * scale,
      f.width * scale,
      f.height * scale,
    )
  }
  if (seat) {
    draw(base)
    ctx.save()
    ctx.translate(hips.x, hips.y)
    ctx.scale(mountedScale, mountedScale)
    ctx.translate(-hips.x, -hips.y)
  }
  for (const layer of crop === 'face' ? pilot.slice(2) : pilot) draw(layer)
  if (seat) {
    ctx.restore()
    draw({ part: seat.front, x: hips.x, y: hips.y })
  }
  ctx.restore()
}

export function paintTile(canvas: HTMLCanvasElement, texture: Texture) {
  const ctx = canvas.getContext('2d')!
  const f = texture.frame
  const k = Math.min(canvas.width / f.width, canvas.height / f.height)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    texture.source.resource,
    f.x,
    f.y,
    f.width,
    f.height,
    (canvas.width - f.width * k) / 2,
    (canvas.height - f.height * k) / 2,
    f.width * k,
    f.height * k,
  )
}

function ammoSheets(ordnance: Texture, arcana: Texture) {
  const artwork = {} as Record<Mobile, Record<Weapon, Texture>>
  for (const name of mobiles) {
    const cell = (weapon: Weapon) => {
      const { sheet, x, y, size } = payloadFrame(name, weapon)
      return new Texture({ source: (sheet ? arcana : ordnance).source, frame: new Rectangle(x, y, size, size) })
    }
    artwork[name] = { bolt: cell('bolt'), signature: cell('signature'), super: cell('super') }
  }
  return artwork
}

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  light.addColorStop(0, '#fff')
  light.addColorStop(0.36, '#ffffffaa')
  light.addColorStop(1, '#ffffff00')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 128, 128)
  return Texture.from(canvas)
}

// Cut the chips once at load time so a blast only needs to move sprites.
function shard(sheet: Texture, x: number, y: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const shape = new Path2D('M 5 29 L 21 7 L 57 14 L 49 42 L 24 58 Z')
  ctx.save()
  ctx.clip(shape)
  ctx.drawImage(sheet.source.resource, x, y, 64, 64, 0, 0, 64, 64)
  ctx.restore()
  ctx.strokeStyle = '#26172b'
  ctx.lineWidth = 5
  ctx.stroke(shape)
  return Texture.from(canvas)
}

const skies = { bay: skyURL, sunspire: sunURL, shoals: seaURL, roost: roostURL, moonwake: moonURL }
const sheets = {
  ...skies,
  bayCliff: cliffURL,
  foundry: foundryURL,
  sandstone: sandstoneURL,
  wings: wingsURL,
  ferry: ferryURL,
  landmarks: decorURL,
  heads: headsURL,
  mounts: vanguardURL,
  backs: backsURL,
  riding: ridingURL,
  backdrops: backdropsURL,
  icons: iconsURL,
  impacts: impactsURL,
  ordnance: ordnanceURL,
  arcana: arcanaURL,
}

export async function loadArt(onProgress?: (loaded: number, total: number) => void) {
  const textures = {} as Record<keyof typeof sheets, Texture>
  const names = Object.keys(sheets) as (keyof typeof sheets)[]
  let loaded = 0
  await Promise.all(
    names.map(async name => {
      const image = new Image()
      image.src = sheets[name]
      await image.decode()
      const texture = Texture.from(image)
      texture.source.autoGenerateMipmaps = !(name in skies)
      textures[name] = texture
      onProgress?.(++loaded, names.length)
    }),
  )

  const landmark = (x: number, y: number, w: number, h: number) =>
    new Texture({ source: textures.landmarks.source, frame: new Rectangle(x, y, w, h) })
  const prop = (texture: Texture, x: number, size: number, foot = 0.92, center = 0.5, sway = false) => ({
    texture,
    x: x * MAP_SCALE,
    size: size * MAP_SCALE,
    foot,
    center,
    sway,
  })
  const palm = landmark(0, 0, 464, 512)
  const pinkPalm = landmark(464, 0, 464, 512)
  const hatch = landmark(928, 240, 240, 160)
  const lighthouse = landmark(928, 0, 160, 240)
  const conch = landmark(1088, 0, 224, 192)
  const maps = {
    bay: {
      sky: textures.bay,
      cliff: textures.bayCliff,
      props: [prop(palm, 105, 198, 0.92, 0.3, true), prop(pinkPalm, 1492, 196, 0.92, 0.7, true)],
    },
    sunspire: {
      sky: textures.sunspire,
      cliff: textures.foundry,
      props: [prop(hatch, 215, 62), prop(hatch, 577, 60), prop(hatch, 1023, 60), prop(hatch, 1385, 62)],
    },
    shoals: {
      sky: textures.shoals,
      cliff: textures.sandstone,
      props: [
        prop(lighthouse, 43, 88),
        prop(conch, 336, 45),
        prop(conch, 493, 49),
        prop(conch, 1134, 40),
        prop(conch, 1288, 49),
        prop(lighthouse, 1550, 88),
      ],
    },
    roost: {
      sky: textures.roost,
      cliff: textures.wings,
      props: [],
    },
    moonwake: {
      sky: textures.moonwake,
      cliff: textures.ferry,
      props: [],
    },
  }

  const cell = (sheet: Texture, i: number) => {
    const columns = sheet.width / 256
    return new Texture({
      source: sheet.source,
      frame: new Rectangle((i % columns) * 256, Math.floor(i / columns) * 256, 256, 256),
    })
  }
  const icon = (i: number) => cell(textures.icons, i)
  const shots = {
    flash: cell(textures.impacts, 0),
    bloom: cell(textures.impacts, 1),
    exhaust: cell(textures.impacts, 2),
    leaf: cell(textures.impacts, 3),
    splash: cell(textures.impacts, 4),
    ice: cell(textures.impacts, 5),
    slash: cell(textures.impacts, 6),
    spark: cell(textures.impacts, 7),
    portal: icon(10),
    satellite: icon(22),
    meteor: icon(23),
    moon: icon(24),
    eclipse: icon(25),
    glow: glowTexture(),
    debris: {
      bay: icon(16),
      shoals: icon(35),
      sunspire: icon(11),
      roost: shard(textures.wings, 477, 257),
      moonwake: shard(textures.ferry, 368, 338),
    },
    drop: icon(15),
    glint: icon(17),
    smoke: icon(30),
    fireball: icon(31),
    bubble: icon(32),
    crystal: icon(33),
    orb: icon(34),
  }
  const layers = cast(textures.mounts, textures.heads, textures.riding, textures.backs)
  const friends = [icon(12), icon(13), icon(14)]
  const scenes = Array.from(
    { length: 6 },
    (_, i) =>
      new Texture({
        source: textures.backdrops.source,
        frame: new Rectangle((i % 3) * 512 + 3, Math.floor(i / 3) * 512 + 3, 506, 506),
      }),
  )
  return {
    maps,
    shots,
    friends,
    scenes,
    payloads: ammoSheets(textures.ordnance, textures.arcana),
    pieces: mountPieces(layers.mounts),
    poses: ridingPoses(textures.riding),
    cast: layers,
  }
}

export type Art = Awaited<ReturnType<typeof loadArt>>
