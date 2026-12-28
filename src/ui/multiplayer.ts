import { decodeRider } from '../game/riders'
import { arenaIds, arenas } from '../game/terrain'
import { RoomClient } from '../online/client'
import { Duel } from '../online/duel'
import {
  alphabet,
  CODE_LENGTH,
  type Listing,
  type Loadout,
  type MapChoice,
  type RoomView,
  type Settings,
  type Update,
} from '../online/protocol'
import type { Sound } from '../sound'
import { paintArena } from '../view/island'
import type { World } from '../view/world'
import { byId, read, save, text } from './dom'
import { itemIcon } from './itemIcons'
import { chooseMap, close, content, panel } from './panels'

declare const ONLINE: boolean
const enabled = typeof ONLINE !== 'undefined' && ONLINE
const mapName = (map: MapChoice) => (map === 'random' ? 'Random map' : arenas[map].name)
const nickname = byId('nickname') as HTMLInputElement
const code = byId('room-code') as HTMLInputElement
const showAll = byId('show-all') as HTMLInputElement
const status = byId('online-status')
const screen = byId('online')
const browser = byId('browser')
const lobby = byId('lobby')
const ready = byId('ready') as HTMLButtonElement
const mapButton = byId('lobby-map') as HTMLButtonElement

export class Multiplayer {
  readonly platforms = Array.from(document.querySelectorAll<HTMLElement>('.platform'))
  readonly client: RoomClient
  private readonly world: World
  private readonly loadout: () => Loadout
  private readonly change: (duel?: Duel, notice?: string) => void
  private readonly sound: Sound
  private directory?: Listing[]
  private readonly thumbnails = new Map<MapChoice, HTMLCanvasElement>()
  private refresh?: number
  private pending?: { update: Update; received: number; timer: number }
  private outfits: ReturnType<typeof decodeRider>[] = []
  private room?: RoomView
  private you = 0
  private joining = false
  duel?: Duel

  constructor(world: World, sound: Sound, loadout: () => Loadout, change: Multiplayer['change']) {
    this.world = world
    this.sound = sound
    this.change = change
    this.loadout = loadout
    this.client = new RoomClient(
      message => {
        if (message.type === 'move') {
          this.finishReplay()
          this.duel?.move(message)
        } else this.receive(message)
      },
      (message, lost) => {
        if (lost) this.browse()
        if (this.duel) {
          clearTimeout(this.pending?.timer)
          this.pending = undefined
          this.duel.disconnected = true
        }
        this.busy(!lost)
        text(status, message)
      },
    )
    byId('multiplayer').hidden = !enabled
    byId('multiplayer').onclick = () => this.browse()
    byId('back-home').onclick = () => this.home()
    byId('leave-room').onclick = () => {
      this.client.leave()
      this.browse()
    }
    byId('create-room').onclick = () => this.create()
    byId('refresh').onclick = () => void this.list()
    byId('quick-join').onclick = async () => {
      await this.list()
      if (!this.visible || browser.hidden || this.joining || !this.directory) return
      const open = this.directory.find(r => r.status === 'open')
      if (open) this.connect(open.code)
      else text(status, 'No open rooms. Create one to start a duel.')
    }
    byId('join-room').onsubmit = event => {
      event.preventDefault()
      this.connect(code.value.trim().toUpperCase())
    }
    showAll.onchange = () => this.renderDirectory()
    byId('invite').onclick = async () => {
      try {
        await navigator.clipboard.writeText(location.href)
        text(status, 'Invite link copied')
      } catch {
        text(status, 'Share room code ' + this.room?.code)
      }
    }
    mapButton.onclick = () => {
      if (!this.room || this.you !== 0) return
      const setMap = (map: MapChoice) => this.client.send({ type: 'map', map })
      chooseMap(world.art, this.room.map, setMap, () => setMap('random'))
    }
    ready.onclick = () => {
      if (!this.room) return
      if (this.you === 0) this.client.send({ type: 'start' })
      else this.client.send({ type: 'ready', ready: !this.room.ready, map: this.room.map })
    }
    nickname.value = read('slopbound.name') ?? ''
  }

  get visible() {
    return !screen.hidden
  }
  get inLobby() {
    return this.visible && !lobby.hidden
  }
  get arena() {
    const map = this.room?.map
    return !map || map === 'random' ? 'bay' : map
  }
  get editable() {
    return this.inLobby && this.client.connected && !(this.you === 1 && this.room?.ready)
  }

