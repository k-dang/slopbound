import { Rectangle, Texture } from 'pixi.js'
import { arenas, ART_HEIGHT, ART_WIDTH, MAP_SCALE } from '../game/terrain'
import { mobiles, type Mobile, type Outfit, type Weapon } from '../game/riders'
import { mountPieces } from './mount'
import skyURL from '../assets/Bay.png'
import cliffURL from '../assets/BayCliff.png'
import plantsURL from '../assets/BayPlants.png'
import sunURL from '../assets/Sunspire.webp'
import seaURL from '../assets/Shoals.webp'
import strataURL from '../assets/Strata.webp'
import decorURL from '../assets/Landmarks.webp'
import roostURL from '../assets/Roost.webp'
import wingsURL from '../assets/Wings.webp'
import moonURL from '../assets/Moonwake.webp'
import ferryURL from '../assets/Ferry.webp'
import eyewearURL from '../assets/Eyewear.png'
import fragmentsURL from '../assets/Fragments.png'
import vanguardURL from '../assets/Vanguard.png'
import ordnanceURL from '../assets/Ordnance.png'
import arcanaURL from '../assets/Arcana.png'
import { fleet, frameCuts, payloadFrame } from './fleet'
import riderURL from '../assets/Riders.png'
import collectionsURL from '../assets/Collections.webp'
import femaleHeadsURL from '../assets/FemaleHeads.webp'
import backdropsURL from '../assets/Backdrops.webp'
import companionsURL from '../assets/Companions.webp'

// Frames are registered at the ground, hips, chin, wing pin and bridge of the glasses.
function part(sheet: Texture, x: number, y: number, w: number, h: number, px: number, py: number, scale: number) {
  const texture = new Texture({ source: sheet.source, frame: new Rectangle(x, y, w, h) })
  return { texture, px, py, scale }
}

// The stem joins the shared handle grips to each saddle.
function steeringColumn() {
  const canvas = document.createElement('canvas')
  canvas.width = 112
  canvas.height = 156
  const ctx = canvas.getContext('2d')!
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const [width, color] of [
    [26, '#31162c'],
    [15, '#75463a'],
    [7, '#ffbc4c'],
  ] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(18, 138)
    ctx.lineTo(87, 90)
    ctx.lineTo(76, 29)
    ctx.lineTo(101, 15)
    ctx.stroke()
  }
  return part(Texture.from(canvas), 0, 0, 112, 156, 0, 138, 0.5)
}

function cast(sheet: Texture, riders: Texture, gear: Texture, collections: Texture, femaleHeads: Texture) {
  const mounts = {} as Record<Mobile, ReturnType<typeof part>>
  for (const name of mobiles) {
    const [x, y, w, h, center, feet, , , scale] = fleet[name]
    const cut = frameCuts[name]
    if (cut) {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(sheet.source.resource, x, y, w, h, 0, 0, w, h)
      ctx.clearRect(...cut)
      const isolated = Texture.from(canvas)
      isolated.source.autoGenerateMipmaps = true
      mounts[name] = part(isolated, 0, 0, w, h, center - x, feet - y, scale)
    } else mounts[name] = part(sheet, x, y, w, h, center - x, feet - y, scale)
  }
  // Two rows each of heads, bodies and accessories. The monocle occupies the last cell.
  const piece = (i: number, px: number, py: number, scale: number) =>
    part(collections, (i % 5) * 336, Math.floor(i / 5) * 336, 336, 336, px, py, scale)
  const male = [
    part(riders, 12, 0, 390, 387, 232, 353, 0.54),
    part(riders, 402, 0, 445, 387, 253, 353, 0.54),
    part(riders, 848, 0, 406, 387, 217, 353, 0.54),
    ...Array.from({ length: 10 }, (_, i) => piece(i, 194, 280, 0.72)),
  ]
  const female = male.map((_, i) => part(femaleHeads, (i % 5) * 352, Math.floor(i / 5) * 352, 352, 352, 206, 285, 0.7))
  return {
    column: steeringColumn(),
    mounts,
    coats: [
      part(riders, 0, 406, 409, 391, 180, 253, 0.445),
      part(riders, 409, 406, 437, 391, 205, 253, 0.445),
      part(riders, 848, 406, 402, 391, 167, 253, 0.445),
      ...Array.from({ length: 10 }, (_, i) => piece(10 + i, 151, 210, 0.58)),
    ],
    heads: (model: Outfit['model']) => (model === 'Female' ? female : male),
    wings: [
      part(riders, 0, 807, 405, 425, 358, 330, 0.415),
      part(riders, 409, 807, 431, 425, 365, 330, 0.415),
      part(riders, 848, 807, 406, 425, 349, 330, 0.415),
      piece(20, 266, 249, 0.55),
      piece(21, 304, 249, 0.55),
      piece(22, 303, 175, 0.42),
      piece(23, 266, 249, 0.55),
      piece(24, 304, 189, 0.55),
      piece(25, 610, 412, 0.28),
      piece(26, 266, 249, 0.55),
      piece(27, 266, 249, 0.55),
      piece(28, 266, 249, 0.55),
    ],
    glasses: [
      part(gear, 64, 56, 176, 78, 100, 37, 0.63),
      part(gear, 320, 56, 176, 78, 100, 37, 0.65),
      piece(29, 292, 162, 0.19),
    ],
  }
}

