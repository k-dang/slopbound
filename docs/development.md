# Development

[Set up Slopbound](../README.md#run-locally) with Node.js and pnpm. The project includes the Cloudflare CLI (`cf`). Before your first browser test, run `pnpm exec playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Run the offline modes with Vite |
| `pnpm dev:online` | Run the game and both Durable Objects locally with `cf dev` |
| `pnpm check` | Type-check the game and Worker |
| `pnpm test` | Run simulation and room tests with Vitest |
| `pnpm test:browser` | Test offline play and online duels in Chromium with an isolated local Worker on port 8791 |
| `pnpm build` | Type-check and build the standalone game in `dist/` |
| `pnpm build:online` | Type-check and build the Worker and assets locally using `cf build` |
| `pnpm preview` | Serve the standalone build locally |
| `pnpm guides` | Rebuild the game and prepare the local guides |

For the standalone game, distribute `dist/index.html`. Both `guides/MobileGuide.html` and `guides/ShotLibrary.html` link to Practice in that file after running `pnpm guides`.

## Multiplayer

The Cloudflare Vite plugin reads `cloudflare.config.ts` and builds the Worker and browser assets under `.cloudflare/output/`. The Worker routes `/api/rooms` to the public directory and WebSockets to one SQLite-backed Durable Object per room. Private rooms skip the directory. Browser tests disable local state persistence.

The room owns both seats, the turn clock and the match. The client sends fixed steps for movement and a single command on release for a shot. The room validates and relays movement immediately. The first unsaved move starts a one-second timer that keeps the room awake and saves the latest state. Shots, disconnects and other room changes save immediately and cancel the timer. An abrupt runtime restart can roll back up to a second of movement.

The room resolves shots with the shared simulation and sends the accepted action and result. Browsers animate the action before installing the authoritative result. WebSocket attachments and room storage let the object hibernate between inputs. The next alarm handles the earliest turn deadline, disconnect expiry or listing refresh.

## Artwork

- **Maps** — Align the terrain with the 1,600 × 900 artwork. Use world coordinates for spawn points.
- **Mobiles** — The game and guide share sprite frames and pivots. Keep projectile sprites in roster order.
