import { displayPoints } from '../game/points'
import type { Match } from '../game/match'
import { WIDTH } from '../game/terrain'
import { halfWidth, skies, type Cell, type Weather } from '../game/weather'
import type { Wind } from '../game/wind'
import { byId, sheetIcon } from './dom'
import { close, content, panel } from './panels'

const symbols = Object.keys(skies)

function icon(kind: Weather) {
  return sheetIcon(18 + symbols.indexOf(kind))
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
        ${icon(kind)}<span><strong>${name}</strong>${detail}<span id="sky-${i}">${practice && kind === 'moon' ? `Heals ${displayPoints(5)} HP per turn, ${displayPoints(10)} for creatures. Practice refills HP.` : tip}</span></span></${tag}>`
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
