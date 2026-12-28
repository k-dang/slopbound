import type { Match, Weapon } from '../game/match'
import { canBufferAim } from '../input'
import type { Duel } from '../online/duel'
import { kits, type Mobile, type Outfit } from '../game/riders'
import { clamp } from '../game/terrain'
import { paintPortrait, paintTile, type Art } from '../view/atlas'
import { FULL_MAP, RIDER_SIZE, VIEW_WIDTH, type Camera } from '../view/camera'
import { riderGround } from '../view/world'
import { riderOpacity } from '../view/rider'
import { items, replacesShot } from '../game/items'
import { ItemBar } from './items'
import { paintForecast } from './weather'
import { byId, text } from './dom'

const percent = (amount: number) => Math.round(amount * 100) + '%'
const teleportResult = (game: Match) => (game.volley?.landing ? 'Teleported!' : 'No landing · Stayed put')

function riderLabel(game: Match, side: number, duel?: Duel) {
  if (duel) return side === duel.you ? 'You' : 'Rival'
  if (game.mode === 'local') return 'P' + (side + 1)
  if (side === 0) return 'You'
  return game.mode === 'practice' ? 'Target' : 'CPU'
}

function marker(side: string) {
  const team = document.querySelector('.team.' + side)!
  const shell = document.createElement('div')
  shell.className = 'marker ' + side
  shell.innerHTML =
    '<em><strong></strong></em><div><span></span><b></b><small></small></div><i><u></u><s></s></i><output hidden></output>'
  if (side === 'rival') {
    const cheer = document.createElement('aside')
    cheer.textContent = 'Nice shot!'
    cheer.id = 'cheer'
    shell.append(cheer)
  }
  byId('markers').appendChild(shell)
  return {
    player: team.querySelector('span')!,
    score: team.querySelector('b')!,
    max: team.querySelector('small')!,
    launchTick: 0,
    shell,
    tag: shell.querySelector('strong')!,
    status: shell.querySelector('small')!,
    hp: shell.querySelector('b')!,
    name: shell.querySelector('span')!,
    bar: shell.querySelector('u')!,
    shield: shell.querySelector('s')!,
    damage: shell.querySelector('output')!,
  }
}

export class BattleUI {
  private duel?: Duel
  private readonly items = new ItemBar()
  private readonly touch = matchMedia('(pointer: coarse)')
  private readonly markers = [marker('pilot'), marker('rival')]
  private readonly buttons = document.querySelectorAll<HTMLButtonElement>('[data-weapon]')
  private readonly steering = document.querySelectorAll<HTMLElement>(
    '#change-rider, #turn, #forecast, [data-hold]:not(#fire)',
  )
  private turn = -1
  private aimTime = 0
  private notice = ''
  private duration = 0

  private readonly art: Art
  private displayed?: Mobile
  private readonly orderTitle = byId('riders').querySelector<HTMLSpanElement>('header span')!
  private readonly shiftHeading = byId('riders').querySelector('small')!
  private readonly shifts = Array.from(document.querySelectorAll<HTMLElement>('#riders .shift'), row => ({
    row,
    canvas: row.querySelector('canvas')!,
    name: row.querySelector('span')!,
    wait: row.querySelector('b')!,
  }))
  private readonly looks: Outfit[] = []

  constructor(art: Art) {
    this.art = art
  }

  reset() {
    this.turn = -1
    this.duration = 0
  }

  notify(message: string, seconds = 1.7) {
    this.notice = message
    this.duration = seconds
  }

