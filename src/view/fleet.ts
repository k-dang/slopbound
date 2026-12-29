import { mobiles, type Mobile, type Weapon } from '../game/riders'

export function mountFrame(mobile: Mobile) {
  const i = mobiles.indexOf(mobile)
  return { x: (i % 4) * 384, y: Math.floor(i / 4) * 256, width: 384, height: 256 }
}

export function payloadFrame(mobile: Mobile, weapon: Weapon) {
  const i = mobiles.indexOf(mobile)
  const col = (i % 2) * 3 + (weapon === 'bolt' ? 0 : weapon === 'signature' ? 1 : 2)
  return { sheet: Math.floor(i / 8), x: col * 256, y: Math.floor((i % 8) / 2) * 256, size: 256 }
}

// Saddle coordinates are local to a mount frame. Reins run from the hands to a point relative to the saddle.
type Seat = { x: number; y: number; scale: number; pose: 'forward' | 'cockpit' | 'straddle'; rein?: [number, number] }
export const seats: Record<Mobile, Seat> = {
  Bastion: { x: 189, y: 82, scale: 1.32, pose: 'cockpit' },
  Tinker: { x: 190, y: 100, scale: 1.28, pose: 'cockpit' },
  Ruckus: { x: 186, y: 114, scale: 1.4, pose: 'cockpit' },
  Quarry: { x: 164, y: 68, scale: 1.17, pose: 'straddle', rein: [128, 69] },
  Beacon: { x: 187, y: 85, scale: 1.29, pose: 'cockpit' },
  Squall: { x: 150, y: 108, scale: 1.25, pose: 'straddle', rein: [146, 38] },
  Rune: { x: 184, y: 120, scale: 1.22, pose: 'straddle', rein: [116, 34] },
  Flux: { x: 179, y: 88, scale: 1.21, pose: 'cockpit' },
  Helio: { x: 156, y: 79, scale: 1.22, pose: 'cockpit' },
  Sirocco: { x: 208, y: 108, scale: 1.24, pose: 'forward' },
  Pip: { x: 163, y: 115, scale: 1.27, pose: 'straddle', rein: [108, 24] },
  Rill: { x: 172, y: 116, scale: 1.23, pose: 'forward' },
  Tumbler: { x: 163, y: 80, scale: 1.32, pose: 'cockpit' },
  Floe: { x: 146, y: 69, scale: 1.15, pose: 'straddle', rein: [137, 52] },
  Flare: { x: 208, y: 115, scale: 1.26, pose: 'forward' },
  Sabre: { x: 151, y: 114, scale: 1.28, pose: 'straddle', rein: [136, 37] },
}
