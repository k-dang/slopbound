import { displayPoints } from './points'
// The order also determines the blocks of saved rider IDs and the atlas cells.
export const mobiles = [
  'Bastion',
  'Tinker',
  'Ruckus',
  'Quarry',
  'Beacon',
  'Squall',
  'Rune',
  'Flux',
  'Helio',
  'Sirocco',
  'Pip',
  'Rill',
  'Tumbler',
  'Floe',
  'Flare',
  'Sabre',
] as const
export type Mobile = (typeof mobiles)[number]

export function locomotion(mobile: Mobile) {
  switch (mobile) {
    case 'Bastion':
    case 'Ruckus':
    case 'Helio':
    case 'Tumbler':
      return 'roll'
    case 'Rill':
      return 'swim'
    case 'Beacon':
    case 'Sirocco':
    case 'Flux':
    case 'Flare':
      return 'hover'
    default:
      return 'walk'
  }
}

// Slot order and field widths are part of saved rider IDs. Zero leaves a layer off.
export const effects = {
  aura: [
    'No aura',
    'Solar radiance',
    'Spectral fire',
    'Crimson arc',
    'Sun disc',
    'Jade mist',
    'Arc current',
    'Hellfire',
    'Tailwind',
    'Ice prism',
    'Starlight',
    'Shadow mist',
  ],
  atmosphere: [
    'Clear air',
    'Sun sparks',
    'Lost souls',
    'Cherry petals',
    'Hieroglyphs',
    'Bamboo leaves',
    'Data stream',
    'Embers',
    'Feathers',
    'Snowfall',
    'Diamonds',
    'Fireflies',
    'Hearts',
    'Orbiting stars',
  ],
  backdrop: [
    'Map sky',
    'Blood Moon',
    'Celestial Sky',
    'Enchanted Forest',
    'Winter Night',
    'Sunken Kingdom',
    'Sakura Shrine',
    'Red Rift',
  ],
  ground: ['No ground effect', 'Magic circle', 'Ancient runes', 'Flame ring'],
  companion: ['No companion', 'Crown ghost', 'Pocket dragon', 'Star spirit'],
  frame: ['No frame', 'Lightning', 'Blossoms', 'Diamond dust'],
  nameplate: ['Plain', 'Gold shimmer', 'Rainbow', 'Neon outline'],
} as const
export type Effect = keyof typeof effects
export const effectSlots = Object.keys(effects) as Effect[]
const radix: Record<Effect, number> = {
  aura: 12,
  atmosphere: 16,
  backdrop: 8,
  ground: 4,
  companion: 4,
  frame: 4,
  nameplate: 4,
}
export type EffectLayers = Partial<Record<Effect, number>>
export const models = ['Male', 'Female'] as const
export type Outfit = {
  mobile: Mobile
  model: (typeof models)[number]
  hat: number
  coat: number
  eyes: number
  wings: number
} & EffectLayers
export type Weapon = 'bolt' | 'signature' | 'super'

// Append in atlas order. Saved looks and room checkpoints refer to pieces by slot index.
const sets = [
  { name: 'Sun King', color: '#ffb065', hat: 'Plumed helm', coat: 'Gilded plate', wings: 'Solar wings' },
  { name: 'Soul Harvester', color: '#ac98f1', hat: 'Spectral hood', coat: 'Tattered robes', wings: 'Ghostly flames' },
  { name: 'Ronin', color: '#ff9b91', hat: 'Horned kabuto', coat: 'Crimson armor', wings: 'Crossed swords' },
  { name: 'Pharaoh', color: '#5acbe2', hat: 'Royal headdress', coat: 'Jeweled robes', wings: 'Scarab wings' },
  { name: 'Panda', color: '#a2db75', hat: 'Panda hood', coat: 'Panda suit', wings: 'Bamboo staff' },
  { name: 'Overdrive', color: '#78cbf7', hat: 'Cyber helmet', coat: 'Mech suit', wings: 'Floating drone' },
  { name: 'Infernal', color: '#f98752', hat: 'Demon horns', coat: 'Obsidian armor', wings: 'Burning wings' },
  { name: 'Sky Chieftain', color: '#5ad3ca', hat: 'Feather crest', coat: 'Leather regalia', wings: 'Feather mantle' },
  { name: 'Frost Lord', color: '#76c9ff', hat: 'Ice crown', coat: 'Frozen plate', wings: 'Crystal wings' },
  { name: 'High Society', color: '#d7a1ee', hat: 'Top hat', coat: 'Tuxedo', eyes: 'Monocle' },
]

