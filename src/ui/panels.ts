import { CircleMinus, createElement } from 'lucide'
import { collections, gear, mobiles, models, kits, mobileStats, type Outfit } from '../game/riders'
import type { Match } from '../game/match'
import { arenas, arenaIds, type ArenaId } from '../game/terrain'
import { paintArena } from '../view/island'
import { paintPortrait, paintTile, type Art } from '../view/atlas'
import { byId, icons } from './dom'

export const panel = byId('panel') as HTMLDialogElement

export const close =
  '<button class="disc close" data-action="close" aria-label="Close"><i data-lucide="x"></i></button>'
const home = '<button class="button" data-action="home"><i data-lucide="house"></i>Home</button>'

const thumb = '<canvas class="thumb" aria-hidden="true" width="184" height="112"></canvas>'

function paintRoster(art: Art) {
  panel
    .querySelectorAll<HTMLCanvasElement>('.thumb')
    .forEach((canvas, i) => paintTile(canvas, art.cast.mounts[mobiles[i]].texture))
}

export function content(name: string, html: string) {
  panel.className = name
  panel.innerHTML = html
  if (!panel.open) panel.showModal()
  icons()
  panel.scrollTop = 0
}

export function chooseMap(art: Art, current: ArenaId | 'random', select: (id: ArenaId) => void, random?: () => void) {
  const maps = random ? [...arenaIds, 'random' as const] : arenaIds
  content(
    'map-picker',
    `${close}<h2 id="panel-title">Choose a map</h2>
    <div class="map-list">${maps
      .map(id => {
        const { name, tip } =
          id === 'random' ? { name: 'Random map', tip: 'Pick a map at random when the match starts.' } : arenas[id]
        return `<button class="choice" aria-label="${name}" aria-pressed="${current === id}" aria-describedby="tip-${id}">
        <canvas width="800" height="450" aria-hidden="true"></canvas>
        <strong>${name}</strong>
        <span id="tip-${id}">${tip}</span>
      </button>`
      })
      .join('')}</div>`,
  )
  panel.querySelectorAll<HTMLButtonElement>('.map-list button').forEach((button, i) => {
    const id = maps[i]
    paintArena(button.querySelector('canvas')!, art, id)
    button.onclick = () => {
      panel.close()
      if (id === 'random') random?.()
      else select(id)
    }
  })
}

const portrait = '<canvas class="portrait" width="512" height="512"></canvas>'

const categories = {
  collections: 'Collections',
  hat: 'Hats',
  coat: 'Outfits',
  eyes: 'Glasses',
  wings: 'Back accessories',
  mobile: 'Mobiles',
}
type Category = keyof typeof categories
type Slot = keyof typeof gear | 'mobile'
const cosmetics = Object.keys(gear) as (keyof typeof gear)[]

