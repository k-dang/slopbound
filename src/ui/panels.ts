import { CircleMinus, createElement } from 'lucide'
import { collections, gear, mobiles, kits, mobileStats, type Outfit } from '../game/riders'
import type { Match } from '../game/match'
import { arenas, arenaIds, type ArenaId } from '../game/terrain'
import { paintArena } from '../view/island'
import { paintPortrait, paintTile, type Art } from '../view/atlas'
import { byId, icons } from './dom'

export const panel = byId('panel') as HTMLDialogElement

export const close = '<button class="disc close" data-action="close" aria-label="Close"><i data-lucide="x"></i></button>'
const home = '<button class="button blue" data-action="home">Home</button>'

const thumb = '<canvas class="thumb" aria-hidden="true" width="184" height="112"></canvas>'

function paintRoster(art: Art) {
  panel.querySelectorAll<HTMLCanvasElement>('.thumb').forEach((canvas, i) =>
    paintTile(canvas, art.cast.mounts[mobiles[i]].texture))
}

export function content(name: string, html: string) {
  panel.className = name
  panel.innerHTML = html
  if (!panel.open) panel.showModal()
  icons()
  panel.scrollTop = 0
}

export function chooseMap(art: Art, current: ArenaId | 'random', select: (id: ArenaId) => void, random?: () => void) {
  content('map-picker', `${close}<h2 id="panel-title">Choose a map</h2>
    <div class="map-list">${arenaIds.map(id => `
      <button aria-label="${arenas[id].name}" aria-pressed="${current === id}" aria-describedby="tip-${id}">
        <canvas width="800" height="450" aria-hidden="true"></canvas>
        <strong>${arenas[id].name}</strong>
        <span id="tip-${id}">${arenas[id].tip}</span>
        ${current === id ? '<i data-lucide="check"></i>' : ''}
      </button>`).join('')}
    </div>${random ? '<button id="random-map" class="button gold">Random map</button>' : ''}`)
  if (random) byId('random-map').onclick = () => { panel.close(); random() }
  panel.querySelectorAll<HTMLButtonElement>('.map-list button').forEach((button, i) => {
    const id = arenaIds[i]
    paintArena(button.querySelector('canvas')!, art, id)
    button.onclick = () => {
      panel.close()
      select(id)
    }
  })
}

const portrait = '<canvas class="portrait" width="512" height="512"></canvas>'

const categories = {
  collections: 'Collections', hat: 'Hats', coat: 'Outfits',
  eyes: 'Glasses', wings: 'Back accessories', mobile: 'Mobiles',
}
type Category = keyof typeof categories
type Slot = keyof Outfit
const cosmetics = Object.keys(gear) as (keyof typeof gear)[]

