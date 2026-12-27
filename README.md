# Slopbound

Slopbound is a turn-based artillery game built with TypeScript and PixiJS.

![Squall fires through a lightning column toward Pip on Windmill Bay](docs/windmill-bay.jpg)

It features 16 mobiles, 48 attacks and five destructible maps, with solo matches against the CPU, local duels and a practice mode.

## Run locally

Install [Bun](https://bun.sh/) 1.4.4 and Node.js 24, then run these commands from the project root.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local URL printed by Vite. For an offline copy, run `bun run build` and open `Slopbound.html` in a browser. The build also creates `art/MobileGuide.html`.

## Test and build

Run `bun test` for simulation tests. For the browser suite, install Chromium once with `bunx playwright install chromium`, then run `bun run test:browser`. It rebuilds the offline game before testing it.

The [development guide](docs/development.md) covers the simulation, rendering, artwork and build outputs.
