import { references, drawReference, clips, cautions, missing } from './reference'
import { measureFlight } from './timing'
import '@fontsource/lilita-one/latin-400.css'
import { Match, HZ, type Point, type Shot } from '../src/game/match'
import { items } from '../src/game/items'
import { windAt } from '../src/game/wind'
import { arenas, clamp, WIDTH, type ArenaId } from '../src/game/terrain'
import { kits, mobiles, mobileStats, pilot, rival, type Mobile, type Weapon } from '../src/game/riders'
import { fleet, frameCuts, payloadFrame } from '../src/view/fleet'
import { projectileSize, projectileWeapon } from '../src/view/ordnance'
import type { World } from '../src/view/world'
import vanguardURL from '../src/assets/Vanguard.png'
import ordnanceURL from '../src/assets/Ordnance.png'
import arcanaURL from '../src/assets/Arcana.png'

type Aim = [angle: number, power: number, direction: 'left' | 'right', range?: number, headwind?: number, map?: ArenaId]
type Study = [role: string, hue: string, power: number, terrain: number, basic: Aim, signature: Aim, superShot: Aim]

// Use the same practice controls as the game. Shorter encounters match the
// flatter arcs in the clips. Leave the range off for the normal spawn points.
const studies: Record<Mobile, Study> = {
  Bastion: [
    'Twin-stage artillery',
    '#ffb269',
    4,
    5,
    [26, 52, 'left', 950],
    [26, 66, 'left', 1250],
    [75, 100, 'right', 1155, 5, 'shoals'],
  ],
  Tinker: ['Mine layer', '#ffcd57', 4, 4, [33, 50, 'right', 1000], [21, 66, 'left', 1250], [29, 54, 'left']],
  Ruckus: ['Rocket buggy', '#ff9185', 4, 4, [33, 65, 'left', 1300], [29, 61, 'left', 1130], [36, 24, 'right', 500]],
  Quarry: [
    'Burrowing pangolin',
    '#faac7a',
    5,
    4,
    [28, 47, 'right', 800],
    [56, 74, 'right', 1730, 6, 'shoals'],
    [42, 69, 'right'],
  ],
  Beacon: ['Airborne spotter', '#caa2ff', 4, 2, [23, 70, 'left', 1200], [33, 31, 'left', 575], [15, 72, 'left', 995]],
  Squall: ['Storm lion', '#ffd469', 4, 3, [12, 54, 'left', 650], [9, 83, 'left', 900], [20, 42, 'left', 650]],
  Rune: ['Shield hunter', '#6cecff', 4, 3, [28, 61, 'right', 1100], [34, 71, 'right'], [33, 58, 'right', 1250]],
  Flux: ['Magnetic tug', '#70e7d2', 3, 2, [17, 34, 'left', 450], [45, 38, 'left', 700], [19, 58, 'left', 900]],
  Helio: ['Solar battery', '#ffb653', 4, 3, [24, 59, 'left', 1100], [48, 30, 'left', 600], [35, 55, 'left', 1200]],
  Sirocco: [
    'Wind rider',
    '#ffa768',
    5,
    2,
    [53, 76, 'left', 1500, 3],
    [38, 65, 'left', 1250, 3],
    [61, 90, 'right', 1500, 3],
  ],
  Pip: ['Seed juggler', '#aedf69', 4, 4, [30, 60, 'left', 1100], [52, 32, 'right', 650], [26, 73, 'right', 1250]],
  Rill: ['Twin jet orca', '#69d9ff', 4, 3, [27, 69, 'left', 1250], [50, 71, 'left', 1650], [50, 73, 'left', 1650]],
  Tumbler: ['Rolling trapper', '#e1a2ff', 4, 3, [35, 52, 'left', 1100], [40, 59, 'left', 1250], [20, 39, 'left', 780]],
  Floe: ['Frost breaker', '#a1edff', 3, 3, [29, 56, 'left', 1100], [30, 58, 'left', 1100], [33, 64, 'left', 1250]],
  Flare: ['Fire caller', '#ff9166', 5, 3, [29, 42, 'left', 800], [48, 64, 'left'], [42, 64, 'left']],
  Sabre: ['Blade summoner', '#ffe086', 5, 2, [10, 82, 'left', 1000], [30, 32, 'left', 650], [52, 70, 'right']],
}