export function shop(
  equipped: Outfit,
  art: Art,
  arena: ArenaId,
  open: 'shop' | 'roster',
  equip: (look: Outfit) => void,
) {
  const look = { ...equipped }
  const { heads, coats, glasses, wings, mounts } = art.cast
  const pieces = {
    get hat() {
      return heads(look.model)
    },
    coat: coats,
    eyes: [null, ...glasses],
    wings: [null, ...wings],
  }
  let category: Category = open === 'shop' ? 'collections' : 'mobile'

  content(
    'shop',
    `<div class="shop-screen">
    <header>
      <button class="button" data-action="close"><i data-lucide="chevron-left"></i>Back</button>
      <h2 id="panel-title">Avatar Shop</h2>
      <button class="button" id="reset-look"><i data-lucide="refresh-cw"></i>Reset</button>
    </header>
    <div class="shop-body">
      <section class="fitting frame">
        <div class="try-on">
          <div class="stage">${portrait}<button class="pill" id="mount-name" aria-label="Choose mobile"><span></span><i data-lucide="chevron-right"></i></button></div>
          <div class="models" role="group" aria-label="Rider model">${models
            .map(
              model =>
                `<button class="button"><canvas width="96" height="96" aria-hidden="true"></canvas>${model}</button>`,
            )
            .join('')}</div>
        </div>
        <div id="gear-list"></div>
        <div id="ability" hidden>
          <div id="limits"></div><div id="ratings"></div>
          <div class="readout">${['Basic', 'Signature', 'Super'].map(label => '<button class="button"><canvas width="96" height="96" aria-hidden="true"></canvas>' + label + '</button>').join('')}</div>
          <div aria-live="polite"><strong></strong> <span></span></div>
        </div>
      </section>
      <section class="catalog frame">
        <nav aria-label="Shop categories">${Object.entries(categories)
          .map(([key, label]) => `<button class="button" data-category="${key}">${label}</button>`)
          .join('')}</nav>
        <div id="shelf"></div>
      </section>
    </div>
    <footer>
      <button class="button" id="shuffle">Shuffle</button>
      <span id="shop-tip"></span>
      <button class="button primary" id="equip">Equip look</button>
    </footer>
  </div>`,
  )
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
  const modelButtons = panel.querySelectorAll<HTMLButtonElement>('.models button')
  const selected = (slot: Slot) => (slot === 'mobile' ? mobiles.indexOf(look.mobile) : look[slot])

  function tile(width: number, height = width) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.setAttribute('aria-hidden', 'true')
    return canvas
  }

  function collectionCard({ name, color, look: outfit }: (typeof collections)[number]) {
    const button = document.createElement('button')
    button.className = 'choice pick'
    button.style.setProperty('--tint', color)
    const rider = tile(192)
    paintPortrait(rider, { ...look, ...outfit }, art, 'rider')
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
      button.className = 'choice pick'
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
    preview.setAttribute('aria-label', [look.model, look.mobile, ...cosmetics.map(s => gear[s][look[s]])].join(', '))
    modelButtons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(look.model === models[i]))
      paintTile(button.querySelector('canvas')!, heads(models[i])[look.hat].texture)
    })
    byId('mount-name').querySelector('span')!.textContent = look.mobile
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

  modelButtons.forEach((button, i) => {
    button.onclick = () => {
      look.model = models[i]
      browse(category)
    }
  })
  tabs.forEach(b => {
    b.onclick = () => browse(b.dataset.category as Category)
  })
  attacks.forEach((b, i) => {
    b.onclick = () => describe(i)
  })
  byId('mount-name').onclick = () => browse('mobile')
  byId('reset-look').onclick = () => {
    Object.assign(look, equipped)
    browse(category)
  }
  byId('shuffle').onclick = () => {
    for (const slot of cosmetics) look[slot] = Math.floor(Math.random() * gear[slot].length)
    refresh()
  }
  byId('equip').onclick = () => {
    equip(look)
    panel.close()
  }
  browse(category)
}

export function help(art: Art) {
  content(
    'help',
    `${close}<h2 id="panel-title">How to play</h2>
    <nav aria-label="Help topics">
      <button class="button" aria-controls="controls-guide" aria-pressed="true">Controls</button>
      <button class="button" aria-controls="rules-guide" aria-pressed="false">Battle rules</button>
      <button class="button" aria-controls="shots-guide" aria-pressed="false">Mobiles</button>
    </nav>
    <section id="controls-guide" tabindex="0">
      <p>Knock your opponent off the map or bring their HP to zero. Check the wind before you fire.</p>
      <dl>
        <dt>Angle<kbd>W / S</kbd></dt><dd>Drag the red needle or use the angle buttons to aim.</dd>
        <dt>Fire<kbd>Space</kbd></dt><dd>Hold to charge and release to fire. A chime marks each quarter. The red triangle shows your last power.</dd>
        <dt>Weapon<kbd>1 / 2 / 3</kbd></dt><dd>Choose a basic shot, signature shot or super. Fire twice to charge a super. In Practice, supers are always ready.</dd>
        <dt>Move<kbd>A / D</kbd></dt><dd>Use the arrows beside the fuel bar. Each unit of movement costs one fuel. Your tank refills every turn. Practice gives you unlimited fuel.</dd>
        <dt>Turn<kbd>F</kbd></dt><dd>Face the other way without moving or using fuel.</dd>
        <dt>Items<kbd>I</kbd></dt><dd>Open the backpack to check your items. Pack six slots per rider from home. Practice lets you try any item without spending it.</dd>
        <dt>Arm item<kbd>4 – 9</kbd></dt><dd>Tap a slot to arm an item. Tap again to disarm. Two-slot items accept either key. Release Fire to use it. Swap Gate replaces the shot.</dd>
        <dt>Weather<kbd>G</kbd></dt><dd>Tap the forecast beside the wind dial. Weather lasts two turns. In Practice, pick an effect to keep it until you choose another.</dd>
        <dt>Zoom<kbd>Wheel / 0</kbd></dt><dd>Use + and − to zoom. Tap the percentage or press 0 to fit the full map.</dd>
        <dt>Mobiles<kbd>V</kbd></dt><dd>Check HP, fuel and shots. Offline, you can switch while aiming. Switching in a duel never restores HP, shields or fuel.</dd>
        <dt>Avatar Shop<kbd>C</kbd></dt><dd>Change your look from home, in a room or while aiming offline.</dd>
        <dt>Menu<kbd>P</kbd></dt><dd>Pause an offline match or open the duel menu. The online turn clock keeps running.</dd>
        <dt>Restart / sound<kbd>R / M</kbd></dt><dd>Restart an offline match or toggle sound.</dd>
      </dl>
    </section>
    <section id="rules-guide" tabindex="0" hidden>
      <dl>
        <dt>Maps</dt><dd>Choose a map at home or in your room. Flags mark the starting positions. On Moonwake, breaking the arch drops riders onto the deck. Break the hull for a ring out.</dd>
        <dt>Online duels</dt><dd>Pick your gear in the room. The guest readies up and the host starts the match. You have 20 seconds per turn. Miss three turns in a row and you forfeit. Offline modes have unlimited aim time.</dd>
        <dt>Delay</dt><dd>The rider with less total delay goes next. Items add delay. A quick shot can earn another turn. Ties pass to the other rider.</dd>
        <dt>Sudden ×2</dt><dd>Damage doubles from round six outside Practice.</dd>
        <dt>Health</dt><dd>The score shows current and maximum HP. Repairs stop at your mobile’s maximum. The green bar turns red at a quarter health.</dd>
        <dt>Shields</dt><dd>Blue on the health bar absorbs hits before HP and restores up to 5 points on your turn. Rune’s Practice target starts with a shield.</dd>
        <dt>Frost</dt><dd>Each snowflake adds 12% to physical hits, up to three stacks. Try following Floe’s snowball with an ice lance.</dd>
        <dt>Mines</dt><dd>Blue lights belong to Player 1 and red to Player 2. Walkers advance toward nearby enemies on each launch. Driving into one triggers it immediately. Each rider can keep six.</dd>
      </dl>
    </section>
    <section id="shots-guide" tabindex="0" hidden>
      <div class="specials">${mobiles
        .map(
          name => `<div>${thumb}<div><strong>${name}</strong>
        <b>${kits[name].signature.name} · ${kits[name].signature.delay} delay</b>
        <p>${kits[name].signature.tip}</p></div></div>`,
        )
        .join('')}</div>
    </section>
    <button class="button primary" data-action="close">Got it</button>`,
  )
  const topics = panel.querySelectorAll<HTMLButtonElement>('nav button')
  topics.forEach(button => {
    button.onclick = () =>
      topics.forEach(topic => {
        topic.setAttribute('aria-pressed', String(topic === button))
        byId(topic.getAttribute('aria-controls')!).hidden = topic !== button
      })
  })
  paintRoster(art)
}

