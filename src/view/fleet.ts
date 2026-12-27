import { mobiles, type Mobile, type Weapon } from '../game/riders'

// Vanguard.png coordinates. Feet and saddle stay registered across portraits and animated rigs.
type Frame = [left: number, top: number, width: number, height: number,
  center: number, feet: number, saddleX: number, saddleY: number, scale: number]

// The ice horn and flame tail overlap each other's rectangular frames.
export const frameCuts: Partial<Record<Mobile, [number, number, number, number]>> = {
  Floe: [351, 153, 42, 107],
  Flare: [0, 7, 40, 146],
}

export function payloadFrame(mobile: Mobile, weapon: Weapon) {
  const i = mobiles.indexOf(mobile)
  const col = i % 2 * 3 + (weapon === 'bolt' ? 0 : weapon === 'signature' ? 1 : 2)
  return { sheet: Math.floor(i / 8), x: col * 256, y: Math.floor(i % 8 / 2) * 256, size: 256 }
}

export const fleet: Record<Mobile, Frame> = {
  Bastion: [  6,    5, 366, 249, 181,  248, 164,   89, 1.22],
  Tinker:  [395,   35, 344, 216, 568,  245, 568,  116, 1.31],
  Ruckus:  [777,    5, 354, 250, 954,  249, 938,  130, 1.25],
  Quarry:  [1155,  55, 375, 200,1343,  242,1306,   90, 1.21],
  Beacon:  [  7,  258, 354, 248, 181,  499, 170,  337, 1.25],
  Squall:  [381,  278, 371, 224, 566,  495, 528,  364, 1.21],
  Rune:    [764,  286, 369, 218, 948,  495, 951,  390, 1.22],
  Flux:    [1158, 307, 363, 190,1337,  477,1309,  350, 1.24],
  Helio:   [ 14,  510, 356, 233, 182,  734, 142,  584, 1.25],
  Sirocco: [381,  513, 375, 234, 567,  733, 579,  605, 1.21],
  Pip:     [781,  521, 354, 215, 958,  727, 980,  616, 1.27],
  Rill:    [1154, 522, 380, 214,1344,  724,1322,  594, 1.18],
  Tumbler: [ 33,  758, 290, 262, 175, 1010, 153,  836, 1.38],
  Floe:    [363,  761, 390, 255, 552, 1007, 514,  822, 1.16],
  Flare:   [716,  748, 441, 272, 977, 1004,1003,  875,  .97],
  Sabre:   [1160, 747, 367, 270,1344, 1007,1306,  869, 1.22],
}