const el = (id: string) => document.getElementById(id)!
const demo = el('demo') as HTMLCanvasElement
const ctx = demo.getContext('2d')!
const battle = el('battle') as HTMLCanvasElement
const battleLoading = el('battleLoading')
let world: World | undefined
let loading = true
const views = ['inGame', 'follow', 'trajectory'] as const
let view: (typeof views)[number] = 'inGame'
const sheets = [vanguardURL, ordnanceURL, arcanaURL].map(url => {
  const img = new Image()
  img.src = url
  return img
})

function sprite(name: Mobile, c: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
  const [a, b, w, h] = fleet[name]
  const k = Math.min(width / w, height / h)
  c.save()
  c.translate(x + (width - w * k) / 2, y + (height - h * k) / 2)
  c.scale(k, k)
  c.drawImage(sheets[0], a, b, w, h, 0, 0, w, h)
  const cut = frameCuts[name]
  if (cut) c.clearRect(...cut)
  c.restore()
}

const cards = new Map<Mobile, HTMLButtonElement>()

let mobile: Mobile = mobiles.find(n => references[n].key === location.hash.slice(1)) ?? 'Bastion'
const weapons: Weapon[] = ['bolt', 'signature', 'super']
let weapon: Weapon = 'signature'
const buttons = document.querySelectorAll<HTMLButtonElement>('nav button')
const paths = new Map<Shot, Point[]>()
let game: Match,
  last = 0,
  elapsed = 0
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches

const slots = ['Shot 1', 'Shot 2', 'SS']
const clock = el('time') as HTMLInputElement
const diagram = el('diagram') as HTMLCanvasElement
const video = el('recording') as HTMLVideoElement
const source = el('source') as HTMLAnchorElement
const all = el('all') as HTMLDetailsElement
const panels = slots.map(() => {
  const box = document.createElement('div')
  const title = document.createElement('strong')
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 310
  box.append(title, canvas)
  el('triptych').append(box)
  return { title, context: canvas.getContext('2d')! }
})
let duration = 0,
  position = 0,
  gameTick = 0,
  speed = 1

function setView() {
  const available = loading || !!world
  const live = available && view !== 'trajectory'
  el('battleFrame').hidden = !live
  battleLoading.hidden = !live || !loading
  battle.hidden = !live || !world
  demo.hidden = live
  el('battleViews').hidden = !available
  for (const id of views) el(id).setAttribute('aria-pressed', String(view === id))
  battle.style.transform = view === 'follow' ? 'scale(2)' : ''
  el('viewLabel').textContent = 'Slopbound · ' + (live ? arenas[game.terrain.id].name : 'Trajectory')
}

async function loadBattle() {
  try {
    const { World } = await import('../src/view/world')
    world = await World.create(battle)
  } catch (error) {
    console.error('Could not load the battle renderer', error)
  } finally {
    loading = false
  }
  setView()
  prepare()
  seek(position)
  playback()
}

function centerTile() {
  const grid = el('grid')
  const tile = cards.get(mobile)!
  if (grid.scrollWidth > grid.clientWidth)
    grid.scrollLeft = tile.offsetLeft - grid.offsetLeft - (grid.clientWidth - tile.offsetWidth) / 2
}

function select(name: Mobile) {
  mobile = name
  const ref = references[name]
  history.replaceState(null, '', '#' + ref.key)
  el('caution').textContent = cautions[ref.key] ?? ''
  el('caution').hidden = !cautions[ref.key]
  el('clips').replaceChildren()
  for (const [id, t, slot, note] of clips[ref.key] ?? []) {
    const link = document.createElement('a')
    sourceLink(link, id, t, 'More footage · ' + slot)
    const row = document.createElement('p')
    row.append(link, note)
    el('clips').append(row)
  }
  ref.shots.forEach((shot, i) => {
    panels[i].title.textContent = slots[i] + ' · ' + shot.title
  })
  const [role, hue, power, terrain] = studies[name]
  const { difficulty, armor, speed } = kits[name]
  const i = mobiles.indexOf(name)
  centerTile()
  cards.forEach((b, n) => b.setAttribute('aria-pressed', String(n === name)))
  document.querySelector('section')!.style.setProperty('--hue', hue)
  el('status').textContent = '#' + String(i + 1).padStart(2, '0') + '  /  ' + mobiles.length
  el('name').textContent = name
  el('role').textContent = role
  el('inspiration').textContent = references[name].name
  el('limits').textContent = mobileStats(name)
  el('stars').textContent = 'Difficulty  ' + '★'.repeat(difficulty) + '☆'.repeat(5 - difficulty)
  const hero = (el('hero') as HTMLCanvasElement).getContext('2d')!
  hero.clearRect(0, 0, 840, 552)
  sprite(name, hero, 0, 0, 840, 552)
  const stats = [power, armor, terrain, speed]
  document.querySelector('.stats')!.innerHTML = ['Power', 'Armor', 'Terrain', 'Speed']
    .map(
      (label, j) =>
        '<div><small>' +
        label +
        ' ' +
        stats[j] +
        '</small><div class=meter>' +
        Array.from({ length: 5 }, (_, k) => '<b class="' + (k < stats[j] ? 'on' : '') + '"></b>').join('') +
        '</div></div>',
    )
    .join('')
  attack(weapon)
}

