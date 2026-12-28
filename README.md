# Slopbound

A turn-based artillery game built with TypeScript and PixiJS. Play solo, practice, or duel another rider online or on the same device across five destructible maps.

![Squall fires through lightning on Windmill Bay](docs/windmill-bay.jpg)

## Run locally

With [mise](https://mise.jdx.dev/) activated in your shell, run these commands in the project root to install the pinned Node.js and pnpm versions and start the game.

```sh
mise trust
mise install
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed in the terminal. Multiplayer is enabled by default.

### Online duels

[Watch Sun and Moon set up a room and trade shots on Windmill Bay](docs/slopbound-duel.mp4) (35 seconds, MP4).

[![Sun picks Bastion and Moon picks Squall, shown side by side](docs/slopbound-duel.jpg)](docs/slopbound-duel.mp4)

To try a duel locally, open the game in two tabs. Choose **Multiplayer** in both, create a room in one and use **Quick join** in the other. See [Online duels](docs/playing.md#online-duels) for lobby controls and match rules.

The local server uses Cloudflare’s emulator. Its invite links work on the same machine. Playing across the internet requires a hosted Worker.

[Development](docs/development.md) · [How multiplayer works](docs/development.md#multiplayer) · [Game reference](docs/playing.md)
