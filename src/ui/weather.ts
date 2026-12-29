import type { Match } from '../game/match'
import { WIDTH } from '../game/terrain'
import { halfWidth, skies, type Cell, type Weather } from '../game/weather'
import type { Wind } from '../game/wind'
import { byId } from './dom'
import { close, content, panel } from './panels'

const symbols: Record<Weather, string> = {
  clear: `<circle cx="31" cy="16" r="12" fill="#ffb320"/>
    <circle cx="29" cy="14" r="8" fill="#fff68a" stroke="none"/>
    <path fill="#90cfff" d="M12 40C0 39 1 24 11 23C13 10 32 11 33 24C45 22 49 39 36 40Z"/>
    <path fill="#fff" stroke="none" d="M11 34C2 32 9 23 15 26C14 14 31 14 30 27C37 21 46 32 35 34Z"/>`,
  force: `<path fill="#ff9621" d="M24 2L30 11L42 6L38 19L47 25L37 30L41 42L29 37L23 46L18 36L6 41L10 29L1 23L11 18L7 6L19 11Z"/>
    <circle cx="24" cy="24" r="12" fill="#fff07a" stroke="#ae4b17"/>
    <path stroke="none" fill="#fff" d="M14 24Q16 13 27 15L20 20Z"/>`,
  tornado: `<path fill="#55b9ff" d="M5 9Q24 0 44 9L40 16L33 19L37 23L27 30L31 33L15 45L17 34L10 30L16 25L6 22L10 17Z"/>
    <g fill="none" stroke="#e2ffff" stroke-width="3"><path d="M10 11Q24 6 40 11Q31 15 18 14M10 20Q15 22 30 18M16 29L32 23M19 35L25 32"/></g>`,
  lightning: `<path fill="#818ce7" d="M10 29C0 27 0 15 10 14C11 3 28 0 33 12C46 8 50 29 37 29Z"/>
    <path fill="#d3f6ff" stroke="none" d="M8 21Q4 16 14 16Q16 4 27 10Q20 10 19 18Z"/>
    <path fill="#ffcf1e" d="M23 14L37 14L28 25L36 25L15 46L20 31L12 31Z"/>
    <path stroke="none" fill="white" d="M24 16H31L18 28Z"/>`,
  orbit: `<g transform="rotate(-28 24 24)">
    <path fill="#3785ed" d="M3 15H15V32H3ZM33 15H45V32H33Z"/>
    <path stroke="#99e9ff" stroke-width="1.6" d="M9 16V31M39 16V31M4 23H14M34 23H44"/>
    <path fill="#ffbb32" d="M15 13L24 5L33 13V30L24 39L15 30Z"/>
    <circle cx="24" cy="23" r="9" fill="#f3f8ff"/><circle cx="24" cy="24" r="5.5" fill="#1acefa"/>
    <path stroke="white" d="M21 22L23 21"/></g>`,
  meteor: `<path fill="#ff6022" d="M44 3L36 22L44 18Q35 42 21 43L5 28Q7 15 26 7L23 14Z"/>
    <path stroke="none" fill="#fff260" d="M37 11L22 33L12 24L19 17L18 22Z"/>
    <circle cx="17" cy="30" r="13" fill="#c35c41"/><path fill="#ffb263" stroke="none" d="M6 31Q8 16 24 21L17 24Z"/>
    <path stroke="#632f53" stroke-width="5" d="M14 33L12 32M22 28L21 27M21 37L20 37"/>`,
  moon: `<path fill="#87ecbb" d="M30 4A20 20 0 1 0 45 33Q32 37 24 26Q17 13 30 4Z"/>
    <path d="M10 24Q11 14 19 11" fill="none" stroke="#ffffd4" stroke-width="3"/>
    <path fill="#fcffb5" d="M34 7L37 15L45 18L37 21L34 29L31 21L23 18L31 15Z"/>`,
  eclipse: `<circle fill="#ff7b39" cx="24" cy="24" r="20"/>
    <circle fill="#fff7a4" stroke="none" cx="22" cy="22" r="17"/>
    <circle fill="#272044" cx="26" cy="25" r="15"/>
    <path d="M11 3L14 10L21 12L14 15L11 22L9 15L2 12L9 10Z" stroke-width="1.5" fill="white"/>`,
}