function aimFor(index: number) {
  return studies[mobile][4 + index] as Aim
}

function prepare() {
  paths.clear()
  const index = weapons.indexOf(weapon)
  const [angle, power, direction, range, headwind = 0, map = 'bay'] = aimFor(index)
  const { orbit } = references[mobile].shots[index].clip
  const shooter = { ...pilot, mobile }
  game =
    direction === 'left'
      ? new Match('practice', 42, rival, shooter, undefined, map, 1)
      : new Match('practice', 42, shooter, rival, undefined, map)
  game.select(weapon)
  // Move onto the rise for high shots that the starting slope won't allow.
  if (angle > game.elevation()[1]) for (let i = 0; i < HZ; i++) game.tick(game.facing)
  if (range) game.positionTarget(game.active.x + range * game.facing)
  game.wind = windAt(headwind, game.facing === 1 ? 180 : 0)
  if (orbit) game.setWeather('orbit')
  game.aim(angle)
  // The J.D. reference shows two pulls in one turn.
  if (mobile === 'Flux' && weapon === 'signature') game.arm('double')
  game.pressFire()
  game.power = power / 100
  gameTick = 0
  world?.camera.reset(game)
  const wind = headwind ? 'Wind ' + headwind + (game.wind.x > 0 ? ' right' : ' left') : 'Calm'
  const conditions = [game.active.angle + '°', power + '%', wind, 'Range ' + Math.round(game.gap)]
  if (game.item) conditions.push(items[game.item].name)
  if (orbit) conditions.push('Orbit weather')
  el('conditions').textContent = conditions.join(' · ')
  el('delay').textContent = game.delay + ' delay'
}

function sourceLink(link: HTMLAnchorElement, id: string, seconds: number, label: string) {
  const t = Math.floor(seconds)
  link.href = 'https://www.youtube.com/watch?v=' + id + '&t=' + t + 's'
  link.target = '_blank'
  link.rel = 'noreferrer'
  link.textContent = label + ' · ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + ' ↗'
}

function showFootage(on: boolean, target = position) {
  video.hidden = !on
  diagram.hidden = on
  el('illustration').hidden = on
  el('moments').hidden = el('readout').hidden = !on || !video.readyState
  el('film').setAttribute('aria-pressed', String(on))
  el('path').setAttribute('aria-pressed', String(!on))
  if (on && video.readyState) video.currentTime = (target / duration) * video.duration
  seek(target)
  playback()
}

let anchors: [seconds: number, tick: number][] = []
let release = 0

