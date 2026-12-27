# Development

[Set up Slopbound](../README.md#run-locally) with Bun. Before your first browser test, run `bunx --bun playwright install chromium`.

| Command | Purpose |
| --- | --- |
| `bun run check` | Check TypeScript types |
| `bun test` | Run simulation tests |
| `bun run test:browser` | Rebuild and test the offline game in Chromium |
| `bun run build` | Type-check and generate the offline game and mobile guide |

The build writes the game and both guides to `dist/`. Open `index.html` to play or copy the folder to share all three pages.

## Artwork

- **Maps** — Align the terrain with the 1,600 × 900 artwork. Use world coordinates for spawn points.
- **Mobiles** — The game and guide share sprite frames and pivots. Keep projectile sprites in roster order.
