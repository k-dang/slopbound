# Game reference

[Online duels](#online-duels) · [Controls](#controls) · [Maps](#maps) · [Mobiles](#mobiles) · [Weather](#weather) · [Items](#items)

## Match rules

- **Win** by reducing the other rider’s HP to zero or dropping them off the map. Damage doubles in round six.
- **Turn order** depends on accumulated delay. The lower total goes next. Ties pass to the other rider.
- **Fuel** refills each turn. Moving costs one fuel per horizontal unit. Turning in place is free.
- **Practice** gives unlimited fuel, items and shots. Health resets after each shot. A ring out repairs the map.

## Online duels

Choose **Multiplayer** and enter a display name. Pick a public room, use **Quick join**, or enter a room code. **Show full rooms** also lists ongoing battles. Private rooms are unlisted. Anyone with the invite link or code can claim the open seat.

The Room Master picks a map or selects **Random map**. Choose your mobile, cosmetics and items in the lobby. The guest clicks **Ready** to lock their choices and **Unready** to change them. Changing the map resets readiness. The host starts the duel. The first player is random and alternates on rematches. Both players return to the room after a match. If the host leaves, the guest takes over.

- **Aiming** is private until release. Your opponent sees movement and facing changes.
- **Turns** last 20 seconds. Shot animations take place between turns. A timeout passes control to the opponent. Missing three of your own turns in a row forfeits the match.
- **P or Esc** opens the online menu. The clock keeps running. You can surrender and return to the lobby.
- **Disconnects** pause the clock for up to 60 seconds. Reconnect or reload in the same tab to reclaim your seat. After that window the disconnected rider forfeits.

## Controls

| Action                       | Keys                     |
| ---------------------------- | ------------------------ |
| Aim / move / turn in place   | W S / A D / F            |
| Charge and fire              | Hold Space, then release |
| Basic / signature / super    | 1 / 2 / 3                |
| Items / item slots / weather | I / 4–9 / G              |
| Avatar Shop / mobiles        | C / V                    |
| Zoom / fit map               | Wheel or − and + / 0     |
| Pause / restart / sound      | P or Esc / R / M         |

## Maps

Each map spans 2,400 units. These shots use Bastion’s basic attack from the starting position in clear weather with no wind.

| Map            | Starting distance | Angle and power                                                                         |
| -------------- | ----------------: | --------------------------------------------------------------------------------------- |
| Windmill Bay   |             1,500 | 48° at 67% lands across the valley.                                                     |
| Sunspire Works |             1,450 | 40° at 67% clears both shoulders.                                                       |
| Shell Shoals   |             1,700 | 40° at 73% clears the stone. Or fire twice at 18° and full power to cut through it.     |
| Ember Roost    |             1,710 | 48° at 73% reaches the other wing.                                                      |
| Moonwake       |             1,320 | 28° at 68% breaks the arch. Follow with 68° at 73% to hit the deck through the opening. |

## Mobiles

Supers charge after two shots. Shields absorb damage before HP and recover up to five points each turn. Cosmetics have no effect on stats.

| Mobile  |  HP | Shield | Fuel | Signature shot | How to land it                                                                               |
| ------- | --: | -----: | ---: | -------------- | -------------------------------------------------------------------------------------------- |
| Bastion | 100 |      — |  160 | One-two        | Drive the rear charge into the first crater.                                                 |
| Tinker  | 100 |      — |  200 | Tag team       | Plant walkers near your opponent’s escape route.                                             |
| Ruckus  | 100 |      — |  200 | Buckshot       | Move closer to concentrate all six grenades.                                                 |
| Quarry  | 100 |      — |  200 | Undercut       | The shot passes through riders. Aim short so it leaves the ground and explodes beneath them. |
| Beacon  | 100 |      — |  200 | Relay          | Land three beacons where the central lantern has a clear shot.                               |
| Squall  |  85 |     16 |  160 | Fork bolt      | Leave a clear path for two diagonal lightning strikes.                                       |
| Rune    |  85 |     20 |  240 | Braid          | Time a crossing so both strands hit the rider.                                               |
| Flux    |  85 |     16 |  240 | Undertow       | Land just beyond a rider to pull them through a hole.                                        |
| Helio   |  85 |     18 |  240 | Triple sun     | Give the overhead lens a clear shot past the ridge.                                          |
| Sirocco | 110 |      — |  200 | Razor flock    | Let the wind steer four close blades.                                                        |
| Pip     | 110 |      — |  200 | Nutcracker     | Adjust flight time to line up the orbiting acorns.                                           |
| Rill    | 110 |      — |  200 | Twin tide      | Give the twisting streams 2.4 seconds to converge.                                           |
| Tumbler | 110 |      — |  120 | Ricochet       | Roll the pack downhill into a bowl.                                                          |
| Floe    | 110 |      — |  200 | Cold snap      | Apply frost before following up with the higher ice lance.                                   |
| Flare   | 110 |      — |  240 | Fire fan       | Keep the arc low to concentrate four drifting feathers.                                      |
| Sabre   | 100 |      — |  200 | High guard     | Clear a ridge with the high rack of blades.                                                  |

The [local guides](development.md) let you try all 48 attacks in Practice.

## Weather

Weather changes every two turns, including extra turns. Practice holds the selected effect. Lightning and Orbit can add up to 16 damage per rider per launch before sudden death.

| Weather   | What to try                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Force     | Spend longer in the golden column for up to 40% more projectile damage. A marker cannot boost the beam it calls.                |
| Tornado   | The two edges reflect your shot once each. Gravity continues inside the funnel, so allow extra range.                           |
| Lightning | Fly through the column to call a vertical bolt at the first impact.                                                             |
| Orbit     | The satellite shoots a laser toward each impact, even on a short shot.                                                          |
| Meteor    | Wind holds at 8 in the forecast direction. Wind Flip reverses it for one shot.                                                  |
| Moon      | At the start of your turn, heal up to 5 HP, or 10 for Sirocco, Pip, Rill, Tumbler, Floe and Flare. Practice already refills HP. |
| Eclipse   | Both riders lose access to items. You can still use a charged super.                                                            |

## Items

Each player has six slots. Duplicates are allowed. Items are spent on release, even on a miss.

| Item       | Slots | Extra delay | Effect                                                                              |
| ---------- | ----- | ----------- | ----------------------------------------------------------------------------------- |
| Double Tap | 2     | 65          | Repeat the selected attack one second after launch.                                 |
| Mix Shot   | 2     | 55          | Fire your selected basic or signature shot, then the other one.                     |
| Blood Rush | 1     | 0           | Trade 8 HP for 33% more damage. Requires at least 9 HP.                             |
| Overload   | 1     | 80          | Deal 33% more damage.                                                               |
| Excavator  | 1     | 50          | Increase crater radius by 25%.                                                      |
| Storm Call | 2     | 10          | Strike the first impact with lightning after the volley.                            |
| Patch Kit  | 1     | 50          | Restore up to 12 HP.                                                                |
| Repair Kit | 2     | 20          | Restore up to 25 HP.                                                                |
| Wind Flip  | 1     | 10          | Reverse the wind for one shot.                                                      |
| Swap Gate  | 2     | 150 total   | Swap places instead of shooting. You keep your super charge and can land on a mine. |

Double Tap and Mix Shot launch one second apart at the same angle and power. A knockout cancels a pending launch. Shots already in flight continue.

## Design references

GunBound Classic inspired the [weather](https://strategywiki.org/wiki/GunBound_Classic/Weather_Effects) and four map layouts. The visual references were [Meta Mine A](https://gunboundclassic.net/assets/img/arena/maps/meta-mine-a.webp), [Sea of Hero A](https://gunboundclassic.net/assets/img/arena/maps/sea-of-hero-a.webp), [Dragon A](https://gunboundclassic.net/assets/img/arena/maps/dragon-a.webp) and [Stardust A](https://gunboundclassic.net/assets/img/arena/maps/stardust-a.webp).