function attack(choice: Weapon) {
  weapon = choice
  const attack = kits[mobile][weapon]
  el('move').textContent = attack.name
  const ref = references[mobile]
  const index = weapons.indexOf(choice)
  const shot = ref.shots[index]
  el('reference').textContent = ref.name + ' · ' + slots[index]
  el('classic').textContent = 'GunBound · ' + ref.name + ' · ' + slots[index]
  el('original').textContent = shot.title
  el('cost').textContent = shot.cost === '-' ? 'Delay unknown' : shot.cost + ' delay'
  for (const field of ['look', 'hit', 'aim'] as const) el(field).textContent = shot[field]
  diagram.setAttribute('aria-label', shot.hit)
  const gif = el('gif') as HTMLAnchorElement
  gif.hidden = missing.has(ref.key + (index + 1))
  el('missing').hidden = !gif.hidden
  gif.href = 'https://gunboundclassic.net/assets/img/arena/shots/' + ref.key + '-' + (index + 1) + '.gif'
  el('tip').textContent = attack.tip
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(weapons[i] === weapon)))
  // Measure once, then replay the same practice shot against the clip's timestamps.
  prepare()
  setView()
  battle.setAttribute('aria-label', mobile + ' · ' + attack.name + ' on ' + arenas[game.terrain.id].name)
  baseline = game.feet(game.side)
  game.releaseFire()
  const { events, highest } = measureFlight(game)
  vertical = Math.min(0.15, 112 / (baseline - highest))
  duration = events.end + Math.ceil(HZ * 0.92)
  clock.max = String(duration)
  anchors = []
  release = shot.clip.release
  for (const [, seconds, event] of shot.clip.moments) {
    if (!event) continue
    const tick = events[event]
    if (tick !== undefined && tick > (anchors.at(-1)?.[1] ?? -1)) anchors.push([seconds, tick])
  }
  prepare()
  elapsed = 0
  video.pause()
  el('views').hidden = false
  const clip = shot.clip
  sourceLink(source, clip.source, clip.start, clip.channel)
  video.setAttribute('aria-label', ref.name + ' · ' + shot.title + '. ' + shot.look)
  const file = ref.key + '-' + (index === 2 ? 'ss' : index + 1)
  video.src = `./footage/${file}.webm`
  el('moments').replaceChildren()
  for (const [label, time] of clip.moments) {
    const button = document.createElement('button')
    button.textContent = label
    button.title = 'Pause at ' + time.toFixed(2) + ' s'
    button.onclick = () => scrub(Math.round((time / video.duration) * duration), time)
    el('moments').append(button)
  }
  showFootage(true, paused ? Math.round(duration * 0.65) : 0)
}

function playbackTick(target: number) {
  if (video.hidden) return target
  if (!video.readyState) return -1
  let start = Math.round((release / video.duration) * duration),
    tick = 0
  // Keep the rider charged during the clip's lead-in. Tick zero already has a muzzle flash.
  if (target < start) return -1
  for (const [seconds, endTick] of anchors) {
    const end = Math.round((seconds / video.duration) * duration)
    if (target <= end) return Math.round(tick + ((endTick - tick) * (target - start)) / (end - start))
    start = end
    tick = endTick
  }
  return Math.round(tick + ((duration - tick) * (target - start)) / (duration - start))
}

function drawBattle(world: World) {
  world.battle(game, gameTick / HZ, false, false)
  if (view !== 'follow') return
  const volley = game.volley
  // Keep the whole spread centered, then hold on the landing site between delayed strikes.
  const blast = volley?.blasts.at(-1)
  const group = volley?.shots.length ? volley.shots : volley?.fuses.length ? volley.fuses : volley?.mines
  let focus: Point = blast ?? volley?.focus ?? game.muzzle
  if (group?.length && !(blast?.effect === 'pull' && volley?.pull[1 - game.side])) {
    let x = 0,
      y = 0
    for (const point of group) {
      x += point.x
      y += point.y
    }
    focus = { x: x / group.length, y: y / group.length }
  }
  const x = clamp((2 * world.camera.x(focus.x)) / battle.width - 0.5, 0, 1)
  const y = clamp((2 * world.camera.y(focus.y)) / battle.height - 0.5, 0, 1)
  battle.style.transformOrigin = `${100 * x}% ${100 * y}%`
}

function seek(target: number) {
  position = target
  const tick = playbackTick(target)
  if (tick < gameTick && game.volley) prepare()
  if (tick >= 0 && !game.volley) game.releaseFire()
  while (gameTick < tick) {
    advance()
    gameTick++
  }
  clock.value = String(position)
  el('gameTime').textContent = 'Game · ' + (gameTick / HZ).toFixed(2) + ' s'
  if (!demo.hidden) draw()
  else if (world) drawBattle(world)
  const shots = references[mobile].shots
  const progress = position / duration
  if (!diagram.hidden) {
    const i = weapons.indexOf(weapon)
    drawReference(diagram.getContext('2d')!, shots[i], progress, aimFor(i)[2])
  }
  if (!video.hidden && video.readyState) el('readout').textContent = (progress * video.duration).toFixed(2) + ' s'
  if (all.open) panels.forEach(({ context }, i) => drawReference(context, shots[i], progress, aimFor(i)[2]))
}

