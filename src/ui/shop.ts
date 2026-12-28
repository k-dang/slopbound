import { CircleMinus, createElement } from 'lucide'
import {
  collections,
  effects,
  effectSlots,
  gear,
  mobiles,
  models,
  kits,
  mobileStats,
  type Effect,
  type Outfit,
} from '../game/riders'
import type { ArenaId } from '../game/terrain'
import { paintPortrait, paintTile, type Art } from '../view/atlas'
import type { Portraits } from '../view/portraits'
import { byId } from './dom'
import { content, panel, portrait } from './panels'

const categories = {
  collections: 'Collections',
  effects: 'Effects',
  hat: 'Hats',
  coat: 'Outfits',
  eyes: 'Glasses',
  wings: 'Back accessories',
  mobile: 'Mobiles',
}
type Category = keyof typeof categories
type Slot = keyof typeof gear | 'mobile'
const cosmetics = Object.keys(gear) as (keyof typeof gear)[]
const layerLabels: Record<Effect, string> = {
  aura: 'Auras',
  atmosphere: 'Atmospheres',
  backdrop: 'Backdrops',
  ground: 'Ground',
  companion: 'Companions',
  frame: 'Frames',
  nameplate: 'Names',
}

export function shop(
  equipped: Outfit,
  art: Art,
  portraits: Portraits,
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
  let layer: Effect = 'aura'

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
        <div id="layers" role="group" aria-label="Effect layers" hidden>
          ${effectSlots.map(key => `<button data-layer="${key}" aria-label="${layerLabels[key]}"><strong>${layerLabels[key]}</strong><small></small></button>`).join('')}
          <button id="clear-effects"><i data-lucide="x"></i>Clear effects</button>
        </div>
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
  const layers = byId('layers')
  const controls = layers.querySelectorAll<HTMLButtonElement>('[data-layer]')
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
    button.className = 'choice pick luminous'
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
    names.push(effects.aura[outfit.aura], effects.atmosphere[outfit.atmosphere])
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
      if (slot !== 'mobile' && part) {
        const set = collections.find(c => c.look[slot] === i)
        if (set) {
          button.classList.add('luminous')
          button.style.setProperty('--tint', set.color)
        }
      }
      button.onclick = () => {
        if (slot === 'mobile') look.mobile = mobiles[i]
        else look[slot] = i
        refresh()
      }
    }
    button.append(label)
    return button
  }

  function effectCard(name: string, i: number) {
    const button = document.createElement('button')
    button.className = 'choice pick'
    button.setAttribute('aria-label', name)
    const label = document.createElement('span')
    label.textContent = name
    if (layer === 'nameplate') {
      const demo = document.createElement('strong')
      demo.dataset.shine = String(i)
      demo.textContent = look.mobile
      button.append(demo)
    } else if (!i) {
      const remove = createElement(CircleMinus)
      remove.classList.add('remove-gear')
      button.append(remove)
    } else {
      const icon = tile(240)
      if (layer === 'companion') paintTile(icon, art.friends[i - 1])
      else portraits.sampleEffect(icon, layer, i)
      button.append(icon)
    }
    button.append(label)
    button.onclick = () => {
      if (i) look[layer] = i
      else delete look[layer]
      refresh()
    }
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
    const active = effectSlots.filter(s => look[s]).map(s => effects[s][look[s]!])
    preview.setAttribute(
      'aria-label',
      [look.model, look.mobile, ...cosmetics.map(s => gear[s][look[s]]), ...active].join(', '),
    )
    modelButtons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(look.model === models[i]))
      paintTile(button.querySelector('canvas')!, heads(models[i])[look.hat].texture)
    })
    const mount = byId('mount-name').querySelector('span')!
    mount.textContent = look.mobile
    mount.dataset.shine = String(look.nameplate ?? 0)
    if (category === 'effects') {
      controls.forEach((button, i) => {
        const slot = effectSlots[i]
        const value = effects[slot][look[slot] ?? 0]
        button.querySelector('small')!.textContent = value
        button.setAttribute('aria-description', value)
        button.setAttribute('aria-pressed', String(slot === layer))
      })
    }
    if (category === 'mobile') {
      const kit = kits[look.mobile]
      byId('limits').textContent = mobileStats(look.mobile)
      byId('ratings').textContent = `Armor ${kit.armor}/5 · Speed ${kit.speed}/5 · Skill ${kit.difficulty}/5`
      attacks.forEach((button, i) => {
        const weapon = (['bolt', 'signature', 'super'] as const)[i]
        paintTile(button.querySelector('canvas')!, art.payloads[look.mobile][weapon])
      })
      describe(1)
    } else if (category !== 'effects') list.replaceChildren(...cosmetics.map(slot => item(slot, look[slot], true)))
    shelf.querySelectorAll('button').forEach((b, i) => {
      if (category === 'collections') {
        const set = collections[i].look
        b.setAttribute(
          'aria-pressed',
          String(
            cosmetics.every(slot => look[slot] === set[slot]) &&
              look.aura === set.aura &&
              look.atmosphere === set.atmosphere,
          ),
        )
        return
      }
      const index = category === 'effects' ? (look[layer] ?? 0) : selected(category)
      b.setAttribute('aria-pressed', String(index === i))
      if (category === 'eyes') paintPortrait(b.querySelector('canvas')!, { ...look, eyes: i }, art, 'face')
    })
  }

  function browse(next: Category) {
    category = next
    const roster = next === 'mobile'
    ability.hidden = !roster
    list.hidden = roster || next === 'effects'
    layers.hidden = next !== 'effects'
    byId('shop-tip').textContent = roster
      ? 'Select a shot to see how it works'
      : next === 'effects'
        ? layer === 'backdrop' || layer === 'frame'
          ? 'Shown outside battle'
          : 'Mix effect layers freely'
        : next === 'collections'
          ? 'Includes aura and atmosphere'
          : 'Cosmetic gear  ·  No stat changes'
    tabs.forEach(b => {
      const active = b.dataset.category === next
      b.setAttribute('aria-pressed', String(active))
    })
    shelf.className = next
    shelf.replaceChildren()
    if (next === 'collections') {
      shelf.append(...collections.map(collectionCard))
    } else if (next === 'effects') {
      shelf.classList.add('layer-' + layer)
      shelf.append(...effects[layer].map(effectCard))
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
  controls.forEach((b, i) => {
    b.onclick = () => {
      layer = effectSlots[i]
      browse('effects')
    }
  })
  function clearEffects() {
    for (const key of effectSlots) delete look[key]
  }
  byId('clear-effects').onclick = () => {
    clearEffects()
    refresh()
  }
  tabs.forEach(b => {
    b.onclick = () => browse(b.dataset.category as Category)
  })
  attacks.forEach((b, i) => {
    b.onclick = () => describe(i)
  })
  byId('mount-name').onclick = () => browse('mobile')
  byId('reset-look').onclick = () => {
    clearEffects()
    Object.assign(look, equipped)
    browse(category)
  }
  byId('shuffle').onclick = () => {
    if (category === 'effects') {
      for (const slot of effectSlots) look[slot] = Math.floor(Math.random() * effects[slot].length)
    } else for (const slot of cosmetics) look[slot] = Math.floor(Math.random() * gear[slot].length)
    refresh()
  }
  byId('equip').onclick = () => {
    equip(look)
    panel.close()
  }
  browse(category)
  portraits.show(panel, [look])
}