  openInvite(invite: string) {
    if (!enabled) return
    this.browse()
    code.value = invite.toUpperCase()
    if (this.client.restore(code.value)) return
    if (nickname.value.trim()) this.connect(code.value)
    else {
      text(status, 'Enter your name, then join the room.')
      nickname.focus()
    }
  }

  home() {
    this.client.leave()
    clearInterval(this.refresh)
    screen.hidden = true
    this.change()
  }

  private browse() {
    clearTimeout(this.pending?.timer)
    this.pending = undefined
    this.duel = undefined
    this.room = undefined
    this.outfits = []
    screen.hidden = browser.hidden = false
    lobby.hidden = true
    panel.close()
    this.busy(false)
    text(status, '')
    code.value = ''
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    this.change()
    clearInterval(this.refresh)
    void this.list()
    this.refresh = window.setInterval(() => {
      if (!document.hidden) void this.list()
    }, 5000)
  }

  private busy(busy: boolean) {
    this.joining = busy
    browser
      .querySelectorAll<HTMLButtonElement>('button:not(#back-home)')
      .forEach(b => (b.disabled = busy || b.dataset.full === 'true'))
    lobby.querySelectorAll<HTMLButtonElement>('button:not(#leave-room)').forEach(b => (b.disabled = busy))
  }

  private async list() {
    try {
      const response = await fetch('/api/rooms', { cache: 'no-store' })
      if (!response.ok) throw Error()
      const rooms = await response.text()
      if (!this.visible || browser.hidden || rooms === JSON.stringify(this.directory)) return
      this.directory = JSON.parse(rooms)
      this.renderDirectory()
    } catch {
      if (!this.visible || browser.hidden) return
      this.directory = undefined
      this.renderDirectory()
    }
  }

  private renderDirectory() {
    const list = byId('listings')
    const entries = this.directory?.filter(r => showAll.checked || r.status === 'open') ?? []
    const canJoin = entries.some(r => r.status === 'open')
    byId('quick-join').classList.toggle('primary', canJoin)
    byId('create-room').classList.toggle('primary', !canJoin)
    const focus = list.querySelector<HTMLButtonElement>(':focus')?.dataset.code
    list.replaceChildren()
    for (const room of entries) {
      const row = document.createElement('button')
      row.className = 'listing'
      row.dataset.code = room.code
      row.innerHTML =
        '<canvas width="184" height="104"></canvas><span><strong></strong><small></small></span><span></span><b></b>'
      const canvas = row.querySelector('canvas')!
      const preview = this.thumbnails.get(room.map)
      if (preview) canvas.getContext('2d')!.drawImage(preview, 0, 0)
      else {
        paintArena(canvas, this.world.art, room.map)
        this.thumbnails.set(room.map, canvas)
      }
      row.querySelector('strong')!.textContent = room.name
      row.querySelector('small')!.textContent = 'Host · ' + room.host
      row.querySelectorAll('span')[1].textContent = mapName(room.map)
      row.querySelector('b')!.textContent =
        room.status === 'open' ? '1/2 · Join' : room.status === 'full' ? '2/2 · Full' : '2/2 · Playing'
      row.dataset.full = String(room.status !== 'open')
      row.disabled = this.joining || room.status !== 'open'
      row.onclick = () => this.connect(room.code)
      list.append(row)
      if (room.code === focus) row.focus({ preventScroll: true })
    }
    const empty = byId('no-rooms')
    empty.hidden = !!entries.length
    empty.querySelector('strong')!.textContent = !this.directory
      ? 'Room service unavailable'
      : showAll.checked
        ? 'No public rooms'
        : 'No open rooms'
    empty.querySelector('span')!.textContent = this.directory
      ? 'Create one and invite a friend.'
      : 'Check your connection and refresh.'
  }

  private name() {
    const name = nickname.value.trim()
    if (!name) {
      text(status, 'Choose a display name to play.')
      nickname.focus()
    } else save('slopbound.name', name)
    return name
  }

  private connect(id: string, settings?: Settings) {
    const name = this.name()
    if (!name || this.joining) return
    if (!settings && (id.length !== CODE_LENGTH || Array.from(id).some(c => !alphabet.includes(c)))) {
      text(status, 'Enter a ' + CODE_LENGTH + '-character room code.')
      code.focus()
      return
    }
    this.client.join(id, { type: 'join', profile: { name, ...this.loadout() }, settings })
  }

