import { mobiles, type Mobile, type Weapon } from '../game/riders'

// Vanguard.png coordinates. Feet and saddle stay registered across portraits and animated rigs.
type Frame = [
  left: number,
  top: number,
  width: number,
  height: number,
  center: number,
  feet: number,
  saddleX: number,
  saddleY: number,
  scale: number,
]

// The ice horn and flame tail overlap each other's rectangular frames.
export const frameCuts: Partial<Record<Mobile, [number, number, number, number]>> = {
  Floe: [351, 153, 42, 107],
  Flare: [0, 7, 40, 146],
}

export function payloadFrame(mobile: Mobile, weapon: Weapon) {
  const i = mobiles.indexOf(mobile)
  const col = (i % 2) * 3 + (weapon === 'bolt' ? 0 : weapon === 'signature' ? 1 : 2)
  return { sheet: Math.floor(i / 8), x: col * 256, y: Math.floor((i % 8) / 2) * 256, size: 256 }
}

export const fleet: Record<Mobile, Frame> = {
  Bastion: [6, 5, 366, 255, 181, 248, 164, 89, 1.22],
  Tinker: [395, 35, 344, 216, 568, 245, 568, 116, 1.31],
  Ruckus: [777, 5, 354, 256, 954, 249, 938, 130, 1.25],
  Quarry: [1155, 55, 375, 205, 1343, 242, 1306, 90, 1.21],
  Beacon: [7, 258, 354, 248, 181, 499, 170, 337, 1.25],
  Squall: [381, 278, 371, 224, 566, 495, 528, 364, 1.21],
  Rune: [764, 286, 369, 218, 948, 495, 951, 390, 1.22],
  Flux: [1158, 307, 363, 190, 1337, 477, 1309, 350, 1.24],
  Helio: [14, 510, 356, 233, 182, 734, 142, 584, 1.25],
  Sirocco: [381, 513, 375, 234, 567, 733, 566, 597, 1.21],
  Pip: [776, 521, 359, 215, 958, 727, 961, 609, 1.27],
  Rill: [1154, 522, 380, 214, 1344, 724, 1308, 587, 1.18],
  Tumbler: [33, 758, 290, 262, 175, 1010, 153, 836, 1.38],
  Floe: [363, 761, 390, 255, 552, 1007, 514, 822, 1.16],
  Flare: [716, 748, 441, 272, 944, 1004, 947, 852, 1.1],
  Sabre: [1160, 741, 367, 276, 1344, 1007, 1275, 864, 1.22],
}

// Rein endpoints are offsets from the saddle after scaling the mobile.
export const seats: Record<Mobile, { pose: 'forward' | 'cockpit' | 'straddle'; rein?: [number, number] }> = {
  Bastion: { pose: 'cockpit' },
  Tinker: { pose: 'cockpit' },
  Ruckus: { pose: 'cockpit' },
  Quarry: { pose: 'straddle', rein: [134, 84] },
  Beacon: { pose: 'cockpit' },
  Squall: { pose: 'straddle', rein: [161, 30] },
  Rune: { pose: 'straddle', rein: [112, 4] },
  Flux: { pose: 'cockpit' },
  Helio: { pose: 'cockpit' },
  Sirocco: { pose: 'forward' },
  Pip: { pose: 'straddle', rein: [99, 58] },
  Rill: { pose: 'forward' },
  Tumbler: { pose: 'cockpit' },
  Floe: { pose: 'straddle', rein: [150, 80] },
  Flare: { pose: 'forward' },
  Sabre: { pose: 'straddle', rein: [167, 10] },
}