export function riderLayers(art: Art, look: Outfit) {
  const { mounts, coats, heads, wings, glasses } = art.cast
  const [, , , , center, feet, seatX, seatY, scale] = fleet[look.mobile]
  const x = 256 + (seatX - center) * scale
  const y = 475 + (seatY - feet) * scale
  return [
    { part: mounts[look.mobile], x: 256, y: 475 },
    { part: art.cast.column, x: x + 34, y: y + 9 },
    { part: coats[look.coat], x, y },
    { part: wings[look.wings - 1], x: x - 34, y: y - 49 },
    { part: heads(look.model)[look.hat], x: x + 16, y: y - 71 },
    { part: glasses[look.eyes - 1], x: x + 40, y: y - 117 },
  ]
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
  const layers = riderLayers(art, look)
  const hips = layers[2],
    head = layers[4]
  const extra = Math.max(0, head.part.py * head.part.scale - head.y + 8)
  const size = crop === 'face' ? 244 : crop === 'rider' ? 340 : 512 + extra
  ctx.scale(canvas.width / size, canvas.height / size)
  if (crop === 'face') ctx.translate(138 - head.x, 204 - head.y)
  else if (crop === 'rider') ctx.translate((look.wings ? 207 : 172) - hips.x, 274 - hips.y)
  else ctx.translate(extra / 2, extra)
  const start = crop === 'face' ? 4 : crop === 'rider' ? 2 : 0
  for (const { part, x, y } of layers.slice(start)) {
    if (!part) continue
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

async function texture(url: string) {
  const image = new Image()
  image.src = url
  await image.decode()
  return Texture.from(image)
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

// Bake the metalwork and stone in world coordinates. Subsequent hits clip the
// texture at the new surface, including any part of the centerpiece in the crater.
function battlefield(id: 'sunspire' | 'shoals', strip: Texture, inset: Texture) {
  const { surface, bottom } = arenas[id]
  const works = id === 'sunspire'
  const canvas = document.createElement('canvas')
  canvas.width = ART_WIDTH
  canvas.height = ART_HEIGHT
  const ctx = canvas.getContext('2d')!
  const base = strip.frame,
    detail = inset.frame
  const span = works ? ART_WIDTH / 2 : ART_WIDTH
  const width = works ? 204 : 360
  const left = (ART_WIDTH - width) / 2
  for (let x = 0; x < ART_WIDTH; x++) {
    const i = Math.round((x * MAP_SCALE) / 2)
    if (surface[i] >= bottom[i]) continue
    const y = !works && x >= left && x < left + width ? 670 : surface[i] / MAP_SCALE
    const thickness = Math.max(bottom[i] / MAP_SCALE - y, works ? 0 : 200)
    ctx.drawImage(
      strip.source.resource,
      base.x + ((x % span) * base.width) / span,
      base.y,
      base.width / span,
      base.height,
      x,
      y - 2,
      1,
      thickness + 4,
    )
  }
  ctx.drawImage(
    inset.source.resource,
    detail.x,
    detail.y,
    detail.width,
    detail.height,
    left,
    works ? 622 : 417,
    width,
    works ? 214 : 270,
  )
  return Texture.from(canvas)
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

// Register each painted silhouette to the walking contours in terrain.ts.
function silhouette(id: 'roost' | 'moonwake', sheet: Texture) {
  const canvas = document.createElement('canvas')
  canvas.width = ART_WIDTH
  canvas.height = ART_HEIGHT
  const ctx = canvas.getContext('2d')!
  if (id === 'roost') {
    ctx.drawImage(sheet.source.resource, 0, 396, ART_WIDTH, 444)
  } else {
    ctx.drawImage(sheet.source.resource, 0, 0, 1983, 360, 182, 370, 1236, 256)
    ctx.drawImage(sheet.source.resource, 0, 490, 1983, 290, 120, 608, 1360, 224)
  }
  return Texture.from(canvas)
}

function landscapes(
  bay: Texture,
  cliff: Texture,
  foliage: Texture,
  sun: Texture,
  sea: Texture,
  strata: Texture,
  decor: Texture,
  roost: Texture,
  wings: Texture,
  moon: Texture,
  ferry: Texture,
) {
  const tile = (sheet: Texture, x: number, y: number, w: number, h: number) =>
    new Texture({ source: sheet.source, frame: new Rectangle(x, y, w, h) })
  const prop = (texture: Texture, x: number, size: number, foot = 0.92, center = 0.5, sway = false) => ({
    texture,
    x: x * MAP_SCALE,
    size: size * MAP_SCALE,
    foot,
    center,
    sway,
  })
  const palm = tile(foliage, 48, 0, 570, 669)
  const pinkPalm = tile(foliage, 664, 30, 546, 637)
  const hibiscus = tile(foliage, 30, 780, 570, 346)
  const daisies = tile(foliage, 650, 904, 578, 216)
  const deck = tile(strata, 0, 0, 1774, 442)
  const shore = tile(strata, 0, 445, 1774, 442)
  const hatch = tile(decor, 35, 175, 446, 211)
  const furnace = tile(decor, 527, 16, 483, 475)
  const stone = tile(decor, 26, 606, 480, 350)
  const lighthouse = tile(decor, 600, 518, 325, 474)
  const conch = tile(decor, 1052, 624, 444, 336)
  return {
    bay: {
      sky: bay,
      cliff,
      props: [
        prop(palm, 115, 209, 0.89, 0.3, true),
        prop(pinkPalm, 1474, 201, 0.89, 0.7, true),
        prop(hibiscus, 214, 112, 0.81),
        prop(hibiscus, 1509, 134, 0.81),
        prop(hibiscus, 83, 110, 0.81),
        ...[34, 158, 330, 547, 597, 706, 994, 1030, 1278, 1330, 1465, 1562].map(x =>
          prop(daisies, x, 42 + (x % 35), 0.81),
        ),
      ],
    },
    sunspire: {
      sky: sun,
      cliff: battlefield('sunspire', deck, furnace),
      props: [prop(hatch, 215, 62), prop(hatch, 577, 60), prop(hatch, 1023, 60), prop(hatch, 1385, 62)],
    },
    shoals: {
      sky: sea,
      cliff: battlefield('shoals', shore, stone),
      props: [
        prop(lighthouse, 42, 98),
        prop(conch, 336, 45),
        prop(conch, 493, 49),
        prop(conch, 1134, 40),
        prop(conch, 1288, 49),
        prop(lighthouse, 1550, 97),
      ],
    },
    roost: {
      sky: roost,
      cliff: silhouette('roost', wings),
      props: [],
    },
    moonwake: {
      sky: moon,
      cliff: silhouette('moonwake', ferry),
      props: [],
    },
  }
}

export async function loadArt(onProgress?: (loaded: number, total: number) => void) {
  let loaded = 0
  const [
    sky,
    cliff,
    gear,
    mounts,
    riders,
    collections,
    femaleHeads,
    backdrops,
    companions,
    fragments,
    foliage,
    ordnance,
    arcana,
    sun,
    sea,
    strata,
    decor,
    roost,
    wings,
    moon,
    ferry,
  ] = await Promise.all(
    [
      skyURL,
      cliffURL,
      eyewearURL,
      vanguardURL,
      riderURL,
      collectionsURL,
      femaleHeadsURL,
      backdropsURL,
      companionsURL,
      fragmentsURL,
      plantsURL,
      ordnanceURL,
      arcanaURL,
      sunURL,
      seaURL,
      strataURL,
      decorURL,
      roostURL,
      wingsURL,
      moonURL,
      ferryURL,
    ].map(async (url, _, urls) => {
      const sheet = await texture(url)
      onProgress?.(++loaded, urls.length)
      return sheet
    }),
  )
  for (const sheet of [
    gear,
    mounts,
    riders,
    collections,
    femaleHeads,
    companions,
    backdrops,
    fragments,
    foliage,
    ordnance,
    arcana,
    decor,
  ]) {
    sheet.source.autoGenerateMipmaps = true
  }
  const maps = landscapes(sky, cliff, foliage, sun, sea, strata, decor, roost, wings, moon, ferry)
  const frame = (x: number, y: number, w: number, h: number) =>
    new Texture({ source: fragments.source, frame: new Rectangle(x, y, w, h) })
  const rock = frame(544, 83, 388, 367)
  const shots = {
    portal: new Texture({ source: companions.source, frame: new Rectangle(631, 647, 598, 598) }),
    glow: glowTexture(),
    debris: {
      bay: rock,
      shoals: rock,
      sunspire: new Texture({ source: decor.source, frame: new Rectangle(1119, 100, 346, 326) }),
      roost: shard(wings, 487, 221),
      moonwake: shard(ferry, 357, 137),
    },
    drop: frame(108, 66, 285, 400),
    glint: frame(1124, 96, 309, 327),
  }
  const layers = cast(mounts, riders, gear, collections, femaleHeads)
  const friends = [
    [120, 60, 454, 540],
    [628, 81, 586, 472],
    [31, 743, 566, 420],
  ].map(([x, y, w, h]) => new Texture({ source: companions.source, frame: new Rectangle(x, y, w, h) }))
  const scenes = Array.from(
    { length: 6 },
    (_, i) =>
      new Texture({
        source: backdrops.source,
        frame: new Rectangle((i % 3) * 512 + 3, Math.floor(i / 3) * 512 + 3, 506, 506),
      }),
  )
  return {
    maps,
    shots,
    friends,
    scenes,
    payloads: ammoSheets(ordnance, arcana),
    pieces: mountPieces(layers.mounts),
    cast: layers,
  }
}

export type Art = Awaited<ReturnType<typeof loadArt>>