  private status(game: Match) {
    if (this.duel?.connection) return this.duel.connection
    if (game.dropTime.some(Boolean)) return game.dropTime.every(Boolean) ? 'Double ring out!' : 'Ring out!'
    if (game.ready && this.duration > 0) return this.notice
    if (game.phase === 'aim' && game.healed && this.aimTime < 1.8) return 'Moon · +' + game.healed + ' HP'
    if (game.item && !(game.phase === 'impact' && game.volley?.ambush)) {
      const name = (game.cpu ? 'CPU · ' : '') + items[game.item].name
      if (game.item === 'swap') return game.phase === 'impact' ? 'Places swapped!' : name + ' · Replaces shot'
      if (game.item === 'teleport') {
        if (game.phase === 'impact') return teleportResult(game)
        return name + (game.phase === 'flight' ? ' · In flight' : ' · Aim for open ground')
      }
      if (game.item === 'combo' || game.item === 'double') {
        const shot = kits[game.active.loadout.mobile][game.weapon].name
        return name + ' · ' + shot + (game.phase === 'flight' ? (game.secondShot ? '  2/2' : '  1/2') : '')
      }
      if (game.phase !== 'impact') {
        if (game.itemHP) return name + ' · ' + (game.itemHP > 0 ? '+' : '') + game.itemHP + ' HP'
        return name + ' · ' + (game.phase === 'flight' ? 'Active' : 'Armed')
      }
    }
    if (game.phase === 'impact') {
      if (game.volley?.ambush) return 'Mine triggered!'
      if (game.missed)
        return game.volley?.mobile === 'Beacon' && game.volley.burst ? 'No rider tagged' : 'Out of bounds'
      if (game.volley?.planted && !game.damage.some(Boolean)) return 'Walkers deployed'
      if (game.volley?.mobile === 'Floe' && game.active.weapon !== 'bolt' && game.damage[1 - game.side])
        return 'Frost ×' + game.target.frost + '  ·  +' + game.target.frost * 12 + '% physical damage'
      if (!game.damage.some(Boolean)) return 'Terrain hit'
      if (game.damage[game.side]) return 'Caught in the blast!'
      if (game.active.weapon !== 'bolt') {
        const count = game.volley!.blasts.length
        const name = kits[game.active.loadout.mobile][game.active.weapon].name
        return count > 1 ? name + ' · ' + count + ' bursts' : name + '!'
      }
      return game.active.angle >= 66 ? 'High arc hit!' : 'On target!'
    }
    if (game.cpu) return game.phase === 'flight' ? '' : 'CPU aiming…'
    if (game.phase === 'flight' && game.volley?.fuses.length)
      return kits[game.active.loadout.mobile][game.active.weapon].name
    if (!game.ready) return ''
    if (game.mode === 'practice') {
      if (game.volley?.item === 'swap') return 'Places swapped!'
      if (game.volley?.item === 'teleport') return teleportResult(game)
      if (!game.active.last)
        return game.terrain.arch ? 'Tap the arch or deck to move your target' : 'Tap the ground to move your target'
      const result = game.missed
        ? 'Miss'
        : game.damage[1]
          ? game.damage[1] + ' damage'
          : game.volley?.planted
            ? 'Walkers deployed'
            : Math.abs(game.offset) + (game.offset < 0 ? ' short' : ' long')
      return 'Last shot  ·  ' + game.active.last.angle + '°  ·  ' + percent(game.active.last.power) + '  ·  ' + result
    }
    if (this.duel) return this.duel.mine ? 'Your turn' : this.duel.names[game.side] + ' is aiming…'
    if (game.mode === 'local') return game.side ? 'Player 2’s turn' : 'Player 1’s turn'
    return ''
  }

