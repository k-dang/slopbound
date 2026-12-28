import '@fontsource/lilita-one/latin-400.css'
import { Match, HZ, type Point, type Shot } from '../src/game/match'
import { arenas } from '../src/game/terrain'
import { kits, mobiles, mobileStats, pilot, type Mobile, type Weapon } from '../src/game/riders'
import { fleet, frameCuts, payloadFrame } from '../src/view/fleet'
import vanguardURL from '../src/assets/Vanguard.png'
import ordnanceURL from '../src/assets/Ordnance.png'
import arcanaURL from '../src/assets/Arcana.png'

type Aim = [angle: number, power: number]
type Study = [role: string, hue: string, power: number, terrain: number, basic: Aim, signature: Aim, superShot: Aim]

// Each example is a real launch. Pick shots that show the trick, even when that
// means leaving a mine on the ground instead of scoring a direct hit.
const arc: Aim = [54, 68]
const studies: Record<Mobile, Study> = {
  Bastion: ['Twin-stage artillery', '#ffb269', 4, 5, arc, arc, arc],
  Tinker: ['Mine layer', '#ffcd57', 4, 4, [52, 66], [54, 64], [56, 57]],
  Ruckus: ['Rocket buggy', '#ff9185', 4, 4, [46, 66], [40, 70], [48, 66]],
  Quarry: ['Burrowing pangolin', '#faac7a', 5, 4, [54, 71], [50, 56], [54, 71]],
  Beacon: ['Airborne spotter', '#caa2ff', 4, 2, arc, [56, 69], arc],
  Squall: ['Storm lion', '#ffd469', 4, 3, arc, arc, [48, 68]],
  Rune: ['Shield hunter', '#6cecff', 4, 3, arc, [50, 66], arc],
  Flux: ['Magnetic tug', '#70e7d2', 3, 2, arc, [40, 64], arc],
  Helio: ['Solar battery', '#ffb653', 4, 3, [48, 68], [52, 71], arc],
  Sirocco: ['Wind rider', '#ffa768', 5, 2, [50, 76], [50, 76], [50, 76]],
  Pip: ['Seed juggler', '#aedf69', 4, 4, [54, 71], [48, 69], [48, 71]],
  Rill: ['Twin jet orca', '#69d9ff', 4, 3, arc, [48, 67], [32, 71]],
  Tumbler: ['Rolling trapper', '#e1a2ff', 4, 3, arc, [56, 67], [48, 60]],
  Floe: ['Frost breaker', '#a1edff', 3, 3, [50, 66], [54, 70], [54, 70]],
  Flare: ['Fire caller', '#ff9166', 5, 3, arc, [48, 64], arc],
  Sabre: ['Blade summoner', '#ffe086', 5, 2, [48, 68], [48, 68], [46, 66]],
}

const el = (id: string) => document.getElementById(id)!
const notes = el('notes') as HTMLTextAreaElement
const demo = el('demo') as HTMLCanvasElement
const ctx = demo.getContext('2d')!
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