export const gear = {
  hat: ['Pilot cap', 'Star hat', 'Frog hood', ...sets.map(s => s.hat)],
  coat: ['Flight jacket', 'Star cape', 'Raincoat', ...sets.map(s => s.coat)],
  eyes: ['No glasses', 'Round specs', 'Shades', ...sets.flatMap(s => s.eyes ?? [])],
  wings: ['No back gear', 'Celestial', 'Nightwing', 'Monarch', ...sets.flatMap(s => s.wings ?? [])],
}

export const collections = sets.map(({ name, color, hat, coat, eyes, wings }, i) => ({
  name,
  color,
  look: {
    hat: gear.hat.indexOf(hat),
    coat: gear.coat.indexOf(coat),
    eyes: eyes ? gear.eyes.indexOf(eyes) : 0,
    wings: wings ? gear.wings.indexOf(wings) : 0,
    aura: i + 1,
    atmosphere: i + 1,
  },
}))

type Attack = { name: string; tip: string; delay: number; elevation: [min: number, max: number] }
type Kit = Record<Weapon, Attack> & {
  maxHp: number
  maxFuel: number
  shield?: number
  difficulty: number
  armor: number
  speed: number
}
export const kits: Record<Mobile, Kit> = {
  Bastion: {
    maxHp: 100,
    maxFuel: 160,
    difficulty: 2,
    armor: 5,
    speed: 1,
    bolt: {
      name: 'Broadside',
      delay: 92,
      elevation: [10, 55],
      tip: 'A wide shell cuts the ledge out from under a rider.',
    },
    signature: {
      name: 'One-two',
      delay: 111,
      elevation: [10, 50],
      tip: 'The nose bursts first. Drive the rear charge through the opening for a second hit.',
    },
    super: {
      name: 'Overdrive',
      delay: 143,
      elevation: [10, 50],
      tip: 'Stay airborne for 2 seconds to open the fins and arm the warhead.',
    },
  },
  Tinker: {
    maxHp: 100,
    maxFuel: 200,
    difficulty: 4,
    armor: 4,
    speed: 3,
    bolt: {
      name: 'Saw trio',
      delay: 87,
      elevation: [10, 50],
      tip: 'Three spinning cutters carve a wide landing pit for your mines.',
    },
    signature: {
      name: 'Tag team',
      delay: 104,
      elevation: [10, 50],
      tip: 'Plant two walkers. Green lights turn red when they track a nearby enemy after a shot.',
    },
    super: {
      name: 'Stampede',
      delay: 137,
      elevation: [10, 50],
      tip: 'Land short. A heavy walker runs forward, reverses at walls and blows on contact or timeout.',
    },
  },
  Ruckus: {
    maxHp: 100,
    maxFuel: 200,
    difficulty: 2,
    armor: 3,
    speed: 4,
    bolt: {
      name: 'Four pack',
      delay: 91,
      elevation: [18, 40],
      tip: 'Four rockets open into a fan. Close the gap to land them together.',
    },
    signature: {
      name: 'Buckshot',
      delay: 108,
      elevation: [18, 40],
      tip: 'Two bursts of three grenades rake a hillside. Aim low to keep the volley tight.',
    },
    super: {
      name: 'Redline',
      delay: 142,
      elevation: [23, 35],
      tip: 'Nine rockets saturate a wide patch. Fire from close range for maximum damage.',
    },
  },
  Quarry: {
    maxHp: 100,
    maxFuel: 200,
    difficulty: 5,
    armor: 5,
    speed: 2,
    bolt: {
      name: 'Iron shot',
      delay: 90,
      elevation: [10, 50],
      tip: 'A heavy ball stops on contact. Use it to find your entry point.',
    },
    signature: {
      name: 'Undercut',
      delay: 106,
      elevation: [10, 50],
      tip: 'Pass through riders. Aim short so the shot explodes as it exits beneath them.',
    },
    super: {
      name: 'Phase bug',
      delay: 139,
      elevation: [10, 50],
      tip: 'Pass through solid rock. Only a direct hit on a rider triggers the blast.',
    },
  },
  Beacon: {
    maxHp: 100,
    maxFuel: 200,
    difficulty: 4,
    armor: 3,
    speed: 3,
    bolt: {
      name: 'Echo',
      delay: 86,
      elevation: [10, 50],
      tip: 'An orb bursts on contact, followed by a second electric pulse.',
    },
    signature: {
      name: 'Relay',
      delay: 106,
      elevation: [10, 50],
      tip: 'Three markers follow the same arc in sequence. Each calls a beam that a ridge can intercept.',
    },
    super: {
      name: 'Overpass',
      delay: 140,
      elevation: [10, 50],
      tip: 'Send a signal through rock and riders. Each crossing calls a fresh beam from the lantern.',
    },
  },
  Squall: {
    maxHp: 85,
    maxFuel: 160,
    difficulty: 3,
    armor: 2,
    speed: 3,
    shield: 16,
    bolt: {
      name: 'Sky spark',
      delay: 85,
      elevation: [18, 40],
      tip: 'A spark marks the point for a straight lightning strike from above.',
    },
    signature: {
      name: 'Fork bolt',
      delay: 96,
      elevation: [18, 40],
      tip: 'Two bolts strike together from opposite angles. Check for cover on both sides.',
    },
    super: {
      name: 'Cloudburst',
      delay: 138,
      elevation: [23, 35],
      tip: 'Every rider inside the storm draws a separate bolt. Stay clear of the field.',
    },
  },
  Rune: {
    maxHp: 85,
    maxFuel: 240,
    difficulty: 3,
    armor: 1,
    speed: 4,
    shield: 20,
    bolt: {
      name: 'Wisp',
      delay: 86,
      elevation: [15, 50],
      tip: 'A compact magic orb punches a clean crater on contact.',
    },
    signature: {
      name: 'Braid',
      delay: 103,
      elevation: [15, 50],
      tip: 'Pink and blue streaks weave along the arc and hit separately. Time a crossing over the target.',
    },
    super: {
      name: 'Null ring',
      delay: 136,
      elevation: [15, 50],
      tip: 'Strip every shield in a wide ring. Hit close to deal health damage as well.',
    },
  },
  Flux: {
    maxHp: 85,
    maxFuel: 240,
    difficulty: 4,
    armor: 2,
    speed: 4,
    shield: 16,
    bolt: {
      name: 'Arc flash',
      delay: 83,
      elevation: [15, 55],
      tip: 'An electric orb strikes twice without shifting the rider.',
    },
    signature: {
      name: 'Undertow',
      delay: 98,
      elevation: [15, 55],
      tip: 'Land just beyond a rider to pull them toward the mark. Drag them across a hole for a knockout.',
    },
    super: {
      name: 'Polarity',
      delay: 135,
      elevation: [15, 55],
      tip: 'Push riders away from the blast. A closer impact sends them farther.',
    },
  },
  Helio: {
    maxHp: 85,
    maxFuel: 240,
    difficulty: 4,
    armor: 2,
    speed: 2,
    shield: 18,
    bolt: {
      name: 'Sunbeam',
      delay: 82,
      elevation: [20, 60],
      tip: 'A low lens over your mobile fires at the marker. A ridge can catch the beam.',
    },
    signature: {
      name: 'Triple sun',
      delay: 101,
      elevation: [20, 60],
      tip: 'Raise the lens and fire three steep beams in sequence.',
    },
    super: {
      name: 'Daybreak',
      delay: 134,
      elevation: [25, 55],
      tip: 'A moving lens sweeps across the mark and strikes from five angles.',
    },
  },
  Sirocco: {
    maxHp: 110,
    maxFuel: 200,
    difficulty: 5,
    armor: 2,
    speed: 5,
    bolt: {
      name: 'Wind knife',
      delay: 81,
      elevation: [10, 90],
      tip: 'A light blade rides the wind. A high shot into a strong headwind can turn back.',
    },
    signature: {
      name: 'Razor flock',
      delay: 100,
      elevation: [10, 90],
      tip: 'Four blades follow each other through the wind. Aim through a clear gap to keep all four.',
    },
    super: {
      name: 'Gilt edge',
      delay: 133,
      elevation: [10, 90],
      tip: 'The blades flash white, then turn gold after 2 seconds in the air for a stronger impact.',
    },
  },
  Pip: {
    maxHp: 110,
    maxFuel: 200,
    difficulty: 4,
    armor: 3,
    speed: 4,
    bolt: {
      name: 'Kernel',
      delay: 84,
      elevation: [10, 50],
      tip: 'A heavy seed follows the center path of your signature shot.',
    },
    signature: {
      name: 'Nutcracker',
      delay: 102,
      elevation: [10, 50],
      tip: 'Two acorns orbit a third. Change airtime to stack the trio over the target.',
    },
    super: {
      name: 'Fire bloom',
      delay: 135,
      elevation: [20, 40],
      tip: 'A rapid chain of four bursts drills into the ground beneath the mark.',
    },
  },
  Rill: {
    maxHp: 110,
    maxFuel: 200,
    difficulty: 4,
    armor: 3,
    speed: 4,
    bolt: { name: 'Spout', delay: 84, elevation: [25, 50], tip: 'A narrow jet of water hits the first obstacle.' },
    signature: {
      name: 'Twin tide',
      delay: 102,
      elevation: [25, 50],
      tip: 'Two streams twist, then close together after 2.4 seconds. Aim high to merge them.',
    },
    super: {
      name: 'Rain bomb',
      delay: 136,
      elevation: [25, 50],
      tip: 'A water bomb splits into six drops after 2.4 seconds. Split just above the rider.',
    },
  },
  Tumbler: {
    maxHp: 110,
    maxFuel: 120,
    difficulty: 4,
    armor: 3,
    speed: 4,
    bolt: {
      name: 'Static',
      delay: 84,
      elevation: [30, 60],
      tip: 'A light electric hit that stops on contact, even on a slope.',
    },
    signature: {
      name: 'Ricochet',
      delay: 101,
      elevation: [30, 60],
      tip: 'Four bouncing balls roll downhill and pop on contact or when their fuses run out.',
    },
    super: {
      name: 'Gnaw',
      delay: 136,
      elevation: [30, 60],
      tip: 'A rolling orb bites repeatedly as it passes through riders. Trap it in a pit for extra hits.',
    },
  },
  Floe: {
    maxHp: 110,
    maxFuel: 200,
    difficulty: 3,
    armor: 4,
    speed: 2,
    bolt: {
      name: 'Ice lance',
      delay: 85,
      elevation: [20, 70],
      tip: 'Fire a physical lance from high on the horns to clear a lip or exploit frost.',
    },
    signature: {
      name: 'Cold snap',
      delay: 102,
      elevation: [20, 70],
      tip: 'A low snowball adds one frost stack. Each stack increases physical damage by 12%, up to three.',
    },
    super: {
      name: 'Deep freeze',
      delay: 137,
      elevation: [30, 60],
      tip: 'The spinning crystal adds two frost stacks. Follow with an ice lance.',
    },
  },
  Flare: {
    maxHp: 110,
    maxFuel: 240,
    difficulty: 3,
    armor: 2,
    speed: 4,
    bolt: {
      name: 'Fireball',
      delay: 94,
      elevation: [30, 60],
      tip: 'A light, hard-hitting fireball drifts with the wind.',
    },
    signature: {
      name: 'Fire fan',
      delay: 111,
      elevation: [30, 60],
      tip: 'Two pairs of flames follow the same two branches. Try a short, low arc to keep them close.',
    },
    super: {
      name: 'Sun dive',
      delay: 144,
      elevation: [30, 60],
      tip: 'A rose flare calls five dives in a semicircle. A steep rim can block the outer pair.',
    },
  },
  Sabre: {
    maxHp: 100,
    maxFuel: 200,
    difficulty: 4,
    armor: 3,
    speed: 3,
    bolt: {
      name: 'Riposte',
      delay: 94,
      elevation: [10, 80],
      tip: 'A red flare calls a low volley of blades from above you. Keep the line clear.',
    },
    signature: {
      name: 'High guard',
      delay: 110,
      elevation: [10, 80],
      tip: 'A higher sword sends a lead blade followed by two pairs along a steeper line.',
    },
    super: {
      name: 'Blade rain',
      delay: 143,
      elevation: [10, 80],
      tip: 'Mark the far side of a crest. Seven blades rain down toward the mark.',
    },
  },
}