  private health(game: Match, camera: Camera) {
    const gap = game.gap * camera.zoom
    this.markers.forEach((marker, i) => {
      const { shell, name, hp, tag, bar, shield, damage, status, player, score } = marker
      const unit = game.units[i]
      const x = camera.x(unit.x)
      const y = camera.y(riderGround(game, i)) - (RIDER_SIZE - 10) * camera.zoom - 4
      shell.toggleAttribute('hidden', y > camera.height - 98 || x < -60 || x > VIEW_WIDTH + 60)
      shell.style.opacity = String(riderOpacity(game, i))
      const narrow = camera.height > 1450 && gap < 265 && i === 1
      const inset = camera.markerInset
      shell.style.left = (clamp(x, inset, VIEW_WIDTH - inset) / VIEW_WIDTH) * 100 + '%'
      shell.style.top = (y / camera.height) * 100 - (narrow ? 6 : 0) + '%'
      const { maxHp } = kits[unit.loadout.mobile]
      shell.classList.toggle('full', unit.hp === maxHp)
      shell.classList.toggle('active', i === game.side && game.phase !== 'finished')
      text(name, unit.loadout.mobile)
      text(hp, String(unit.hp))
      text(status, unit.frost ? ' ❄' + unit.frost : '')
      const label = riderLabel(game, i, this.duel)
      text(tag, this.duel?.names[i] ?? label)
      const shine = String(unit.loadout.nameplate ?? 0)
      if (tag.dataset.shine !== shine) tag.dataset.shine = shine
      text(player, label)
      text(score, String(unit.hp))
      text(marker.max, '/' + maxHp)
      bar.style.width = percent(unit.hp / maxHp)
      // The shield follows the remaining health, or covers its end when the bar has no room left.
      shield.style.left = percent(Math.min(unit.hp, maxHp - unit.shield) / maxHp)
      shield.style.width = percent(unit.shield / maxHp)
      bar.classList.toggle('low', unit.hp <= maxHp * 0.25)
      const hit = game.volley?.lastHit[i]
      if (hit && game.hitAge(i) < 0.86) {
        // Count each launch separately, even if the first shot's fuses are still going off.
        if (!damage.hidden && marker.launchTick !== hit.launchTick) {
          for (const animation of damage.getAnimations()) animation.currentTime = 0
        }
        marker.launchTick = hit.launchTick
        const trick = i === game.side ? undefined : game.volley?.trick
        if (trick) damage.dataset.trick = trick
        else delete damage.dataset.trick
        text(damage, '−' + (game.damage[i] - hit.otherDamage))
        damage.removeAttribute('hidden')
      } else damage.toggleAttribute('hidden', true)
    })
    const praise =
      game.mode === 'solo' &&
      !game.cpu &&
      !game.volley?.trick &&
      game.phase === 'impact' &&
      game.damage[1] >= 25 &&
      game.target.hp > 0 &&
      gap > 355
    byId('cheer').toggleAttribute('hidden', !praise)
    const label = byId('degrees')
    const dial = camera.dial(game)
    label.toggleAttribute(
      'hidden',
      this.duel?.mine === false ||
        game.item === 'swap' ||
        !(game.phase === 'aim' || game.phase === 'charge') ||
        gap < 192 ||
        dial.radius < 40,
    )
    if (!label.hidden) {
      label.style.left = ((dial.x + dial.facing * dial.radius * 0.7) / VIEW_WIDTH) * 100 + '%'
      label.style.top = (dial.y / camera.height) * 100 + '%'
      text(label, Math.round(game.active.angle) + '°')
    }
  }

  private shiftList(game: Match) {
    const practice = game.mode === 'practice'
    const waiting = this.duel?.mine === false && game.phase === 'aim'
    const extra = !waiting && game.side === game.nextSide
    const initiative = byId('initiative')
    initiative.classList.toggle('extra', !practice && extra)
    if (practice) {
      text(initiative, 'Shots ' + game.turn)
    } else if (game.phase === 'finished') {
      text(initiative, 'Match over')
    } else if (waiting) {
      text(initiative, 'Opponent’s turn')
    } else {
      const next = riderLabel(game, game.nextSide, this.duel)
      text(initiative, 'Delay ' + game.delay + ' · ' + next + (extra ? ' again' : ' next'))
    }
    text(this.orderTitle, practice ? 'Mobiles' : 'Turn order')
    text(this.shiftHeading, practice ? 'Rider' : 'Delay')
    this.shifts.forEach(({ row, canvas, name, wait }, index) => {
      const unit = index ? game.target : game.active
      text(wait, practice ? riderLabel(game, index) : String(unit.readyAt - game.active.readyAt))
      const look = unit.loadout
      if (this.looks[index] === look) return
      this.looks[index] = look
      row.classList.toggle('rival', unit === game.units[1])
      paintPortrait(canvas, look, this.art, 'face')
      text(name, look.mobile)
      row.title = look.mobile + (index || game.cpu || this.duel ? '' : ' · Avatar Shop (C)')
    })
  }

