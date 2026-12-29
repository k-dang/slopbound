import { CAPACITY, items, packItems, replacesShot, slotsUsed, type Item, type PackedItem } from '../game/items'
import type { Match } from '../game/match'
import { byId, sheetIcon, text } from './dom'
import { close, content, panel } from './panels'

export type Packs = [Item[], Item[]]

const catalog = Object.keys(items) as Item[]
const key = (slot: number) => String(4 + slot)
const cost = (id: Item) => (replacesShot(id) ? items[id].delay + ' total delay' : '+' + items[id].delay + ' delay')

// The first eleven cells on the sheet follow the inventory order.
export function itemIcon(id: Item) {
  return sheetIcon(catalog.indexOf(id), 'item-icon')
}

export function showHomeItems(pack: Item[]) {
  byId('packed').innerHTML =
    pack
      .map(
        id =>
          '<span style="grid-column:span ' +
          items[id].slots +
          '">' +
          itemIcon(id) +
          (items[id].slots === 2 ? '<small>2 slots</small>' : '') +
          '</span>',
      )
      .join('') + '<span>+</span>'.repeat(CAPACITY - slotsUsed(pack))
}

function belt(pack: PackedItem[], mode: 'edit' | 'match' | 'quick') {
  const editing = mode === 'edit'
  const cells = []
  for (let slot = 0; slot < CAPACITY;) {
    const entry = pack.find(p => p.slot === slot)
    if (!entry) {
      cells.push('<span class="empty-cell">' + key(slot) + '</span>')
      slot++
      continue
    }
    const { id } = entry
    const { name, slots, tip } = items[id]
    const label = editing ? 'Remove ' + name : mode === 'match' ? name + ', slot ' + key(slot) : name
    const keys = slots === 2 ? key(slot) + ' ' + key(slot + 1) : key(slot)
    cells.push(`<button class="item-cell" data-slot="${slot}" style="grid-column:span ${slots}"
      aria-label="${label}" title="${editing ? 'Remove ' + name : name + ' · ' + cost(id) + ' · ' + tip}"
      ${mode !== 'quick' ? '' : 'aria-keyshortcuts="' + keys + '"'}>
      ${itemIcon(id)}<small>${editing ? '×' : keys.replace(' ', '–')}</small></button>`)
    slot += slots
  }
  return cells.join('')
}

