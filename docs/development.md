# Development

[Set up Slopbound](../README.md#run-locally), then install Chromium once with `pnpm exec playwright install chromium`.

Run `pnpm verify` locally for the full test suite and a deployment dry run. No Cloudflare credentials are required.

| Command             | Purpose                                                                    |
| ------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`          | Run the game and multiplayer services locally                              |
| `pnpm studio`       | Start the local server and open Mobile Studio in your browser              |
| `pnpm check`        | Check formatting, lint and types across the game, Worker, studio and tests |
| `pnpm fmt`          | Format the repository                                                      |
| `pnpm test`         | Run the unit tests followed by the browser tests                           |
| `pnpm test:unit`    | Run simulation and room tests with Vitest                                  |
| `pnpm test:browser` | Test all game modes in Chromium against an isolated local Worker           |
| `pnpm build`        | Build the production game client and Worker locally without deploying      |
| `pnpm verify`       | Run checks, tests and a Cloudflare deployment dry run                      |

Local multiplayer rooms and match checkpoints are cleared when `pnpm dev` stops. Playwright starts its own `pnpm dev` server on port 8791, so you can leave your development server running.

## Automatic releases

[Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) connects to `k-dang/slopbound` through GitHub and publishes [Slopbound](https://slopbound.dangkevin12.workers.dev). Cloudflare stores the build token. No Cloudflare credentials are needed in GitHub.

| Workers Builds setting | Value                                        |
| ---------------------- | -------------------------------------------- |
| Worker name            | `slopbound`                                  |
| Production branch      | `main`                                       |
| Preview builds         | Disabled                                     |
| Root directory         | Repository root                              |
| Build command          | `pnpm check && pnpm test:unit && pnpm build` |
| Deploy command         | `pnpm exec cf deploy --prebuilt`             |

Every merge or direct push to `main` triggers a Cloudflare build. Cloudflare deploys only after the checks, unit tests and build pass. Browser tests run locally with `pnpm test:browser` or `pnpm verify`.

After publishing, check that two devices can join a private room, play a turn, reconnect and finish a match. Check that a public room appears in Quick join and a private room stays hidden.

To roll back, merge a revert into `main`. Reverting code does not revert saved room data, so check compatibility with existing rooms when changing the saved format.

## Mobile Studio

Run `pnpm studio` from the project root. The studio opens in your browser and updates as you edit the source. It runs independently of `pnpm dev`. Press Ctrl+C in the terminal to stop it.

Select a mobile and a shot to compare it with its GunBound clip, diagram and aiming tips. The studio loads the selected clip from the local server. Use the buttons below the footage to pause at key moments. Projectile GIFs and links to full videos and other sources require an internet connection.

Every mobile uses the game's practice renderer. Bastion's super and Quarry's burrow use the slopes on Shell Shoals to match the clips' high arcs. The other examples use Windmill Bay. **Follow 2×** tracks the shot up close and **Trajectory** shows its path. The studio measures each launch and adjusts playback to line up events such as splits and impacts with the reference footage. The game clock shows elapsed time since firing.

Each example uses the game's aiming limits, terrain, wind and target placement. The conditions below the shot show the range in world units and any modifiers. Orbit weather supplies the extra green beam in clips that show Thor. Flux uses Double Tap for the two pulls in J.D.'s second shot.

## Multiplayer

![The Worker connects both players to one Durable Object over WebSockets. The room runs the match, saves checkpoints in SQLite and lists itself in the directory only if public.](room-map.png)

The Cloudflare Worker lets players browse public rooms or join any room by code. Private rooms never appear in the directory. Each room runs in its own Durable Object, which manages both players’ WebSocket connections, seats, turn clock and match state.

The room validates movement and relays it to the opponent immediately. It batches movement saves to reduce writes, so a restart can roll back up to a second of movement. Shots, disconnects and other room changes save immediately, including any pending movement.

An idle room can hibernate while players stay connected. It wakes for player input, turn deadlines, reconnect timeouts, lobby expiration and public listing refreshes. Outside a match, rooms expire after 15 minutes of inactivity. Heartbeats, automatic reconnects and listing refreshes leave that deadline unchanged.

[Room map source (Excalidraw)](room-map.excalidraw)

### How a shot works

![Sun aims privately and fires. Sun’s browser starts animating while the room validates the turn, simulates the shot and saves the result. Moon replays the shot, then both browsers apply the saved board.](shot-flow.png)

Aim and charge stay private until release. Sun’s browser starts the animation immediately and sends the shot to the room. The room checks that Sun can fire, simulates the shot and saves the resulting damage and terrain changes.

Moon’s browser replays the accepted shot. Both browsers then apply the board saved by the room, so the next turn starts from the same position for both players.

[Shot sequence source (Excalidraw)](shot-flow.excalidraw)

## Artwork

- **Maps** — The five cliff textures cover y = 370–882 in the 1,600 × 900 artwork. Align both edges with the contours in `src/game/terrain.ts` so craters reveal the correct material. Spawn points use world coordinates.
- **Mobiles** — `Vanguard.webp` has four columns of 384 × 256 frames in roster order. Seat positions in `src/view/fleet.ts` and flexible regions in `src/view/flex.ts` use coordinates within each frame. Keep displacement at zero around the saddle and the attachment, then increase it toward the tip. Rigid joint masks in `src/view/mount.ts` use full-sheet coordinates. The game and studio share the same mount and weapon frames.
- **Riders** — `Heads.webp` holds both models in hat order, followed by three pairs of glasses. Keep their eyes aligned. `Riding.webp` has four frames per coat in forward, cockpit, straddle and portrait order. `BackGear.webp` follows the back accessory list.
- **Avatar effects** — Keep effect slots, widths and choice order stable in `src/game/riders.ts`. Saved looks and online rooms share the same numeric IDs. `Backdrops.webp` has six scenes in a three-column grid.
- **Weapons and icons** — Each mobile has a bolt, signature and super in roster order. `Ordnance.webp` holds the first eight mobiles and `Arcana.webp` the rest. `Icons.webp` has six columns of 256 × 256 cells for inventory, companions, debris, weather, navigation and shot effects. Keep its UI and PixiJS crops in sync.
- **Combat effects** — `Impacts.svg` has four columns of 256 × 256 cells. Keep the frame order in sync with `src/view/atlas.ts`. Time projectile and impact effects from simulation ticks so they stay aligned when you pause or scrub a shot in Mobile Studio.
