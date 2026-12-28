# Development

[Set up Slopbound](../README.md#run-locally) with Node.js and pnpm. Before your first browser test, run `pnpm exec playwright install chromium`.

Vite+ is installed locally. Use `pnpm vp dev --mode offline` for the offline server or `pnpm vp run dev` to run the project's `dev` script. Bare `vp dev` and `vp build` use the Cloudflare configuration. `vp test` runs the unit tests in `src`, while `vp run test:browser` runs the separate Playwright workflow.

| Command             | Purpose                                                                      |
| ------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`          | Run the offline modes with Vite                                              |
| `pnpm dev:online`   | Run the game and multiplayer services locally                                |
| `pnpm check`        | Check formatting, lint and types across the game, Worker, guides and tests   |
| `pnpm fmt`          | Format the repository                                                        |
| `pnpm test`         | Run simulation and room tests with Vitest                                    |
| `pnpm test:browser` | Test offline play and online duels in Chromium with an isolated local Worker |
| `pnpm build`        | Type-check and build the standalone game in `dist/`                          |
| `pnpm build:online` | Type-check and build the Worker and browser assets locally                   |
| `pnpm preview`      | Serve the standalone build locally                                           |
| `pnpm guides`       | Rebuild the game and prepare the local guides                                |

For the standalone game, distribute `dist/index.html`. Both `guides/MobileGuide.html` and `guides/ShotLibrary.html` link to Practice in that file after running `pnpm guides`.

## Multiplayer

The Cloudflare Worker lets players browse public rooms or join any room by code. Private rooms never appear in the directory. Each room runs in its own Durable Object, which manages both players’ WebSocket connections, seats, turn clock and match state.

The room validates movement and relays it to the opponent immediately. It batches movement saves to reduce writes, so a restart can roll back up to a second of movement. Shots, disconnects and other room changes save immediately, including any pending movement.

An idle room can hibernate while players stay connected. It wakes for player input, turn deadlines, reconnect timeouts and public listing refreshes.

### How a shot works

![Sun aims privately and fires. Sun’s browser starts animating while the room validates the turn, simulates the shot and saves the result. Moon replays the shot, then both browsers apply the saved board.](shot-flow.png)

Aim and charge stay private until release. Sun’s browser starts the animation immediately and sends the shot to the room. The room checks that Sun can fire, simulates the shot and saves the resulting damage and terrain changes.

Moon’s browser replays the accepted shot. Both browsers then apply the board saved by the room, so the next turn starts from the same position for both players.

[Shot sequence source (Excalidraw)](shot-flow.excalidraw)

## Artwork

- **Maps** — Align the terrain with the 1,600 × 900 artwork. Use world coordinates for spawn points.
- **Mobiles** — The game and guide share sprite frames and pivots. Keep projectile sprites in roster order.
