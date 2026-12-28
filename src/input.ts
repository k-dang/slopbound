import { type Match } from './game/match'
import tuning from './game-feel.tuning.json'
import type { Camera } from './view/camera'
import type { Sound } from './sound'
import type { Duel } from './online/duel'

type Hold = 'left' | 'right' | 'down' | 'up' | 'fire'
const keys: Record<string, Hold> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  Space: 'fire',
}

export function canBufferAim(game: Match) {
  return (
    tuning.landingAim.enabled && game.phase === 'aim' && !game.cpu && game.fall[game.side] > 0 && game.active.hp > 0
  )
}

export class Controls {
  duel?: Duel
  private readonly held = new Map<string, Hold>()
  private repeat = 0
  private drag?: number
  private pending?: { id: string; key: 'up' | 'down'; expires: number; turn: number }
  private chargeStart?: number
  private milestone = 0
  get dragging() {
    return this.drag !== undefined
  }

  constructor(
    canvas: HTMLCanvasElement,
    camera: Camera,
    sound: Sound,
    current: () => Match | undefined,
    cursor: (event: PointerEvent) => { x: number; y: number },
  ) {
    const begin = (id: string, key: Hold) => {
      const game = current()
      if (!game || this.held.has(id) || this.holding(key)) return
      if (!game.ready) {
        if ((key === 'up' || key === 'down') && canBufferAim(game))
          this.pending = { id, key, expires: performance.now() + tuning.landingAim.windowMs, turn: game.turn }
        return
      }
      if (key === 'fire') this.clear()
      if (key === 'left' || key === 'right') {
        this.drag = undefined
        this.face(game, key === 'left' ? -1 : 1)
      }
      this.held.set(id, key)
      this.mark(key, true)
      if (key === 'fire') {
        this.chargeStart = performance.now()
        this.milestone = 0
        game.pressFire()
      }
      if (key === 'up' || key === 'down') {
        this.repeat = 0
        game.aim(game.active.angle + (key === 'up' ? 1 : -1))
      }
    }
    const end = (id: string, cancel = false) => {
      if (this.pending?.id === id) this.pending = undefined
      const game = current()
      const key = this.held.get(id)
      if (!key) return
      const moving = key === 'left' || key === 'right'
      this.held.delete(id)
      this.mark(key, false)
      if (game && moving && tuning.newestDirection.enabled) this.face(game, this.axis('left', 'right'))
      if (key === 'fire' && game) {
        if (cancel) game.cancelCharge()
        else {
          this.sampleCharge(game)
          this.duel?.fire()
          sound.play(game.releaseFire(), game)
        }
      }
      if (key === 'fire') this.chargeStart = undefined
    }
    window.addEventListener('keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey || !current()) return
      const key = keys[e.code]
      if (!key) return
      e.preventDefault()
      if (!e.repeat) begin(e.code, key)
    })
    window.addEventListener('keyup', e => end(e.code))
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-hold]')) {
      const key = button.dataset.hold as Hold
      button.addEventListener('pointerdown', event => {
        if (event.button || button.disabled) return
        event.preventDefault()
        button.setPointerCapture(event.pointerId)
        begin(String(event.pointerId), key)
      })
      button.addEventListener('keydown', event => {
        if (event.code !== 'Enter') return
        event.preventDefault()
        if (!event.repeat) begin('Enter', key)
      })
    }
    window.addEventListener('pointerup', e => {
      if (this.drag === e.pointerId) {
        const game = current()
        if (tuning.releaseAim.enabled && game?.ready) {
          const angle = camera.pickAngle(game, cursor(e), true)
          if (angle !== undefined) game.aim(angle)
        }
        this.drag = undefined
      }
      end(String(e.pointerId))
    })
    window.addEventListener('pointercancel', e => {
      if (this.drag === e.pointerId) this.drag = undefined
      end(String(e.pointerId), true)
    })
    canvas.addEventListener('pointerdown', e => {
      const game = current()
      if (!game?.ready || e.button || this.dragging) return
      const point = cursor(e)
      const angle = camera.pickAngle(game, point, false)
      if (angle !== undefined) {
        this.drag = e.pointerId
        canvas.setPointerCapture(e.pointerId)
        game.aim(angle)
      } else if (game.mode === 'practice') {
        const x = camera.worldX(point.x)
        const { terrain } = game
        const deck = Math.abs(point.y - camera.y(terrain.floor(x)))
        const arch = terrain.arch?.hasGround(x) ? Math.abs(point.y - camera.y(terrain.arch.floor(x))) : Infinity
        if (Math.min(arch, deck) < 125) game.positionTarget(x, arch <= deck)
      }
    })
    canvas.addEventListener('pointermove', e => {
      const game = current()
      if (!game?.ready) return
      const angle = camera.pickAngle(game, cursor(e), this.drag === e.pointerId)
      canvas.style.cursor = angle === undefined ? 'default' : this.dragging ? 'grabbing' : 'grab'
      if (angle !== undefined && this.drag === e.pointerId) game.aim(angle)
    })
    canvas.addEventListener(
      'wheel',
      e => {
        if (current() && !e.ctrlKey) {
          e.preventDefault()
          camera.adjust(-Math.sign(e.deltaY) * 0.1)
        }
      },
      { passive: false },
    )
  }

  private holding(key: Hold) {
    for (const value of this.held.values()) if (value === key) return true
    return false
  }

  private axis(negative: Hold, positive: Hold) {
    if (!tuning.newestDirection.enabled) return Number(this.holding(positive)) - Number(this.holding(negative))
    let direction = 0
    for (const key of this.held.values()) {
      if (key === negative) direction = -1
      if (key === positive) direction = 1
    }
    return direction
  }

  private face(game: Match, direction: number) {
    if (!direction || game.facing === direction || !game.ready) return
    this.duel?.flush()
    game.turnAround()
  }

  sampleCharge(game: Match, sound?: Sound) {
    if (
      this.chargeStart === undefined ||
      game.phase !== 'charge' ||
      game.cpu ||
      game.item === 'swap' ||
      (this.duel && !this.duel.canAct)
    )
      return
    if (tuning.timedCharge.enabled) game.sampleCharge((performance.now() - this.chargeStart) / 1000)
    const reached = Math.floor(game.power * tuning.chargeChimes.pitchesHz.length)
    if (sound && tuning.chargeChimes.enabled && reached > this.milestone) sound.play('chime', game)
    this.milestone = reached
  }

  private mark(key: Hold, pressed: boolean) {
    document.querySelector('[data-hold="' + key + '"]')?.classList.toggle('held', pressed)
  }

  clear(game?: Match) {
    for (const key of this.held.values()) this.mark(key, false)
    this.held.clear()
    this.pending = undefined
    this.chargeStart = undefined
    this.drag = undefined
    game?.cancelCharge()
  }

  tick(game: Match) {
    const move = this.axis('left', 'right')
    const aim = this.axis('down', 'up')
    if (aim && (!this.duel || this.duel.canAct) && ++this.repeat >= 21 && this.repeat % 3 === 0)
      game.aim(game.active.angle + aim)
    const cue = this.duel ? this.duel.tick(move) : game.tick(move)
    const pending = this.pending
    if (pending) {
      if (
        pending.turn !== game.turn ||
        performance.now() > pending.expires ||
        (this.duel && !this.duel.canAct) ||
        !game.active.hp
      ) {
        this.pending = undefined
      } else if (game.ready) {
        this.pending = undefined
        this.held.set(pending.id, pending.key)
        this.mark(pending.key, true)
        this.repeat = 0
        game.aim(game.active.angle + (pending.key === 'up' ? 1 : -1))
      } else if (!canBufferAim(game)) this.pending = undefined
    }
    return cue
  }
}
