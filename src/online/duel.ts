import { FULL_CHARGE, Match } from '../game/match'
import { MOVE_TICKS, play, TURN_MS, type Action, type Battle, type Command, type Move, type Update } from './protocol'

// Only movement leaves the browser before release.
export class Duel {
  readonly game: Match
  readonly battle: Battle
  readonly you: number
  readonly names: string[]
  private readonly offset: number
  private readonly awayUntil?: number
  private readonly send: (command: Command) => void
  private facing: number
  private steps = 0
  private remoteSteps = 0
  private waiting = false
  disconnected = false

  constructor(update: Update, send: (command: Command) => void) {
    this.battle = update.room.battle!
    this.game = Match.restore(this.battle.board)
    this.facing = this.game.facing
    this.you = update.you
    this.names = update.room.players.map(p => p.name)
    this.awayUntil = update.room.players[1 - this.you].awayUntil
    this.offset = update.now - performance.now()
    this.send = send
  }

  private get now() {
    return performance.now() + this.offset
  }
  get mine() {
    return this.battle.board.side === this.you
  }
  get seconds() {
    const until = this.awayUntil ?? this.battle.deadline
    return Math.max(0, Math.ceil(Math.min(this.awayUntil ? Infinity : TURN_MS, until - this.now) / 1000))
  }
  get connection() {
    return this.disconnected ? 'Reconnecting…' : this.awayUntil ? 'Waiting for opponent · ' + this.seconds + 's' : ''
  }
  get canAct() {
    return (
      this.mine && !this.waiting && !this.connection && this.now >= this.battle.opens && this.now < this.battle.deadline
    )
  }

  private submit(action: Action) {
    this.send({ ...action, turn: this.battle.board.turn, match: this.battle.id })
  }

  flush() {
    if (this.steps || this.facing !== this.game.facing) {
      this.submit({ type: 'move', steps: this.steps, facing: this.game.facing })
      this.facing = this.game.facing
      this.steps = 0
    }
  }

  tick(move: number) {
    if (this.remoteSteps) {
      const step = Math.sign(this.remoteSteps)
      this.remoteSteps -= step
      return this.game.tick(step)
    }
    if (!this.canAct) {
      const cue = this.game.tick()
      // The room announces the result for each seat, including wins without a shot.
      return cue === 'win' || cue === 'lose' ? undefined : cue
    }
    if (this.steps && Math.sign(this.steps) !== move) this.flush()
    const x = this.game.active.x
    const cue = this.game.tick(move)
    if (x !== this.game.active.x || this.game.phase === 'impact') this.steps += move
    if (Math.abs(this.steps) >= MOVE_TICKS || !move || !this.game.ready || this.facing !== this.game.facing)
      this.flush()
    if (!this.game.ready && this.game.phase !== 'charge') this.waiting = true
    return cue
  }

  fire() {
    if (!this.canAct || this.game.phase !== 'charge') return
    this.flush()
    this.submit({
      type: 'fire',
      angle: this.game.active.angle,
      weapon: this.game.weapon,
      slot: this.game.armed?.slot,
      charge: Math.min(this.game.ticks, FULL_CHARGE),
    })
    this.waiting = true
  }

  move(action: Move) {
    if (this.mine) return
    this.catchUp()
    if (this.game.facing !== action.facing) this.game.turnAround()
    this.remoteSteps = action.steps
  }

  // Play movement at normal speed, finishing any buffered steps before the next command.
  private catchUp() {
    while (this.remoteSteps) this.tick(0)
  }

  replay(action: Action) {
    this.waiting = true
    if (!this.mine) {
      this.catchUp()
      play(this.game, action)
      if (action.type === 'fire') return this.game.item === 'swap' ? 'swap' : 'launch'
    }
  }
}
