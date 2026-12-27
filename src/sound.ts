import type { Cue, Match } from './game/match'

export class Sound {
  private muted = false
  private context?: AudioContext
  private output?: GainNode
  private noise?: AudioBuffer

  get enabled() { return !this.muted }
  set enabled(value: boolean) {
    this.muted = !value
    if (this.output) this.output.gain.setTargetAtTime(value ? 1 : 0, this.output.context.currentTime, .005)
  }

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.context) {
      const ctx = this.context = new AudioContext()
      this.output = ctx.createGain()
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 6
      limiter.attack.value = .002
      limiter.release.value = .12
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
    const level = cue === 'launch' ? .75 + power * .25
      : (cue === 'hit' || cue === 'blast') && (volley?.blasts.length ?? 0) > 1 ? .6 : 1
    const superShot = volley?.burst
    function envelope(node: AudioNode, start: number, seconds: number, volume: number) {
      const gain = output.context.createGain()
      gain.gain.setValueAtTime(0, start)
      gain.gain.linearRampToValueAtTime(volume * level, start + .006)
      gain.gain.exponentialRampToValueAtTime(.0001, start + seconds)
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
    function tone(from: number, to: number, seconds: number, volume = .09, delay = 0, wave: OscillatorType = 'sine') {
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
      case 'click': tone(860, 540, .09, .055); break
      case 'swap':
        for (const n of [0, 1, 2]) tone(280 + n * 190, 1100 + n * 310, .35, .06, n * .046)
        break
      case 'launch':
        if (game?.itemHP && game.itemHP > 0) {
          tone(690, 940, .27, .08)
          tone(940, 1330, .29, .07, .15)
        }
        if (superShot) tone(106, 30, .52, .16)
        switch (kind) {
          case 'Bastion':
            puff(3800, 140, .32, .55)
            tone(190, 38, .4, .32, 0, 'triangle')
            tone(480, 290, .1, .09, .075)
            break
          case 'Tinker':
            for (const d of [0, .065]) {
              puff(6900, 700, .09, .26, d)
              tone(950, 240, .12, .14, d, 'triangle')
            }
            tone(280, 1480, .31, .07, .078, 'sawtooth')
            break
          case 'Ruckus':
            for (let i = 0; i < (volley?.latestCount ?? 1); i++) {
              puff(5200, 310, .105, .39, i * .042)
              tone(310 - 12 * i, 56, .15, .21, i * .042, 'triangle')
            }
            break
          case 'Quarry':
            tone(125, 330, .43, .13, 0, 'sawtooth')
            for (let i = 0; i < 6; i++) puff(1900, 200, .105, .4, i * .036)
            break
          case 'Beacon':
            for (const d of [0, .094]) tone(880, 1760, .15, .12, d)
            tone(440, 220, .24, .12, 0, 'triangle')
            break
          case 'Squall':
            for (const d of [0, .029, .083, .1]) {
              tone(1450, 135, .095, .075, d, 'sawtooth')
              puff(8800, 1000, .065, .24, d)
            }
            break
          case 'Rune':
            for (const [i, f] of [330, 495, 660, 990].entries()) tone(f, f * 1.04, .46, .115, i * .049)
            break
          case 'Flux':
            tone(120, 1100, .44, .18, 0, 'triangle')
            tone(1080, 95, .44, .12)
            break
          case 'Helio':
            puff(2900, 760, .28, .25)
            for (const f of [196, 294, 392]) tone(f, f * 3, .38, .108, 0, 'triangle')
            break
          case 'Sirocco':
            puff(2100, 9200, .41, .34)
            for (const d of [0, .082]) tone(1650, 380, .25, .105, d)
            break
          case 'Pip':
            tone(405, 1320, .15, .19)
            tone(730, 256, .18, .14, .09, 'triangle')
            puff(2400, 450, .08, .31)
            break
          case 'Rill':
            puff(1500, 6700, .46, .42)
            for (const [i, f] of [280, 450, 370].entries()) tone(f, f * 3, .19, .135, i * .056)
            break
          case 'Tumbler':
            for (const [i, f] of [185, 260, 370].entries()) tone(f, f * .44, .16, .24, i * .066, 'triangle')
            break
          case 'Floe':
            puff(8900, 2100, .39, .21)
            for (const [i, f] of [1976, 1480, 988].entries()) tone(f, f * .98, .37, .085, i * .036)
            break
          case 'Flare':
            puff(1300, 4400, .61, .52)
            tone(164, 39, .36, .11, 0, 'sawtooth')
            tone(115, 45, .39, .18, .05)
            break
          case 'Sabre':
            puff(7200, 440, .16, .35)
            tone(380, 2210, .21, .11, 0, 'triangle')
            tone(1175, 1110, .5, .09, .038)
            break
        }
        break
      case 'split':
        for (let i = 0; i < 3; i++) tone(510 + i * 200, 1120 + i * 200, .16, .055, i * .042)
        break
      case 'bank': tone(1130, 2130, .26, .085, 0, 'triangle'); break
      case 'stick':
        if (kind === 'Tinker') {
          puff(4400, 350, .09, .32)
          tone(290, 98, .14, .19, 0, 'triangle')
          tone(1280, 1280, .12, .09, .064)
          break
        }
        tone(150, 67, .17, .18)
        tone(355, 640, .085, .06, .05)
        break
      case 'skip': tone(310, 940, .26); break
      case 'dig':
        for (let i = 0; i < 5; i++) puff(1450 - i * 200, 130, .22, .38, i * .066)
        tone(230, 55, .53, .085, 0, 'triangle')
        break
      case 'hit': case 'blast':
        if (superShot && level === 1) tone(90, 28, .73, .22, .06, 'triangle')
        switch (blast?.effect === 'mine' ? 'Tinker' : kind) {
          case 'Bastion':
            puff(4500, 120, .49, .55)
            tone(160, 33, .61, .34, 0, 'triangle')
            puff(1100, 80, .68, .49, .092)
            tone(103, 29, .52, .23, .092)
            break
          case 'Tinker':
            puff(6300, 170, .3, .39)
            tone(245, 57, .29, .29, 0, 'triangle')
            for (const [i, f] of [1330, 810, 1090].entries()) tone(f, f * .89, .19, .095, .045 + i * .05)
            break
          case 'Ruckus':
            puff(6900, 450, .145, .41)
            tone(225, 42, .23, .28, 0, 'triangle')
            puff(1800, 170, .23, .35, .031)
            break
          case 'Quarry':
            tone(102, 32, .7, .34, 0, 'triangle')
            for (const [i, f] of [1800, 880, 1200, 650, 430].entries()) {
              puff(f, 90, .31, .52, i * .061)
              tone(f / 6, 48, .18, .14, i * .061)
            }
            break
          case 'Beacon':
            tone(2460, 174, .21, .12, 0, 'sawtooth')
            tone(670, 80, .26, .21, .025)
            tone(1760, 880, .19, .09, .095)
            break
          case 'Squall':
            puff(9800, 350, .22, .41)
            puff(1150, 80, .83, .64, .052)
            tone(162, 37, .67, .26, .05, 'triangle')
            break
          case 'Rune':
            tone(440, 65, .41, .2)
            for (const [i, f] of [1320, 990, 660, 495].entries()) tone(f, f, .55, .105, i * .047)
            break
          case 'Flux':
            tone(180, 46, .56, .24)
            tone(blast?.effect === 'push' ? 85 : 930, blast?.effect === 'push' ? 930 : 85, .58, .2, 0, 'triangle')
            puff(920, 240, .32, .42)
            break
          case 'Helio':
            puff(3800, 120, .28, .34)
            for (const f of [440, 554, 660]) tone(f, f / 5, .39, .126, 0, 'triangle')
            break
          case 'Sirocco':
            for (const d of [0, .065]) {
              puff(5300, 410, .24, .32, d)
              tone(740, 92, .18, .145, d, 'triangle')
            }
            break
          case 'Pip':
            for (const [i, f] of [370, 520, 245].entries()) {
              tone(f, f * .48, .155, .22, i * .053)
              puff(2300, 580, .091, .34, i * .053)
            }
            break
          case 'Rill':
            puff(3900, 750, .49, .44)
            tone(248, 64, .25, .2)
            for (const [i, f] of [265, 490, 360, 720].entries()) tone(f, f * 1.85, .17, .12, i * .046)
            break
          case 'Tumbler':
            tone(630, 83, .28, .22, 0, 'triangle')
            tone(117, 480, .27, .18, .085)
            puff(1600, 85, .21, .4)
            break
          case 'Floe':
            puff(8300, 470, .31, .32)
            tone(310, 80, .23, .2)
            for (const [i, f] of [2680, 1590, 2190, 1240, 1760].entries()) tone(f, f * .91, .32, .076, i * .038)
            break
          case 'Flare':
            puff(2400, 130, .78, .58)
            tone(139, 35, .55, .26, 0, 'triangle')
            for (const d of [.07, .108, .18, .29]) puff(7400, 470, .085, .25, d)
            break
          case 'Sabre':
            puff(7800, 900, .11, .39)
            tone(1090, 120, .18, .135, 0, 'sawtooth')
            for (const f of [740, 1123, 1850]) tone(f, f * .99, .48, .079, .032)
            break
          case undefined:
            tone(175, 32, .58, .3, 0, 'triangle')
            puff(1500, 100, .64, .6)
            break
        }
        if (blast?.effect === 'lightning') {
          tone(990, 110, .2, .09, 0, 'sawtooth')
          tone(880, 90, .16, .07, .08, 'square')
        } else if (blast?.effect === 'laser' && kind !== 'Beacon') {
          tone(1650, 180, .18, .055, 0, 'sawtooth')
        }
        if (cue === 'hit') tone(1046, 900, .29, .085, .09)
        break
      case 'miss': tone(352, 164, .4); break
      case 'win': case 'lose':
        (cue === 'win' ? [392, 494, 587, 784] : [392, 349, 293, 196])
          .forEach((freq, index) => tone(freq, freq, .5, .1, index * .125))
    }
  }
}
