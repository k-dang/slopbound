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

Press **V** to compare HP, shields, fuel and attack delays. Firing charges your super. Watch for a ring of sparks when it's ready. Shields absorb damage before HP. Cyan fragments scatter when a shield breaks and sweep back in as it recharges.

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

The [2004 GunBound FAQ](https://www.supercheats.com/pc/walkthroughs/gunbound-walkthrough02.txt) lists the full firing spans separately from the narrower damage bonus zones. We use the full arcs. To estimate where they start and end, compare the outer edges of the colored sector with the dial’s own horizontal line. These estimates describe level ground. Slopbound shifts both limits by the mobile’s terrain tilt, rounded to the nearest degree.

These are estimates from different game versions. The table links to the frames used to place each arc. Where a shot was unclear or missing, we used the same midpoint as the visible shot and the FAQ’s span, except where noted. [Mobile Studio](development.md#mobile-studio) follows the same roster order.

| Reference                                                           | Mobile  | Evidence and assumptions                                                                                                                              |
| ------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Armor 0:24](https://www.youtube.com/watch?v=CSTM_WHzkEY&t=24s)     | Bastion | Shot 1, then Shot 2 at 0:26 and SS at 0:52. Kept the existing estimates.                                                                              |
| [Raon 0:54](https://www.youtube.com/watch?v=eC8P819VD2I&t=54s)      | Tinker  | Shot 2 on the right. Use the tilted crosshair as the baseline.                                                                                        |
| [Bigfoot 1:22](https://www.youtube.com/watch?v=-6IiD9qXEcc&t=82s)   | Ruckus  | Shot 2 while rolling down the ramp. The sector looks wider than the FAQ’s 22°. Shot 1 follows Shot 2. SS keeps its 12° span around the same midpoint. |
| [Nak 0:14](https://www.youtube.com/watch?v=CSTM_WHzkEY&t=14s)       | Quarry  | Shot 1 on the left. Compare [Nak’s dial at 0:44](https://www.youtube.com/watch?v=Kjm-pXE6E3E&t=44s).                                                  |
| [Aduka 4:40](https://www.youtube.com/watch?v=ZUPgYz-S0DM&t=280s)    | Beacon  | Shot 2 near the middle of the screen. The low edge sits close to horizontal.                                                                          |
| [Lightning 0:18](https://www.youtube.com/watch?v=fd9VsdZQbsI&t=18s) | Squall  | Shot 1 on the left. The visible arc is about 30° wide, wider than the FAQ’s 22°.                                                                      |
| [Mage 0:14](https://www.youtube.com/watch?v=gwkD8QHbE1E&t=14s)      | Rune    | Shot 1 at the bottom of the slope. The dial rotates as Mage moves.                                                                                    |
| [J.D. 2:42](https://www.youtube.com/watch?v=oFuFmNPL2NM&t=162s)     | Flux    | Shot 2 under the saucer. The two dials overlap, so the endpoints are less certain.                                                                    |
| [A.Sate 0:28](https://www.youtube.com/watch?v=eC8P819VD2I&t=28s)    | Helio   | Shot 1 on the left. SS uses its narrower 30° span around the same midpoint.                                                                           |
| [Boomer 2:00](https://www.youtube.com/watch?v=90ClymXpu7I&t=120s)   | Sirocco | Shot 2 on level terrain. Kept the wide 80° arc.                                                                                                       |
| [Trico 3:36](https://www.youtube.com/watch?v=7QPBSKp_UoU&t=216s)    | Pip     | Shot 2 on the right. SS uses its narrower 20° span around the same midpoint.                                                                          |
| [Turtle 1:07](https://www.youtube.com/watch?v=smbJJpXNZbU&t=67s)    | Rill    | SS on the left. Compare [the dial at 0:38](https://www.youtube.com/watch?v=Kjm-pXE6E3E&t=38s).                                                        |
| [Grub 0:16](https://www.youtube.com/watch?v=Kjm-pXE6E3E&t=16s)      | Tumbler | Level dial at the left edge. Kept the 30° span.                                                                                                       |
| [Ice 0:02](https://www.youtube.com/watch?v=Kjm-pXE6E3E&t=2s)        | Floe    | The [Ice guide](https://creedo.gbgl-hq.com/mezzanine_x_ice_guide.php) gives 20°–70° on flat ground. The narrower SS remains centered at 45°.          |

The FAQ omits Dragon and Knight. We estimated their limits from the colored aiming sector relative to the dial’s tilted axes, rounding to the nearest 5°. The weapon buttons show which shot is selected.

- **Flare (Dragon)** uses 30°–60° for all three shots. Compare [Shot 1 at 0:32 and SS at 0:39](https://www.youtube.com/watch?v=Hff-KscWj_s&t=32s) with [Shot 2 at 0:59](https://www.youtube.com/watch?v=Hff-KscWj_s&t=59s). [Nak vs. Dragon at 1:24](https://www.youtube.com/watch?v=Hcs9oi2DbZA&t=84s) shows Shot 1 on level ground.
- **Sabre (Knight)** uses 5°–85° for Shot 1 and SS, and 10°–80° for Shot 2. Watch [the switch from Shot 1 to Shot 2 at 0:16–0:19](https://www.youtube.com/watch?v=Hff-KscWj_s&t=16s) and [Knight’s SS at 1:09](https://www.youtube.com/watch?v=_1bQBr0LnCI&t=69s).

### Weather and maps

GunBound Classic inspired the [weather](https://strategywiki.org/wiki/GunBound_Classic/Weather_Effects) and four map layouts. The visual references were [Meta Mine A](https://gunboundclassic.net/assets/img/arena/maps/meta-mine-a.webp), [Sea of Hero A](https://gunboundclassic.net/assets/img/arena/maps/sea-of-hero-a.webp), [Dragon A](https://gunboundclassic.net/assets/img/arena/maps/dragon-a.webp) and [Stardust A](https://gunboundclassic.net/assets/img/arena/maps/stardust-a.webp).
