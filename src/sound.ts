import type { Cue, Match } from './game/match'
import tuning from './game-feel.tuning.json'

export class Sound {
  private muted = false
  private context?: AudioContext
  private output?: GainNode
  private noise?: AudioBuffer

  get enabled() {
    return !this.muted
  }
  set enabled(value: boolean) {
    this.muted = !value
    if (this.output) this.output.gain.setTargetAtTime(value ? 1 : 0, this.output.context.currentTime, 0.005)
  }

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      this.output = ctx.createGain()
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 6
      limiter.attack.value = 0.002
      limiter.release.value = 0.12
      this.output.connect(limiter).connect(ctx.destination)

      // Keep noise generation independent of the match seed.
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const samples = this.noise.getChannelData(0)
      let seed = 17
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0
        samples[i] = seed / 2147483648
      }
    }
    if (this.context.state === 'suspended') void this.context.resume()
  }

  play(cue?: Cue, game?: Match) {
    const ctx = this.context
    if (!this.enabled || !ctx || !cue) return
    const output = this.output!
    const noise = this.noise!
    const now = ctx.currentTime
    const power = game?.power ?? 0
    const volley = game?.volley
    const blast = volley?.blasts.at(-1)
    const kind = volley?.mobile
    const level =
      cue === 'launch'
        ? 0.75 + power * 0.25
        : (cue === 'hit' || cue === 'blast') && (volley?.blasts.length ?? 0) > 1
          ? 0.6
          : 1
    const superShot = volley?.burst
    function envelope(node: AudioNode, start: number, seconds: number, volume: number) {
      const gain = output.context.createGain()
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume * level, start + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
      node.connect(gain).connect(output)
    }
    function puff(from: number, to: number, seconds: number, volume: number, delay = 0) {
      const source = output.context.createBufferSource()
      source.buffer = noise
      source.loop = true
      const filter = output.context.createBiquadFilter()
      filter.type = 'lowpass'
      const start = now + delay
      filter.frequency.setValueAtTime(from, start)
      filter.frequency.exponentialRampToValueAtTime(to, start + seconds)
      source.connect(filter)
      envelope(filter, start, seconds, volume)
      source.start(start, start % 1)
      source.stop(start + seconds)
    }
    function tone(from: number, to: number, seconds: number, volume = 0.09, delay = 0, wave: OscillatorType = 'sine') {
      const osc = output.context.createOscillator()
      osc.type = wave
      const start = now + delay
      osc.frequency.setValueAtTime(from, start)
      osc.frequency.exponentialRampToValueAtTime(to, start + seconds)
      envelope(osc, start, seconds, volume)
      osc.start(start)
      osc.stop(start + seconds)
    }
    switch (cue) {
      case 'chime': {
        const { pitchesHz, durationMs, gainLinear } = tuning.chargeChimes
        const pitch = pitchesHz[Math.floor(power * pitchesHz.length) - 1]
        tone(pitch, pitch, durationMs / 1000, gainLinear)
        break
      }
      case 'click':
        tone(860, 540, 0.09, 0.055)
        break
      case 'swap':
        for (const n of [0, 1, 2]) tone(280 + n * 190, 1100 + n * 310, 0.35, 0.06, n * 0.046)
        break
      case 'round':
      case 'launch':
        if (game?.itemHP && game.itemHP > 0 && !volley?.ticks) {
          tone(690, 940, 0.27, 0.08)
          tone(940, 1330, 0.29, 0.07, 0.15)
        }
        if (superShot && !volley.ticks) tone(106, 30, 0.52, 0.16)
        switch (kind) {
          case 'Bastion':
            puff(3800, 140, 0.32, 0.55)
            tone(190, 38, 0.4, 0.32, 0, 'triangle')
            tone(480, 290, 0.1, 0.09, 0.075)
            break
          case 'Tinker':
            for (const d of [0, 0.065]) {
              puff(6900, 700, 0.09, 0.26, d)
              tone(950, 240, 0.12, 0.14, d, 'triangle')
            }
            tone(280, 1480, 0.31, 0.07, 0.078, 'sawtooth')
            break
          case 'Ruckus':
            for (let i = 0; i < (volley?.weapon === 'signature' ? 3 : 1); i++) {
              puff(5200, 310, 0.105, 0.39, i * 0.042)
              tone(310 - 12 * i, 56, 0.15, 0.21, i * 0.042, 'triangle')
            }
            break
          case 'Quarry':
            tone(125, 330, 0.43, 0.13, 0, 'sawtooth')
            for (let i = 0; i < 6; i++) puff(1900, 200, 0.105, 0.4, i * 0.036)
            break
          case 'Beacon':
            tone(880, 1760, 0.15, 0.12)
            tone(440, 220, 0.24, 0.12, 0, 'triangle')
            break
          case 'Squall':
            for (const d of [0, 0.029, 0.083, 0.1]) {
              tone(1450, 135, 0.095, 0.075, d, 'sawtooth')
              puff(8800, 1000, 0.065, 0.24, d)
            }
            break
          case 'Rune':
            for (const [i, f] of [330, 495, 660, 990].entries()) tone(f, f * 1.04, 0.46, 0.115, i * 0.049)
            break
          case 'Flux':
            tone(120, 1100, 0.44, 0.18, 0, 'triangle')
            tone(1080, 95, 0.44, 0.12)
            break
          case 'Helio':
            puff(2900, 760, 0.28, 0.25)
            for (const f of [196, 294, 392]) tone(f, f * 3, 0.38, 0.108, 0, 'triangle')
            break
          case 'Sirocco':
            puff(2100, 9200, 0.41, 0.34)
            for (const d of [0, 0.082]) tone(1650, 380, 0.25, 0.105, d)
            break
          case 'Pip':
            tone(405, 1320, 0.15, 0.19)
            tone(730, 256, 0.18, 0.14, 0.09, 'triangle')
            puff(2400, 450, 0.08, 0.31)
            break
          case 'Rill':
            puff(1500, 6700, 0.46, 0.42)
            for (const [i, f] of [280, 450, 370].entries()) tone(f, f * 3, 0.19, 0.135, i * 0.056)
            break
          case 'Tumbler':
            for (const [i, f] of [185, 260, 370].entries()) tone(f, f * 0.44, 0.16, 0.24, i * 0.066, 'triangle')
            break
          case 'Floe':
            puff(8900, 2100, 0.39, 0.21)
            for (const [i, f] of [1976, 1480, 988].entries()) tone(f, f * 0.98, 0.37, 0.085, i * 0.036)
            break
          case 'Flare':
            puff(1300, 4400, 0.61, 0.52)
            tone(164, 39, 0.36, 0.11, 0, 'sawtooth')
            tone(115, 45, 0.39, 0.18, 0.05)
            break
          case 'Sabre':
            puff(7200, 440, 0.16, 0.35)
            tone(380, 2210, 0.21, 0.11, 0, 'triangle')
            tone(1175, 1110, 0.5, 0.09, 0.038)
            break
        }
        break
      case 'split':
        for (let i = 0; i < 3; i++) tone(510 + i * 200, 1120 + i * 200, 0.16, 0.055, i * 0.042)
        break
      case 'bank':
        tone(1130, 2130, 0.26, 0.085, 0, 'triangle')
        break
      case 'stick':
        if (kind === 'Tinker') {
          puff(4400, 350, 0.09, 0.32)
          tone(290, 98, 0.14, 0.19, 0, 'triangle')
          tone(1280, 1280, 0.12, 0.09, 0.064)
          break
        }
        tone(150, 67, 0.17, 0.18)
        tone(355, 640, 0.085, 0.06, 0.05)
        break
      case 'skip':
        tone(310, 940, 0.26)
        break
      case 'dig':
        for (let i = 0; i < 5; i++) puff(1450 - i * 200, 130, 0.22, 0.38, i * 0.066)
        tone(230, 55, 0.53, 0.085, 0, 'triangle')
        break
      case 'hit':
      case 'blast':
        if (superShot && level === 1) tone(90, 28, 0.73, 0.22, 0.06, 'triangle')
        switch (blast?.effect === 'mine' ? 'Tinker' : kind) {
          case 'Bastion':
            puff(4500, 120, 0.49, 0.55)
            tone(160, 33, 0.61, 0.34, 0, 'triangle')
            puff(1100, 80, 0.68, 0.49, 0.092)
            tone(103, 29, 0.52, 0.23, 0.092)
            break
          case 'Tinker':
            puff(6300, 170, 0.3, 0.39)
            tone(245, 57, 0.29, 0.29, 0, 'triangle')
            for (const [i, f] of [1330, 810, 1090].entries()) tone(f, f * 0.89, 0.19, 0.095, 0.045 + i * 0.05)
            break
          case 'Ruckus':
            puff(6900, 450, 0.145, 0.41)
            tone(225, 42, 0.23, 0.28, 0, 'triangle')
            puff(1800, 170, 0.23, 0.35, 0.031)
            break
          case 'Quarry':
            tone(102, 32, 0.7, 0.34, 0, 'triangle')
            for (const [i, f] of [1800, 880, 1200, 650, 430].entries()) {
              puff(f, 90, 0.31, 0.52, i * 0.061)
              tone(f / 6, 48, 0.18, 0.14, i * 0.061)
            }
            break
          case 'Beacon':
            tone(2460, 174, 0.21, 0.12, 0, 'sawtooth')
            tone(670, 80, 0.26, 0.21, 0.025)
            tone(1760, 880, 0.19, 0.09, 0.095)
            break
          case 'Squall':
            puff(9800, 350, 0.22, 0.41)
            puff(1150, 80, 0.83, 0.64, 0.052)
            tone(162, 37, 0.67, 0.26, 0.05, 'triangle')
            break
          case 'Rune':
            tone(440, 65, 0.41, 0.2)
            for (const [i, f] of [1320, 990, 660, 495].entries()) tone(f, f, 0.55, 0.105, i * 0.047)
            break
          case 'Flux':
            tone(180, 46, 0.56, 0.24)
            tone(blast?.effect === 'push' ? 85 : 930, blast?.effect === 'push' ? 930 : 85, 0.58, 0.2, 0, 'triangle')
            puff(920, 240, 0.32, 0.42)
            break
          case 'Helio':
            puff(3800, 120, 0.28, 0.34)
            for (const f of [440, 554, 660]) tone(f, f / 5, 0.39, 0.126, 0, 'triangle')
            break
          case 'Sirocco':
            for (const d of [0, 0.065]) {
              puff(5300, 410, 0.24, 0.32, d)
              tone(740, 92, 0.18, 0.145, d, 'triangle')
            }
            break
          case 'Pip':
            for (const [i, f] of [370, 520, 245].entries()) {
              tone(f, f * 0.48, 0.155, 0.22, i * 0.053)
              puff(2300, 580, 0.091, 0.34, i * 0.053)
            }
            break
          case 'Rill':
            puff(3900, 750, 0.49, 0.44)
            tone(248, 64, 0.25, 0.2)
            for (const [i, f] of [265, 490, 360, 720].entries()) tone(f, f * 1.85, 0.17, 0.12, i * 0.046)
            break
          case 'Tumbler':
            tone(630, 83, 0.28, 0.22, 0, 'triangle')
            tone(117, 480, 0.27, 0.18, 0.085)
            puff(1600, 85, 0.21, 0.4)
            break
          case 'Floe':
            puff(8300, 470, 0.31, 0.32)
            tone(310, 80, 0.23, 0.2)
            for (const [i, f] of [2680, 1590, 2190, 1240, 1760].entries()) tone(f, f * 0.91, 0.32, 0.076, i * 0.038)
            break
          case 'Flare':
            puff(2400, 130, 0.78, 0.58)
            tone(139, 35, 0.55, 0.26, 0, 'triangle')
            for (const d of [0.07, 0.108, 0.18, 0.29]) puff(7400, 470, 0.085, 0.25, d)
            break
          case 'Sabre':
            puff(7800, 900, 0.11, 0.39)
            tone(1090, 120, 0.18, 0.135, 0, 'sawtooth')
            for (const f of [740, 1123, 1850]) tone(f, f * 0.99, 0.48, 0.079, 0.032)
            break
          case undefined:
            tone(175, 32, 0.58, 0.3, 0, 'triangle')
            puff(1500, 100, 0.64, 0.6)
            break
        }
        if (blast?.effect === 'lightning') {
          tone(990, 110, 0.2, 0.09, 0, 'sawtooth')
          tone(880, 90, 0.16, 0.07, 0.08, 'square')
        } else if (blast?.effect === 'laser' && kind !== 'Beacon') {
          tone(1650, 180, 0.18, 0.055, 0, 'sawtooth')
        }
        if (cue === 'hit') tone(1046, 900, 0.29, 0.085, 0.09)
        break
      case 'miss':
        tone(352, 164, 0.4)
        break
      case 'win':
      case 'lose':
        ;(cue === 'win' ? [392, 494, 587, 784] : [392, 349, 293, 196]).forEach((freq, index) =>
          tone(freq, freq, 0.5, 0.1, index * 0.125),
        )
    }
  }
}
