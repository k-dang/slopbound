import type { Mobile } from '../src/game/riders'
import type { ShotEvent } from './timing'

type Moment = [label: string, seconds: number, event?: ShotEvent]
type ReferenceShot = {
  title: string
  mode: string
  color: string
  look: string
  hit: string
  aim: string
  cost: string
  clip: {
    source: string
    start: number
    orbit?: boolean
    channel: string
    // Times within the clip. The launch button pauses just after the projectile clears the muzzle.
    release: number
    moments: [Moment, Moment, Moment]
  }
}
type Reference = { key: string; name: string; kind: string; shots: [ReferenceShot, ReferenceShot, ReferenceShot] }

const skillPreview = { channel: 'อันดับ 10', source: 'tQ26X3dfkok' }
const superShots = { channel: 'Game Nubbin', source: 'Kjm-pXE6E3E' }

export const references: Record<Mobile, Reference> = {
  Bastion: {
    key: 'armor',
    name: 'Armor',
    kind: 'Machine',
    shots: [
      {
        title: 'Wide shell',
        mode: 'arc',
        color: '#ff925c',
        look: 'Track the short silver shell with the red nose. It crosses the pit and hits Nak on the left ridge.',
        hit: 'One impact cuts a broad crater.',
        aim: 'Aim under a wheel to take away the ledge.',
        cost: '770',
        clip: {
          channel: 'GUNBOUND',
          source: 'gzbJLAhNeuw',
          start: 18.94,
          release: 0.13,
          moments: [
            ['Launch', 0.23],
            ['Crest', 0.9, 'crest'],
            ['Impact', 1.54, 'last'],
          ],
        },
      },
      {
        title: 'Tandem shell',
        mode: 'tandem',
        color: '#ff925c',
        look: 'Watch the pointed shell land just beyond Nak. A red flash on the edge of the crater is followed by a yellow blast.',
        hit: 'The first collision sets off the nose. The second charge travels on until it collides again.',
        aim: 'Line up both impacts. A glancing hit can send the rear stage past the target.',
        cost: '960',
        clip: {
          channel: 'GUNBOUND',
          source: 'gzbJLAhNeuw',
          start: 38.06,
          release: 0.04,
          moments: [
            ['Shell', 1.22],
            ['First hit', 1.7, 'first'],
            ['Second hit', 1.82, 'last'],
          ],
        },
      },
      {
        title: 'Arming rocket',
        mode: 'arm',
        color: '#ffba60',
        look: 'Compare the rocket as it rises past the satellite with its longer profile at the top of the arc. It comes straight back down.',
        hit: 'A long flight arms a stronger impact. An early hit gives up that bonus.',
        aim: 'Trade a flat shot for airtime. Guides disagree about the exact threshold.',
        cost: '1320',
        clip: {
          ...superShots,
          start: 49.76,
          release: 0.15,
          moments: [
            ['Climb', 1.12],
            ['Armed', 2.27, 'split'],
            ['Impact', 5.46, 'last'],
          ],
        },
      },
    ],
  },
  Tinker: {
    key: 'raon',
    name: 'Raon',
    kind: 'Machine',
    shots: [
      {
        title: 'Cutting discs',
        mode: 'discs',
        color: '#ffac52',
        look: 'Follow the spinning red discs across the gap. They cut into the far slope in one tight cluster.',
        hit: 'A rotating group chews out a patch of terrain.',
        aim: 'Shape a shallow trap before placing mines.',
        cost: '750',
        clip: {
          ...skillPreview,
          start: 704.83,
          release: 0.05,
          moments: [
            ['Spin', 0.44],
            ['Descent', 1.52],
            ['Cut', 1.84, 'last'],
          ],
        },
      },
      {
        title: 'Walking mines',
        mode: 'mines',
        color: '#ffca51',
        look: 'Two little yellow mines drop onto the shelf beside A.Sate. Watch them land one after the other and stay on the ground.',
        hit: 'The pair settle on land. A nearby target can wake them and draw them closer on later turns.',
        aim: 'Think about where the enemy will be able to move next.',
        cost: '900',
        clip: {
          channel: 'GUNBOUND',
          source: 'eC8P819VD2I',
          start: 84.16,
          release: 0.09,
          moments: [
            ['Launch', 0.21],
            ['Pair', 0.85, 'crest'],
            ['Settle', 1.83, 'end'],
          ],
        },
      },
      {
        title: 'Roaming mine',
        mode: 'walk',
        color: '#ffca51',
        look: 'The single mine lands on the left platform and walks the last few steps into the rider before exploding.',
        hit: 'It travels along the ground after landing, turns at steep obstacles and explodes on contact or timeout.',
        aim: 'A wall can turn an overshoot into a second approach.',
        cost: '1300',
        clip: {
          ...skillPreview,
          start: 740.53,
          release: 0.17,
          moments: [
            ['Landing', 1.95, 'contact'],
            ['Walk', 3.01, 'groundTravel'],
            ['Contact', 3.84, 'last'],
          ],
        },
      },
    ],
  },
  Ruckus: {
    key: 'bigfoot',
    name: 'Bigfoot',
    kind: 'Machine',
    shots: [
      {
        title: 'Rocket spread',
        mode: 'fan4',
        color: '#b7caff',
        look: 'Watch the small blue rockets separate as they pass the pillar. The outer rockets reach the ground last.',
        hit: 'Four rockets leave in sequence and spread out over distance.',
        aim: 'Close the gap for concentrated damage or rake a ridge from afar.',
        cost: '770',
        clip: {
          ...skillPreview,
          start: 184.36,
          release: 0.35,
          moments: [
            ['Spread', 1.76],
            ['First hit', 2.44, 'first'],
            ['Last hit', 2.95, 'last'],
          ],
        },
      },
      {
        title: 'Grenade fan',
        mode: 'fan6',
        color: '#b7caff',
        look: 'The grenades clear the lip in a tight group, then spread across the slope. Look for the row of separate explosions.',
        hit: 'Two groups of three grenades open into a fan. Each grenade can catch a different piece of ground.',
        aim: 'Aim at a broad surface so the outer rounds still connect.',
        cost: '920',
        clip: {
          ...skillPreview,
          start: 215.45,
          release: 0.36,
          moments: [
            ['Spread', 1.5],
            ['First hit', 2.16, 'first'],
            ['Last hit', 2.55, 'last'],
          ],
        },
      },
      {
        title: 'Red barrage',
        mode: 'fan9',
        color: '#ff8371',
        look: 'The red-tipped salvo pours over the ridge. Follow the rockets into the hollow before Thor’s green beams join in.',
        hit: 'A larger rocket salvo peppers a wide area. The diagram follows the nine-round guide account.',
        aim: 'Distance trades concentrated hits for terrain coverage.',
        cost: '1320',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 235.02,
          release: 0.03,
          moments: [
            ['Salvo', 0.96],
            ['First hit', 1.34, 'first'],
            ['Last hit', 2.05, 'last'],
          ],
        },
      },
    ],
  },
  Quarry: {
    key: 'nak',
    name: 'Nak Machine',
    kind: 'Machine',
    shots: [
      {
        title: 'Heavy shot',
        mode: 'arc',
        color: '#ff925c',
        look: 'Watch the small white puff clear the ridge and drop toward Dragon.',
        hit: 'A heavy round stops on contact.',
        aim: 'Use this to learn the arc before attempting an underground exit.',
        cost: '760',
        clip: {
          source: 'Hcs9oi2DbZA',
          start: 112.333,
          channel: 'GUNBOUND',
          release: 0,
          moments: [
            ['Launch', 0.1],
            ['Crest', 0.64, 'crest'],
            ['Impact', 1.32, 'last'],
          ],
        },
      },
      {
        title: 'Burrow',
        mode: 'dig',
        color: '#b8b7df',
        look: 'Follow the pale spinning ball down to the right slope. Its gray trail curves upward under Armor.',
        hit: 'The path bends through the ground. The explosion comes where it breaks back through the surface.',
        aim: 'Aim at the entry point. A steep dive travels deeper and a slope changes where it emerges.',
        cost: '910',
        clip: {
          source: 'gzbJLAhNeuw',
          start: 42.5,
          channel: 'GUNBOUND',
          release: 0.08,
          moments: [
            ['Entry', 3.08, 'contact'],
            ['Underground', 3.54],
            ['Exit', 3.94, 'last'],
          ],
        },
      },
      {
        title: 'Ghost bug',
        mode: 'pass',
        color: '#ffba60',
        look: 'The golden trail ends at the rider. This shot crosses open air. The diagram shows how it passes through a ridge.',
        hit: 'Travels through solid terrain until it touches a rider.',
        aim: 'A ridge can conceal the target without blocking this shot.',
        cost: '1310',
        clip: {
          ...superShots,
          start: 44.6,
          release: 0.02,
          moments: [
            ['Launch', 0.15],
            ['Trail', 1.25, 'crest'],
            ['Impact', 2.21, 'last'],
          ],
        },
      },
    ],
  },
  Beacon: {
    key: 'aduka',
    name: 'Aduka',
    kind: 'Machine',
    shots: [
      {
        title: 'Pulse ball',
        mode: 'pulse',
        color: '#b6a0ff',
        look: 'Track the tiny violet orb to the left platform. Its electrical burst overlaps a green beam from the map’s Thor.',
        hit: 'Impact adds a small electrical aftershock.',
        aim: 'A self-contained hit when the sky beam has a poor line.',
        cost: '760',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 83.52,
          release: 0.21,
          moments: [
            ['Orb', 0.97, 'crest'],
            ['Impact', 1.7, 'first'],
            ['Pulse', 1.95, 'last'],
          ],
        },
      },
      {
        title: 'Three beacons',
        mode: 'thor',
        color: '#c7a6ff',
        look: 'Three winged markers follow one another over the ridge. Watch the blue beam strike from above as each marker reaches the hollow.',
        hit: 'Each landing calls a beam from Thor. Intervening rock or another rider can intercept it.',
        aim: 'Read the angle from Thor as well as the trajectory from your barrel.',
        cost: '910',
        clip: {
          channel: 'GUNBOUND',
          source: '08LtpaOsfe0',
          start: 97.15,
          release: 0.24,
          moments: [
            ['Markers', 1.07, 'crest'],
            ['Landing', 1.62, 'contact'],
            ['Beam', 2.12, 'last'],
          ],
        },
      },
      {
        title: 'Through signal',
        mode: 'scan',
        color: '#9eeec5',
        look: 'A single winged marker tags the rider and calls a green beam. Keep watching below the platform as the marker continues through it.',
        hit: 'The signal passes through terrain and keeps going after it tags a target. Each crossing can call another beam.',
        aim: 'A steep arc can cross a target going up and again coming down.',
        cost: '1310',
        clip: {
          ...skillPreview,
          start: 119.93,
          release: 0.25,
          moments: [
            ['Signal', 1.04, 'crest'],
            ['Tag', 1.58, 'first'],
            ['Pass through', 1.94, 'passThrough'],
          ],
        },
      },
    ],
  },
  Squall: {
    key: 'lightning',
    name: 'Lightning',
    kind: 'Shield',
    shots: [
      {
        title: 'Vertical bolt',
        mode: 'bolt',
        color: '#ffe36e',
        look: 'Follow the yellow spark across the gap. A single white bolt drops straight down onto the left ledge.',
        hit: 'A strike descends vertically to the marked location and can hit cover first.',
        aim: 'Aim where there is open sky above the rider.',
        cost: '750',
        clip: {
          ...skillPreview,
          start: 600.36,
          release: 0.32,
          moments: [
            ['Spark', 0.72, 'crest'],
            ['Mark', 1.22, 'contact'],
            ['Bolt', 1.36, 'last'],
          ],
        },
      },
      {
        title: 'Cross strike',
        mode: 'cross',
        color: '#ffe36e',
        look: 'Pause at the strike to trace two white bolts from opposite angles. The thin green beam in the middle comes from Thor.',
        hit: 'Two lightning paths approach the mark from opposite sides.',
        aim: 'Check both approach angles. A lip can absorb one side.',
        cost: '800',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 619.81,
          release: 0.28,
          moments: [
            ['Spark', 0.65, 'crest'],
            ['Mark', 1.22, 'contact'],
            ['Cross', 1.3, 'end'],
          ],
        },
      },
      {
        title: 'Storm field',
        mode: 'storm',
        color: '#a5eeff',
        look: 'The pale arrowhead crosses the gap and opens a blue circle around the rider. Watch the ring expand beyond the ledge.',
        hit: 'Nearby riders in the field draw individual lightning strikes.',
        aim: 'Center the field between clustered riders.',
        cost: '1300',
        clip: {
          ...skillPreview,
          start: 627.55,
          release: 0.14,
          moments: [
            ['Launch', 0.29],
            ['Contact', 1.16, 'first'],
            ['Field', 1.48, 'last'],
          ],
        },
      },
    ],
  },
  Rune: {
    key: 'mage',
    name: 'Mage',
    kind: 'Shield',
    shots: [
      {
        title: 'Energy bolt',
        mode: 'arc',
        color: '#80ebff',
        look: 'Watch the single cyan streak clear the ridge and burst at the bottom of the hollow.',
        hit: 'The bolt bursts on contact and can excavate terrain.',
        aim: 'Use the clean single path to test a narrow opening.',
        cost: '750',
        clip: {
          ...skillPreview,
          start: 636.71,
          release: 0.2,
          moments: [
            ['Launch', 0.35],
            ['Arc', 1.09, 'crest'],
            ['Impact', 1.81, 'last'],
          ],
        },
      },
      {
        title: 'Braided beams',
        mode: 'twist2',
        color: '#80ebff',
        look: 'The pink and blue strands weave together before they reach the tornadoes. Follow the two tips as they enter the left funnel.',
        hit: 'The strands collide separately. One can catch a ledge while the other continues.',
        aim: 'Place a crossing near the target to land both.',
        cost: '900',
        clip: {
          ...skillPreview,
          start: 652.26,
          release: 0.42,
          moments: [
            ['Twist', 1.12],
            ['Crossing', 1.61, 'crossing'],
            ['Impact', 2.52, 'last'],
          ],
        },
      },
      {
        title: 'Shield break',
        mode: 'shield',
        color: '#9befff',
        look: 'The white orb bursts into a large blue disc. Compare its reach with the tiny projectile that carries it.',
        hit: 'A wide pulse strips shield energy from affected riders. A direct hit also deals damage.',
        aim: 'Choose the landing point for shield coverage and keep your own shield outside it.',
        cost: '1300',
        clip: {
          ...skillPreview,
          start: 656.72,
          release: 0.18,
          moments: [
            ['Orb', 1.12, 'crest'],
            ['Contact', 2.17, 'first'],
            ['Pulse', 2.55, 'pulse'],
          ],
        },
      },
    ],
  },
  Flux: {
    key: 'jd',
    name: 'J.D.',
    kind: 'Shield',
    shots: [
      {
        title: 'Shock orb',
        mode: 'pulse',
        color: '#83baff',
        look: 'The blue orb hits the rider on the left. Look for the second blue flash at the same spot.',
        hit: 'The first hit is followed by electrical damage.',
        aim: 'Use it when you want damage without relocating the target.',
        cost: '740',
        clip: {
          ...skillPreview,
          start: 477.04,
          release: 0.04,
          moments: [
            ['Orb', 0.4, 'crest'],
            ['Hit', 0.84, 'first'],
            ['Aftershock', 1.08, 'last'],
          ],
        },
      },
      {
        title: 'Gravity well',
        mode: 'pull',
        color: '#83baff',
        look: 'This turn fires twice. Follow Raon’s yellow chassis as the two impacts pull it left, away from J.D.',
        hit: 'Nearby riders slide toward the impact point.',
        aim: 'Put the center beyond a ledge to pull someone off it.',
        cost: '830',
        clip: {
          channel: 'GUNBOUND',
          source: '8sYQ1rcduII',
          start: 47.95,
          release: 0.04,
          moments: [
            ['Pair', 1.42],
            ['First pull', 2.17, 'first'],
            ['Second pull', 3.18, 'last'],
          ],
        },
      },
      {
        title: 'Repulsor',
        mode: 'push',
        color: '#a0ef87',
        look: 'A blue core blooms into a green starburst. The shot lands almost directly on the rider, leaving little sideways movement to see.',
        hit: 'The blast drives riders away from its center. Closer targets move farther.',
        aim: 'Land on the opposite side of the rider from the drop.',
        cost: '1290',
        clip: {
          ...skillPreview,
          start: 493.69,
          release: 0,
          moments: [
            ['Core', 0.5],
            ['Blast', 1.15, 'first'],
            ['Starburst', 1.53, 'pulse'],
          ],
        },
      },
    ],
  },
  Helio: {
    key: 'asate',
    name: 'A.Sate',
    kind: 'Shield',
    shots: [
      {
        title: 'Low satellite',
        mode: 'beam1',
        color: '#ffb36a',
        look: 'Watch the orange marker drop behind the lip. A thin green laser comes in from the right at a shallow angle.',
        hit: 'A low satellite above the shooter fires toward the marker. The first obstruction takes the hit.',
        aim: 'A low ridge can block the laser even after the marker clears it.',
        cost: '730',
        clip: {
          ...skillPreview,
          start: 42.11,
          release: 0.23,
          moments: [
            ['Marker', 0.9, 'crest'],
            ['Low beam', 1.96, 'first'],
            ['Impact', 2.13, 'pulse'],
          ],
        },
      },
      {
        title: 'Triple lock',
        mode: 'beam3',
        color: '#ffb36a',
        look: 'Follow the fine yellow shots from the upper right. The much thicker green beam from the left comes from Thor.',
        hit: 'The satellite rises for a steeper firing angle and fires three times.',
        aim: 'Look for a clear line from the raised emitter.',
        cost: '880',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 63.53,
          release: 0.1,
          moments: [
            ['Marker', 0.98, 'crest'],
            ['First beam', 2.12, 'first'],
            ['Burst', 2.33, 'last'],
          ],
        },
      },
      {
        title: 'Orbital sweep',
        mode: 'sweep',
        color: '#9dfa9d',
        look: 'The green beacon clears the rock. Watch the fine yellow strikes move across the target while Thor’s diagonal beam stays fixed.',
        hit: 'The satellite shifts over the landing area and sweeps a tight sequence of beams across it.',
        aim: 'Place the beacon where the sweep can see past cover.',
        cost: '1280',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 73.88,
          release: 0.28,
          moments: [
            ['Beacon', 1.12, 'crest'],
            ['First strike', 2.47, 'first'],
            ['Sweep', 2.87, 'last'],
          ],
        },
      },
    ],
  },
  Sirocco: {
    key: 'boomer',
    name: 'Boomer',
    kind: 'Creature',
    shots: [
      {
        title: 'Wind blade',
        mode: 'wind',
        color: '#ff9455',
        look: 'Follow the thin orange blade against the snow. It spins up into the clouds and comes down beside the lightning column.',
        hit: 'A light projectile bends sharply in wind. Enough headwind can reverse its travel.',
        aim: 'For a backshot, launch into opposing wind and leave room to turn.',
        cost: '730',
        clip: {
          channel: 'GUNBOUND',
          source: 'VX_OhsPoDu8',
          start: 174.68,
          release: 0.04,
          moments: [
            ['Launch', 0.18],
            ['Turn', 1.53, 'crest'],
            ['Impact', 3.31, 'last'],
          ],
        },
      },
      {
        title: 'Blade cluster',
        mode: 'cluster',
        color: '#ff9455',
        look: 'Look for the comb of red blades above the ice arch. They stay close together all the way to impact.',
        hit: 'Four blades follow the same curve in quick succession. Each one can hit separately.',
        aim: 'A thin obstruction can consume the leading blades.',
        cost: '880',
        clip: {
          channel: 'GUNBOUND',
          source: '0NK67Rgtnfo',
          start: 67.61,
          release: 0.22,
          moments: [
            ['Launch', 0.4],
            ['Cluster', 1.44, 'crest'],
            ['Impact', 2.54, 'last'],
          ],
        },
      },
      {
        title: 'Golden turn',
        mode: 'gold',
        color: '#ffdf6d',
        look: 'The red blades flash white near the top of the arc. Follow the golden streak as it drops past the satellite.',
        hit: 'A late hit carries more force once the airborne change occurs.',
        aim: 'A high lob buys charging time while giving the wind longer to act.',
        cost: '1280',
        clip: {
          channel: 'GUNBOUND',
          source: '3Z4Oo68hPeM',
          start: 149.59,
          release: 0.16,
          moments: [
            ['Flash', 1.83],
            ['Gold', 2.23, 'split'],
            ['Impact', 4.17, 'last'],
          ],
        },
      },
    ],
  },
  Pip: {
    key: 'trico',
    name: 'Trico',
    kind: 'Creature',
    shots: [
      {
        title: 'Seed',
        mode: 'arc',
        color: '#ace76b',
        look: 'Track the single green seed from the right ledge to the ground at the rider’s feet.',
        hit: 'A heavy single projectile bursts where it lands.',
        aim: 'Its centerline is a useful reference for the next shot.',
        cost: '740',
        clip: {
          ...skillPreview,
          start: 755.18,
          release: 0.21,
          moments: [
            ['Launch', 0.37],
            ['Crest', 0.97, 'crest'],
            ['Impact', 1.76, 'last'],
          ],
        },
      },
      {
        title: 'Rotating trio',
        mode: 'twist3',
        color: '#ace76b',
        look: 'Two green seeds revolve around the third as they clear the mound. Pause just above Grub to see how they line up.',
        hit: 'The outer pair rotate around the middle path and can strike different surfaces.',
        aim: 'Adjust airtime until the outer pair stack over the target at impact.',
        cost: '890',
        clip: {
          channel: 'GUNBOUND',
          source: '15QJLKNvnm8',
          start: 66.12,
          release: 0.37,
          moments: [
            ['Launch', 0.52],
            ['Orbit', 1.31, 'crest'],
            ['Landing', 2.03, 'first'],
          ],
        },
      },
      {
        title: 'Chain burst',
        mode: 'chain',
        color: '#ffa55a',
        look: 'The bright spinning core crosses the snow. Watch the damage rise in steps as the explosions stay in one spot.',
        hit: 'One impact produces a rapid series of explosions in the same area.',
        aim: 'Target the ground at the rider’s feet to combine damage and excavation.',
        cost: '1290',
        clip: {
          channel: 'GUNBOUND',
          source: 'VX_OhsPoDu8',
          start: 56.17,
          release: 0.15,
          moments: [
            ['Core', 0.92, 'crest'],
            ['First hit', 1.63, 'first'],
            ['Chain', 2.65, 'last'],
          ],
        },
      },
    ],
  },
  Rill: {
    key: 'turtle',
    name: 'Turtle',
    kind: 'Creature',
    shots: [
      {
        title: 'Water jet',
        mode: 'arc',
        color: '#7adfff',
        look: 'A narrow white stream arcs left across the gap. Watch it break into spray at the first hit.',
        hit: 'One stream follows a clean arc into the first surface.',
        aim: 'Use this to measure range without worrying about separation.',
        cost: '740',
        clip: {
          ...skillPreview,
          start: 788.29,
          release: 0.27,
          moments: [
            ['Jet', 0.73],
            ['Crest', 1.14, 'crest'],
            ['Splash', 1.91, 'last'],
          ],
        },
      },
      {
        title: 'Double helix',
        mode: 'merge',
        color: '#7adfff',
        look: 'The two streams cross repeatedly, then run together on the way down. The green beam at impact is Thor.',
        hit: 'Given enough flight time the two tracks converge. An early collision can catch only one.',
        aim: 'Choose a very short shot or give the streams time to close.',
        cost: '890',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 809.99,
          release: 0.15,
          moments: [
            ['Twist', 1.29],
            ['Converge', 2.61, 'merge'],
            ['Splash', 3.25, 'end'],
          ],
        },
      },
      {
        title: 'Water bomb',
        mode: 'split',
        color: '#aca6ff',
        look: 'The violet bubble breaks into a string of droplets just above Boomer. They pass the rider and burst in a row on the snow.',
        hit: 'The bubble splits in flight. The droplets stretch into a line and land one after another.',
        aim: 'Time the split just before contact to keep the impacts close together.',
        cost: '1290',
        clip: {
          channel: 'GUNBOUND',
          source: 'zW7paDrPXQ8',
          start: 171.43,
          release: 0,
          moments: [
            ['Split', 2.37, 'split'],
            ['Drops', 2.81],
            ['Splashes', 3.29, 'last'],
          ],
        },
      },
    ],
  },
  Tumbler: {
    key: 'grub',
    name: 'Grub',
    kind: 'Creature',
    shots: [
      {
        title: 'Spark ball',
        mode: 'arc',
        color: '#97beff',
        look: 'A single blue ball clears the pillar and bursts on the ridge. The green beam comes from Thor.',
        hit: 'One light electrical hit at contact.',
        aim: 'Use it for a predictable finish when a rolling shot would escape.',
        cost: '740',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 325.85,
          release: 0.27,
          moments: [
            ['Launch', 0.39],
            ['Crest', 1.17, 'crest'],
            ['Impact', 2.18, 'end'],
          ],
        },
      },
      {
        title: 'Rolling pack',
        mode: 'roll',
        color: '#d493ff',
        look: 'Four balls fan out on the descent. Some hit the rider, while the others roll back into the hollow and go off later.',
        hit: 'The orbs follow the surface, detonating on a rider or when their fuses run out.',
        aim: 'Shoot the uphill rim of a bowl and let the slope funnel them in.',
        cost: '890',
        clip: {
          ...skillPreview,
          start: 340.91,
          release: 0.18,
          moments: [
            ['First hit', 2.2, 'first'],
            ['Roll', 3.51, 'groundTravel'],
            ['Burst', 4.77, 'last'],
          ],
        },
      },
      {
        title: 'Contact drain',
        mode: 'drain',
        color: '#ce93ff',
        look: 'Watch the orb move back and forth at the rider’s feet. The damage counter climbs before the final flash.',
        hit: 'The ball can pass through a target and deal repeated damage during contact before exploding.',
        aim: 'A pit or tornado can keep it touching the target longer.',
        cost: '1290',
        clip: {
          ...skillPreview,
          start: 358.83,
          release: 0.2,
          moments: [
            ['Contact', 1.37, 'first'],
            ['Drain', 2.5, 'drain'],
            ['Burst', 3.58, 'last'],
          ],
        },
      },
    ],
  },
  Floe: {
    key: 'ice',
    name: 'Ice',
    kind: 'Creature',
    shots: [
      {
        title: 'Ice lance',
        mode: 'arc',
        color: '#80efff',
        look: 'The pointed blue shard leaves high on Ice’s body. Compare its release with the round projectile in Shot 2.',
        hit: 'The lance breaks on contact and cuts terrain.',
        aim: 'The high muzzle can clear a lip that obstructs the second shot.',
        cost: '740',
        clip: {
          ...skillPreview,
          start: 366.34,
          release: 0.24,
          moments: [
            ['Release', 0.36],
            ['Shard', 1.07, 'crest'],
            ['Impact', 1.94, 'last'],
          ],
        },
      },
      {
        title: 'Frost sphere',
        mode: 'debuff',
        color: '#92efff',
        look: 'A white sphere leaves lower down, trailing puffs of frost. The green streak after the hit is Thor’s beam.',
        hit: 'A hit reduces resistance to later physical attacks.',
        aim: 'Allow room for the lower release and follow with a physical attack.',
        cost: '890',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 391.38,
          release: 0.24,
          moments: [
            ['Release', 0.38],
            ['Sphere', 1.08, 'crest'],
            ['Impact', 1.96, 'end'],
          ],
        },
      },
      {
        title: 'Snow crystal',
        mode: 'frost',
        color: '#a5f2ff',
        look: 'The snowflake turns edge-on as it falls. Watch the white ring expand well beyond the impact point.',
        hit: 'A stronger ice hit also lowers physical resistance.',
        aim: 'Use the impact to set up follow-up hits. Exact debuff values vary by guide.',
        cost: '1290',
        clip: {
          ...skillPreview,
          start: 406.75,
          release: 0.18,
          moments: [
            ['Crystal', 0.6],
            ['Spin', 1.18, 'crest'],
            ['Burst', 2.24, 'pulse'],
          ],
        },
      },
    ],
  },
  Flare: {
    key: 'dragon',
    name: 'Dragon',
    kind: 'Special',
    shots: [
      {
        title: 'Fireball',
        mode: 'drift',
        color: '#ff9c60',
        look: 'Follow the single white-hot fireball from Dragon on the right over the ridge to Knight.',
        hit: 'A light fireball carries substantial damage in a single impact.',
        aim: 'Allow for drift instead of using a heavy shell’s line.',
        cost: '-',
        clip: {
          channel: 'GUNBOUND',
          source: 'Hff-KscWj_s',
          start: 33.667,
          release: 0,
          moments: [
            ['Launch', 0.08],
            ['Crest', 0.67, 'crest'],
            ['Impact', 1.4, 'last'],
          ],
        },
      },
      {
        title: 'Flame spread',
        mode: 'pairs',
        color: '#ff9c60',
        look: 'The flames overlap as they leave Dragon. Watch the trails separate above the ridge and land in pairs around Nak.',
        hit: 'The first two flames take separate paths. A second pair follows the same paths.',
        aim: 'Shorten the range to keep all four in the same area.',
        cost: '-',
        clip: {
          channel: 'GUNBOUND',
          source: 'Hcs9oi2DbZA',
          start: 63.7,
          release: 0.11,
          moments: [
            ['Spread', 1.65],
            ['First hit', 2.64, 'first'],
            ['Last hit', 3.34, 'last'],
          ],
        },
      },
      {
        title: 'Convergence',
        mode: 'summon',
        color: '#ff8796',
        look: 'The pink marker opens into five small dragons. Pause as they form a semicircle around Knight, then watch them dive.',
        hit: 'Five dragons dive toward the marker from a semicircle. Rock can interrupt them.',
        aim: 'Choose an exposed point where the overhead approaches are clear.',
        cost: '-',
        clip: {
          channel: 'GUNBOUND',
          source: 'Hff-KscWj_s',
          start: 38.867,
          release: 0.17,
          moments: [
            ['Mark', 0.86],
            ['Surround', 2.8, 'strikeStart'],
            ['Impact', 3.52, 'last'],
          ],
        },
      },
    ],
  },
  Sabre: {
    key: 'knight',
    name: 'Knight',
    kind: 'Special',
    shots: [
      {
        title: 'Sword marker',
        mode: 'sword',
        color: '#ffb68a',
        look: 'Follow the small spark from right to left. A red blade comes in at a shallow angle. The green beam is a separate hit from Thor.',
        hit: 'A low sword sends a leading blade toward the marker, followed by a close pair.',
        aim: 'Check the line from the sword before committing.',
        cost: '-',
        clip: {
          orbit: true,
          ...skillPreview,
          start: 557.55,
          release: 0.32,
          moments: [
            ['Marker', 0.85],
            ['Blade', 2.08, 'incoming'],
            ['Strike', 2.29, 'last'],
          ],
        },
      },
      {
        title: 'High blades',
        mode: 'swords',
        color: '#ffb68a',
        look: 'Compare this with Shot 1 on the same ridge. The blades arrive in a group from a steeper angle.',
        hit: 'A higher sword sends a leading blade and two pairs down a steeper line.',
        aim: 'Use the changed angle to get over a low obstruction.',
        cost: '-',
        clip: {
          ...skillPreview,
          start: 582.47,
          release: 0.56,
          moments: [
            ['Marker', 1.25],
            ['Volley', 2.44, 'incoming'],
            ['Strike', 2.94, 'last'],
          ],
        },
      },
      {
        title: 'Sword rain',
        mode: 'rain',
        color: '#ffca72',
        look: 'The bright cross travels ahead of the swords. Watch the red blades fall almost vertically over Dragon.',
        hit: 'The sword moves overhead. The falling blades converge on the marker.',
        aim: 'Aim past the crest so the descending blades meet the target first.',
        cost: '-',
        clip: {
          channel: 'GUNBOUND',
          source: 'Hff-KscWj_s',
          start: 22.06,
          release: 0.4,
          moments: [
            ['Cross', 1.7],
            ['Rain', 3.72, 'incoming'],
            ['Strike', 4.53, 'last'],
          ],
        },
      },
    ],
  },
}
export const missing = new Set(['mage1', 'mage2', 'turtle2', 'dragon1', 'dragon2'])
export const cautions: Record<string, string> = {
  armor:
    'Arming time is disputed. The 2004 FAQ reports 1.5 seconds, while the general mobile guide reports 2.5. Watch the actual transformation before treating either as a rule.',
  bigfoot:
    'The SS count varies by account. The mobile guide describes nine, while the Bots and Items guide describes eight. The common feature is the wide red salvo.',
  turtle:
    'The roster reuses a shell graphic for Shot 1. PC guides describe water. Accounts of the SS split also differ, so the diagram shows one reported six-way example.',
  ice: 'The Classic roster mentions freezing. The PC guides describe reduced resistance. A turn skip is not assumed.',
  trico:
    'The roster mentions homing. The older multi-hit guide describes repeated explosions, which is the behavior illustrated here.',
  aduka:
    'Thor is a shared map weapon. The location of the source and obstructions along the beam matter independently of the tracer.',
  knight: 'The guides agree on the overhead attack but vary on the number of blades. The diagram shows seven.',
}

