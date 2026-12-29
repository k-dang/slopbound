import { displayPoints } from '../game/points'
import tuning from '../game-feel.tuning.json'
import type { Portraits } from '../view/portraits'
import type { Match } from '../game/match'
import { MAX_VOLLEY_DAMAGE } from '../game/flight'
import { arenas, arenaIds, type ArenaId } from '../game/terrain'
import { paintArena } from '../view/island'
import type { Art } from '../view/atlas'
import { byId, icons } from './dom'

export const panel = byId('panel') as HTMLDialogElement

export const close =
  '<button class="disc close" data-action="close" aria-label="Close"><i data-lucide="x"></i></button>'
const home = '<button class="button" data-action="home"><i data-lucide="house"></i>Home</button>'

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

export function help() {
  content(
    'help',
    `${close}<h2 id="panel-title">How to play</h2>
    <nav aria-label="Help topics">
      <button class="button" aria-controls="controls-guide" aria-pressed="true">Controls</button>
      <button class="button" aria-controls="rules-guide" aria-pressed="false">Battle rules</button>
    </nav>
    <section id="controls-guide" tabindex="0">
      <p>Knock your opponent off the map or bring their HP to zero. Check the wind before you fire.</p>
      <dl>
        <dt>Angle<kbd>W / S</kbd></dt><dd>Drag the red needle or use the angle buttons to aim.</dd>
        <dt>Fire<kbd>Space</kbd></dt><dd>Hold to charge and release to fire.${tuning.chargeChimes.enabled ? ' Rising chimes mark power levels.' : ''} The red triangle shows your last power.</dd>
        <dt>Weapon<kbd>1 / 2 / 3</kbd></dt><dd>Choose a basic shot, a signature shot or a super (ready after two shots).</dd>
        <dt>Move<kbd>A / D</kbd></dt><dd>Use the arrows to move left or right while you have fuel.</dd>
        <dt>Turn<kbd>F</kbd></dt><dd>Face the other way without spending fuel.</dd>
        <dt>Items<kbd>I</kbd></dt><dd>Open your backpack to check your items.</dd>
        <dt>Arm item<kbd>4 – 9</kbd></dt><dd>Tap a slot to arm or disarm an item for your next shot.</dd>
        <dt>Wind</dt><dd>The arrow shows wind direction. The number shows wind strength.</dd>
        <dt>Weather<kbd>G</kbd></dt><dd>Tap the forecast beside the wind dial to see upcoming effects.</dd>
        <dt>Zoom<kbd>Wheel / 0</kbd></dt><dd>Use + and − to zoom. Tap the percentage or press 0 to fit the full map.</dd>
        <dt>Mobiles<kbd>V</kbd></dt><dd>Check HP, fuel and shots, or switch mobiles while aiming offline.</dd>
        <dt>Avatar Shop<kbd>C</kbd></dt><dd>Customize your rider.</dd>
        <dt>Menu<kbd>P</kbd></dt><dd>Pause an offline match. Online, the turn clock keeps running.</dd>
        <dt>Restart / sound<kbd>R / M</kbd></dt><dd>Restart an offline match or toggle sound.</dd>
      </dl>
    </section>
    <section id="rules-guide" tabindex="0" hidden>
      <dl>
        <dt>Online duels</dt><dd>You have 20 seconds per turn. Miss three turns in a row and you forfeit.</dd>
        <dt>Delay</dt><dd>The rider with less total delay goes next. A quick shot can earn another turn. Ties pass to the other rider.</dd>
        <dt>Damage limit</dt><dd>One attack deals at most ${displayPoints(MAX_VOLLEY_DAMAGE)} damage per rider, including follow-up shots and weather strikes.</dd>
        <dt>Sudden ×2</dt><dd>In solo matches and duels, damage doubles starting in round six. The damage limit still applies.</dd>
        <dt>Health &amp; shields</dt><dd>The blue shield absorbs damage before you lose HP. It recovers up to ${displayPoints(3)} points on your turn.</dd>
      </dl>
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
      <button class="button" data-action="help"><svg class="menu-art" aria-hidden="true"><use href="#art-scroll"/></svg>How to play</button>
      ${home}`
      }
    </div>
    <div class="settings">
      <button class="disc" data-action="sound"></button>
      <div class="mixer">
        <label>Effects<input class="volume" type="range" name="effects" aria-label="Effects volume"><output></output></label>
        <label>Music<input class="volume" type="range" name="music" aria-label="Music volume"><output></output></label>
      </div>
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
      <b class="pilot"><span data-shine="${left.loadout.nameplate ?? 0}">${solo ? 'You' : 'Player 1'}</span> <strong>${displayPoints(left.hp)} HP</strong></b>
      <b class="rival"><span data-shine="${right.loadout.nameplate ?? 0}">${solo ? 'CPU' : 'Player 2'}</span> <strong>${displayPoints(right.hp)} HP</strong></b>
    </div>
    <div class="two">${home}<button class="button primary" autofocus data-action="restart"><i data-lucide="refresh-cw"></i>Rematch</button></div>`,
  )
  portraits.show(
    panel,
    riders.map(r => r.loadout),
  )
}
