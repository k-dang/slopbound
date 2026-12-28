// The paintings and their sampled contours share a 1600 × 900 coordinate system.
// Build the full-size terrain once, keeping a collision sample every two world units.
export const ART_WIDTH = 1600
export const ART_HEIGHT = 900
export const MAP_SCALE = 1.5
export const WIDTH = ART_WIDTH * MAP_SCALE
export const HEIGHT = ART_HEIGHT * MAP_SCALE
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const distance = (x: number, y: number) => Math.sqrt(x * x + y * y)

function hillside(x: number) {
  const d = Math.abs(x - ART_WIDTH / 2)
  const valley = clamp(1 - d / 475, 0, 1)
  return 628 + 72 * valley ** 2 + 11 * Math.sin(x * 0.013) + 6 * Math.sin(x * 0.023) - 76 * clamp((d - 500) / 300, 0, 1)
}

// Bottom opaque pixel of BayCliff.png (724 px tall), sampled every 10 world units.
// Keep the silhouette in the simulation so CPU trials and both renderers agree.
const edge = [
  397, 418, 409, 425, 466, 485, 499, 473, 442, 441, 465, 494, 488, 476, 510, 557, 587, 645, 681, 688, 654, 629, 581,
  566, 534, 503, 491, 499, 486, 466, 475, 483, 460, 450, 461, 473, 489, 516, 549, 572, 560, 540, 514, 489, 477, 464,
  475, 496, 495, 475, 459, 453, 443, 437, 444, 462, 488, 502, 504, 487, 490, 519, 552, 573, 558, 541, 520, 506, 500,
  502, 518, 550, 564, 585, 641, 667, 691, 716, 717, 689, 654, 622, 605, 595, 585, 553, 534, 517, 516, 505, 508, 525,
  540, 544, 520, 493, 473, 459, 452, 447, 454, 464, 481, 495, 479, 476, 503, 534, 553, 535, 503, 484, 488, 461, 444,
  427, 427, 416, 406, 409, 421, 454, 455, 453, 469, 486, 499, 509, 494, 479, 468, 503, 552, 553, 547, 597, 622, 664,
  688, 682, 637, 590, 548, 521, 511, 503, 483, 457, 449, 436, 464, 492, 490, 454, 430, 407, 384, 390, 405, 388, 366,
]

function cliffDepth(x: number) {
  return Math.max(190, (751 - hillside(x)) * 1.9)
}

const surface = Float32Array.from({ length: WIDTH / 2 + 1 }, (_, i) => hillside((i * 2) / MAP_SCALE) * MAP_SCALE)
const depth = surface.map((_, i) => cliffDepth((i * 2) / MAP_SCALE) * MAP_SCALE)
const bottom = surface.map((y, i) => {
  const u = i / (5 * MAP_SCALE)
  const a = edge[Math.floor(u)],
    b = edge[Math.ceil(u)]
  return y + (depth[i] * (a + (b - a) * (u % 1))) / 724
})

// Interpolate the top and underside independently. Where they meet there is open air.
function profile(points: [number, number][]) {
  let segment = 0
  return Float32Array.from({ length: WIDTH / 2 + 1 }, (_, i) => {
    const x = (i * 2) / MAP_SCALE
    while (x > points[segment + 1][0]) segment++
    const [left, a] = points[segment],
      [right, b] = points[segment + 1]
    return (a + ((b - a) * (x - left)) / (right - left)) * MAP_SCALE
  })
}

function outcrop(top: [number, number][], base: [number, number][]) {
  const surface = profile(top),
    bottom = profile(base)
  return { surface, bottom, depth: bottom.map((y, i) => y - surface[i]) }
}

// Outer contours sampled from the Wings and Ferry paintings in artwork coordinates.
// Each point holds x, walking height and underside on the left half.
function mirrored(points: [number, number, number][]) {
  const right = points
    .slice(0, -1)
    .reverse()
    .map(([x, y, b]): [number, number, number] => [ART_WIDTH - x, y, b])
  const full = [...points, ...right]
  return outcrop(
    full.map(([x, y]) => [x, y]),
    full.map(([x, , b]) => [x, b]),
  )
}

