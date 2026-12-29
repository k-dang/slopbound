import { displayPoints } from './game/points'
import './ui/home.css'
import './ui/battle.css'
import './ui/panels.css'
import './ui/shop.css'
import './ui/items.css'
import './ui/weather.css'
import './ui/multiplayer.css'
import { Match, STEP, type Mode, type Weapon } from './game/match'
import { decodeRider, mobiles, mobileStats, pilot, riderId, rival, kits } from './game/riders'
import { items, readPack } from './game/items'
import { arenas, type ArenaId } from './game/terrain'
import { itemMenu, showHomeItems, type Packs } from './ui/items'
import { Controls } from './input'
import { Sound } from './sound'
import { BattleUI } from './ui/battle'
import { weatherMenu } from './ui/weather'
import { byId, icons, read, save, text } from './ui/dom'
import { Multiplayer } from './ui/multiplayer'
import type { Duel } from './online/duel'
import { chooseMap, finish, help, panel, pause } from './ui/panels'
import { shop } from './ui/shop'
import { Portraits } from './view/portraits'
import { paintTile } from './view/atlas'
import { paintArena } from './view/island'
import { World } from './view/world'
import { FULL_MAP } from './view/camera'

async function start() {
  const progress = byId('loading-progress') as HTMLProgressElement
  const world = await World.create(byId('world') as HTMLCanvasElement, (loaded, total) => {
    progress.max = total + 3 // World, portraits and fonts
    progress.value = loaded
  })
  progress.value++
  const portraits = await Portraits.create(world.art)
  progress.value++
  await document.fonts.ready
  progress.value++
  const camera = world.camera
  const hud = new BattleUI(world.art)
  const sound = new Sound()
  // Keep the original storage keys so existing profiles survive the title change.
  function savedLevel(key: string, fallback: number) {
    const value = Number(read(key) ?? fallback)
    return value >= 0 && value <= 100 ? value : fallback
  }
  let effects = savedLevel('slopbound.volume', 100)
  let music = savedLevel('slopbound.music', 30)
  let muted = read('driftshot.sound') === 'off'
  sound.setVolume(muted ? 0 : effects / 100, muted ? 0 : music / 100)
  const riderKeys = ['driftshot.rider', 'driftshot.second']
  const looks = [pilot, rival].map((fallback, i) => decodeRider(Number(read(riderKeys[i]) ?? -1), fallback))
  const packKeys = ['slopbound.items', 'slopbound.items.second']
  let packs: Packs = [readPack(read(packKeys[0])), readPack(read(packKeys[1]))]
  showHomeItems(packs[0])
  let arena: ArenaId = 'bay'
  let selectedMode: Mode = 'solo'
  let game: Match | undefined
  let pausedForHelp = false
  let time = 0
  let previous = performance.now()
  let accumulator = 0
  const online = new Multiplayer(world, sound, () => ({ rider: riderId(looks[0]), pack: packs[0] }), changeOnline)
  const canControl = () => !online.duel || online.duel.canAct
  const inputs = new Controls(
    world.canvas,
    camera,
    sound,
    () => (panel.open || !canControl() ? undefined : game),
    event => world.pointer(event),
  )

  function updateSettings() {
    for (const slider of document.querySelectorAll<HTMLInputElement>('input.volume')) {
      const isMusic = slider.name === 'music'
      slider.value = String(muted ? 0 : isMusic ? music : effects)
      const output = slider.parentElement?.querySelector('output')
      if (output) text(output, slider.value + '%')
      slider.oninput = () => {
        const value = slider.valueAsNumber
        sound.setVolume((isMusic ? effects : value) / 100, (isMusic ? value : music) / 100)
        sound.unlock(game)
        if (output) text(output, slider.value + '%')
      }
      slider.onchange = () => {
        const value = slider.valueAsNumber
        muted = value === 0 && (isMusic ? effects : music) === 0
        if (!muted) {
          if (isMusic) music = value
          else effects = value
          save(isMusic ? 'slopbound.music' : 'slopbound.volume', slider.value)
        }
        applySound()
      }
    }
    const settings = [
      ['sound', muted ? 'volume-x' : 'volume-2', muted ? 'Enable sound' : 'Mute sound'],
      [
        'fullscreen',
        document.fullscreenElement ? 'minimize' : 'maximize',
        document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen',
      ],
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

  const hpMeter = byId('hp-meter') as HTMLMeterElement
  const fuelMeter = byId('fuel-meter') as HTMLMeterElement
  hpMeter.max = Math.max(...mobiles.map(name => displayPoints(kits[name].maxHp)))
  fuelMeter.max = Math.max(...mobiles.map(name => kits[name].maxFuel))
  const fleet = mobiles.map(mobile => {
    const button = document.createElement('button')
    const tile = document.createElement('canvas')
    button.className = 'choice'
    tile.setAttribute('aria-hidden', 'true')
    tile.width = 192
    tile.height = 128
    paintTile(tile, world.art.cast.mounts[mobile].texture)
    button.append(tile, mobile)
    button.onclick = () => {
      looks[0].mobile = mobile
      setLook()
    }
    byId('fleet').append(button)
    return button
  })

  function updateHome() {
    const mobile = looks[0].mobile
    fleet.forEach((button, i) => button.setAttribute('aria-pressed', String(mobiles[i] === mobile)))
    text(byId('mobile-name'), mobile)
    byId('mobile-name').dataset.shine = String(looks[0].nameplate ?? 0)
    const { signature, maxHp, maxFuel, shield } = kits[mobile]
    text(byId('mobile-shot'), signature.name)
    hpMeter.value = displayPoints(maxHp)
    fuelMeter.value = maxFuel
    text(byId('home-hp'), String(displayPoints(maxHp)))
    text(byId('home-fuel'), String(maxFuel))
    byId('home-shield').hidden = !shield
    text(byId('home-shield-value'), String(displayPoints(shield ?? 0)))
    byId('mobile-name').parentElement!.title = mobile + ' · ' + mobileStats(mobile)
  }

  function setLook() {
    const side = game?.side ?? 0
    const look = looks[side]
    save(riderKeys[side], String(riderId(look)))
    game?.outfit(look)
    if (game) sound.prepare(game)
    online.equip()
    updateHome()
  }

  function draw(delta: number) {
    if (game) {
      world.battle(game, time, inputs.dragging, online.duel?.mine)
      hud.draw(game, camera, delta, online.duel)
    } else if (online.visible) online.draw(time)
    else world.showcase(arena, looks, time)
  }

  function resize() {
    const seats = online.inLobby ? online.platforms : game || online.visible ? [] : [byId('hero-slot')]
    world.resize(byId('riders'), seats)
  }

  function updateLocation() {
    const name = arenas[game?.terrain.id ?? arena].name
    text(byId('battle-map'), name)
    document.title = 'Slopbound · ' + (online.visible ? 'Multiplayer' : name)
    world.canvas.setAttribute(
      'aria-label',
      online.visible ? 'Multiplayer' : name + ' battlefield. Drag the red needle or use W and S to aim.',
    )
  }

  function selectMap(id: ArenaId) {
    arena = id
    text(byId('home-map'), arenas[arena].name)
    paintArena(document.querySelector<HTMLCanvasElement>('#home .map-preview canvas')!, world.art, arena)
    updateLocation()
  }

  byId('start-match').onclick = () => enter(selectedMode)

  function enter(mode?: Mode) {
    const opponent = mode === 'local' ? looks[1] : undefined
    show(mode ? new Match(mode, Math.floor(Math.random() * 2 ** 32), looks[0], opponent, packs, arena) : undefined)
  }

  function changeOnline(duel?: Duel, notice?: string) {
    const reset = !duel || inputs.duel?.battle.id !== duel.battle.id
    inputs.duel = duel
    show(duel?.game, reset)
    if (notice) hud.notify(notice)
  }

  function show(next?: Match, reset = true) {
    inputs.clear(game)
    panel.close()
    pausedForHelp = false
    game = next
    sound.playMusic(game)
    if (game) sound.prepare(game)
    byId('home').hidden = !!game || online.visible
    byId('battle').hidden = !game
    byId('battle').classList.toggle('online', !!online.duel)
    world.canvas.style.cursor = ''
    if (reset) {
      updateLocation()
      text(byId('clock-label'), online.duel ? 'Time left' : 'Aim time')
      resize()
      if (game) camera.reset(game)
    }
    hud.reset()
    previous = performance.now()
    accumulator = 0
  }

  function openPause() {
    if (!game || game.phase === 'finished') return
    inputs.clear(game)
    pause(!!online.duel)
    updateSettings()
  }

  function applySound() {
    sound.setVolume(muted ? 0 : effects / 100, muted ? 0 : music / 100)
    sound.unlock(game)
    save('driftshot.sound', muted ? 'off' : 'on')
    updateSettings()
  }

  function close() {
    if (pausedForHelp) {
      pausedForHelp = false
      openPause()
    } else if (game?.phase === 'finished' && !online.duel) enter()
    else panel.close()
  }

  function useSlot(slot: number) {
    if (!game?.ready || !canControl()) return
    const p = game.active.items.find(p => slot >= p.slot && slot < p.slot + items[p.id].slots)
    const message = p ? game.arm(p.id, p.slot) : 'Empty slot'
    hud.notify(message ?? '', message ? 1.6 : 0)
  }

  function act(action: string) {
    switch (action) {
      case 'next':
      case 'previous': {
        const idx = mobiles.indexOf(looks[0].mobile)
        looks[0].mobile = mobiles[(idx + (action === 'next' ? 1 : mobiles.length - 1)) % mobiles.length]
        setLook()
        break
      }
      case 'turn':
        if (game?.ready && canControl()) {
          inputs.clear()
          game.turnAround()
          online.duel?.flush()
        }
        break
      case 'sound':
        muted = !muted
        applySound()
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
        if ((game && (!game.ready || !canControl())) || (online.visible && !online.editable)) return
        if (game?.weather.kind === 'eclipse') {
          hud.notify('Eclipse locks items')
          return
        }
        inputs.clear(game)
        hud.notify('', 0)
        itemMenu(
          packs,
          game,
          next => {
            packs = next
            packs.forEach((pack, i) => save(packKeys[i], JSON.stringify(pack)))
            showHomeItems(packs[0])
            online.equip()
          },
          online.visible || !!online.duel,
        )
        break
      case 'shop':
      case 'roster': {
        if (online.duel || (game && !game.ready) || (online.visible && !online.editable)) return
        inputs.clear(game)
        const side = game?.side ?? 0
        const map = game?.terrain.id ?? (online.inLobby ? online.arena : arena)
        shop(looks[side], world.art, portraits, map, action, look => {
          looks[side] = look
          setLook()
        })
        break
      }
      case 'help':
        pausedForHelp = !!game
        help()
        break
      case 'menu':
        openPause()
        break
      case 'home':
        enter()
        break
      case 'restart':
        if (game && !online.duel) enter(game.mode)
        break
      case 'surrender':
        online.surrender()
        panel.close()
        break
      case 'close':
        close()
        break
      case 'zoom-in':
        camera.adjust(0.1)
        break
      case 'zoom-out':
        camera.adjust(-0.1)
        break
      case 'full-map':
        camera.requested = FULL_MAP
        break
    }
  }

  window.addEventListener('pointerdown', () => sound.unlock(game), { capture: true })
  document.addEventListener('click', event => {
    const b = (event.target as Element).closest('button')
    if (!b || b.disabled || b.dataset.hold) return
    const { action, mode, weapon } = b.dataset
    if (b.matches('#quick-items button')) useSlot(Number(b.dataset.slot))
    if (mode) {
      selectedMode = mode as Mode
      document.querySelectorAll('[data-mode]').forEach(el => el.setAttribute('aria-pressed', String(el === b)))
    }
    if (action) act(action)
    if (weapon && game?.ready && canControl()) {
      game.select(weapon as Weapon)
      if (matchMedia('(hover: none)').matches) hud.notify(kits[game.active.loadout.mobile][game.active.weapon].name)
    }
  })
  panel.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })
  window.addEventListener('keydown', e => {
    if ((e.target instanceof HTMLInputElement && e.target.type !== 'range') || e.target instanceof HTMLSelectElement)
      return
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    sound.unlock(game)
    if (e.code === 'KeyM') {
      act('sound')
      return
    }
    if (panel.open) {
      if (e.code === 'KeyR' && game?.phase === 'finished') act('restart')
      else if (e.code === 'KeyG' && panel.classList.contains('weather-menu')) close()
      else if (e.code === 'KeyI' && panel.classList.contains('item-menu')) close()
      else if (e.code === 'KeyP' || ((e.code === 'KeyC' || e.code === 'KeyV') && panel.classList.contains('shop')))
        close()
      return
    }
    if (online.visible && !online.inLobby) {
      if (e.code === 'Escape') online.home()
      return
    }
    if (e.code === 'KeyI') {
      act('items')
      return
    }
    if (e.code === 'KeyC') {
      act('shop')
      return
    }
    if (e.code === 'KeyV') {
      act('roster')
      return
    }
    if (online.visible) return
    if (!game) {
      if (e.target instanceof HTMLInputElement) return
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') act(e.code === 'ArrowRight' ? 'next' : 'previous')
      return
    }
    if (!canControl() && /^Digit[1-9]$/.test(e.code)) return
    if (/^Digit[4-9]$/.test(e.code)) {
      useSlot(Number(e.code.slice(-1)) - 4)
      return
    }
    switch (e.code) {
      case 'Escape':
      case 'KeyP':
        e.preventDefault()
        openPause()
        break
      case 'KeyR':
        act('restart')
        break
      case 'KeyG':
        act('weather')
        break
      case 'KeyF':
        act('turn')
        break
      case 'Digit1':
        game.select('bolt')
        break
      case 'Digit2':
        game.select('signature')
        break
      case 'Digit3':
        if (game.ready && !game.superReady)
          hud.notify('Fire ' + (2 - game.active.energy) + ' more to charge your super')
        game.select('super')
        break
      case 'Digit0':
        act('full-map')
        break
      case 'Minus':
        act('zoom-out')
        break
      case 'Equal':
        act('zoom-in')
        break
    }
  })
  window.addEventListener('blur', () => {
    inputs.clear(game)
    if (game && !online.duel && !panel.open) openPause()
  })
  window.addEventListener('resize', () => {
    resize()
    draw(0)
  })
  document.addEventListener('fullscreenchange', updateSettings)
  world.canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    if (game && !online.duel && !panel.open) openPause()
    text(byId('loading-message'), 'Restoring graphics…')
    byId('loading').hidden = false
  })
  world.canvas.addEventListener('webglcontextrestored', () => {
    draw(0)
    byId('loading').hidden = true
  })

  function frame(now: number) {
    const elapsed = Math.max(0, Math.min(0.1, (now - previous) / 1000))
    previous = now
    if (!panel.open || online.duel) {
      time += elapsed
      if (game) {
        accumulator += elapsed
        while (accumulator >= STEP) {
          sound.play(inputs.tick(game), game)
          camera.follow(game)
          accumulator -= STEP
        }
        inputs.sampleCharge(game, sound)
      }
      draw(elapsed)
      if (game?.phase === 'finished' && !online.duel) finish(game, portraits)
    }
    requestAnimationFrame(frame)
  }

  updateSettings()
  updateHome()
  selectMap(arena)
  enter()
  const invite = new URLSearchParams(location.hash.slice(1)).get('room')
  if (invite) online.openInvite(invite)
  frame(performance.now())
  progress.hidden = true
  byId('loading').hidden = true
}

start().catch(error => {
  console.error(error)
  byId('loading-progress').hidden = true
  text(byId('loading-message'), 'Unable to start Slopbound. Reload to try again.')
})