export function pause(online = false) {
  content(
    'pause',
    `${close}<h2 id="panel-title">${online ? 'Online duel' : 'Paused'}</h2>
    ${online ? '<p>The turn clock keeps running.</p>' : ''}
    <div class="pause-actions">
      <button class="button primary" autofocus data-action="close"><i data-lucide="play"></i>Resume</button>
      ${
        online
          ? '<button class="button danger" data-action="surrender"><i data-lucide="flag"></i>Surrender</button>'
          : `
      <button class="button" data-action="restart"><i data-lucide="refresh-cw"></i>Restart match</button>
      <button class="button" data-action="help"><i data-lucide="circle-help"></i>How to play</button>
      ${home}`
      }
    </div>
    <div class="settings"><button class="disc" data-action="sound"></button><button class="disc" data-action="fullscreen"></button></div>`,
  )
}

export function finish(game: Match, art: Art) {
  const [left, right] = game.units
  const draw = !left.hp && !right.hp
  const solo = game.mode === 'solo'
  const outcome = draw
    ? 'Draw'
    : solo
      ? left.hp
        ? 'Victory!'
        : 'Defeat'
      : left.hp
        ? 'Player 1 wins!'
        : 'Player 2 wins!'
  const riders = draw ? [left, right] : [left.hp ? left : right]
  content(
    'finish',
    `<div class="result-art">${portrait.repeat(riders.length)}</div>
    <h2 id="panel-title">${outcome}</h2>
    <p>Round ${game.round}${game.dropTime.some(Boolean) ? ' · Ring out!' : ''}</p>
    <div class="two result-score">
      <b class="pilot">${solo ? 'You' : 'Player 1'} <strong>${left.hp} HP</strong></b>
      <b class="rival">${solo ? 'CPU' : 'Player 2'} <strong>${right.hp} HP</strong></b>
    </div>
    <div class="two">${home}<button class="button primary" autofocus data-action="restart"><i data-lucide="refresh-cw"></i>Rematch</button></div>`,
  )
  panel
    .querySelectorAll<HTMLCanvasElement>('canvas')
    .forEach((canvas, i) => paintPortrait(canvas, riders[i].loadout, art))
}
