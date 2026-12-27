# Development

[Set up Slopbound](../README.md#run-locally) with Bun. Before your first browser test, run `bunx --bun playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `bun run check` | Check TypeScript types |
| `bun test` | Run simulation tests |
| `bun run test:browser` | Rebuild and test the offline game in Chromium |
| `bun run build` | Type-check and generate the offline game and mobile guide |

The build replaces `Slopbound.html`, `dist/index.html` and `art/MobileGuide.html`. Edit the source files below.

## Source

| Area | Files |
| --- | --- |
| Game loop and input | [main.ts](../src/main.ts), [input.ts](../src/input.ts) |
| Turn order, CPU aim and physics | [match.ts](../src/game/match.ts), [flight.ts](../src/game/flight.ts), [projectile.ts](../src/game/projectile.ts) |
| Mobiles, items and weather | [riders.ts](../src/game/riders.ts), [items.ts](../src/game/items.ts), [weather.ts](../src/game/weather.ts) |
| Rendering and controls | [PixiJS views](../src/view/), [menus and HUD](../src/ui/), [index.html](../index.html) |
| Mobile guide | [Example shots](../src/guide.ts), [HTML template](../art/guide.html.in) |

## Artwork

- **Maps** — Keep [terrain contours](../src/game/terrain.ts) aligned with [art placement](../src/view/atlas.ts). `MAP_SCALE` converts 1,600 × 900 artwork to world coordinates. Spawn points already use world coordinates.
- **Mobiles** — The game and guide share [sprite frames and pivots](../src/view/fleet.ts). Keep projectile sheets in the same mobile order as `riders.ts`.
- **Eyewear** — Running `blender --background --factory-startup --python art/cast.py` from the project root **overwrites `art/Cast.blend` and `src/assets/Cast.png`**. Save hand edits first.