export const arenas = {
  bay: {
    name: 'Windmill Bay',
    spawn: [450, 1950],
    tip: 'An open valley with room for low shots and rolling bombs.',
    surface,
    bottom,
    depth,
  },
  // The shoulders protect two short bays. The central support extends below the deck.
  sunspire: {
    name: 'Sunspire Works',
    spawn: [475, 1925],
    tip: 'Climb the steps for a clear shot, or break through a thin shoulder.',
    ...outcrop(
      [
        [0, 566],
        [164, 566],
        [188, 536],
        [242, 536],
        [276, 554],
        [312, 554],
        [365, 580],
        [496, 580],
        [542, 540],
        [616, 540],
        [696, 620],
        [904, 620],
        [984, 540],
        [1058, 540],
        [1104, 580],
        [1235, 580],
        [1288, 554],
        [1324, 554],
        [1358, 536],
        [1412, 536],
        [1436, 566],
        [1600, 566],
      ],
      [
        [0, 566],
        [164, 566],
        [166, 637],
        [280, 730],
        [476, 730],
        [528, 668],
        [608, 668],
        [676, 734],
        [696, 734],
        [702, 836],
        [898, 836],
        [904, 734],
        [924, 734],
        [992, 668],
        [1072, 668],
        [1124, 730],
        [1320, 730],
        [1434, 637],
        [1436, 566],
        [1600, 566],
      ],
    ),
  },
  // Both channels are open. The central stone is solid cover and can be chipped away.
  shoals: {
    name: 'Shell Shoals',
    spawn: [350, 2050],
    tip: 'Arc over the stone from the high bank. Watch the two channels.',
    ...outcrop(
      [
        [0, 503],
        [42, 505],
        [62, 511],
        [82, 524],
        [108, 543],
        [126, 550],
        [148, 553],
        [172, 551],
        [206, 544],
        [258, 544],
        [284, 534],
        [300, 531],
        [316, 533],
        [335, 541],
        [352, 554],
        [362, 565],
        [366, 576],
        [410, 708],
        [417, 698],
        [439, 683],
        [464, 671],
        [487, 670],
        [507, 676],
        [534, 684],
        [554, 686],
        [578, 683],
        [600, 673],
        [620, 670],
        [633, 630],
        [652, 622],
        [780, 430],
        [793, 417],
        [807, 417],
        [820, 430],
        [948, 622],
        [967, 630],
        [980, 670],
        [992, 676],
        [1016, 688],
        [1030, 692],
        [1074, 692],
        [1093, 682],
        [1114, 675],
        [1133, 675],
        [1152, 682],
        [1168, 696],
        [1176, 708],
        [1220, 576],
        [1228, 563],
        [1245, 548],
        [1279, 527],
        [1298, 521],
        [1317, 522],
        [1355, 539],
        [1374, 543],
        [1392, 541],
        [1422, 532],
        [1483, 510],
        [1530, 499],
        [1552, 498],
        [1600, 506],
      ],
      [
        [0, 750],
        [32, 771],
        [52, 776],
        [68, 754],
        [87, 714],
        [116, 684],
        [130, 682],
        [161, 704],
        [178, 708],
        [200, 705],
        [230, 691],
        [267, 660],
        [304, 652],
        [337, 628],
        [357, 597],
        [366, 576],
        [410, 708],
        [431, 736],
        [452, 772],
        [488, 798],
        [516, 803],
        [558, 795],
        [584, 797],
        [627, 827],
        [669, 820],
        [707, 803],
        [731, 816],
        [766, 845],
        [798, 853],
        [837, 852],
        [866, 838],
        [892, 816],
        [926, 818],
        [953, 823],
        [982, 801],
        [1005, 781],
        [1042, 790],
        [1080, 790],
        [1110, 781],
        [1138, 763],
        [1176, 708],
        [1220, 576],
        [1267, 657],
        [1324, 692],
        [1357, 734],
        [1379, 747],
        [1404, 736],
        [1445, 716],
        [1470, 727],
        [1490, 744],
        [1520, 712],
        [1554, 696],
        [1600, 682],
      ],
    ),
  },
  roost: {
    name: 'Ember Roost',
    spawn: [345, 2055],
    tip: 'Hold the high wings or send a roller into the deep center.',
    ...mirrored([
      [0, 423, 423],
      [3, 423, 423],
      [4, 423, 437],
      [10, 412, 450],
      [20, 405, 463],
      [21, 404, 470],
      [22, 404, 547],
      [24, 403, 564],
      [29, 401, 581],
      [40, 400, 596],
      [52, 402, 583],
      [57, 403, 617],
      [73, 414, 646],
      [94, 426, 663],
      [105, 432, 641],
      [119, 436, 679],
      [152, 445, 711],
      [175, 449, 720],
      [177, 449, 719],
      [178, 449, 696],
      [197, 451, 707],
      [206, 451, 690],
      [225, 451, 725],
      [261, 452, 750],
      [281, 465, 754],
      [282, 467, 727],
      [283, 468, 727],
      [286, 482, 733],
      [288, 485, 736],
      [312, 500, 761],
      [358, 512, 779],
      [359, 512, 778],
      [360, 513, 753],
      [380, 514, 762],
      [386, 514, 746],
      [415, 514, 781],
      [452, 516, 796],
      [466, 525, 799],
      [471, 533, 800],
      [473, 542, 798],
      [474, 546, 773],
      [477, 549, 775],
      [503, 562, 773],
      [521, 568, 788],
      [550, 573, 800],
      [572, 575, 797],
      [602, 575, 814],
      [643, 574, 821],
      [650, 576, 820],
      [651, 577, 800],
      [661, 581, 801],
      [674, 595, 801],
      [688, 600, 806],
      [727, 606, 820],
      [742, 608, 819],
      [744, 608, 809],
      [800, 610, 836],
    ]),
  },
  moonwake: {
    name: 'Moonwake',
    spawn: [540, 1860],
    tip: 'Break the lantern arch to drop a rider onto the deck below.',
    ...mirrored([
      [0, 663, 663],
      [128, 663, 663],
      [129, 663, 675],
      [131, 654, 684],
      [132, 622, 687],
      [138, 617, 694],
      [162, 617, 703],
      [176, 617, 738],
      [191, 617, 765],
      [232, 617, 804],
      [239, 623, 807],
      [240, 650, 808],
      [253, 661, 813],
      [264, 665, 817],
      [338, 678, 821],
      [438, 684, 823],
      [800, 685, 823],
    ]),
    arch: mirrored([
      [0, 606, 606],
      [193, 606, 606],
      [194, 606, 610],
      [199, 598, 617],
      [204, 597, 619],
      [207, 591, 619],
      [217, 587, 618],
      [234, 566, 611],
      [257, 553, 608],
      [287, 546, 591],
      [290, 541, 588],
      [301, 536, 575],
      [315, 519, 563],
      [328, 510, 562],
      [350, 502, 556],
      [368, 501, 544],
      [373, 495, 540],
      [382, 493, 529],
      [394, 480, 521],
      [405, 472, 520],
      [433, 462, 513],
      [452, 462, 502],
      [464, 457, 491],
      [475, 446, 484],
      [495, 435, 485],
      [519, 432, 480],
      [534, 433, 471],
      [546, 430, 463],
      [554, 423, 458],
      [580, 411, 460],
      [629, 410, 440],
      [636, 404, 437],
      [660, 394, 440],
      [678, 393, 438],
      [713, 393, 422],
      [725, 386, 425],
      [744, 383, 427],
      [782, 387, 417],
      [788, 381, 419],
      [800, 378, 423],
    ]),
  },
} as const