export const clips: Record<string, [string, number, string, string][]> = {
  armor: [
    [
      'CSTM_WHzkEY',
      61,
      'SS',
      'The camera follows the small rocket up. Watch its profile change before the descent and blast.',
    ],
  ],
  nak: [
    [
      'CSTM_WHzkEY',
      26,
      'Close range',
      'The uphill mobile fires left into a very short gap. Watch the surface break beneath the lower rider. This angle does not reveal the complete underground arc.',
    ],
  ],
  raon: [['JOXlp0yHVIg', 183, 'Shot 2', 'The tutorial builds a ledge, piles up walkers and triggers the pit.']],
  aduka: [
    [
      'GxxGy4I1V7E',
      75,
      'Shot 2',
      'Follow the pale markers to the right. The beam from above hits along a different line.',
    ],
    [
      'JOXlp0yHVIg',
      263,
      'SS',
      'Watch the high pass and the return through the same area. The overhead beam fires twice.',
    ],
  ],
  grub: [['JOXlp0yHVIg', 154, 'SS', 'The players prepare a bowl and wait for a tornado to prolong contact.']],
  trico: [
    ['hCoPlQYGEns', 51, 'Shot 2', 'Watch the green cluster changing formation as it descends from the left platform.'],
  ],
  boomer: [
    [
      'hCoPlQYGEns',
      420,
      'SS',
      'Follow the spinning streak up into the darkened sky. It turns gold on its way back down.',
    ],
  ],
}

