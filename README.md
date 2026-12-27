# Slopbound

A turn-based artillery game built with TypeScript and PixiJS. Play solo, practice, or duel another rider online or on the same device across five destructible maps.

![Squall fires through lightning on Windmill Bay](docs/windmill-bay.jpg)

## Run locally

Install [Node.js](https://nodejs.org/) 24 LTS and [pnpm](https://pnpm.io/installation) 11.10.0, then run these commands in the project root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the URL Vite prints. For offline play, run `pnpm build` and open `dist/index.html`.

### Online duels

[Watch a 36-second duel from both players’ perspectives](docs/slopbound-duel.mp4) (MP4, 7.8 MB).

Run `pnpm dev:online` and open the local URL in two browser tabs. Choose **Multiplayer**, enter a display name and create a room. Use **Quick join** in the other tab or paste the invite link there. The guest clicks **Ready**, then the host clicks **Start match**.

The local server uses Cloudflare’s emulator. Its invite links work on the same machine. Playing across the internet requires a hosted Worker.

[Development](docs/development.md) · [Game reference](docs/playing.md)
