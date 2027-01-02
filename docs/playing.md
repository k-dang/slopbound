# Game reference

[Online duels](#online-duels) · [Controls](#controls) · [Avatar Shop](#avatar-shop) · [Maps](#maps) · [Mobiles](#mobiles) · [Weather](#weather) · [Items](#items)

## Match rules

- **Win** by reducing the other rider’s HP to zero or dropping them off the map. Damage increases in sudden death.
- **Turn order** depends on accumulated delay. The lower total goes next. Ties pass to the other rider.
- **Fuel** refills each turn. Moving uses fuel. Turning in place is free.
- **Practice** gives unlimited fuel, items and shots. Health resets after each shot. A ring out repairs the map.

## Online duels

Choose **Multiplayer** and enter a display name. Pick a public room, use **Quick join**, or enter a room code. **Show full rooms** also lists ongoing battles. Private rooms are unlisted. Anyone with the invite link or code can claim the open seat.

The Room Master picks a map or selects **Random map**. Choose your mobile, cosmetics and items in the lobby. The guest clicks **Ready** to lock their choices and **Unready** to change them. Changing the map resets readiness. The host starts the duel. The first player is random and alternates on rematches. Both players return to the room after a match. If the host leaves, the guest takes over.

- **Aiming** is private until release. Your opponent sees movement and facing changes.
- **Turns** are timed. Fire before the clock runs out or your opponent takes over. Consecutive timeouts can cost you the match. Shot animations play between turns.
- **P or Esc** opens the online menu. The clock keeps running. You can surrender and return to the lobby.
- **Disconnects** pause the clock briefly. Reconnect or reload in the same tab before the reconnect window closes to avoid forfeiting.
- **Idle rooms** close after 15 minutes without a new player joining or anyone changing lobby settings or readiness. The timer stops during a duel and starts fresh when it ends.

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

Adjust the game volume in the pause menu. M mutes or restores the last nonzero level. The browser remembers both settings.

## Avatar Shop

Press **C** at home, in a room or while aiming offline. Choose **Male** or **Female** below the preview. Switching models keeps your gear, and **Shuffle** keeps your model. Pick a collection to try its gear, aura and atmosphere together. Switch individual pieces or open **Effects** to mix auras, particles, backdrops, ground effects, companions, frames and name styles. The preview updates as you browse.

**Clear effects** keeps your gear. **Reset** restores your equipped look, and **Equip look** saves your changes. Backdrops and frames appear in portraits at home, in the shop, in rooms and on the results screen. Battle uses lighter effects and keeps the map clear. Cosmetics never change stats.

## Maps

Each attack has its own aiming arc. Face uphill to raise it or downhill to lower it. The dial follows the tilt of your mobile, so moving onto a slope or landing in a crater can change which shots you can make. Moving, turning and switching attacks keep your angle relative to the horizon when possible and move it to the nearest limit otherwise. Mix Shot uses the overlap of both attacks.

The wind arrow points where the wind blows. The number shows strength from 0 (calm) to 8. Upward wind keeps shots in the air longer, downward wind brings them down sooner, and diagonal wind also pushes them sideways. The longer a shot stays airborne, the more it drifts.

Check the dial each turn. Practice keeps the same base wind so you can hold your angle steady and adjust power until you find the range. Then try changing the arc to get around cover.

| Map            | What to try                                                                |
| -------------- | -------------------------------------------------------------------------- |
| Windmill Bay   | Aim across the valley and watch where the shot meets the far slope.        |
| Sunspire Works | Use a high arc to clear the ridges on both sides.                          |
| Shell Shoals   | Lob a shot over the stone or use repeated low shots to tunnel through it.  |
| Ember Roost    | Aim for the far wing and watch for shots that fall short of the ledge.     |
| Moonwake       | Break the arch with a low shot, then drop a high shot through the opening. |

## Mobiles

Press **V** to compare HP, shields, fuel and attack delays. Firing charges your super. The blue section of your health bar shows how much shield you have left. Shields absorb damage before HP and recover up to 30 points on your turn.

Gold lettering celebrates hits from a high arc (66° or more) or an ultra-high arc (80° or more) after at least a second in flight. Try Sirocco in a headwind to bring a blade back through the target. For a backshot, face away and let the wind carry the shot behind you. These callouts award no extra damage.

| Mobile  | Signature shot | How to land it                                                                               |
| ------- | -------------- | -------------------------------------------------------------------------------------------- |
| Bastion | One-two        | Drive the rear charge into the first crater.                                                 |
| Tinker  | Tag team       | Plant walkers near your opponent’s escape route.                                             |
| Ruckus  | Buckshot       | Move closer to concentrate the grenade spread.                                               |
| Quarry  | Undercut       | The shot passes through riders. Aim short so it leaves the ground and explodes beneath them. |
| Beacon  | Relay          | Land the beacons where the central lantern has a clear shot.                                 |
| Squall  | Fork bolt      | Leave a clear path for diagonal lightning strikes.                                           |
| Rune    | Braid          | Time a crossing so both strands hit the rider.                                               |
| Flux    | Undertow       | Land just beyond a rider to pull them through a hole.                                        |
| Helio   | Triple sun     | Give the overhead lens a clear shot past the ridge.                                          |
| Sirocco | Razor flock    | Let the wind steer the blades.                                                               |
| Pip     | Nutcracker     | Adjust flight time to line up the orbiting acorns.                                           |
| Rill    | Twin tide      | Adjust the arc so the streams converge at the target.                                        |
| Tumbler | Ricochet       | Roll the pack downhill into a bowl.                                                          |
| Floe    | Cold snap      | Apply frost before following up with the higher ice lance.                                   |
| Flare   | Fire fan       | Keep the arc low to concentrate both pairs of flames.                                        |
| Sabre   | High guard     | Clear a ridge with the high rack of blades.                                                  |

[Mobile Studio](development.md#mobile-studio) pairs each attack with its GunBound reference clip.

## Weather

Press **G** to check the forecast. Extra turns advance the weather too. In Practice, you can pick an effect and keep it active while you experiment.

| Weather   | What to try                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------ |
| Force     | Spend longer in the golden column to boost projectile damage. A marker cannot boost the beam it calls. |
| Tornado   | The two edges reflect your shot once each. Gravity continues inside the funnel, so allow extra range.  |
| Lightning | Fly through the column to call a vertical bolt at the first impact.                                    |
| Orbit     | The satellite shoots a laser toward each impact, even on a short shot.                                 |
| Meteor    | Expect strong wind in the forecast direction. Wind Flip reverses it for one shot.                      |
| Moon      | Riders heal at the start of their turn. Practice already refills HP.                                   |
| Eclipse   | Both riders lose access to items. You can still use a charged super.                                   |

## Items

Press **I** to compare item effects, slot costs and delays. You can pack duplicates. Press **4–9** to arm a slot or press it again to disarm. Your opponent sees the activation only when you release. Releasing spends the selected item even if you miss, except in Practice.

- **Double Tap** repeats your attack. **Mix Shot** pairs your basic and signature attacks, starting with the one you selected. Both launches use the same angle and power. A knockout cancels a pending launch, but shots in flight continue.
- **Blood Rush** trades HP for damage. **Overload** costs more delay but preserves your HP. Check who moves next before choosing.
- **Excavator** cuts a larger crater. Aim beneath a rider to drop them off the map. **Storm Call** strikes the first impact point with lightning after the volley.
- **Patch Kit** and **Repair Kit** heal you when you fire. Weigh the healing against the space each kit takes in your loadout.
- **Wind Flip** reverses the wind for the shot. Check the compass before releasing.
- **Swap Gate** trades places instead of firing. You keep your super charge, but check for mines where you’ll land.
- **Teleport** takes two slots and costs 100 total delay. Aim and fire a portal to move to its first contact with open ground. Wind and tornadoes affect the arc. A miss, a ceiling, a map edge or a landing too close to the other rider leaves you in place. The portal deals no damage and preserves your super charge. You can still trigger a mine when you arrive.

## Design references

### Aiming angles

Limits are for level ground. Slopbound shifts both by the mobile’s terrain tilt, rounded to the nearest degree. They are the full firing arcs, not GunBound’s narrower damage bonus zones.

We follow the older rules in [Creedo’s mobile table](https://creedo.gbgl-hq.com/mobiles.htm), which lists each shot separately. [gunbound-recomp](https://github.com/guichafy/gunbound-recomp/blob/99c5c24/scripts/classic_mobiles.gd) reports limits decoded from the original Thor’s Hammer client. It agrees with Creedo except on J.D. We haven’t decoded the client data ourselves.

| GunBound  | Mobile  | Shot 1  | Shot 2  | SS      |
| --------- | ------- | ------- | ------- | ------- |
| Armor     | Bastion | 10°–55° | 10°–50° | 10°–50° |
| Raon      | Tinker  | 10°–50° | 10°–50° | 10°–50° |
| Bigfoot   | Ruckus  | 18°–40° | 18°–40° | 23°–35° |
| Nak       | Quarry  | 10°–50° | 10°–50° | 10°–50° |
| Aduka     | Beacon  | 10°–50° | 10°–50° | 10°–50° |
| Lightning | Squall  | 18°–40° | 18°–40° | 23°–35° |
| Mage      | Rune    | 15°–50° | 15°–50° | 15°–50° |
| J.D.      | Flux    | 15°–55° | 15°–55° | 15°–55° |
| A.Sate    | Helio   | 20°–60° | 20°–60° | 25°–55° |
| Boomer    | Sirocco | 10°–90° | 10°–90° | 10°–90° |
| Trico     | Pip     | 10°–50° | 10°–50° | 20°–40° |
| Turtle    | Rill    | 25°–50° | 25°–50° | 25°–50° |
| Grub      | Tumbler | 30°–60° | 30°–60° | 30°–60° |
| Ice       | Floe    | 20°–70° | 20°–70° | 30°–60° |
| Dragon    | Flare   | 30°–60° | 30°–60° | 30°–60° |
| Knight    | Sabre   | 10°–80° | 10°–80° | 10°–80° |

- **Flux (J.D.)** uses the client range. Creedo lists 10°–40°, but the dial in [this clip at 2:42](https://www.youtube.com/watch?v=oFuFmNPL2NM&t=162s) reaches about 50°.
- **Squall (Lightning)** had its arc widened to 32° for every shot in a [later version](https://creedo.gbgl-hq.com/evernoob_lightning.php). We keep the older limits and their narrower SS.

### Weather and maps

GunBound Classic inspired the [weather](https://strategywiki.org/wiki/GunBound_Classic/Weather_Effects) and four map layouts. The visual references were [Meta Mine A](https://gunboundclassic.net/assets/img/arena/maps/meta-mine-a.webp), [Sea of Hero A](https://gunboundclassic.net/assets/img/arena/maps/sea-of-hero-a.webp), [Dragon A](https://gunboundclassic.net/assets/img/arena/maps/dragon-a.webp) and [Stardust A](https://gunboundclassic.net/assets/img/arena/maps/stardust-a.webp).