const cap = (v: number) => Math.max(0, Math.min(1, v))
export function drawReference(
  c: CanvasRenderingContext2D,
  shot: ReferenceShot,
  t: number,
  direction: 'left' | 'right',
) {
  const m = shot.mode,
    C = shot.color,
    W = '#eaf9ff',
    mint = '#6ce4cb'
  const has = (...modes: string[]) => modes.includes(m)
  if (direction === 'left') c.setTransform(-2, 0, 0, 2, 600, 0)
  else c.setTransform(2, 0, 0, 2, 0, 0)
  c.clearRect(0, 0, 300, 155)
  function line(x: number, y: number, X: number, Y: number, col: string, w = 1.5) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.strokeStyle = col
    c.lineWidth = w
    c.stroke()
  }
  function dot(x: number, y: number, r: number, col: string, ring = false) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    if (ring) {
      c.strokeStyle = col
      c.lineWidth = 1.6
      c.stroke()
    } else {
      c.fillStyle = col
      c.fill()
    }
  }
  function ball(x: number, y: number, r: number, col: string) {
    dot(x, y, r + 4, col + '33')
    dot(x, y, r, col)
    dot(x - r * 0.25, y - r * 0.27, r * 0.36, W)
  }
  function burst(x: number, y: number, p: number, r = 24) {
    if (p < 0 || p > 1) return
    dot(x, y, 3 + r * p, C + '33')
    dot(x, y, 3 + r * p, C, true)
    dot(x, y, 2 + 9 * (1 - p), W)
  }
  function target(x: number, y: number) {
    dot(x, y, 9, '#ff928b', true)
    dot(x, y, 3, '#ff928b')
  }
  function beam(x: number, y: number, X: number, Y: number, p: number) {
    if (p < 0) return
    const u = cap(p * 4)
    line(x, y, x + (X - x) * u, y + (Y - y) * u, C + '55', 6)
    line(x, y, x + (X - x) * u, y + (Y - y) * u, W, 1.7)
    dot(x, y, 3, C)
  }
  function blade(x: number, y: number, X: number, Y: number, p: number) {
    if (p < 0) return
    const head = cap(p * 3),
      tail = cap(p * 3 - 0.21)
    line(x + (X - x) * tail, y + (Y - y) * tail, x + (X - x) * head, y + (Y - y) * head, C, 3)
    burst(X, Y, (p - 1 / 3) * 3, 12)
  }
  for (let x = 10; x < 300; x += 14) for (let y = 10; y < 150; y += 14) dot(x, y, 0.8, '#234257')
  c.fillStyle = '#1a4050'
  c.fillRect(0, 112, 300, 44)
  line(0, 112, 300, 112, '#68b9b4', 2)
  const hill = has('pass', 'scan', 'tandem')
  if (hill) {
    c.fillStyle = '#1a4050'
    c.fillRect(148, 58, 38, 55)
    line(148, 58, 186, 58, '#68b9b4', 2)
  }
  const grouped = has('pull', 'push', 'storm')
  const v = cap((t - 0.62) / 0.34)
  const end = has('wind', 'gold', 'cluster') ? 208 : has('walk', 'mines', 'roll', 'drain') ? 152 : 222
  const strike = has('thor', 'bolt', 'cross', 'storm', 'sword', 'swords', 'sweep', 'beam1', 'beam3', 'summon', 'rain')
  const stop =
    strike || grouped || has('walk', 'mines', 'drain', 'roll', 'chain', 'pulse', 'shield', 'frost', 'debuff')
      ? 0.62
      : 0.83
  const volleys: Record<string, [count: number, interval?: number, group?: number]> = {
    discs: [3],
    twist2: [2],
    twist3: [3],
    merge: [2],
    fan4: [4, 0.05],
    fan6: [6, 0.065, 3],
    fan9: [9, 0.024],
    pairs: [4, 0.1, 2],
    cluster: [4, 0.018],
    split: [6],
    thor: [3, 0.065],
    roll: [4],
    mines: [2],
  }
  const [n, interval = 0, group = 1] = volleys[m] ?? [1]
  const flight = stop - Math.floor((n - 1) / group) * interval
  if (grouped) {
    const d = m === 'pull' ? 47 - 34 * v : m === 'push' ? 15 + 43 * v : 36
    target(222 - d, 102)
    target(222 + d, 102)
  } else target(has('wind', 'gold', 'cluster') ? 208 : 222, 102)
  if (m === 'walk') {
    line(260, 62, 260, 112, mint, 3)
  }
  if (m === 'scan') target(163, 87)
  dot(20, 93, 6, mint, true)
  dot(20, 93, 2, mint)
  function pos(q: number, i: number) {
    const side = i - (n - 1) / 2
    let x = 20 + (end - 20) * q,
      y = 93 + 16 * q - 4 * q * (1 - q) * 65
    if (m === 'dig') {
      if (q < 0.55) {
        const a = q / 0.55
        return [20 + 111 * a, 93 + 19 * a - 145 * a * (1 - a)]
      }
      const b = (q - 0.55) / 0.45
      return [131 + 91 * b, 112 + 30 * Math.sin(Math.PI * b) - 5 * b]
    }
    if (hill) y = 93 + 12 * q - 72 * q * (1 - q)

    if (has('wind', 'gold', 'cluster')) {
      x += 80 * Math.sin(Math.PI * q)
      y -= 10 * Math.sin(Math.PI * q)
    }
    if (m === 'discs') {
      const a = q * 15 + i * 2.094
      x += 10 * Math.cos(a)
      y += 10 * Math.sin(a)
    }
    if (m === 'drift') x += 22 * Math.sin(Math.PI * q)
    if (m.startsWith('fan') || m === 'pairs') {
      const lanes = group > 1 ? group : n
      const index = m === 'fan9' ? (i % 3) * 3 + Math.floor(i / 3) : i
      const lane = ((index % lanes) - (lanes - 1) / 2) / lanes
      x += lane * q * 84
      if (m !== 'pairs') y += lane * Math.sin(Math.PI * q) * (m === 'fan6' ? -34 : 34)
    }
    if (m === 'twist3') {
      const r = side * Math.min(1, q * 2.6) * 16
      x += r * Math.cos(q * 4.5)
      y += r * Math.sin(q * 4.5)
    }
    if (has('twist2', 'merge')) {
      const angle = Math.atan2(16 - 260 * (1 - 2 * q), end - 20)
      const wave = side * 24 * Math.sin(q * 28) * (m === 'merge' ? cap((0.84 - q) * 4) : 1)
      x -= wave * Math.sin(angle)
      y += wave * Math.cos(angle)
    }
    if (m === 'split') x += side * cap((q - 0.72) / 0.28) * 6
    if (has('mines', 'roll')) x += side * 24 * q
    return [x, y]
  }
  if (m === 'dig') dot(131, 112, 4, mint, true)
  for (let i = 0; i < n; i++) {
    const start = Math.floor(i / group) * interval
    const landing = start + flight - (m === 'split' ? (n - 1 - i) * 0.016 : 0)
    let u = cap((t - start) / flight)
    // The drops share one bubble until the split, then arrive in a string.
    if (m === 'split' && u > 0.72) u = 0.72 + 0.28 * cap((t - flight * 0.72) / (landing - flight * 0.72))
    const after = (t - landing) / (1 - landing)
    const col = i % 2 ? (m === 'twist2' ? '#ff70b3' : W) : C
    for (let k = 0; k <= 80; k++) {
      const [x, y] = pos(k / 80, i)
      if (k / 80 <= u || k % 3 === 0) dot(x, y, k / 80 <= u ? 1.12 : 0.88, col + (k / 80 <= u ? 'ac' : '56'))
    }
    const [x, y] = pos(u, i)
    if (m === 'tandem' && u > 0.635) burst(148, 84, (u - 0.635) * 2.6, 15)
    if (m === 'scan' && u > 0.68) beam(106, 14, 163, 87, (u - 0.68) * 4)
    if (m === 'scan' && u > 0.95) beam(106, 14, 222, 103, after)
    if (t < start) continue
    if (t < landing) {
      const armed = has('arm', 'gold') && u > 0.52
      if (m === 'split' && u < 0.72) {
        if (i === 0) ball(x, y, 8, C)
      } else ball(x, y, armed ? 9 : n > 1 ? 3.7 : 5.6, armed ? '#ffdb64' : col)
      if (m === 'tandem' && u < 0.635) {
        const [xx, yy] = pos(Math.max(0, u - 0.055), i)
        ball(xx, yy, 3.6, W)
      }
      continue
    }
    if (has('walk', 'mines', 'drain', 'roll')) {
      let X = x + after * 70,
        Y = 106
      if (m === 'walk') X = x + 104 - 104 * Math.abs(1 - after * 1.33)
      if (m === 'roll') Y -= Math.abs(Math.sin(after * 10)) * 26 * (1 - after)
      if (m === 'drain') {
        X = x + 70 * cap(after * 2)
        if (after > 0.45) dot(X, Y, 11 + 6 * Math.sin(after * 33), C, true)
      }
      if (m === 'mines') X = x + Math.floor(after * 4) * 15
      line(x, 110, X, 110, C + 'bb')
      ball(X, Y, m === 'walk' ? 9 : 5, col)
      if (after > 0.86 && m !== 'mines') burst(X, Y, (after - 0.86) * 7)
    } else if (strike) {
      dot(x, y, 5, C, true)
      if (m === 'thor') beam(98, 12, x, y, after)
      if (m === 'bolt') beam(x, 5, x, y, after)
      if (m === 'cross') for (const d of [-1, 1]) beam(x + d * 68, 7, x, y, after)
      if (m === 'storm') {
        dot(x, y, 50 * cap(after * 3), C, true)
        for (const d of [-1, 1]) beam(x + d * 36, 8, x + d * 36, 103, after - 0.28)
      }
      if (has('sword', 'swords')) {
        const high = m === 'swords'
        blade(58, high ? 10 : 49, x, y, after)
        for (let j = 1; j <= (high ? 2 : 1); j++)
          for (const side of [-1, 1]) blade(58, high ? 10 : 49, x + side * 8, y, after - j * 0.2)
        continue
      }
      if (m === 'rain') {
        for (let j = -3; j <= 3; j++) blade(x + j * 8, 10, x + j * 2, y, after - (j + 3) * 0.09)
        continue
      }
      if (m === 'beam1') beam(58, 49, x, y, after)
      if (m === 'beam3') for (let j = -1; j <= 1; j++) beam(58, 10, x + j * 7, y, after - (j + 1) * 0.12)
      if (m === 'sweep') for (let j = -2; j <= 2; j++) beam(x + j * 12, 15, x + j * 3, y, after - (j + 2) * 0.13)
      if (m === 'summon')
        for (let j = -2; j <= 2; j++) {
          const angle = j * 0.6
          beam(x + 72 * Math.sin(angle), y - 88 * Math.cos(angle), x, y, after)
        }
      burst(x, y, after, 16)
    } else if (m === 'chain' || m === 'pulse') {
      burst(x, y, after, 28)
      burst(x, y, (after - 0.3) * 1.45, 19)
      if (m === 'chain') {
        burst(x, y, (after - 0.55) * 2, 15)
        burst(x, y, (after - 0.8) * 5, 12)
      }
    } else {
      burst(x, y, after, has('shield', 'push', 'pull') ? 53 : has('arm', 'gold', 'frost') ? 37 : n > 1 ? 13 : 24)
      if (has('debuff', 'frost')) {
        line(221, 60, 221, 84, C, 3)
        for (const d of [-1, 1]) line(221, 84, 221 + 7 * d, 76, C, 3)
      }
    }
  }
}
