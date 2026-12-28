# Slopbound

A turn-based artillery game built with TypeScript and PixiJS. Play solo, practice, or duel another rider online or on the same device across five destructible maps.

![Squall fires through lightning on Windmill Bay](docs/windmill-bay.jpg)

## Run locally

Install [Node.js](https://nodejs.org/) 24 LTS (24.11.0 or newer) and [pnpm](https://pnpm.io/installation) 11.10.0, then run these commands in the project root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL Vite prints. For offline play, run `pnpm build` and open `dist/index.html`.

### Online duels

[Watch a 36-second duel from both players’ perspectives](docs/slopbound-duel.mp4) (MP4, 7.8 MB).

Run `pnpm dev:online` and open the local URL in two browser tabs. Choose **Multiplayer**, enter a display name and create a room. Use **Quick join** in the other tab or paste the invite link there. The guest clicks **Ready**, then the host clicks **Start match**.

The local server uses Cloudflare’s emulator. Its invite links work on the same machine. Playing across the internet requires a hosted Worker.

## How multiplayer works

![The Worker connects both players to one Durable Object over WebSockets. The room runs the match, saves checkpoints in SQLite and lists itself in the directory only if public.](docs/room-map.png)

[Follow a shot from aim to impact](docs/development.md#how-a-shot-works) · [Room map source (Excalidraw)](docs/room-map.excalidraw)

[Development](docs/development.md) · [Game reference](docs/playing.md)
