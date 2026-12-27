# Development

[Set up Slopbound](../README.md#run-locally) with Bun. Before your first browser test, run `bunx --bun playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `bun run check` | Check TypeScript types |
| `bun test` | Run simulation tests |
| `bun run test:browser` | Rebuild and test the offline game in Chromium |
| `bun run build` | Type-check and build the game in `dist/` |
| `bun run preview` | Serve the built game locally |
| `bun run guides` | Rebuild the game and prepare the local guides |

Deploy only `dist/`. For local reference, open `guides/MobileGuide.html` or `guides/ShotLibrary.html` after running `bun run guides`. Both link to Practice in `dist/index.html`.

## Artwork

- **Maps** — Align the terrain with the 1,600 × 900 artwork. Use world coordinates for spawn points.
- **Mobiles** — The game and guide share sprite frames and pivots. Keep projectile sprites in roster order.