export function shop(equipped: Outfit, art: Art, arena: ArenaId, open: 'shop' | 'roster', equip: (look: Outfit) => void) {
  const look = { ...equipped }
  const { heads, coats, glasses, wings, mounts } = art.cast
  const pieces = { hat: heads, coat: coats, eyes: [null, ...glasses], wings: [null, ...wings] }
  let category: Category = open === 'shop' ? 'collections' : 'mobile'

  content('shop', `<div class="shop-screen">
    <header>
      <button class="button" data-action="close"><i data-lucide="chevron-left"></i>Back</button>
      <h2 id="panel-title">AVATAR SHOP</h2>
      <button class="button" id="reset-look">Reset</button>
    </header>
    <div class="shop-body">
      <section class="fitting">
        <div class="stage">${portrait}<button class="pill" id="mount-name"></button></div>
        <div id="gear-list"></div>
        <div id="ability" hidden>
          <div id="limits"></div><div id="ratings"></div>
          <div class="readout">${['Basic','Signature','Super'].map(label => '<button><canvas width="96" height="96" aria-hidden="true"></canvas>' + label + '</button>').join('')}</div>
          <div aria-live="polite"><strong></strong> <span></span></div>
        </div>
      </section>
      <section class="catalog">
        <nav aria-label="Shop categories">${Object.entries(categories).map(([key, label]) =>
          `<button class="button" data-category="${key}">${label}</button>`).join('')}</nav>
        <div id="shelf"></div>
      </section>
    </div>
    <footer>
      <button class="button" id="shuffle">Shuffle</button>
      <span id="shop-tip"></span>
      <button class="button gold" id="equip">Equip look</button>
    </footer>
  </div>`)
  for (const container of [panel, panel.querySelector('.stage')!]) {
    const sky = (art.maps[arena].sky.source.resource as HTMLImageElement).cloneNode() as HTMLImageElement
    sky.className = 'shop-sky'
    sky.alt = ''
    container.prepend(sky)
  }

  const shelf = byId('shelf')
  const list = byId('gear-list')
  const ability = byId('ability')
  const tabs = panel.querySelectorAll<HTMLButtonElement>('[data-category]')
  const attacks = ability.querySelectorAll('button')
  const preview = panel.querySelector<HTMLCanvasElement>('.portrait')!
  const selected = (slot: Slot) => slot === 'mobile' ? mobiles.indexOf(look.mobile) : look[slot]

  function tile(width: number, height = width) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.setAttribute('aria-hidden', 'true')
    return canvas
  }

  function collectionCard({ name, color, look: outfit }: typeof collections[number]) {
    const button = document.createElement('button')
    button.className = 'pick'
    button.style.setProperty('--tint', color)
    const rider = tile(192)
    paintPortrait(rider, { mobile: look.mobile, ...outfit }, art, 'rider')
    const strip = document.createElement('div')
    strip.className = 'set-pieces'
    const names = []
    for (const slot of cosmetics) {
      const part = pieces[slot][outfit[slot]]
      if (!part) continue
      const icon = tile(64)
      paintTile(icon, part.texture)
      strip.append(icon)
      names.push(gear[slot][outfit[slot]])
    }
    button.setAttribute('aria-description', names.join(', '))
    const label = document.createElement('span')
    label.textContent = name
    button.append(rider, strip, label)
    button.onclick = () => {
      Object.assign(look, outfit)
      refresh()
    }
    return button
  }

  function item(slot: Slot, i: number, shortcut = false) {
    const name = slot === 'mobile' ? mobiles[i] : gear[slot][i]
    const part = slot === 'mobile' ? mounts[mobiles[i]] : pieces[slot][i]
    const button = document.createElement('button')
    const label = document.createElement('span')
    label.textContent = name
    if (!shortcut && category === 'eyes') {
      button.append(tile(256))
    } else if (part) {
      const icon = slot === 'mobile' ? tile(300, 188) : tile(shortcut ? 80 : 192)
      paintTile(icon, part.texture)
      button.append(icon)
    } else {
      const remove = createElement(CircleMinus)
      remove.classList.add('remove-gear')
      remove.setAttribute('aria-hidden', 'true')
      button.append(remove)
    }
    if (shortcut) {
      const title = document.createElement('small')
      title.textContent = categories[slot]
      button.append(title)
      button.onclick = () => browse(slot)
    } else {
      button.className = 'pick'
      button.onclick = () => {
        if (slot === 'mobile') look.mobile = mobiles[i]
        else look[slot] = i
        refresh()
      }
    }
    button.append(label)
    return button
  }

  function describe(index: number) {
    const kit = kits[look.mobile]
    const attack = [kit.bolt, kit.signature, kit.super][index]
    attacks.forEach((b, i) => b.setAttribute('aria-pressed', String(index === i)))
    ability.querySelector('strong')!.textContent = attack.name + ' · ' + attack.delay + ' delay'
    ability.querySelector('span')!.textContent = attack.tip
  }

  function refresh() {
    paintPortrait(preview, look, art)
    preview.setAttribute('aria-label', [look.mobile, ...cosmetics.map(s => gear[s][look[s]])].join(', '))
    byId('mount-name').textContent = look.mobile + '  ›'
    if (category === 'mobile') {
      const kit = kits[look.mobile]
      byId('limits').textContent = mobileStats(look.mobile)
      byId('ratings').textContent = `Armor ${kit.armor}/5 · Speed ${kit.speed}/5 · Skill ${kit.difficulty}/5`
      attacks.forEach((button, i) => {
        const weapon = (['bolt', 'signature', 'super'] as const)[i]
        paintTile(button.querySelector('canvas')!, art.payloads[look.mobile][weapon])
      })
      describe(1)
    } else list.replaceChildren(...cosmetics.map(slot => item(slot, look[slot], true)))
    shelf.querySelectorAll('button').forEach((b, i) => {
      if (category === 'collections') {
        b.setAttribute('aria-pressed', String(cosmetics.every(slot => look[slot] === collections[i].look[slot])))
        return
      }
      b.setAttribute('aria-pressed', String(selected(category) === i))
      if (category === 'eyes') paintPortrait(b.querySelector('canvas')!, { ...look, eyes: i }, art, 'face')
    })
  }

  function browse(next: Category) {
    category = next
    const roster = next === 'mobile'
    ability.hidden = !roster
    list.hidden = roster
    byId('shop-tip').textContent = roster ? 'Select a shot to see how it works' : 'Cosmetic gear  ·  No stat changes'
    tabs.forEach(b => {
      const active = b.dataset.category === next
      b.classList.toggle('gold', active)
      b.setAttribute('aria-pressed', String(active))
    })
    shelf.className = next
    shelf.replaceChildren()
    if (next === 'collections') {
      shelf.append(...collections.map(collectionCard))
    } else if (next === 'mobile') {
      mobiles.forEach((_, i) => shelf.append(item('mobile', i)))
    } else gear[next].forEach((_, i) => shelf.append(item(next, i)))
    refresh()
  }

  tabs.forEach(b => { b.onclick = () => browse(b.dataset.category as Category) })
  attacks.forEach((b, i) => { b.onclick = () => describe(i) })
  byId('mount-name').onclick = () => browse('mobile')
  byId('reset-look').onclick = () => {
    Object.assign(look, equipped)
    browse(category)
  }
  byId('shuffle').onclick = () => {
    for (const slot of cosmetics) look[slot] = Math.floor(Math.random() * gear[slot].length)
    refresh()
  }
  byId('equip').onclick = () => { equip(look); panel.close() }
  browse(category)
}

