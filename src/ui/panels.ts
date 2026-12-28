import tuning from '../game-feel.tuning.json'
import { mobiles, kits } from '../game/riders'
import type { Portraits } from '../view/portraits'
import type { Match } from '../game/match'
import { arenas, arenaIds, type ArenaId } from '../game/terrain'
import { paintArena } from '../view/island'
import { paintTile, type Art } from '../view/atlas'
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

export const portrait = '<canvas class="portrait" width="512" height="512"></canvas>'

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
        <dt>Fire<kbd>Space</kbd></dt><dd>Hold to charge and release to fire.${tuning.chargeChimes.enabled ? ' Rising chimes mark power levels.' : ''} The red triangle shows your last power.</dd>
        <dt>Weapon<kbd>1 / 2 / 3</kbd></dt><dd>Choose a basic shot, signature shot or super. Fire twice to charge a super. In Practice, supers are always ready.</dd>
        <dt>Move<kbd>A / D</kbd></dt><dd>Use the arrows beside the fuel bar. Each unit of movement costs one fuel. Your tank refills every turn. Practice gives you unlimited fuel.</dd>
        <dt>Turn<kbd>F</kbd></dt><dd>Face the other way without moving or using fuel.</dd>
        <dt>Items<kbd>I</kbd></dt><dd>Open the backpack to check your items. Pack six slots per rider from home. Practice lets you try any item without spending it.</dd>
        <dt>Arm item<kbd>4 – 9</kbd></dt><dd>Tap a slot to arm or disarm an item. Two-slot items accept either key. Release Fire to use it and reveal it to your opponent.</dd>
        <dt>Wind</dt><dd>The arrow points where the wind pushes your shot. The number shows its strength. Upward wind keeps shots aloft longer. Downward wind brings them down sooner.</dd>
        <dt>Weather<kbd>G</kbd></dt><dd>Tap the forecast beside the wind dial. Each match starts with four clear turns. Clear returns after two or three effects lasting two turns each. In Practice, pick an effect to keep it until you choose another.</dd>
        <dt>Zoom<kbd>Wheel / 0</kbd></dt><dd>Use + and − to zoom. Tap the percentage or press 0 to fit the full map.</dd>
        <dt>Mobiles<kbd>V</kbd></dt><dd>Check HP, fuel and shots. Offline, you can switch while aiming. Switching in a duel never restores HP, shields or fuel.</dd>
        <dt>Avatar Shop<kbd>C</kbd></dt><dd>Change your look from home, in a room or while aiming offline. Try a collection, mix layers under Effects and choose Equip look to save.</dd>
        <dt>Menu<kbd>P</kbd></dt><dd>Pause an offline match or open the duel menu. The online turn clock keeps running.</dd>
        <dt>Restart / sound<kbd>R / M</kbd></dt><dd>Restart an offline match or toggle sound.</dd>
      </dl>
    </section>
    <section id="rules-guide" tabindex="0" hidden>
      <dl>
        <dt>Maps</dt><dd>Choose a map at home or in your room. Flags mark the starting positions. On Moonwake, breaking the arch drops riders onto the deck. Break the hull for a ring out.</dd>
        <dt>Online duels</dt><dd>Pick your gear in the room. The guest readies up and the host starts the match. You have 20 seconds per turn. Miss three turns in a row and you forfeit. Offline modes have unlimited aim time.</dd>
        <dt>Delay</dt><dd>The rider with less total delay goes next. A quick shot can earn another turn. Ties pass to the other rider.</dd>
        <dt>Portals</dt><dd>Swap Gate trades places. Aim Teleport at open ground to move there. A blocked landing or miss spends the item and leaves you in place. Both replace your shot and keep your super charge.</dd>
        <dt>Sudden ×2</dt><dd>Damage doubles from round six outside Practice.</dd>
        <dt>Health</dt><dd>The score shows current and maximum HP. Repairs stop at your mobile’s maximum. The green bar turns red at a quarter health.</dd>
        <dt>Shields</dt><dd>Blue on the health bar absorbs hits before HP and restores up to 5 points on your turn. Rune’s Practice target starts with a shield.</dd>
        <dt>Frost</dt><dd>Each snowflake adds 12% to physical hits, up to three stacks. Try following Floe’s snowball with an ice lance.</dd>
        <dt>Mines</dt><dd>Blue rings mark Player 1’s walkers and red rings mark Player 2’s. Green lights turn red when an enemy is in range. Walkers advance on each launch and explode on contact. Each rider can keep six.</dd>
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
    <div class="settings">
      <button class="disc" data-action="sound"></button>
      <input class="volume" type="range" id="volume" aria-label="Volume" min="0" max="100">
      <output for="volume" id="volume-value"></output>
      <button class="disc" data-action="fullscreen"></button>
    </div>`,
  )
}

export function finish(game: Match, portraits: Portraits) {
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
      <b class="pilot"><span data-shine="${left.loadout.nameplate ?? 0}">${solo ? 'You' : 'Player 1'}</span> <strong>${left.hp} HP</strong></b>
      <b class="rival"><span data-shine="${right.loadout.nameplate ?? 0}">${solo ? 'CPU' : 'Player 2'}</span> <strong>${right.hp} HP</strong></b>
    </div>
    <div class="two">${home}<button class="button primary" autofocus data-action="restart"><i data-lucide="refresh-cw"></i>Rematch</button></div>`,
  )
  portraits.show(
    panel,
    riders.map(r => r.loadout),
  )
}
