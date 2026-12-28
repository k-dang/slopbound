# Second Nature review of Slopbound

**The shot should land where your hands predicted, and a miss should teach you what to change on the next turn.**

The inventory, line references and original diagnoses describe the baseline at `bf7598e`. The five changes below are now implemented. The ranking estimates how often each problem affects aiming and firing.

This is turn-based artillery on [PixiJS](../package.json#L20). [The frame loop](../src/main.ts#L434) caps elapsed time and advances controls, the match and the camera at [120 Hz](../src/game/projectile.ts#L3). [Travel](../src/game/match.ts#L366) spends actual distance and follows destructible ground. [The camera](../src/view/camera.ts#L113) fits both riders, then makes room for projectiles. [Blast resolution](../src/game/flight.ts#L195) applies falloff, armor, caps and shields before [the match](../src/game/match.ts#L430) applies remaining HP loss. The best opportunities come before the shot. Preserve those combat rules and the existing Practice readout of [angle, power and miss distance](../src/ui/battle.ts#L132).

## Five changes in playtest order

[The tuning file](../src/game-feel.tuning.json) holds all five switches and their parameters. Each defaults on. Set one `enabled` field to `false` and reload to compare in Practice. Keep the same mobile, terrain, wind and target.

### 1. Make held time determine shot power · `timedCharge`

[Release](../src/input.ts#L58) fires using the last [simulation sample](../src/game/match.ts#L666). A press and release between draws can produce zero ticks. A press just before a draw can inherit time from before the press. This is most visible at low refresh rates.

Timestamp accepted press and release events on the same monotonic clock. Convert elapsed seconds to whole simulation steps once, rounding down and clamping at [full charge](../src/game/match.ts#L11). Use the same calculation for the live meter and final sample. Settle that sample **before** [Duel.fire](../src/online/duel.ts#L82) and local release so [replay](../src/online/protocol.ts#L90) agrees. Keep CPU charge, Swap and turn deadlines unchanged. Discard the timestamp on cancellation.

**Try** quick taps and repeated releases at the previous-power triangle under different frame caps. Look for a repeatable landing and no visible power jump on release. If it jumps, compare event times and meter samples before changing the charge rate. This is a correctness switch with no timing bias to tune.

### 2. Make the latest direction win · `newestDirection`

[Press](../src/input.ts#L40) can flip the rider, but [tick](../src/input.ts#L148) subtracts opposite keys. Holding A, pressing D and releasing D can leave you moving left while facing right. Use held input order independently for movement and elevation. On release restore the remaining direction and its facing. Change facing only on direction transitions so the explicit turn command still works. Preserve immediate aim on press and avoid an extra aim step on release. Keep [movement batches](../src/online/duel.ts#L72) split at reversals.

**Try** rocking A–D–A without lifting A, then W–S–W and overlapping touch arrows. Expect immediate reversals, no stall, correct facing and fuel only for travel. If it feels twitchy, compare with the switch off. There is no delay to tune.

### 3. Finish a drag where the pointer lifts · `releaseAim`

[Pointer-up](../src/input.ts#L88) clears the drag without reading its coordinates. For the captured pointer only, run [the existing angle picker](../src/view/camera.ts#L161) in dragging mode before clearing. Keep the last valid angle inside `centerDeadZoneViewPx`, measured in logical view pixels. Reuse the existing center threshold when wiring this in. Preserve [rounding and slope limits](../src/game/match.ts#L343). Ignore cancellation, other fingers and release after charge begins.

**Try** a quick flick to each dial limit, then lift close to the muzzle. Compare the displayed degree with a slow drag to the same spot. Increase the dead zone for center flips or decrease it if small drags feel blocked.

### 4. Accept an aim press just before landing · `landingAim`

[Readiness](../src/game/match.ts#L230) rejects input during a drop and [key repeat](../src/input.ts#L71) cannot recover a rejected press. During the current human aim phase only, remember the newest up or down press for `windowMs` while the active rider settles. At the first legal tick, apply the ordinary initial step once if still held and within the window, then start normal repeat. Let only those [aim buttons](../src/ui/battle.ts#L293) receive this input during a valid drop. Never queue movement, fire or items. Clear on release, expiry, pause, blur, cancellation, loss of control, death, turn or match change.

**Try** dropping from Moonwake’s arch while holding up just before touchdown. Repeat with a tap released before landing and with a much earlier hold. Only the recent held press should move the dial. Shorten the window for stale movement or extend it if deliberate presses vanish.

### 5. Let players hear power milestones · `chargeChimes`

[Help](../src/ui/panels.ts#L74) promises quarter chimes. Neither [the cue list](../src/game/match.ts#L16) nor [the sound dispatcher](../src/sound.ts#L41) provides them. Divide full power into equal intervals using the length of `pitchesHz`. Play the corresponding short rising note once per crossing, using `durationMs` and `gainLinear`. Compare before and after a draw to avoid a burst after a stall. Use only the local human's active charge. Respect mute, skip Swap and suppress pending notes after release. Keep help accurate with the switch off.

**Try** watching the target instead of the meter. Release on the same note repeatedly and compare the previous-power marker. Hold at full power to check for repeated beeps. Lower gain or shorten the note if it masks launch. Spread the pitches if adjacent marks sound alike.

## Measured comparison

Scripted Practice inputs with the switches off and on, using the [controller test harness](../src/input.test.ts). Power values are internal percentages before HUD rounding.

| Input                                                   | Off                                              | On                                                         |
| ------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------- |
| Hold for 928 ms at simulated 30 / 60 / 144 fps          | 49.50% / 50.42% / 50.42%                         | 50.875% at all three rates                                 |
| Hold A, add D for 100 ms, release D                     | Stationary during overlap, faces right afterward | Moves 6.2 units right during overlap, faces left afterward |
| Grab at 30° and lift at 40° without an intervening move | 30°                                              | 40°                                                        |
| Hold W about 83 ms before landing from 30°              | 30°                                              | 31°                                                        |
| Hold through full power                                 | No charge cues                                   | Four rising cues                                           |

## Pattern inventory

**29 present · 47 partial · 27 missing · 36 unsuitable**

Present means the central behavior exists. Partial means a narrower version exists. Missing means no implementation or documented evidence was found in the reviewed paths. Unsuitable means the mechanic has no useful counterpart here or would undermine deliberate shot placement. For absences, links identify the closest relevant code or documentation. Process and perceptual judgments need observation.

### Forgiveness

| Pattern                          | Status     | Evidence                                      | Finding                                                                |
| -------------------------------- | ---------- | --------------------------------------------- | ---------------------------------------------------------------------- |
| Coyote time                      | Unsuitable | [match.ts:366](../src/game/match.ts#L366)     | Ground travel has no jump edge.                                        |
| Jump buffering                   | Unsuitable | [match.ts:366](../src/game/match.ts#L366)     | No jump command to queue.                                              |
| Action buffering                 | Missing    | [input.ts:38](../src/input.ts#L38)            | Early presses during a drop are discarded.                             |
| Head corner correction           | Unsuitable | [terrain.ts:503](../src/game/terrain.ts#L503) | No rising head collision.                                              |
| Ledge catch for dashes           | Unsuitable | [match.ts:373](../src/game/match.ts#L373)     | No dash endpoint.                                                      |
| Generous wall-jump reach         | Unsuitable | [terrain.ts:503](../src/game/terrain.ts#L503) | No wall jumps.                                                         |
| Stored platform speed            | Unsuitable | [terrain.ts:460](../src/game/terrain.ts#L460) | Decks deform but do not carry riders.                                  |
| Small hurtbox, large pickup box  | Partial    | [flight.ts:153](../src/game/flight.ts#L153)   | Compact direct-hit circle around the hull. No pickup loop.             |
| Mercy invincibility              | Unsuitable | [flight.ts:203](../src/game/flight.ts#L203)   | Multi-hit volleys use damage caps. Immunity would erase intended hits. |
| Input leniency for special moves | Unsuitable | [input.ts:7](../src/input.ts#L7)              | Weapons use direct commands, no motion sequences.                      |
| Turn grace on grids              | Unsuitable | [match.ts:373](../src/game/match.ts#L373)     | Continuous coordinates, no intersections.                              |
| Lock delay                       | Unsuitable | [match.ts:366](../src/game/match.ts#L366)     | No falling piece to lock.                                              |

### Movement

| Pattern                                | Status     | Evidence                                      | Finding                                                                        |
| -------------------------------------- | ---------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| Jump from height and time, not gravity | Unsuitable | [match.ts:405](../src/game/match.ts#L405)     | Drops only, no powered jumps.                                                  |
| Variable jump height                   | Unsuitable | [match.ts:405](../src/game/match.ts#L405)     | No jump release.                                                               |
| Faster fall than rise                  | Unsuitable | [match.ts:657](../src/game/match.ts#L657)     | Only the descent exists.                                                       |
| Hang time at the top                   | Unsuitable | [match.ts:657](../src/game/match.ts#L657)     | No playable apex.                                                              |
| Quick start, quicker stop              | Present    | [match.ts:371](../src/game/match.ts#L371)     | Full speed on the next step. Release adds no drift.                            |
| Air control                            | Unsuitable | [match.ts:367](../src/game/match.ts#L367)     | Movement intentionally locks during a drop.                                    |
| Speed that carries over                | Unsuitable | [match.ts:373](../src/game/match.ts#L373)     | No momentum between fuel-limited moves.                                        |
| A burst move                           | Partial    | [match.ts:438](../src/game/match.ts#L438)     | Teleport relocates via a shot, without a steering burst.                       |
| Early exits                            | Partial    | [match.ts:621](../src/game/match.ts#L621)     | Charge can be cancelled on interruption, with no normal player cancel command. |
| Snap to slopes and steps               | Present    | [terrain.ts:503](../src/game/terrain.ts#L503) | Low lips are traversable and headroom gates passage.                           |
| Moves that chain                       | Partial    | [flight.ts:106](../src/game/flight.ts#L106)   | Combo schedules a second shot, without a timed follow-up input.                |
| Distinct surfaces                      | Missing    | [match.ts:371](../src/game/match.ts#L371)     | Traversal speed depends on the mobile, not the ground.                         |

### Response

| Pattern                                  | Status     | Evidence                                  | Finding                                                                                   |
| ---------------------------------------- | ---------- | ----------------------------------------- | ----------------------------------------------------------------------------------------- |
| Answer on the next frame                 | Partial    | [input.ts:44](../src/input.ts#L44)        | Buttons light and aim steps immediately. Travel waits for a tick.                         |
| Fixed-step simulation                    | Partial    | [main.ts:441](../src/main.ts#L441)        | Fixed accumulator with no render interpolation in world.ts:151.                           |
| Steady frames over pretty frames         | Partial    | [world.ts:75](../src/view/world.ts#L75)   | Resolution is capped. No slow-frame budget or adaptive effects found.                     |
| Anticipate on enemies, not on the player | Present    | [match.ts:662](../src/game/match.ts#L662) | CPU sweeps and charges before firing. Human release launches immediately at match.ts:633. |
| Never eat an input                       | Partial    | [main.ts:399](../src/main.ts#L399)        | Locked super explains itself. General readiness failures are silent.                      |
| Shaped stick response                    | Unsuitable | [input.ts:7](../src/input.ts#L7)          | Keyboard and pointer controls only.                                                       |
| Newest direction wins                    | Missing    | [input.ts:149](../src/input.ts#L149)      | Opposites subtract to zero on both axes.                                                  |
| Hold to repeat                           | Present    | [input.ts:151](../src/input.ts#L151)      | Aim steps on press, waits, then repeats.                                                  |
| Late sampling for aim                    | Partial    | [input.ts:113](../src/input.ts#L113)      | Direct unsmoothed drag. Pointer-up at input.ts:89 only clears capture state.              |
| Few verbs, deep use                      | Present    | [playing.md:27](./playing.md#L27)         | Move, aim and charge support varied weapons and terrain tactics.                          |

### Impact

| Pattern                            | Status  | Evidence                                      | Finding                                                             |
| ---------------------------------- | ------- | --------------------------------------------- | ------------------------------------------------------------------- |
| Hit stop                           | Missing | [match.ts:447](../src/game/match.ts#L447)     | Impact follows the volley. Nothing freezes at contact.              |
| Trauma-based screen shake          | Missing | [camera.ts:143](../src/view/camera.ts#L143)   | Follow has no damage impulse or shake accumulator.                  |
| Hit flash                          | Missing | [rider.ts:202](../src/view/rider.ts#L202)     | Hit hop and wobble, no bright target tint.                          |
| Knockback and recoil               | Partial | [rider.ts:201](../src/view/rider.ts#L201)     | Shooter kicks and victim hops. Hop direction ignores impact vector. |
| Directional particles              | Partial | [shots.ts:888](../src/view/shots.ts#L888)     | Debris radiates from contact without incoming velocity bias.        |
| Muzzle flash and big bullets       | Present | [shots.ts:647](../src/view/shots.ts#L647)     | Dedicated launch art, visible payloads and shooter recoil.          |
| Slow motion on the decisive moment | Missing | [main.ts:435](../src/main.ts#L435)            | No finishing-blow time scale.                                       |
| Marks that stay                    | Present | [terrain.ts:509](../src/game/terrain.ts#L509) | Craters persist and alter subsequent shots.                         |
| Deaths worth more than hits        | Partial | [world.ts:163](../src/view/world.ts#L163)     | Ring-outs accelerate downward. Normal HP kills share hit motion.    |
| Layered effects on one event       | Present | [flight.ts:213](../src/game/flight.ts#L213)   | Hit record and cue drive sound, hop and damage text together.       |

### Animation

| Pattern                           | Status  | Evidence                                    | Finding                                                                     |
| --------------------------------- | ------- | ------------------------------------------- | --------------------------------------------------------------------------- |
| Squash and stretch                | Missing | [rider.ts:255](../src/view/rider.ts#L255)   | Root scale follows facing and size, with no landing compression.            |
| Follow-through                    | Partial | [rider.ts:225](../src/view/rider.ts#L225)   | Lean lags speed and accessories react to recoil, without a trailing chain.  |
| Ease everything                   | Present | [rider.ts:224](../src/view/rider.ts#L224)   | Exponential response for speed and lean.                                    |
| Lean and tilt                     | Present | [rider.ts:288](../src/view/rider.ts#L288)   | Pilot tilts with motion, braking and charge.                                |
| Strong key poses                  | Partial | [mount.ts:171](../src/view/mount.ts#L171)   | Authored charge and kick poses blend continuously without deliberate holds. |
| Idle life                         | Present | [rider.ts:285](../src/view/rider.ts#L285)   | Pilot bobs even at rest.                                                    |
| Eyes that notice                  | Missing | [rider.ts:134](../src/view/rider.ts#L134)   | Eyewear shines without target tracking.                                     |
| Landings and turns that cost dust | Partial | [rider.ts:150](../src/view/rider.ts#L150)   | Distance emits dust. No distinct touchdown or reversal burst.               |
| Movement in the still parts       | Present | [island.ts:164](../src/view/island.ts#L164) | Scenery sways while aiming.                                                 |

### Camera

| Pattern                   | Status     | Evidence                                    | Finding                                                                         |
| ------------------------- | ---------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| Look ahead                | Partial    | [camera.ts:86](../src/view/camera.ts#L86)   | Drills lead by velocity. Ordinary shots use current bounds.                     |
| Dead zone                 | Partial    | [camera.ts:140](../src/view/camera.ts#L140) | Shots have padding but rider midpoint follows small moves.                      |
| Platform snap             | Partial    | [camera.ts:77](../src/view/camera.ts#L77)   | Framing uses ground rather than animated feet, with no landing trigger.         |
| Frame-rate-safe smoothing | Present    | [camera.ts:132](../src/view/camera.ts#L132) | Fixed-step zoom, pan and lift advance inside main.ts:441.                       |
| Frame the threat          | Present    | [camera.ts:120](../src/view/camera.ts#L120) | Fits the pair, dial, airborne payloads and overhead sources within zoom limits. |
| Camera zones              | Partial    | [camera.ts:101](../src/view/camera.ts#L101) | Arch-specific framing, no authored spatial zones.                               |
| Reveal shots              | Missing    | [camera.ts:29](../src/view/camera.ts#L29)   | Opening fit is immediate without a reveal sequence.                             |
| Speed changes the lens    | Unsuitable | [camera.ts:130](../src/view/camera.ts#L130) | Height and spread preserve context. Speed zoom would disturb aim.               |

### Sound

| Pattern                       | Status     | Evidence                             | Finding                                                                          |
| ----------------------------- | ---------- | ------------------------------------ | -------------------------------------------------------------------------------- |
| A sound for every verb        | Partial    | [sound.ts:90](../src/sound.ts#L90)   | Clicks, launches and hits have cues. No charge-quarter cue despite panels.ts:74. |
| Small random changes          | Missing    | [sound.ts:32](../src/sound.ts#L32)   | Fixed noise seed and authored tones. No per-play pitch variation found.          |
| Rising pitch for streaks      | Missing    | [sound.ts:201](../src/sound.ts#L201) | Repeated blasts change level, not pitch by streak.                               |
| Music that follows the action | Missing    | [sound.ts:41](../src/sound.ts#L41)   | Audio dispatch covers effects only.                                              |
| Duck the mix                  | Partial    | [sound.ts:51](../src/sound.ts#L51)   | Later blasts attenuate and output is limited. No priority ducking.               |
| Play by ear                   | Partial    | [sound.ts:96](../src/sound.ts#L96)   | Launch identifies the mobile once fired, without a distinct pre-attack warning.  |
| Silence before the storm      | Unsuitable | [sound.ts:41](../src/sound.ts#L41)   | No continuous score or ambience to cut.                                          |
| In key and in time            | Unsuitable | [sound.ts:79](../src/sound.ts#L79)   | No music clock to synchronize with.                                              |
| Meaningful vibration          | Missing    | [input.ts:76](../src/input.ts#L76)   | Touch capture has no haptic output.                                              |

### Fair fights

| Pattern                              | Status     | Evidence                                    | Finding                                                               |
| ------------------------------------ | ---------- | ------------------------------------------- | --------------------------------------------------------------------- |
| Readable telegraphs                  | Partial    | [match.ts:662](../src/game/match.ts#L662)   | CPU aim and charge are visible. Opponent aim is private online.       |
| The first shot misses                | Unsuitable | [match.ts:521](../src/game/match.ts#L521)   | CPU error is seeded. A forced miss would distort a turn-based duel.   |
| The generous last sliver             | Unsuitable | [match.ts:430](../src/game/match.ts#L430)   | Exact HP and shield accounting supports shot planning.                |
| Attack tokens                        | Unsuitable | [match.ts:213](../src/game/match.ts#L213)   | Initiative already serializes two opponents.                          |
| No attacks from off screen           | Partial    | [camera.ts:118](../src/view/camera.ts#L118) | Both riders are framed where possible. Firing has no visibility gate. |
| Aim help                             | Unsuitable | [camera.ts:168](../src/view/camera.ts#L168) | Dial tolerance helps grabbing without steering shots at targets.      |
| Attack magnetism                     | Unsuitable | [match.ts:646](../src/game/match.ts#L646)   | Launch preserves the chosen angle and power.                          |
| Luck that feels lucky                | Unsuitable | [match.ts:177](../src/game/match.ts#L177)   | Seeded forecasts and wind have no loot streak to correct.             |
| Adaptive pressure                    | Missing    | [match.ts:521](../src/game/match.ts#L521)   | CPU error has no performance history.                                 |
| Risk pays                            | Present    | [items.ts:6](../src/game/items.ts#L6)       | Blood Rush trades health for damage.                                  |
| Enemies that ask different questions | Present    | [playing.md:63](./playing.md#L63)           | Walkers, spread and crater follow-ups demand different positioning.   |
| Rubber banding with taste            | Unsuitable | [match.ts:213](../src/game/match.ts#L213)   | Delay determines initiative without a trailing-player bonus.          |

### Teaching

| Pattern                      | Status     | Evidence                                        | Finding                                                                              |
| ---------------------------- | ---------- | ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| Teach by placement           | Partial    | [battle.ts:135](../src/ui/battle.ts#L135)       | The opening Practice prompt invites target placement, without a staged first puzzle. |
| Safe, then risky, then mixed | Partial    | [playing.md:45](./playing.md#L45)               | Practice isolates variables but progression is self-directed.                        |
| Show before you do           | Partial    | [panels.ts:73](../src/ui/panels.ts#L73)         | Instructions describe controls without a worked shot demonstration.                  |
| A trail of breadcrumbs       | Unsuitable | [terrain.ts:74](../src/game/terrain.ts#L74)     | Compact battlefields have no exploration route.                                      |
| Landmarks                    | Present    | [playing.md:49](./playing.md#L49)               | Valley, ridges, stone and arch distinguish arenas.                                   |
| Consistent rules             | Present    | [protocol.ts:90](../src/online/protocol.ts#L90) | Network replay uses the same charge steps and release.                               |
| Late hints                   | Missing    | [battle.ts:271](../src/ui/battle.ts#L271)       | Aim time is tracked without contextual help after hesitation.                        |
| Lock and key, then return    | Unsuitable | [terrain.ts:74](../src/game/terrain.ts#L74)     | No gated exploration.                                                                |
| Shortcuts that fold the map  | Unsuitable | [terrain.ts:74](../src/game/terrain.ts#L74)     | No traversal network to fold back.                                                   |
| Room to play                 | Present    | [match.ts:358](../src/game/match.ts#L358)       | Reposition the target and repeat shots freely.                                       |

### Mastery

| Pattern                            | Status     | Evidence                                        | Finding                                                                                  |
| ---------------------------------- | ---------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Same input, same result            | Present    | [protocol.ts:74](../src/online/protocol.ts#L74) | Given identical board, seed and commands, replay uses integer charge and shared physics. |
| Instant retry                      | Partial    | [main.ts:292](../src/main.ts#L292)              | Offline restart is direct but reseeds at main.ts:163. Practice waits through impact.     |
| Close checkpoints                  | Unsuitable | [match.ts:560](../src/game/match.ts#L560)       | Matches end as a unit without campaign progress.                                         |
| Rhythm in the layout               | Unsuitable | [terrain.ts:74](../src/game/terrain.ts#L74)     | Turn cadence replaces platform sequences.                                                |
| Measure levels in moves            | Partial    | [terrain.ts:74](../src/game/terrain.ts#L74)     | Explicit arena geometry and spawns, no documented shot-range budget.                     |
| Simple to do, hard to do perfectly | Present    | [playing.md:43](./playing.md#L43)               | A simple dial combines with slope, weather and power.                                    |
| Optional harder path               | Partial    | [flight.ts:169](../src/game/flight.ts#L169)     | Optional trick shots reward precision without a separate route.                          |
| Tension and release                | Present    | [match.ts:675](../src/game/match.ts#L675)       | Charge, flight and impact alternate commitment and observation.                          |
| See yourself improve               | Present    | [battle.ts:144](../src/ui/battle.ts#L144)       | Practice reports angle, power and outcome for correction.                                |
| Loss you can win back              | Unsuitable | [match.ts:560](../src/game/match.ts#L560)       | No dropped resource to reclaim.                                                          |
| Say why you failed                 | Partial    | [battle.ts:143](../src/ui/battle.ts#L143)       | Practice gives short or long. Ordinary terrain misses give less detail at battle.ts:393. |

### Reward

| Pattern                         | Status     | Evidence                                    | Finding                                                                  |
| ------------------------------- | ---------- | ------------------------------------------- | ------------------------------------------------------------------------ |
| Nested goals                    | Present    | [panels.ts:75](../src/ui/panels.ts#L75)     | Charge a shot, build a super and win the duel.                           |
| Pickups that fly to you         | Unsuitable | [match.ts:454](../src/game/match.ts#L454)   | Energy is awarded directly without collectibles.                         |
| Count it up                     | Missing    | [battle.ts:192](../src/ui/battle.ts#L192)   | Damage text updates to the total without counting through it.            |
| Fanfare in proportion           | Present    | [battle.ts:196](../src/ui/battle.ts#L196)   | Long damaging hits earn praise and tricks have distinct labels.          |
| Surprise on top of the expected | Unsuitable | [match.ts:454](../src/game/match.ts#L454)   | Predictable super economy has no random bonus drops.                     |
| Secrets that pay for curiosity  | Unsuitable | [terrain.ts:74](../src/game/terrain.ts#L74) | No hidden reward locations in arenas.                                    |
| Powers that change what you do  | Present    | [items.ts:6](../src/game/items.ts#L6)       | Items change shot options, costs and tactics.                            |
| Moments of excess power         | Present    | [match.ts:240](../src/game/match.ts#L240)   | Charged supers temporarily unlock stronger attacks.                      |
| Choices with a cost             | Present    | [match.ts:203](../src/game/match.ts#L203)   | Weapon and item delay can yield initiative.                              |
| Visible growth                  | Partial    | [panels.ts:75](../src/ui/panels.ts#L75)     | Super readiness grows within a duel. Cosmetics do not track progression. |
| End on a high                   | Partial    | [panels.ts:143](../src/ui/panels.ts#L143)   | Results and win audio close a match without a special final encounter.   |

### Interface

| Pattern                      | Status  | Evidence                                    | Finding                                                                                 |
| ---------------------------- | ------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| Playing within seconds       | Partial | [main.ts:161](../src/main.ts#L161)          | Direct match creation after setup. Startup latency unmeasured.                          |
| The bar that drains twice    | Missing | [battle.css:195](../src/ui/battle.css#L195) | One animated HP width, no trailing loss bar.                                            |
| State shown on the character | Present | [shots.ts:150](../src/view/shots.ts#L150)   | Charge appears at the muzzle and shields react around riders.                           |
| Silhouettes first            | Partial | [mount.ts:161](../src/view/mount.ts#L161)   | Mobile-specific parts and poses. Silhouette recognition untested.                       |
| Contrast by importance       | Partial | [battle.ts:205](../src/ui/battle.ts#L205)   | Labels hide in crowded layouts. Background contrast unmeasured.                         |
| Show the odds and the intent | Partial | [battle.ts:225](../src/ui/battle.ts#L225)   | Next turn is forecast, while online aim remains private.                                |
| Undo where it is kind        | Partial | [match.ts:291](../src/game/match.ts#L291)   | Pre-shot choices can change. No rollback of spent movement.                             |
| Menus with feel              | Partial | [base.css:274](../src/ui/base.css#L274)     | Press feedback and clicks exist without distinct navigation sounds.                     |
| Safe to leave                | Partial | [main.ts:414](../src/main.ts#L414)          | Offline blur pauses. Online reconnect is limited and no offline match resume was found. |
| Skip, speed up, turn off     | Partial | [main.ts:232](../src/main.ts#L232)          | Sound toggles. No general fast-forward control.                                         |

### Everyone can play

| Pattern                      | Status  | Evidence                                  | Finding                                                                                |
| ---------------------------- | ------- | ----------------------------------------- | -------------------------------------------------------------------------------------- |
| Remap every control          | Missing | [input.ts:7](../src/input.ts#L7)          | Fixed key map and additional hard-coded shortcuts in main.ts:389.                      |
| Hold or toggle               | Missing | [input.ts:58](../src/input.ts#L58)        | Charge requires a held input through release.                                          |
| Never colour alone           | Partial | [battle.ts:176](../src/ui/battle.ts#L176) | HP text complements low-health colour. Full palette coverage unverified.               |
| Reduce motion and flash      | Partial | [base.css:296](../src/ui/base.css#L296)   | System preference suppresses CSS motion. Pixi impact flash still runs at shots.ts:883. |
| Assist options without shame | Partial | [playing.md:10](./playing.md#L10)         | Practice removes limits without equivalent solo assists.                               |
| Captions for all sound       | Missing | [sound.ts:90](../src/sound.ts#L90)        | No caption output for the sound catalogue.                                             |
| Readable from the sofa       | Partial | [world.ts:71](../src/view/world.ts#L71)   | Responsive scaling and HUD bounds exist. No selectable larger type found.              |

### Making it good

| Pattern                          | Status  | Evidence                                    | Finding                                                                        |
| -------------------------------- | ------- | ------------------------------------------- | ------------------------------------------------------------------------------ |
| Fun with grey boxes              | Missing | [terrain.ts:74](../src/game/terrain.ts#L74) | Prototyping history cannot be inferred from shipped arenas.                    |
| Live tuning                      | Missing | [match.ts:11](../src/game/match.ts#L11)     | Timing is distributed across simulation and controls, without live adjustment. |
| Watch, do not explain            | Missing | [development.md:18](./development.md#L18)   | Automated tests documented. No silent observation record found.                |
| Slow it down and look            | Missing | [main.ts:434](../src/main.ts#L434)          | No input timeline, hitbox overlay or manual frame advance found.               |
| Compare by switching             | Missing | [main.ts:63](../src/main.ts#L63)            | Settings cover sound and display without per-pattern comparison.               |
| Spend polish where the time goes | Partial | [battle.ts:271](../src/ui/battle.ts#L271)   | Aim duration is measured, without comparative action-frequency data.           |
| One feeling as the judge         | Missing | [playing.md:5](./playing.md#L5)             | Rules describe the objective without a stated feel criterion.                  |
| Keep the happy accidents         | Partial | [flight.ts:169](../src/game/flight.ts#L169) | Unusual backshots are explicitly celebrated. Discovery history unknown.        |