export function help(art: Art) {
  content('help', `${close}<h2 id="panel-title">How to play</h2>
    <p>Reduce your opponent to zero HP or knock them off the map. On Moonwake, a broken arch drops riders onto the deck. Break the hull for a ring out. Check the wind before each shot. From round six, damage doubles.</p>
    <p><b>Online duels</b> · Pick your gear in the room. The guest readies up and the host starts the match. You have 20 seconds per turn. Three missed turns in a row forfeit the match. Offline modes have unlimited aim time.</p>
    <dl>
      <dt>Map</dt><dd>Choose the map on the home screen or in your room. The flags mark the starting positions.</dd>
      <dt>G</dt><dd>Open the weather forecast beside the wind dial. Weather lasts two turns. In Practice, pick an effect to repeat it until you choose another.</dd>
      <dt>F</dt><dd>Turn around without moving or spending fuel. You can also tap Turn while aiming.</dd>
      <dt>A / D</dt><dd>Move in either direction. Each map unit you travel costs one fuel. Your tank refills every turn. Practice has unlimited fuel.</dd>
      <dt>W / S</dt><dd>Adjust your angle or drag the red needle.</dd>
      <dt>Space</dt><dd>Hold to charge, release to fire. Chimes mark each quarter. The red triangle marks your last power.</dd>
      <dt>1 / 2 / 3</dt><dd>Basic, signature, super. Practice gives unlimited shots, including supers. In duels, fire twice to charge a super.</dd>
      <dt>I</dt><dd>Open Items with the backpack. Pack six slots per rider from home. Two-slot items accept either numbered key. Practice lets you try items without spending them.</dd>
      <dt>4 – 9</dt><dd>Arm one item while aiming. Press the same key to disarm. Release Fire to commit. Items add delay. Swap Gate replaces your shot.</dd>
      <dt>Wheel / 0</dt><dd>Zoom or fit the whole map.</dd>
      <dt>V</dt><dd>Check each mobile’s HP and fuel. Offline, you can switch while aiming. Switching in a duel never restores HP, shields or fuel.</dd>
      <dt>C / P</dt><dd>Avatar Shop or match menu. Online, the clock keeps running while the menu is open.</dd>
      <dt>R / M</dt><dd>Restart an offline match or mute sound.</dd>
    </dl>
    <p><b>Delay</b> · The player with less accumulated delay goes next. A quick shot can earn another turn. Ties pass to the other rider.</p>
    <p><b>Health</b> · The score shows current and maximum HP. Repairs stop at your mobile’s maximum. The green bar turns red at a quarter health.</p>
    <p><b>Shields</b> · Blue on the health bar absorbs hits before HP and restores up to 5 points on your turn. Rune’s Practice target starts with a shield.</p>
    <p><b>Frost</b> · Each snowflake adds 12% to physical hits, up to three. Try following Floe’s snowball with an ice lance.</p>
    <p><b>Mines</b> · Blue lights belong to Player 1, red to Player 2. A walker advances toward nearby enemies on each launch. Driving into one triggers it immediately. Each player can keep six.</p>
    <div class="specials">${mobiles.map(name => `<div>${thumb}<b>${name} · ${kits[name].signature.name}</b><p>${kits[name].signature.tip}</p></div>`).join('')}</div>
    <button class="button gold" data-action="close">Got it</button>`)
  paintRoster(art)
}

export function pause(online = false) {
  content('pause', `${close}<h2 id="panel-title">${online ? 'Online duel' : 'Paused'}</h2>
    ${online ? '<p>The turn clock keeps running.</p>' : ''}
    <div class="pause-actions">
      <button class="button gold" data-action="close">Resume</button>
      ${online ? '<button class="button play" data-action="surrender">Surrender</button>' : `
      <button class="button blue" data-action="restart">Restart match</button>
      <button class="button blue" data-action="help">How to play</button>
      ${home}`}
    </div>
    <div class="settings"><button class="disc" data-action="sound"></button><button class="disc" data-action="fullscreen"></button></div>`)
}

export function finish(game: Match, art: Art) {
  const [left, right] = game.units
  const outcome = !left.hp && !right.hp ? 'Draw' : game.mode === 'solo'
    ? left.hp ? 'Victory!' : 'Defeat' : left.hp ? 'Player 1 wins!' : 'Player 2 wins!'
  content('finish', `${portrait}
    <h2 id="panel-title">${outcome}</h2>
    ${game.dropTime.some(Boolean) ? '<p>Ring out!</p>' : ''}
    <p>Round ${game.round} &nbsp; · &nbsp; ${left.hp} HP &nbsp; / &nbsp; ${right.hp} HP</p>
    <div class="two">${home}<button class="button gold" data-action="restart">Rematch</button></div>`)
  paintPortrait(panel.querySelector('canvas')!, (left.hp ? left : right).loadout, art)
}
