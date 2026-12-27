import itemAtlas from './assets/Items.png'
import './ui/base.css'
import './ui/battle.css'
import './ui/panels.css'
import './ui/shop.css'
import './ui/items.css'
import './ui/weather.css'
import { Match, STEP, type Mode, type Weapon } from './game/match'
import { decodeRider, mobiles, mobileStats, pilot, riderId, rival, kits } from './game/riders'
import { items, readPack } from './game/items'
import { arenas, type ArenaId } from './game/terrain'
import { itemMenu, showHomeItems, type Packs } from './ui/items'
import { Controls } from './input'
import { Sound } from './sound'
import { BattleUI } from './ui/battle'
import { weatherMenu } from './ui/weather'
import { byId, icons, text } from './ui/dom'
import { chooseMap, finish, help, panel, pause, shop } from './ui/panels'
import { World } from './view/world'
import { FULL_MAP } from './view/camera'

function read(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

function save(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* Private browsing may disable storage. */ }
}

async function start() {
  const world = await World.create(byId('world') as HTMLCanvasElement)
  const camera = world.camera
  const hud = new BattleUI(world.art)
  const sound = new Sound()
  // Keep the original storage keys so existing profiles survive the title change.
  sound.enabled = read('driftshot.sound') !== 'off'
  const riderKeys = ['driftshot.rider', 'driftshot.second']
  const looks = [pilot, rival].map((fallback, i) => decodeRider(Number(read(riderKeys[i]) ?? -1), fallback))
  const packKeys = ['slopbound.items', 'slopbound.items.second']
  let packs: Packs = [readPack(read(packKeys[0])), readPack(read(packKeys[1]))]
  byId('item-atlas').setAttribute('href', itemAtlas)
  showHomeItems(packs[0])
  let arena: ArenaId = 'bay'
  let game: Match | undefined
  let pausedForHelp = false
  let time = 0
  let previous = performance.now()
  let accumulator = 0
  const inputs = new Controls(world.canvas, camera, sound, () => panel.open ? undefined : game,
    event => world.pointer(event))

  function updateSettings() {
    const settings = [
      ['sound', sound.enabled ? 'volume-2' : 'volume-x', sound.enabled ? 'Mute sound' : 'Enable sound'],
      ['fullscreen', document.fullscreenElement ? 'minimize' : 'maximize',
        document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'],
    ]
    for (const [action, icon, label] of settings) {
      document.querySelectorAll<HTMLButtonElement>('[data-action="' + action + '"]').forEach(b => {
        b.hidden = action === 'fullscreen' && !document.fullscreenEnabled
        b.innerHTML = '<i data-lucide="' + icon + '"></i>'
        b.title = label
        b.setAttribute('aria-label', label)
      })
    }
    icons()
  }

  function updateHome() {
    const mobile = looks[0].mobile
    text(byId('mobile-name'), mobile)
    const { signature, maxHp, maxFuel, shield } = kits[mobile]
    text(byId('mobile-shot'), signature.name)
    text(byId('home-hp'), String(maxHp))
    text(byId('home-fuel'), String(maxFuel))
    byId('home-shield').hidden = !shield
    text(byId('home-shield-value'), String(shield ?? 0))
    byId('mobile-name').parentElement!.title = mobile + ' · ' + mobileStats(mobile)
  }

  function setLook() {
    const side = game?.side ?? 0
    const look = looks[side]
    save(riderKeys[side], String(riderId(look)))
    game?.outfit(look)
    updateHome()
  }

  function draw(delta: number) {
    if (game) {
      world.battle(game, time, inputs.dragging)
      hud.draw(game, camera, delta)
    } else world.lobby(looks[0], time)
  }

  function resize() {
    world.resize(byId('hero-slot'), byId('controls'), arena)
    if (panel.open) draw(0)
  }

  function selectMap(id: ArenaId) {
    arena = id
    const name = arenas[id].name
    text(byId('home-map'), name)
    text(byId('battle-map'), name)
    document.title = 'Slopbound · ' + name
    world.canvas.setAttribute('aria-label', name + ' battlefield. Drag the red needle or use W and S to aim.')
    resize()
  }

  function enter(mode?: Mode) {
    inputs.clear(game)
    panel.close()
    pausedForHelp = false
    const opponent = mode === 'local' ? looks[1] : undefined
    game = mode ? new Match(mode, Math.floor(Math.random() * 2 ** 32), looks[0], opponent, packs, arena) : undefined
    byId('home').hidden = !!game
    byId('battle').hidden = !game
    world.canvas.style.cursor = ''
    resize()
    if (game) camera.reset(game)
    hud.reset()
    previous = performance.now()
    accumulator = 0
  }

  function openPause() {
    if (!game || game.phase === 'finished') return
    inputs.clear(game)
    pause()
    updateSettings()
  }

  function close() {
    if (pausedForHelp) {
      pausedForHelp = false
      openPause()
    } else if (game?.phase === 'finished') enter()
    else panel.close()
  }

  function useSlot(slot: number) {
    if (!game?.ready) return
    const p = game.active.items.find(p => slot >= p.slot && slot < p.slot + items[p.id].slots)
    const message = p ? game.arm(p.id, p.slot) : 'Empty slot'
    hud.notify(message ?? '', message ? 1.6 : 0)
  }

  function act(action: string) {
    switch (action) {
      case 'next': case 'previous': {
        const idx = mobiles.indexOf(looks[0].mobile)
        looks[0].mobile = mobiles[(idx + (action === 'next' ? 1 : mobiles.length - 1)) % mobiles.length]
        setLook()
        break
      }
      case 'turn':
        if (game?.ready) {
          inputs.clear()
          game.turnAround()
        }
        break
      case 'sound':
        sound.enabled = !sound.enabled
        sound.unlock()
        save('driftshot.sound', sound.enabled ? 'on' : 'off')
        updateSettings()
        break
      case 'fullscreen':
        if (document.fullscreenElement) void document.exitFullscreen()
        else void document.documentElement.requestFullscreen().catch(() => {})
        break
      case 'maps':
        chooseMap(world.art, arena, selectMap)
        break
      case 'weather':
        if (!game?.ready) return
        inputs.clear(game)
        hud.notify('', 0)
        weatherMenu(game)
        break
      case 'items':
        if (game && !game.ready) return
        if (game?.weather.kind === 'eclipse') {
          hud.notify('Eclipse locks items')
          return
        }
        inputs.clear(game)
        hud.notify('', 0)
        itemMenu(packs, game, next => {
          packs = next
          packs.forEach((pack, i) => save(packKeys[i], JSON.stringify(pack)))
          byId('item-atlas').setAttribute('href', itemAtlas)
  showHomeItems(packs[0])
        })
        break
      case 'shop': case 'roster': {
        if (game && !game.ready) return
        inputs.clear(game)
        const side = game?.side ?? 0
        shop(looks[side], world.art, arena, action, look => {
          looks[side] = look
          setLook()
        })
        break
      }
      case 'help':
        pausedForHelp = !!game
        help(world.art)
        break
      case 'menu': openPause(); break
      case 'home': enter(); break
      case 'restart': if (game) enter(game.mode); break
      case 'close': close(); break
      case 'zoom-in': camera.adjust(.1); break
      case 'zoom-out': camera.adjust(-.1); break
      case 'full-map': camera.requested = FULL_MAP; break
    }
  }

  window.addEventListener('pointerdown', () => sound.unlock(), { capture: true })
  document.addEventListener('click', event => {
    const b = (event.target as Element).closest('button')
    if (!b || b.disabled || b.dataset.hold) return
    const { action, mode, weapon } = b.dataset
    if (b.matches('#quick-items button')) useSlot(Number(b.dataset.slot))
    if (mode) enter(mode as Mode)
    if (action) act(action)
    if (weapon && game?.ready) {
      game.select(weapon as Weapon)
      if (matchMedia('(hover: none)').matches) hud.notify(kits[game.active.loadout.mobile][game.active.weapon].name)
    }
    sound.play('click')
  })
  panel.addEventListener('cancel', event => { event.preventDefault(); close() })
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    sound.unlock()
    if (e.code === 'KeyM') { act('sound'); return }
    if (panel.open) {
      if (e.code === 'KeyR' && game?.phase === 'finished') act('restart')
      else if (e.code === 'KeyG' && panel.classList.contains('weather-menu')) close()
      else if (e.code === 'KeyI' && panel.classList.contains('item-menu')) close()
      else if (e.code === 'KeyP' || ((e.code === 'KeyC' || e.code === 'KeyV') && panel.classList.contains('shop'))) close()
      return
    }
    if (e.code === 'KeyI') { act('items'); return }
    if (e.code === 'KeyC') { act('shop'); return }
    if (e.code === 'KeyV') { act('roster'); return }
    if (!game) {
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') act(e.code === 'ArrowRight' ? 'next' : 'previous')
      return
    }
    if (/^Digit[4-9]$/.test(e.code)) { useSlot(Number(e.code.slice(-1)) - 4); return }
    switch (e.code) {
      case 'Escape': case 'KeyP': e.preventDefault(); openPause(); break
      case 'KeyR': act('restart'); break
      case 'KeyG': act('weather'); break
      case 'KeyF': act('turn'); break
      case 'Digit1': game.select('bolt'); break
      case 'Digit2': game.select('signature'); break
      case 'Digit3':
        if (game.ready && !game.superReady) hud.notify('Fire ' + (2 - game.active.energy) + ' more to charge your super')
        game.select('super')
        break
      case 'Digit0': act('full-map'); break
      case 'Minus': act('zoom-out'); break
      case 'Equal': act('zoom-in'); break
    }
  })
  window.addEventListener('blur', () => {
    inputs.clear(game)
    if (game && !panel.open) openPause()
  })
  window.addEventListener('resize', resize)
  document.addEventListener('fullscreenchange', updateSettings)
  world.canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    if (game && !panel.open) openPause()
    text(byId('loading'), 'Restoring graphics…')
    byId('loading').hidden = false
  })
  world.canvas.addEventListener('webglcontextrestored', () => {
    draw(0)
    byId('loading').hidden = true
  })

  function frame(now: number) {
    const elapsed = Math.max(0, Math.min(.1, (now - previous) / 1000))
    previous = now
    if (!panel.open) {
      time += elapsed
      if (game) {
        accumulator += elapsed
        while (accumulator >= STEP) {
          sound.play(inputs.tick(game), game)
          camera.follow(game)
          accumulator -= STEP
        }
      }
      draw(elapsed)
      if (game?.phase === 'finished') finish(game, world.art)
    }
    requestAnimationFrame(frame)
  }

  updateSettings()
  const request = new URLSearchParams(location.hash.slice(1))
  const trial = mobiles.find(name => name === request.get('practice'))
  if (trial) looks[0].mobile = trial
  updateHome()
  selectMap(arena)
  enter(trial ? 'practice' : undefined)
  const weapon = request.get('weapon')
  if (trial && game) {
    if (weapon === 'bolt' || weapon === 'super') game.select(weapon)
    const angle = Number(request.get('angle')), wind = Number(request.get('wind'))
    if (request.has('angle') && Number.isInteger(angle)) game.aim(angle)
    if (request.has('wind') && Number.isInteger(wind) && Math.abs(wind) <= 8) game.wind = wind
  }
  frame(performance.now())
  byId('loading').hidden = true
}

start().catch(error => {
  console.error(error)
  text(byId('loading'), 'Unable to start Slopbound. Reload to try again.')
})
