import type { Cue, Match } from './game/match'
import tuning from './game-feel.tuning.json'
import type { Mobile, Weapon } from './game/riders'
import type { ArenaId } from './game/terrain'

const battleMusic: Record<ArenaId, string> = {
  bay: new URL('../music/Windmill-Bay.mp3', import.meta.url).href,
  sunspire: new URL('../music/Sunspire-Works.mp3', import.meta.url).href,
  shoals: new URL('../music/Shell-Shoals.mp3', import.meta.url).href,
  roost: new URL('../music/Ember-Roost.mp3', import.meta.url).href,
  moonwake: new URL('../music/Moonwake.mp3', import.meta.url).href,
}
const lobbyMusic = new URL('../music/Ready-Up.mp3', import.meta.url).href

type Sample = `${Mobile}-${Weapon}` | `${Mobile | 'FluxPush'}Impact`

export class Sound {
  private effectsVolume = 1
  private effectsGain?: GainNode
  private musicGain?: GainNode
  private musicVolume = 0
  private music?: AudioBufferSourceNode
  private track?: string
  private samples = new Map<Sample, AudioBuffer | null>()
  private context?: AudioContext
  private output?: GainNode
  private noise?: AudioBuffer

  setVolume(value: number, music: number) {
    this.musicVolume = music
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(music, this.musicGain.context.currentTime, 0.02)
    this.effectsVolume = value
    if (this.effectsGain) this.effectsGain.gain.setTargetAtTime(value, this.effectsGain.context.currentTime, 0.005)
  }

  playMusic(game?: Match) {
    const ctx = this.context
    if (!ctx || !this.musicGain || !this.musicVolume) return
    const url = game ? battleMusic[game.terrain.id] : lobbyMusic
    if (this.track === url) return
    this.track = url
    if (this.music?.buffer) this.music.stop()
    const source = ctx.createBufferSource()
    this.music = source
    source.connect(this.musicGain)
    source.loop = true
    void fetch(url)
      .then(response => response.arrayBuffer())
      .then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => {
        if (source !== this.music) return
        source.buffer = buffer
        source.start()
      })
      .catch(error => {
        if (source === this.music) {
          this.music = undefined
          this.track = undefined
        }
        console.warn('Could not load music', error)
      })
  }

  prepare(game: Match) {
    const ctx = this.context
    if (!ctx) return
    const load = (name: Sample) => {
      if (this.samples.has(name)) return
      this.samples.set(name, null)
      void fetch(new URL(`./assets/${name}.wav`, import.meta.url))
        .then(response => response.arrayBuffer())
        .then(bytes => ctx.decodeAudioData(bytes))
        .then(buffer => this.samples.set(name, buffer))
        .catch(error => {
          this.samples.delete(name)
          console.warn('Could not load sound ' + name, error)
        })
    }
    for (const unit of game.units) {
      const { mobile } = unit.loadout
      load(`${mobile}-bolt`)
      load(`${mobile}-signature`)
      load(`${mobile}-super`)
      load(`${mobile}Impact`)
      if (mobile === 'Flux') load('FluxPushImpact')
    }
    if (game.mines.length) load('TinkerImpact')
  }

  unlock(game?: Match) {
    if ((!this.effectsVolume && !this.musicVolume) || !window.AudioContext) return
    if (!this.context) {
      const ctx = (this.context = new AudioContext())
      this.output = ctx.createGain()
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 6
      limiter.attack.value = 0.002
      limiter.release.value = 0.12
      this.effectsGain = ctx.createGain()
      this.effectsGain.gain.value = this.effectsVolume
      this.output.connect(limiter).connect(this.effectsGain).connect(ctx.destination)

      this.musicGain = ctx.createGain()
      this.musicGain.gain.value = this.musicVolume
      this.musicGain.connect(ctx.destination)
      if (game) this.prepare(game)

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
    this.playMusic(game)
  }

  play(cue?: Cue, game?: Match) {
    const ctx = this.context
    if (!this.effectsVolume || !ctx || !cue) return
    const output = this.output!
    const noise = this.noise!
    const now = ctx.currentTime
    const power = game?.power ?? 0
    const volley = game?.volley
    const blast = volley?.blasts.at(-1)
    const kind = volley?.mobile
    const level =
      cue === 'launch' || cue === 'round'
        ? 0.75 + power * 0.25
        : (cue === 'hit' || cue === 'blast') && (volley?.blasts.length ?? 0) > 1
          ? 0.6
          : 1
    const sample = (name: Sample, volume: number) => {
      const buffer = this.samples.get(name)
      if (!buffer) return false
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      gain.gain.value = volume
      source.connect(gain).connect(output)
      source.start(now)
      return true
    }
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
      case 'swap':
        for (const n of [0, 1, 2]) tone(280 + n * 190, 1100 + n * 310, 0.35, 0.06, n * 0.046)
        break
      case 'round':
      case 'launch':
        if (game?.itemHP && game.itemHP > 0 && !volley?.ticks) {
          tone(690, 940, 0.27, 0.08)
          tone(940, 1330, 0.29, 0.07, 0.15)
        }
        if (volley && !sample(`${volley.mobile}-${volley.weapon}`, level)) {
          puff(3800, 140, 0.2, 0.4)
          tone(190, 38, 0.24, 0.2, 0, 'triangle')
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
      case 'blast': {
        if (volley?.burst && level === 1) tone(90, 28, 0.73, 0.22, 0.06, 'triangle')
        const impact = blast?.effect === 'mine' ? 'Tinker' : blast?.effect === 'push' ? 'FluxPush' : kind
        if (!impact || !sample(`${impact}Impact`, level === 1 ? 1 : 0.78)) {
          tone(175, 32, 0.58, 0.3, 0, 'triangle')
          puff(1500, 100, 0.64, 0.6)
        }
        if (blast?.effect === 'lightning' && kind !== 'Squall') {
          tone(990, 110, 0.2, 0.09, 0, 'sawtooth')
          tone(880, 90, 0.16, 0.07, 0.08, 'square')
        } else if (blast?.effect === 'laser' && kind !== 'Beacon' && kind !== 'Helio') {
          tone(1650, 180, 0.18, 0.055, 0, 'sawtooth')
        }
        break
      }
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