function icon(kind: Weather) {
  return `<svg viewBox="-1 -1 50 50" fill="none" stroke="#1f1734" stroke-width="2.6" stroke-linejoin="round"
    stroke-linecap="round" aria-hidden="true">${symbols[kind]}</svg>`
}

function turns(n: number) {
  return n === 1 ? '1 turn' : n + ' turns'
}

const directions = ['right', 'up-right', 'up', 'up-left', 'left', 'down-left', 'down', 'down-right']

export function windLabel(wind: Wind) {
  if (!wind.strength) return 'Calm'
  const direction = directions[Math.round(wind.angle / 45) % 8]
  return `Wind ${wind.strength} ${direction} (${wind.angle}°)`
}

function location(cell: Cell) {
  const area =
    halfWidth(cell.kind) || cell.kind === 'orbit'
      ? cell.x < WIDTH * 0.45
        ? 'Left'
        : cell.x > WIDTH * 0.55
          ? 'Right'
          : 'Center'
      : 'Both riders'
  return cell.gust ? area + ' · ' + windLabel(cell.gust) : area
}

export function paintForecast(game: Match) {
  const button = byId('forecast')
  const dial = byId('weather')
  const wind = game.wind
  const label = windLabel(wind)
  dial.dataset.wind = String(wind.strength)
  dial.dataset.angle = String(wind.angle)
  dial.style.setProperty('--direction', -wind.angle + 'deg')
  dial.setAttribute('aria-label', label)
  byId('wind').textContent = String(wind.strength)
  const { kind } = game.weather
  const practice = game.mode === 'practice'
  const { name, tip } = skies[kind]
  const left = turns(game.weather.endsAt - game.turn)
  const future = game.forecast.slice(1)
  const next = future.map(cell => skies[cell.kind].name + ' · ' + location(cell)).join(' → ')
  button.dataset.sky = kind
  button.title = label + ' · ' + name + ' · ' + tip + (practice ? ' Change weather (G)' : ' Next up · ' + next)
  button.setAttribute('aria-description', button.title)
  button.innerHTML = `<span class="sky-now">${icon(kind)}
      <span><strong>${name}</strong><small>${practice ? 'Practice' : left}</small></span></span>
    <span class="sky-next">${
      practice
        ? '<strong>Weather</strong><kbd>G</kbd> ▾'
        : '<small>Next</small>' + future.map(c => icon(c.kind)).join('')
    }</span>`
}

export function weatherMenu(game: Match) {
  const practice = game.mode === 'practice'
  const kinds = practice ? (Object.keys(skies) as Weather[]) : game.forecast.map(c => c.kind)
  const tag = practice ? 'button' : 'div'
  const title = practice ? 'Practice weather' : 'Weather forecast'
  const note = practice
    ? 'Pick an effect to keep for every shot.'
    : 'Clear lasts four turns, then each effect lasts two. Wind changes are listed below and last at least four turns. Extra turns count.'
  content(
    'weather-menu',
    `${close}<h2 id="panel-title">${title}</h2><p>${note}</p>
    <div class="sky-list ${practice ? 'pick-sky' : ''}">${kinds
      .map((kind, i) => {
        const { name, tip } = skies[kind]
        const active = kind === game.weather.kind
        let detail = ''
        if (!practice) {
          const when =
            i === 0
              ? 'Now · ' + turns(game.weather.endsAt - game.turn) + ' left'
              : 'In ' + turns(game.forecast[i - 1].endsAt - game.turn)
          detail = '<small>' + when + ' · ' + location(game.forecast[i]) + '</small>'
        }
        return `<${tag} class="choice sky-option" ${practice ? `aria-pressed="${active}" aria-label="${name}" aria-describedby="sky-${i}"` : ''}>
        ${icon(kind)}<span><strong>${name}</strong>${detail}<span id="sky-${i}">${practice && kind === 'moon' ? 'Heals 5 HP per turn, 10 for creatures. Practice refills HP.' : tip}</span></span></${tag}>`
      })
      .join('')}</div>
    ${practice ? '' : '<button class="button primary" data-action="close">Back to battle</button>'}`,
  )
  panel.querySelectorAll<HTMLButtonElement>('.sky-option[aria-pressed]').forEach((b, i) => {
    b.onclick = () => {
      game.setWeather(kinds[i])
      panel.close()
    }
  })
}
