import { afterEach, expect, it, vi } from 'vite-plus/test'
import { Match, HZ, STEP } from './game/match'
import { Controls } from './input'
import { Camera } from './view/camera'
import { Sound } from './sound'
import { play } from './online/protocol'
import tuning from './game-feel.tuning.json'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function setup() {
  const events = new EventTarget()
  vi.stubGlobal('window', events)
  vi.stubGlobal('document', { querySelectorAll: () => [], querySelector: () => null })
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0)
  const game = new Match('practice', 42)
  game.aim(30)
  const camera = new Camera()
  const canvas = Object.assign(new EventTarget(), { setPointerCapture() {} }) as unknown as HTMLCanvasElement
  const sound = new Sound()
  const notes: number[] = []
  vi.spyOn(sound, 'play').mockImplementation(cue => {
    if (cue === 'chime') notes.push(game.ticks)
  })
  const inputs = new Controls(
    canvas,
    camera,
    sound,
    () => game,
    e => ({ x: e.clientX, y: e.clientY }),
  )
  function key(code: string, down = true) {
    events.dispatchEvent(Object.assign(new Event(down ? 'keydown' : 'keyup'), { code }))
  }
  function pointer(type: string, degrees: number) {
    const dial = camera.dial(game)
    const angle = (degrees * Math.PI) / 180
    const target = type === 'pointerdown' ? canvas : events
    target.dispatchEvent(
      Object.assign(new Event(type), {
        pointerId: 1,
        clientX: dial.x + dial.radius * Math.cos(angle),
        clientY: dial.y - dial.radius * Math.sin(angle),
      }),
    )
  }
  function frame(ms: number) {
    clock.mockReturnValue(ms)
    inputs.sampleCharge(game, sound)
  }
  return { game, inputs, key, pointer, clock, notes, frame, tick: () => inputs.tick(game) }
}

it.each([30, 60, 144])('matches release power and replay at %i fps between draws', fps => {
  const { game, key, frame, tick, clock } = setup()
  const release = 928
  key('Space')
  let steps = 0
  for (let i = 1; (i * 1000) / fps < release; i++) {
    while (steps < Math.floor((i * HZ) / fps)) {
      tick()
      steps++
    }
    frame((i * 1000) / fps)
  }
  clock.mockReturnValue(release)
  key('Space', false)
  const replay = new Match('practice', 42)
  expect(
    play(replay, { type: 'fire', angle: 30, weapon: game.weapon, charge: Math.floor((release * HZ) / 1000) }),
  ).toBe(true)
  expect(game.active.last).toEqual(replay.active.last)
  expect(game.shot?.vx).toBe(replay.shot?.vx)
})

it('restores the older direction and facing without an extra aim step', () => {
  const { game, key, tick } = setup()
  const x = game.active.x
  key('KeyA')
  key('KeyD')
  tick()
  expect(game.active.x).toBeGreaterThan(x)
  key('KeyD', false)
  expect(game.facing).toBe(-1)
  tick()
  expect(game.active.x).toBeCloseTo(x)
  key('KeyA', false)
  key('KeyW')
  key('KeyS')
  const angle = game.active.angle
  for (let i = 0; i < 21; i++) tick()
  expect(game.active.angle).toBe(angle - 1)
  key('KeyS', false)
  expect(game.active.angle).toBe(angle - 1)
})

it('uses the captured release position and ignores cancellation', () => {
  const { game, pointer } = setup()
  pointer('pointerdown', 30)
  pointer('pointerup', 40)
  expect(game.active.angle).toBe(40)
  pointer('pointerdown', 30)
  pointer('pointercancel', 40)
  expect(game.active.angle).toBe(30)
})

it.each(['inside', 'boundary', 'expired', 'released', 'paused', 'dead', 'next turn'])(
  'handles landing aim when %s',
  scenario => {
    const { game, inputs, key, clock, tick } = setup()
    game.fall[0] = 1
    key('KeyW')
    if (scenario === 'paused') inputs.clear(game)
    if (scenario === 'released') key('KeyW', false)
    if (scenario === 'dead') game.active.hp = 0
    if (scenario === 'next turn') game.turn++
    clock.mockReturnValue(tuning.landingAim.windowMs + (scenario === 'expired' ? 1 : scenario === 'boundary' ? 0 : -1))
    tick()
    expect(game.active.angle).toBe(scenario === 'inside' || scenario === 'boundary' ? 31 : 30)
  },
)

it('sounds each crossing once, coalesces missed notes and clears on cancel', () => {
  const { game, inputs, key, notes, frame } = setup()
  key('Space')
  for (let i = 1; i <= 240; i++) frame(i * STEP * 1000)
  expect(notes).toEqual([55, 110, 164, 219])
  inputs.clear(game)
  key('Space')
  frame(3500)
  expect(notes).toHaveLength(5)
  inputs.clear(game)
  frame(4000)
  key('Space', false)
  expect(game.ready).toBe(true)
  expect(notes).toHaveLength(5)
})