export function mobileStats(name: Mobile) {
  const { maxHp, shield, maxFuel } = kits[name]
  return displayPoints(maxHp) + ' HP · ' + (shield ? displayPoints(shield) + ' shield · ' : '') + maxFuel + ' fuel'
}

export const pilot: Outfit = { mobile: 'Bastion', model: 'Male', hat: 0, coat: 0, eyes: 0, wings: 1 }
export const rival: Outfit = { mobile: 'Pip', model: 'Male', hat: 1, coat: 1, eyes: 0, wings: 0 }

// Original mobile blocks have 3 hats × 3 coats × 3 eyewear choices × 4 back choices.
const firstId = 1296
const outfits = 108

// Each style block holds both models. All combinations fit in a safe integer.
const femaleOffset = 10_000_000_000
const styleBlock = 2 * femaleOffset

export function riderId(look: Outfit) {
  const { mobile, model, hat, coat, eyes, wings } = look
  let style = 0
  for (const slot of effectSlots) style = style * radix[slot] + (look[slot] ?? 0)
  const index = mobiles.indexOf(mobile)
  if (model === 'Male' && hat < 3 && coat < 3 && eyes < 3 && wings < 4) {
    return style * styleBlock + firstId + index * outfits + hat + 3 * (coat + 3 * (eyes + 3 * wings))
  }
  // Two digits per slot, with a one-based mobile prefix to stay clear of older saves.
  const offset = model === 'Female' ? femaleOffset : 0
  return style * styleBlock + offset + (index + 1) * 100_000_000 + hat * 1_000_000 + coat * 10_000 + eyes * 100 + wings
}

