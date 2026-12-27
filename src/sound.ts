import type { Cue, Match } from './game/match'

export class Sound {
  enabled = true
  private context?: AudioContext

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    this.context ??= new AudioContext()
    if (this.context.state === 'suspended') void this.context.resume()
  }

  play(cue?: Cue, game?: Match) {
    const ctx = this.context
    if (!this.enabled || !ctx || !cue) return
    const now = ctx.currentTime
    const power = game?.power ?? 0
    const kind = game?.active.loadout.mobile
    const superShot = game?.active.weapon === 'super'
    function tone(from: number, to: number, seconds: number, volume = .09, delay = 0, wave: OscillatorType = 'sine') {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      osc.type = wave
      const start = now + delay
      osc.frequency.setValueAtTime(from, start)
      osc.frequency.exponentialRampToValueAtTime(to, start + seconds)
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume, start + .006)
      gain.gain.exponentialRampToValueAtTime(.0001, start + seconds)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(start)
      osc.stop(start + seconds)
    }
    switch (cue) {
      case 'click': tone(860, 540, .09, .055); break
      case 'swap':
        for (const n of [0, 1, 2]) tone(280 + n * 190, 1100 + n * 310, .35, .06, n * .046)
        break
      case 'charge': {
        const note = [392, 494, 587, 784][Math.min(3, Math.floor(power * 4) - 1)]
        tone(note, note, .16, .055)
        break
      }
      case 'launch':
        if (game?.itemHP && game.itemHP > 0) {
          tone(690, 940, .27, .08)
          tone(940, 1330, .29, .07, .15)
        }
        tone(220, 47, .23, .11 + power * .12, 0, 'triangle')
        if (superShot) tone(106, 30, .52, .21)
        if (kind === 'Ruckus' || kind === 'Bastion' || kind === 'Tinker') {
          const rounds = Math.min(6, game?.volley?.latestCount ?? 1)
          for (let i = 0; i < rounds; i++) {
            tone(540 - 48 * i, 74, .22, .08, i * .029, 'sawtooth')
            tone(147, 31, .26, .15, i * .029, 'triangle')
          }
        } else if (kind === 'Sabre' || kind === 'Floe' || kind === 'Rune') {
          for (const [i, f] of [790, 1185, 1630].entries()) tone(f, f * .8, .39, .055, i * .035)
        } else if (kind === 'Flux' || kind === 'Helio' || kind === 'Beacon') {
          tone(397, 1450, .3, .09, 0, 'triangle')
          tone(720, 150, .36, .075, .04)
        } else if (kind === 'Rill') {
          tone(320, 1180, .18, .12)
          tone(460, 880, .13, .06, .06)
        } else if (kind === 'Quarry') {
          tone(175, 64, .21, .09, 0, 'sawtooth')
          tone(410, 1240, .35, .055, 0, 'triangle')
        } else if (kind === 'Squall') {
          for (let i = 0; i < 4; i++) tone(870 + i * 60, 180, .09, .05, i * .04, 'sawtooth')
        } else if (kind === 'Flare') {
          tone(164, 39, .36, .09, 0, 'sawtooth')
          tone(115, 45, .39, .16, .05)
        } else if (kind === 'Sirocco') {
          tone(490, 1470, .35, .075)
          tone(1300, 810, .42, .06, .12)
        } else if (kind === 'Pip' || kind === 'Tumbler') {
          const root = 410
          tone(root, root * 3, .14, .12)
          tone(root * 2, root * .8, .18, .08, .095, 'triangle')
        } else tone(420, 880, .17, .07)
        break
      case 'split':
        for (let i = 0; i < 3; i++) tone(510 + i * 200, 1120 + i * 200, .16, .055, i * .042)
        break
      case 'bank': tone(1130, 2130, .26, .085, 0, 'triangle'); break
      case 'stick':
        tone(150, 67, .17, .18)
        tone(355, 640, .085, .06, .05)
        break
      case 'skip': tone(310, 940, .26); break
      case 'dig': tone(230, 55, .53, .085, 0, 'sawtooth'); break
      case 'hit': case 'blast':
        const layered = (game?.volley?.blasts.length ?? 0) > 1
        tone(175, 32, .58, layered ? .13 : .33, 0, 'triangle')
        if (superShot && !layered) tone(90, 28, .73, .26, .06, 'triangle')
        const effect = game?.volley?.blasts.at(-1)?.effect
        if (effect === 'lightning') {
          tone(990, 110, .2, .09, 0, 'sawtooth')
          tone(880, 90, .16, .07, .08, 'square')
        } else if (effect === 'laser' || kind === 'Sabre') {
          tone(1650, 180, .18, .055, 0, 'sawtooth')
          tone(880, 435, .21, .07)
        } else if (effect === 'pull' || effect === 'push') {
          tone(effect === 'pull' ? 663 : 92, effect === 'pull' ? 80 : 920, .49, .115, 0, 'triangle')
        } else if (effect === 'dispel' || effect === 'frost') {
          for (let i = 0; i < 6; i++) tone(1420 - 120 * i, 430, .26, .054, i * .032)
        } else if (kind === 'Rill') {
          for (const [i, f] of [265, 490, 360, 720].entries()) tone(f, f * 1.85, .17, .09, i * .046)
        } else tone(100, 33, .59, layered ? .04 : .1, 0, 'sawtooth')
        if (cue === 'hit') tone(1046, 900, .29, .085, .09)
        break
      case 'miss': tone(352, 164, .4); break
      case 'win': case 'lose':
        (cue === 'win' ? [392, 494, 587, 784] : [392, 349, 293, 196])
          .forEach((freq, index) => tone(freq, freq, .5, .1, index * .125))
    }
  }
}
