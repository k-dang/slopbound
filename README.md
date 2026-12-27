# Slopbound

A turn-based artillery game built with TypeScript and PixiJS. Read the wind, charge a shot, and blast the ground out from under your opponent. A fall off the map ends the match even at full health.

![Squall fires through a lightning column toward Pip on Windmill Bay](docs/windmill-bay.jpg)

Play against the CPU, share one device in Local Duel, or experiment with unlimited shots and fuel in Practice. Choose from 16 mobiles with 48 attacks across five destructible maps. Hats, outfits, glasses and wings are purely cosmetic.

## Run locally

Install Node.js 24, then run these commands from the project root.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. For an offline copy, run `npm run build` and open `Slopbound.html` in a browser. The build also creates `art/MobileGuide.html`, where you can watch all 48 attacks and try them in Practice.

## Try a trick shot

Pick **Bastion** on **Shell Shoals** in **Practice**. With calm wind and clear weather, select **1**, aim at **18°** and fire twice at full power. The first shot cuts into the center rock. The second flies through the opening.

| Action | Keys |
| --- | --- |
| Aim | W / S |
| Charge and fire | Hold Space, then release |
| Move or turn in place | A / D to move, F to turn |
| Basic, signature or super | 1 / 2 / 3 |
| Weather forecast | G |

See the [player guide](docs/playing.md) for more shots, mobile stats, items and controls.

## Test and build

Run `npm test` for simulation tests. For the browser suite, install Chromium once with `npx playwright install chromium`, then run `npm run test:browser`. It rebuilds the offline game before testing it.

The [development guide](docs/development.md) covers the simulation, rendering, artwork and build outputs.