function advance() {
  for (const s of game.volley!.shots) {
    if (!paths.has(s)) paths.set(s, [])
    if (s.ticks % 3 === 0) paths.get(s)!.push({ x: s.x, y: s.y })
  }
  game.tick()
  world?.camera.follow(game)
}

// Fit the full map and reserve space above the measured apex for the projectile.
const horizontal = 500 / WIDTH
let baseline: number, vertical: number
const x = (u: number) => 20 + u * horizontal
const y = (u: number) => 136 + (u - baseline) * vertical
function circle(cx: number, cy: number, r: number, color: string, hollow = false) {
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  if (hollow) {
    ctx.lineWidth = 2
    ctx.strokeStyle = color
    ctx.stroke()
  } else {
    ctx.fillStyle = color
    ctx.fill()
  }
}
function line(points: Point[], color: string, width: number) {
  ctx.beginPath()
  for (const p of points) ctx.lineTo(x(p.x), y(p.y))
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}

function icon(p: Point, type: Weapon, size: number, angle = 0) {
  const frame = payloadFrame(mobile, type)
  ctx.save()
  ctx.translate(x(p.x), y(p.y))
  ctx.rotate(angle)
  ctx.drawImage(sheets[1 + frame.sheet], frame.x, frame.y, frame.size, frame.size, -size / 2, -size / 2, size, size)
  ctx.restore()
}

function draw() {
  const color = studies[mobile][1]
  const v = game.volley
  const surface = game.terrain
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.clearRect(0, 0, 540, 186)
  for (let i = 10; i < 540; i += 20) for (let j = 8; j < 184; j += 20) circle(i, j, 0.85, '#34516b')
  for (let i = 0; i < 540; i++) {
    const pos = (i - 20) / horizontal
    if (!surface.hasGround(pos)) continue
    const top = y(surface.floor(pos))
    ctx.fillStyle = '#24415a'
    ctx.fillRect(i, top, 1, 186 - top)
    ctx.fillStyle = '#5993a1'
    ctx.fillRect(i, top, 1, 2)
  }
  const shooter = game.active.x,
    target = game.target.x
  const side = 1 - game.side
  const ty = y(game.feet(side) - game.fall[side] - 40 + 1150 * game.dropTime[side] ** 2)
  ctx.save()
  ctx.translate(x(shooter), y(game.feet(game.side)))
  ctx.scale(game.facing, 1)
  sprite(mobile, ctx, -35, -44, 70, 45)
  ctx.restore()
  circle(x(target), ty, 13, '#fc756e', true)
  circle(x(target), ty, 7, '#ffb86c', true)
  circle(x(target), ty, 2, '#fff')
  if (game.target.shield) circle(x(target), ty, 20, '#6adeff', true)
  if (game.target.frost) circle(x(target), ty, 20, '#c0f9ff', true)
  if (!v) return
  const braid = mobile === 'Rune' && weapon === 'signature'
  let j = 0
  for (const path of paths.values()) line(path, j++ % 2 ? (braid ? '#ff479dc0' : '#ffd971ad') : color + 'c0', 1.8)
  for (const s of v.shots) {
    const size = projectileSize(mobile, s) * 0.6
    const angle = Math.atan2(s.vy, s.vx)
    if (s.strike?.kind === 'dive') {
      ctx.save()
      ctx.translate(x(s.x), y(s.y))
      ctx.rotate(angle)
      if (s.vx < 0) ctx.scale(1, -1)
      sprite(mobile, ctx, -size / 2, -size / 2, size, size)
      ctx.restore()
    } else if (braid || (mobile === 'Rill' && s.triggered)) {
      circle(x(s.x), y(s.y), size / 3, braid ? (s.lane > 0 ? '#ff479d' : color) : '#aca6ff')
      circle(x(s.x) - 1, y(s.y) - 1, 1.6, '#fff')
    } else icon(s, projectileWeapon(mobile, s), size, angle)
  }
  for (const f of v.fuses) {
    circle(x(f.x), y(f.y), 9, color, true)
    if ('from' in f) circle(x(f.from.x), y(f.from.y), 5, color)
  }
  for (const m of game.mines) icon(m, 'signature', 25)
  for (const b of v.blasts) {
    const age = (v.ticks - b.tick + (game.phase === 'impact' ? game.ticks : 0)) / HZ
    if (age > 0.62) continue
    ctx.globalAlpha = 1 - age / 0.62
    if (b.from) line([b.from, b], b.weather ? '#40fc82' : color, 4)
    circle(x(b.x), y(b.y), (b.effect === 'pull' ? 1 - age / 0.62 : age / 0.62) * b.radius * 0.46 + 4, color, true)
    circle(x(b.x), y(b.y), Math.max(0, 13 - 21 * age), '#fff9d2')
    ctx.globalAlpha = 1
  }
}

