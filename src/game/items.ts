import { displayPoints } from './points'
export const CAPACITY = 6

export const items = {
  double: { name: 'Double Tap', slots: 2, delay: 65, tip: 'Fire weapon 1 or 2 twice, one second apart.' },
  combo: { name: 'Mix Shot', slots: 2, delay: 30, tip: 'Fire 1 then 2, or 2 then 1, one second apart.' },
  blood: {
    name: 'Blood Rush',
    slots: 1,
    delay: 0,
    tip: `Spend ${displayPoints(8)} HP for 33% more damage. Requires ${displayPoints(9)} HP.`,
  },
  power: { name: 'Overload', slots: 1, delay: 17, tip: 'Deal 33% more damage without spending HP.' },
  dig: { name: 'Excavator', slots: 1, delay: 50, tip: 'Cut 25% larger craters. Break the rock under a rider.' },
  spark: {
    name: 'Storm Call',
    slots: 2,
    delay: 10,
    tip: `Lightning strikes the first impact point for ${displayPoints(16)} base damage.`,
  },
  patch: { name: 'Patch Kit', slots: 1, delay: 50, tip: `Recover up to ${displayPoints(12)} HP when you fire.` },
  repair: { name: 'Repair Kit', slots: 2, delay: 20, tip: `Recover up to ${displayPoints(25)} HP when you fire.` },
  wind: {
    name: 'Wind Flip',
    slots: 1,
    delay: 10,
    tip: 'Reverse the wind for this shot. Check the compass before firing.',
  },
  swap: { name: 'Swap Gate', slots: 2, delay: 150, tip: 'Trade places instead of firing. Keep your super charge.' },
  teleport: {
    name: 'Teleport',
    slots: 2,
    delay: 100,
    tip: 'Fire a portal onto open ground. A blocked landing or miss leaves you in place. Keep your super charge.',
  },
} as const

export type Item = keyof typeof items
export function replacesShot(item?: Item) {
  return item === 'swap' || item === 'teleport'
}
export type PackedItem = { id: Item; slot: number; used: boolean }
export const starter: readonly Item[] = ['double', 'power', 'dig', 'patch', 'wind']
export const cpuPack: readonly Item[] = ['double', 'spark', 'repair']

export function slotsUsed(pack: readonly Item[]) {
  return pack.reduce((sum, id) => sum + items[id].slots, 0)
}

export function isPack(pack: unknown): pack is Item[] {
  return (
    Array.isArray(pack) &&
    pack.length <= CAPACITY &&
    pack.every(id => typeof id === 'string' && Object.hasOwn(items, id)) &&
    slotsUsed(pack) <= CAPACITY
  )
}

export function readPack(value: string | null): Item[] {
  try {
    const pack: unknown = JSON.parse(value ?? 'null')
    if (isPack(pack)) return pack
  } catch {
    /* Ignore a damaged local save. */
  }
  return [...starter]
}

// Keep slot numbers fixed when an item is spent, even for duplicate copies.
export function packItems(pack: readonly Item[]): PackedItem[] {
  let slot = 0
  return pack.map(id => {
    const entry = { id, slot, used: false }
    slot += items[id].slots
    if (slot > CAPACITY) throw new RangeError('Too many item slots')
    return entry
  })
}