export type ArenaId = keyof typeof arenas
export const arenaIds = Object.keys(arenas) as ArenaId[]

export class Surface {
  readonly heights: Float32Array
  readonly base: ReturnType<typeof outcrop>

  constructor(base: ReturnType<typeof outcrop>) {
    this.base = base
    this.heights = base.surface.slice()
  }

  // Only changed columns need to cross the wire. Adjacent cuts share a start index.
  cuts() {
    const runs: number[][] = []
    for (let i = 0; i < this.heights.length;) {
      if (this.heights[i] === this.base.surface[i]) {
        i++
        continue
      }
      const run = [i]
      while (i < this.heights.length && this.heights[i] !== this.base.surface[i]) run.push(this.heights[i++])
      runs.push(run)
    }
    return runs
  }

  applyCuts(runs: number[][]) {
    this.heights.set(this.base.surface)
    for (const [start, ...heights] of runs) this.heights.set(heights, start)
  }

  // A removed column stops at its underside. Keep a finite height for the camera and slopes.
  hasGround(x: number) {
    const i = clamp(Math.round(x / 2), 0, WIDTH / 2)
    return this.heights[i] < this.base.bottom[i]
  }

  bottom(x: number) {
    return this.base.bottom[clamp(Math.round(x / 2), 0, WIDTH / 2)]
  }