export function itemMenu(packs: Packs, game: Match | undefined, save: (packs: Packs) => void, online = false) {
  const draft: Packs = [packs[0].slice(), packs[1].slice()]
  let side = game?.side ?? 0
  const practice = game?.mode === 'practice'
  content(
    'item-menu',
    `${close}
    <header><h2 id="panel-title">Battle items</h2>
      ${
        online
          ? '<b>Your loadout</b>'
          : game
            ? '<b>' + (practice ? 'Practice · Unlimited' : 'Player ' + (side + 1)) + '</b>'
            : '<div class="pack-tabs"><button class="button">Solo / P1</button><button class="button">Player 2</button></div>'
      }
    </header>
    <div class="pack-line">
      <div class="belt" id="pack"></div>
      <div><b id="capacity"></b><button class="button" id="clear-pack"></button></div>
    </div>
    <div id="pack-tip" role="status"></div>
    <div class="item-grid"></div>
    ${game ? '' : '<footer><button data-action="close" class="button">Cancel</button><button class="button primary" id="equip-items">Equip items</button></footer>'}`,
  )
  const grid = panel.querySelector<HTMLElement>('.item-grid')!
  const tip = byId('pack-tip')
  const clear = byId('clear-pack') as HTMLButtonElement
  const tabs = panel.querySelectorAll<HTMLButtonElement>('.pack-tabs button')

  function choose(id: Item, slot?: number) {
    if (game) {
      const issue = game.arm(id, slot)
      if (issue) text(tip, issue)
      else panel.close()
      return
    }
    const pack = draft[side]
    const deficit = slotsUsed(pack) + items[id].slots - CAPACITY
    if (slot !== undefined) {
      pack.splice(
        packItems(pack).findIndex(p => p.slot === slot),
        1,
      )
    } else if (deficit > 0) {
      text(
        tip,
        'Free up ' +
          deficit +
          (deficit === 1 ? ' slot' : ' slots') +
          ' for ' +
          items[id].name +
          '. Tap a packed item to remove it.',
      )
      return
    } else pack.push(id)
    refresh()
  }

  function refresh() {
    const pack = game ? game.active.items : packItems(draft[side])
    const used = slotsUsed(pack.filter(p => !p.used).map(p => p.id))
    text(byId('capacity'), used + ' / ' + CAPACITY + (game ? ' left' : ' slots'))
    tabs.forEach((b, i) => b.setAttribute('aria-pressed', String(side === i)))
    clear.textContent = game ? 'Disarm' : 'Clear'
    clear.disabled = game ? !game.armed : !pack.length
    text(
      tip,
      !game
        ? 'Tap to pack an item. Tap it in the tray to remove it. Copies are allowed.'
        : game.item
          ? items[game.item].name + ' armed · Tap again to disarm.'
          : practice
            ? 'Unlimited uses. Repairs require missing HP.'
            : 'Choose one item for this turn. Release Fire to use it.',
    )
    const row = byId('pack')
    row.innerHTML = belt(pack, game ? 'match' : 'edit')
    row.querySelectorAll('button').forEach((button, i) => {
      const p = pack[i]
      button.disabled = p.used
      button.classList.toggle('spent', p.used)
      if (game) button.setAttribute('aria-pressed', String(p === game.armed))
      button.onclick = () => choose(p.id, p.slot)
    })
    if (grid.childElementCount) return
    for (const id of catalog) {
      const { name, slots, tip } = items[id]
      const button = document.createElement('button')
      button.className = 'item-card'
      const available = practice || pack.some(p => p.id === id && !p.used)
      const reason = game && (!available ? (pack.some(p => p.id === id) ? 'Used' : 'Not packed') : game.itemIssue(id))
      button.setAttribute('aria-label', name)
      button.setAttribute('aria-describedby', 'detail-' + id)
      if (game) {
        button.setAttribute('aria-pressed', String(game.item === id))
        button.disabled = !!reason
      }
      button.innerHTML = `<span class="item-art">${itemIcon(id)}</span>
        <span class="item-info"><strong>${name}</strong><small>${slots} slot${slots === 2 ? 's' : ''} · ${cost(id)}</small>
        <span id="detail-${id}">${reason ? '<b>' + reason + ' · </b>' : ''}${tip}</span></span>`
      button.onclick = () => choose(id)
      grid.append(button)
    }
  }

  tabs.forEach((b, i) => {
    b.onclick = () => {
      side = i
      refresh()
    }
  })
  clear.onclick = () => {
    if (game?.item) choose(game.item)
    else {
      draft[side] = []
      refresh()
    }
  }
  if (!game)
    byId('equip-items').onclick = () => {
      save(draft)
      panel.close()
    }
  refresh()
}

export class ItemBar {
  private readonly row = byId('quick-items')
  private readonly bag = document.querySelector<HTMLButtonElement>('.zoom [data-action=items]')!
  private pack?: PackedItem[]
  private armed?: Item

  draw(game: Match, enabled: boolean, side: number) {
    const locked = game.weather.kind === 'eclipse'
    this.bag.toggleAttribute('disabled', !enabled || locked)
    byId('item-bar').classList.toggle('locked', locked)
    const armed = game.volley?.ambush && game.phase === 'impact' ? undefined : game.item
    if (armed !== this.armed) {
      this.armed = armed
      byId('armed-item').innerHTML = armed ? itemIcon(armed) : ''
    }
    const pack = game.units[side].items
    if (this.pack !== pack) {
      this.pack = pack
      this.row.innerHTML = belt(pack, 'quick')
    }
    const buttons = this.row.getElementsByTagName('button')
    for (let i = 0; i < pack.length; i++) {
      const button = buttons[i]
      const p = pack[i]
      button.toggleAttribute('disabled', p.used || locked || !enabled)
      button.classList.toggle('spent', p.used && game.armed !== p)
      const pressed = String(game.armed === p)
      if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed)
      button.classList.toggle('blocked', enabled && !!game.itemIssue(p.id))
    }
  }
}
