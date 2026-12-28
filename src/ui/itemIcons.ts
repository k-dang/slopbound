import type { Item } from '../game/items'

// Teleport shares the companion sheet. All other frames are in Items.png.
const frames: Record<Item, [centerX: number, centerY: number, size: number]> = {
  double: [200, 210, 220],
  combo: [600, 209, 216],
  blood: [991, 206, 278],
  power: [1381, 203, 232],
  dig: [1773, 204, 224],
  spark: [201, 584, 238],
  patch: [601, 582, 224],
  repair: [991, 582, 232],
  wind: [1378, 589, 236],
  swap: [1777, 584, 250],
  teleport: [930, 946, 598],
}

export function itemIcon(id: Item) {
  const [x, y, size] = frames[id]
  const atlas = id === 'teleport' ? 'companion-atlas' : 'item-atlas'
  return `<svg class="item-icon" viewBox="${x - size / 2} ${y - size / 2} ${size} ${size}" aria-hidden="true"><use href="#${atlas}"/></svg>`
}