  floor(x: number) {
    const column = clamp(x / 2, 0, this.heights.length - 1)
    const left = Math.floor(column)
    const right = Math.ceil(column)
    return this.heights[left] + (this.heights[right] - this.heights[left]) * (column - left)
  }

  cut(x: number, y: number, radius: number) {
    const left = Math.max(0, Math.ceil((x - radius) / 2))
    const right = Math.min(this.heights.length - 1, Math.floor((x + radius) / 2))
    for (let i = left; i <= right; i++) {
      const bottom = this.base.bottom[i]
      // A hit on the deck cannot drill through the arch far above it.
      if (y - radius > bottom || y + radius * 0.91 <= this.heights[i]) continue
      const dx = (i * 2 - x) / radius
      const depth = Math.min(y + radius * 0.91 - this.heights[i], radius * 0.92)
      const cut = this.heights[i] + depth * (1 - dx * dx) ** 2
      // Break away the last thin lip of rock instead of leaving a sliver to stand on.
      this.heights[i] = cut >= bottom - 14 ? bottom : cut
    }
  }
}

export class Terrain extends Surface {
  readonly id: ArenaId
  readonly arch?: Surface
  readonly spawn: readonly [number, number]
  revision = 0

  constructor(id: ArenaId = 'bay') {
    const arena = arenas[id]
    super(arena)
    this.id = id
    this.spawn = arena.spawn
    if ('arch' in arena) this.arch = new Surface(arena.arch)
  }

  layer(upper: boolean): Surface {
    return upper && this.arch ? this.arch : this
  }

  // A mine or a descending shot can be under a perfectly intact arch.
  beneath(x: number, y: number): Surface {
    return this.arch?.hasGround(x) && y <= this.arch.bottom(x) ? this.arch : this
  }

  solidAt(x: number, y: number) {
    const layer = this.beneath(x, y)
    if (layer.hasGround(x) && y >= layer.floor(x) && y <= layer.bottom(x)) return layer
  }

  headroom(x: number) {
    return !this.arch?.hasGround(x) || this.floor(x) - this.arch.bottom(x) >= 140
  }

  canPlace(x: number, onArch: boolean, otherX: number) {
    return (
      x >= 60 &&
      x <= WIDTH - 60 &&
      Math.abs(x - otherX) >= 150 &&
      this.layer(onArch).hasGround(x) &&
      (onArch || this.headroom(x))
    )
  }

  // The arch meets the deck at each end. Walk up its low lip, but never climb through a ceiling.
  step(from: number, to: number, onArch: boolean) {
    if (!this.arch?.hasGround(to)) return false
    if (onArch || this.floor(from) - this.arch.floor(to) <= 20) return true
    if (this.headroom(to)) return false
  }

  crater(x: number, y: number, radius: number) {
    this.cut(x, y, radius)
    this.arch?.cut(x, y, radius)
    this.revision++
  }

  restore() {
    this.heights.set(this.base.surface)
    if (this.arch) this.arch.heights.set(this.arch.base.surface)
    this.revision++
  }

  copyFrom(terrain: Terrain) {
    this.heights.set(terrain.heights)
    if (this.arch && terrain.arch) this.arch.heights.set(terrain.arch.heights)
    this.revision++
  }
}