  private create() {
    const name = this.name()
    if (!name) return
    content(
      'create-room',
      `${close}<h2 id="panel-title">Create room</h2>
      <form>
        <label>Room name<input name="room" required maxlength="32" autocomplete="off"></label>
        <label class="room-map">Map<select name="map">${[...arenaIds, 'random' as const]
          .map(id => `<option value="${id}">${mapName(id)}</option>`)
          .join('')}</select><i data-lucide="chevron-down"></i></label>
        <label class="privacy"><input type="checkbox" name="private">Private room</label>
        <small>Private rooms are only accessible by code or invite.</small>
        <button type="submit" class="button primary">Create room</button>
      </form>`,
    )
    const form = panel.querySelector('form')!
    const title = form.querySelector('input')!
    title.value = name + '’s room'
    form.onsubmit = event => {
      event.preventDefault()
      if (!title.value.trim()) {
        title.select()
        return
      }
      const values = new FormData(form)
      panel.close()
      this.connect('new', {
        name: title.value.trim(),
        private: values.has('private'),
        map: values.get('map') as MapChoice,
      })
    }
    title.select()
  }

  equip() {
    if (this.editable) this.client.send({ type: 'equip', loadout: this.loadout() })
  }

  surrender() {
    if (this.duel) this.client.send({ type: 'surrender', match: this.duel.battle.id })
  }

  private receive(update: Update) {
    this.finishReplay()
    const replay = update.replay
    if (replay && this.duel) {
      this.sound.play(this.duel.replay(replay.action), this.duel.game)
      this.pending = {
        update,
        received: performance.now(),
        timer: window.setTimeout(() => this.finishReplay(), replay.duration),
      }
    } else this.apply(update)
  }

  private finishReplay() {
    if (!this.pending) return
    const { update, received, timer } = this.pending
    this.pending = undefined
    clearTimeout(timer)
    update.now += performance.now() - received
    this.apply(update)
  }

  private apply(update: Update) {
    const { room, you, notice } = update
    clearInterval(this.refresh)
    this.busy(false)
    if (location.hash !== '#room=' + room.code) history.replaceState(null, '', '#room=' + room.code)
    const entering = !this.inLobby
    this.room = room
    this.you = you
    browser.hidden = true
    screen.hidden = lobby.hidden = !!room.battle
    if (room.battle) {
      this.duel = new Duel(update, command => this.client.send(command))
      this.change(this.duel, notice)
      return
    }
    if (this.duel && room.result?.winner !== undefined)
      this.sound.play(room.result.winner === this.duel.you ? 'win' : 'lose')
    this.duel = undefined
    this.outfits = room.players.map(p => decodeRider(p.rider))
    text(byId('room-name'), room.name)
    text(byId('visibility'), room.private ? 'Private room' : 'Public room')
    text(byId('invite-code'), room.code)
    const guest = room.players[1]
    const away = room.players.find(p => p.awayUntil)
    lobby.querySelectorAll<HTMLElement>('.seat').forEach((seat, i) => {
      const player = room.players[i]
      seat.classList.toggle('empty', !player)
      seat.classList.toggle('ready', i === 1 && room.ready)
      text(seat.querySelector('strong')!, player ? player.name + (i === you ? ' (You)' : '') : 'Open seat')
      text(
        seat.querySelector('small')!,
        !player
          ? 'Waiting'
          : player.awayUntil
            ? 'Disconnected'
            : i === 0
              ? 'Room Master'
              : room.ready
                ? 'Ready'
                : 'Preparing',
      )
      text(seat.querySelector('.chassis')!, player ? this.outfits[i].mobile : '')
    })
    const map = room.map
    mapButton.disabled = you !== 0
    mapButton.setAttribute('aria-label', (you === 0 ? 'Choose map · ' : '') + mapName(map))
    text(mapButton.querySelector('strong')!, mapName(map))
    paintArena(mapButton.querySelector('canvas')!, this.world.art, map)
    text(ready, you === 0 ? 'Start match' : room.ready ? 'Unready' : 'Ready')
    ready.disabled = !!away || (you === 0 && !room.ready)
    byId('online-items').innerHTML = room.players[you].pack.map(itemIcon).join('')
    lobby.querySelectorAll<HTMLButtonElement>('[data-action]').forEach(b => (b.disabled = !this.editable))
    text(
      status,
      notice ||
        (away
          ? 'Waiting for ' + away.name + ' to reconnect…'
          : room.result?.message ||
            (!guest
              ? 'Waiting for an opponent…'
              : you === 0 && !room.ready
                ? 'Waiting for ' + guest.name + ' to ready up'
                : you === 1 && room.ready
                  ? 'Waiting for the host to start'
                  : '')),
    )
    if (entering) this.change()
  }

  draw(time: number) {
    this.world.showcase(this.arena, this.outfits, time)
  }
}
