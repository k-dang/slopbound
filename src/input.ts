import { type Match } from './game/match'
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

export class Controls {
  duel?: Duel
  private readonly held = new Map<string, Hold>()
  private repeat = 0
  private drag?: number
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
      if (!game.ready) return
      if (key === 'fire') this.clear()
      if (key === 'left' || key === 'right') {
        this.drag = undefined
        if (game.facing !== (key === 'left' ? -1 : 1)) game.turnAround()
      }
      this.held.set(id, key)
      this.mark(key, true)
      if (key === 'fire') game.pressFire()
      if (key === 'up' || key === 'down') {
        this.repeat = 0
        game.aim(game.active.angle + (key === 'up' ? 1 : -1))
      }
    }
    const end = (id: string, cancel = false) => {
      const game = current()
      const key = this.held.get(id)
      if (!key) return
      this.held.delete(id)
      this.mark(key, false)
      if (key === 'fire' && game) {
        if (cancel) game.cancelCharge()
        else {
          this.duel?.fire()
          sound.play(game.releaseFire(), game)
        }
      }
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
      if (this.drag === e.pointerId) this.drag = undefined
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

  private mark(key: Hold, pressed: boolean) {
    document.querySelector('[data-hold="' + key + '"]')?.classList.toggle('held', pressed)
  }

  clear(game?: Match) {
    for (const key of this.held.values()) this.mark(key, false)
    this.held.clear()
    this.drag = undefined
    game?.cancelCharge()
  }

  tick(game: Match) {
    const move = Number(this.holding('right')) - Number(this.holding('left'))
    const aim = Number(this.holding('up')) - Number(this.holding('down'))
    if (aim && (!this.duel || this.duel.canAct) && ++this.repeat >= 21 && this.repeat % 3 === 0)
      game.aim(game.active.angle + aim)
    return this.duel ? this.duel.tick(move) : game.tick(move)
  }
}