export function decodeRider(id: number, fallback = pilot): Outfit {
  if (!Number.isSafeInteger(id) || id < 0) return { ...fallback }
  let style = Math.floor(id / styleBlock)
  id %= styleBlock
  const layers: EffectLayers = {}
  for (let i = effectSlots.length - 1; style && i >= 0; i--) {
    const slot = effectSlots[i]
    const choice = style % radix[slot]
    if (choice >= effects[slot].length) return { ...fallback }
    if (choice) layers[slot] = choice
    style = Math.floor(style / radix[slot])
  }
  if (style) return { ...fallback }
  if (id >= firstId + mobiles.length * outfits) {
    const model = id >= femaleOffset ? 'Female' : 'Male'
    if (model === 'Female') id -= femaleOffset
    const mobile = mobiles[Math.floor(id / 100_000_000) - 1]
    const hat = Math.floor(id / 1_000_000) % 100
    const coat = Math.floor(id / 10_000) % 100
    const eyes = Math.floor(id / 100) % 100
    const wings = id % 100
    if (
      !mobile ||
      hat >= gear.hat.length ||
      coat >= gear.coat.length ||
      eyes >= gear.eyes.length ||
      wings >= gear.wings.length
    )
      return { ...fallback }
    return { mobile, model, hat, coat, eyes, wings, ...layers }
  }
  // Keep the clothes when a saved mobile is unavailable. The first 324 IDs interleave three riders per look.
  const mobile = id < firstId ? fallback.mobile : mobiles[Math.floor((id - firstId) / outfits)]
  const look = id < 3 * outfits ? Math.floor(id / 3) : id % outfits
  return {
    mobile,
    model: 'Male',
    hat: look % 3,
    coat: Math.floor(look / 3) % 3,
    eyes: Math.floor(look / 9) % 3,
    wings: Math.floor(look / 27),
    ...layers,
  }
}