function playback() {
  el('pause').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
  if (paused || video.hidden || !battleLoading.hidden) video.pause()
  else if (video.readyState) {
    video.playbackRate = speed
    void video.play().catch(error => {
      if (error.name === 'NotAllowedError') {
        paused = true
        playback()
      }
    })
  }
}
function scrub(target: number, time = (target / duration) * video.duration) {
  paused = true
  playback()
  seek(target)
  if (!video.hidden && video.readyState) {
    video.currentTime = time
    el('readout').textContent = time.toFixed(2) + ' s'
  }
}
function frame(now: number) {
  const playing = !paused && battleLoading.hidden
  if (playing && !video.hidden) {
    // Let the decoder run normally. Only seek the recording on explicit user input.
    if (video.readyState) {
      const tick = Math.round((video.currentTime / video.duration) * duration)
      if (tick !== position) seek(tick)
    }
  } else if (playing) {
    elapsed += (Math.min(64, now - last) * HZ * speed) / 1000
    const ticks = Math.floor(elapsed)
    elapsed -= ticks
    if (ticks) seek((position + ticks) % (duration + 1))
  }
  last = now
  requestAnimationFrame(frame)
}

void Promise.all(sheets.map(img => img.decode())).then(() => {
  el('count').textContent = String(mobiles.length)
  mobiles.forEach(name => {
    const b = document.createElement('button')
    b.className = 'tile'
    b.style.setProperty('--hue', studies[name][1])
    b.innerHTML =
      '<span class=portrait><canvas width=420 height=276></canvas></span>' +
      name +
      '<span class="alias">' +
      references[name].name +
      '</span>'
    b.onclick = () => select(name)
    cards.set(name, b)
    el('grid').append(b)
    sprite(name, b.querySelector('canvas')!.getContext('2d')!, 0, 0, 420, 276)
  })
  buttons.forEach((b, i) => {
    b.onclick = () => attack(weapons[i])
  })
  el('replay').onclick = () => {
    scrub(0)
    paused = false
    playback()
  }
  el('pause').onclick = () => {
    paused = !paused
    playback()
  }
  clock.oninput = () => scrub(clock.valueAsNumber)
  el('film').onclick = () => showFootage(true)
  el('path').onclick = () => showFootage(false)
  for (const id of views) {
    el(id).onclick = () => {
      view = id
      setView()
      seek(position)
      playback()
    }
  }
  video.onloadedmetadata = () => {
    if (!video.hidden) showFootage(true)
  }
  video.onerror = () => {
    el('views').hidden = true
    showFootage(false)
  }
  all.ontoggle = () => seek(position)
  el('speed').onclick = () => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1
    el('speed').textContent = speed + '×'
    video.playbackRate = speed
  }
  const query = el('query') as HTMLInputElement
  function filter() {
    const q = query.value.trim().toLowerCase()
    const found = mobiles.filter(n => {
      const ref = references[n]
      const text = [
        n,
        studies[n][0],
        ref.name,
        ref.key,
        ref.kind,
        ...weapons.map(w => kits[n][w].name),
        ...ref.shots.flatMap(s => [s.title, s.look, s.hit, s.aim]),
      ]
      const match = text.join(' ').toLowerCase().includes(q)
      cards.get(n)!.hidden = !match
      return match
    })
    el('count').textContent = String(found.length)
    el('empty').hidden = found.length > 0
    if (found.length && !found.includes(mobile)) select(found[0])
    else if (found.length) centerTile()
  }
  query.oninput = filter
  select(mobile)
  void loadBattle()
  window.addEventListener('resize', centerTile)
  requestAnimationFrame(frame)
})