  draw(game: Match, camera: Camera, delta: number, duel?: Duel) {
    this.duel = duel
    const enabled = game.ready && (!duel || duel.canAct)
    const landing = canBufferAim(game) && (!duel || duel.canAct)
    if (game.turn !== this.turn || byId('forecast').dataset.sky !== game.weather.kind) {
      paintForecast(game)
      if (game.turn !== this.turn) this.aimTime = 0
      this.turn = game.turn
    }
    this.duration -= delta
    this.health(game, camera)
    this.items.draw(game, enabled, duel?.you ?? game.side)
    const p = duel ? game.units[duel.you] : game.active
    const charging = game.phase === 'charge'
    const mobile = p.loadout.mobile
    const message = this.status(game)
    text(byId('feedback-text'), message)
    byId('feedback').toggleAttribute('hidden', !message)
    text(byId('round'), game.mode === 'practice' ? 'Practice' : game.sudden ? 'Sudden ×2' : 'Round ' + game.round)
    if (game.phase === 'aim' || charging) this.aimTime += delta
    const seconds = duel ? duel.seconds : Math.floor(this.aimTime)
    const timer = byId('time')
    text(timer, String(seconds).padStart(2, '0'))
    timer.classList.toggle('urgent', !!duel && duel.mine && (enabled || charging) && seconds <= 5)
    this.shiftList(game)
    const weather = byId('weather')
    const wind = game.wind
    if (weather.dataset.wind !== String(wind)) {
      weather.dataset.wind = String(wind)
      weather.dataset.direction = wind < 0 ? 'left' : wind > 0 ? 'right' : 'calm'
      weather.setAttribute('aria-label', wind ? 'Wind ' + Math.abs(wind) + ' ' + weather.dataset.direction : 'Calm')
      text(byId('wind'), String(Math.abs(wind)))
    }
    text(byId('zoom'), percent(camera.zoom / FULL_MAP))
    const turn = byId('turn')
    const direction = game.facing === 1 ? 'left' : 'right'
    if (turn.dataset.direction !== direction) {
      turn.dataset.direction = direction
      turn.title = 'Turn ' + direction + ' (F)'
      turn.setAttribute('aria-label', 'Turn ' + direction)
    }
    this.steering.forEach(button => {
      const aim = button.dataset.hold === 'up' || button.dataset.hold === 'down'
      const available = button.id === 'forecast' ? game.ready : enabled || (aim && landing)
      button.toggleAttribute('disabled', !available || (!!duel && button.id === 'change-rider'))
    })
    const superReady = duel ? p.energy === 2 : game.superReady
    this.buttons.forEach(button => {
      const weapon = button.dataset.weapon as Weapon
      const locked = weapon === 'super' && !superReady
      button.toggleAttribute('disabled', !enabled || locked)
      const selected = String(
        duel && !duel.mine ? p.weapon === weapon : !replacesShot(game.item) && game.weapon === weapon,
      )
      if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected)
      const attack = kits[mobile][weapon]
      const range = game.elevation(weapon, p === game.active && game.item === 'combo', duel?.you).join('°–') + '°'
      const tip = locked
        ? attack.name + ' · Fire ' + (2 - p.energy) + ' more to charge'
        : attack.name + ' · ' + range + ' · ' + attack.delay + ' delay · ' + attack.tip
      if (button.title !== tip) {
        button.title = tip
        button.setAttribute('aria-label', attack.name + (locked ? ' (' + p.energy + '/2)' : ''))
      }
    })
    if (mobile !== this.displayed) {
      this.displayed = mobile
      this.buttons.forEach(button => {
        const weapon = button.dataset.weapon as Weapon
        const tile = button.querySelector('canvas')!
        paintTile(tile, this.art.payloads[mobile][weapon])
      })
      text(byId('basic'), kits[mobile].bolt.name)
      text(byId('signature'), kits[mobile].signature.name)
      text(byId('super-name'), kits[mobile].super.name)
    }
    text(byId('energy'), superReady ? '' : p.energy + '/2')
    const practice = game.mode === 'practice'
    text(byId('fuel-label'), practice ? 'Move' : 'Fuel')
    text(byId('fuel-value'), practice ? 'Unlimited' : Math.ceil(game.fuel - 1e-6) + ' / ' + game.maxFuel)
    text(byId('angle'), Math.round(p.angle) + '°')
    const power = duel && !duel.mine ? 0 : game.power
    text(byId('power-label'), game.item === 'swap' && p === game.active ? 'Swap' : 'Power')
    text(byId('power-value'), percent(power))
    const previous = p.last && (charging || game.ready) ? p.last : undefined
    text(byId('previous'), previous ? previous.angle + '°' : '—')
    const last = byId('last-mark')
    last.hidden = !previous
    if (previous) {
      last.style.setProperty('--last', previous.power * 100 + '%')
      text(last, percent(previous.power))
    }
    byId('power').style.width = power * 100 + '%'
    byId('fuel').style.width = (game.fuel / game.maxFuel) * 100 + '%'
    byId('fuel').classList.toggle('low', game.fuel < game.maxFuel * 0.2)
    const fire = byId('fire') as HTMLButtonElement
    fire.toggleAttribute('disabled', game.cpu || (!charging && !enabled))
    if (duel && !enabled && game.phase === 'aim') {
      text(byId('fire-label'), duel.mine ? 'Syncing…' : 'Waiting…')
      text(byId('fire-hint'), '')
      return
    }
    const total = game.damage[0] + game.damage[1]
    if (game.dropTime.some(Boolean)) {
      text(byId('fire-label'), 'KO')
      text(byId('fire-hint'), 'Ring out')
      return
    }
    const impact = game.phase === 'impact'
    if (this.touch.matches && !fire.disabled) {
      text(byId('fire-label'), charging ? 'Release' : game.item === 'swap' ? 'Swap' : 'Hold to fire')
      text(byId('fire-hint'), '')
      return
    }
    if (game.item === 'swap' && !(impact && game.volley?.ambush)) {
      text(byId('fire-label'), charging ? 'Release' : game.ready ? 'Swap' : 'Warp')
      text(byId('fire-hint'), game.ready ? 'Tap Space' : 'Swap Gate')
      return
    }
    if (impact && game.volley?.planted && !total) {
      text(byId('fire-label'), 'Set')
      text(byId('fire-hint'), 'Mines')
      return
    }
    if (impact && game.volley?.item === 'teleport') {
      text(byId('fire-label'), game.volley.landing ? 'Warp' : 'Miss')
      text(byId('fire-hint'), 'Teleport')
      return
    }
    text(
      byId('fire-label'),
      impact ? (total ? String(total) : 'Miss') : fire.disabled ? 'Wait' : charging ? 'Release' : 'Fire',
    )
    text(
      byId('fire-hint'),
      impact
        ? total
          ? 'Damage'
          : game.missed
            ? 'Out of bounds'
            : 'Terrain'
        : game.cpu
          ? 'CPU'
          : fire.disabled
            ? 'In flight'
            : charging
              ? 'Space'
              : 'Hold Space',
    )
  }
}