const key = 'slopbound.guide.v1'
const cards = new Map<Mobile, HTMLButtonElement>()
const feedback: Partial<Record<Mobile, { star?: boolean; note?: string }>> = getFeedback()
function getFeedback() {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {
    return {}
  }
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(feedback))
    el('save').textContent = 'Saved in this browser'
  } catch {
    el('save').textContent = 'Storage unavailable. Export before closing.'
  }
}
function favorite() {
  const yes = !!feedback[mobile]?.star
  el('fav').textContent = yes ? '★ Favorite' : '☆ Favorite'
  el('fav').setAttribute('aria-pressed', String(yes))
  cards.get(mobile)!.querySelector('i')!.textContent = yes ? '★' : ''
}
el('fav').onclick = () => {
  const f = (feedback[mobile] ??= {})
  f.star = !f.star
  favorite()
  save()
}
notes.oninput = () => {
  ;(feedback[mobile] ??= {}).note = notes.value
  save()
}
el('export').onclick = () => {
  const a = document.createElement('a')
  a.download = 'Slopbound-feedback.md'
  const text = mobiles.map(n => '## ' + n + (feedback[n]?.star ? ' ★' : '') + '\n' + (feedback[n]?.note || ''))
  a.href = URL.createObjectURL(
    new Blob(['# Slopbound · Mobile review\n\n' + text.join('\n\n')], { type: 'text/markdown' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

let mobile: Mobile = 'Bastion'
const weapons: Weapon[] = ['bolt', 'signature', 'super']
let weapon: Weapon = 'signature'
const buttons = document.querySelectorAll<HTMLButtonElement>('nav button')
const paths = new Map<Shot, Point[]>()
let game: Match,
  last = 0,
  elapsed = 0
let paused = matchMedia('(prefers-reduced-motion: reduce)').matches

function select(name: Mobile) {
  mobile = name
  const [role, hue, power, terrain] = studies[name]
  const { difficulty, armor, speed } = kits[name]
  const i = mobiles.indexOf(name)
  const tile = cards.get(name)!
  const grid = el('grid')
  if (innerWidth <= 690) grid.scrollLeft = tile.offsetLeft - grid.offsetLeft - (grid.clientWidth - tile.offsetWidth) / 2
  cards.forEach((b, n) => b.setAttribute('aria-pressed', String(n === name)))
  document.querySelector('section')!.style.setProperty('--hue', hue)
  el('status').textContent = '#' + String(i + 1).padStart(2, '0') + '  /  ' + mobiles.length
  el('name').textContent = name
  el('role').textContent = role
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
  el('label').textContent = 'Notes on ' + name
  notes.value = feedback[name]?.note || ''
  el('save').textContent = ''
  favorite()
  attack(weapon)
}

function launch() {
  paths.clear()
  const [angle, power] = studies[mobile].slice(4)[weapons.indexOf(weapon)] as Aim
  game = new Match('practice', 42, { ...pilot, mobile })
  game.wind = mobile === 'Sirocco' ? -3 : 0
  game.aim(angle)
  game.select(weapon)
  game.pressFire()
  game.power = power / 100
  game.releaseFire()
  elapsed = 0
  const wind = game.wind ? 'Wind 3 left' : 'Calm'
  el('conditions').textContent = angle + '°  ·  ' + power + '%  ·  ' + wind
  const practice = el('practice') as HTMLAnchorElement
  practice.href =
    '../dist/index.html#' +
    new URLSearchParams({
      practice: mobile,
      weapon,
      angle: String(angle),
      wind: String(game.wind),
    })
}

function attack(choice: Weapon) {
  weapon = choice
  const attack = kits[mobile][weapon]
  el('move').textContent = attack.name + ' · ' + attack.delay + ' delay'
  el('tip').textContent = attack.tip
  el('practice').textContent = 'Try ' + attack.name + ' in Practice ↗'
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(weapons[i] === weapon)))
  launch()
  if (paused) for (let i = 0; i < 165; i++) advance()
  draw()
}

function advance() {
  if (game.phase === 'impact' && game.ticks >= HZ * 0.92) {
    launch()
    return
  }
  for (const s of game.volley!.shots) {
    if (!paths.has(s)) paths.set(s, [])
    if (s.ticks % 3 === 0) paths.get(s)!.push({ x: s.x, y: s.y })
  }
  game.tick()
}

const [west, east] = arenas.bay.spawn
const horizontal = 380 / (east - west)
const x = (u: number) => 50 + (u - west) * horizontal
const y = (u: number) => 136 + (u - arenas.bay.surface[west / 2]) * 0.15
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
  const v = game.volley!
  const surface = game.terrain
  ctx.setTransform(2, 0, 0, 2, 0, 0)
  ctx.clearRect(0, 0, 540, 186)
  for (let i = 10; i < 540; i += 20) for (let j = 8; j < 184; j += 20) circle(i, j, 0.85, '#34516b')
  for (let i = 0; i < 540; i++) {
    const pos = (i - 50) / horizontal + west
    if (!surface.hasGround(pos)) continue
    const top = y(surface.floor(pos))
    ctx.fillStyle = '#24415a'
    ctx.fillRect(i, top, 1, 186 - top)
    ctx.fillStyle = '#5993a1'
    ctx.fillRect(i, top, 1, 2)
  }
  const shooter = game.active.x,
    target = game.target.x
  const ty = y(surface.floor(target) - 40 + 1150 * game.dropTime[1] ** 2)
  sprite(mobile, ctx, x(shooter) - 35, y(surface.floor(shooter)) - 44, 70, 45)
  circle(x(target), ty, 13, '#fc756e', true)
  circle(x(target), ty, 7, '#ffb86c', true)
  circle(x(target), ty, 2, '#fff')
  if (game.target.shield) circle(x(target), ty, 20, '#6adeff', true)
  if (game.target.frost) circle(x(target), ty, 20, '#c0f9ff', true)
  let j = 0
  for (const path of paths.values()) line(path, j++ % 2 ? '#ffd971ad' : color + 'c0', 1.8)
  for (const s of v.shots) {
    const armed = s.triggered || weapon !== 'super'
    const type =
      s.strike?.kind === 'blade'
        ? 'signature'
        : s.strike?.kind === 'dive' || (mobile === 'Rill' && s.triggered)
          ? 'bolt'
          : !armed && (mobile === 'Sirocco' || mobile === 'Bastion')
            ? 'bolt'
            : weapon
    icon(s, type, v.shots.length > 3 ? 19 : 28, Math.atan2(s.vy, s.vx))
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
    if (b.from) line([b.from, b], color, 4)
    circle(x(b.x), y(b.y), (b.effect === 'pull' ? 1 - age / 0.62 : age / 0.62) * b.radius * 0.46 + 4, color, true)
    circle(x(b.x), y(b.y), Math.max(0, 13 - 21 * age), '#fff9d2')
    ctx.globalAlpha = 1
  }
}

function label() {
  el('pause').textContent = paused ? '▶ Play' : 'Ⅱ Pause'
}
function frame(now: number) {
  if (!paused) {
    elapsed += (Math.min(64, now - last) * HZ) / 1000
    while (elapsed >= 1) {
      elapsed--
      advance()
    }
    draw()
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
      '<i aria-hidden=true>' +
      (feedback[name]?.star ? '★' : '') +
      '</i>'
    b.onclick = () => select(name)
    cards.set(name, b)
    el('grid').append(b)
    sprite(name, b.querySelector('canvas')!.getContext('2d')!, 0, 0, 420, 276)
  })
  buttons.forEach((b, i) => {
    b.onclick = () => attack(weapons[i])
  })
  el('replay').onclick = () => {
    launch()
    paused = false
    label()
  }
  el('pause').onclick = () => {
    paused = !paused
    label()
  }
  label()
  select(mobile)
  requestAnimationFrame(frame)
})
