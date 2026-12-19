# Artwork sources

The two 1254×1254 PNGs were generated with ImageGen for Circuit Breaker. The transparent equipment atlas contains 16 industrial objects. The material sheet contains ceramic, concrete, bolted steel and weathered wall surfaces. The WebP versions in `public/assets/foundry` are the runtime inputs. The Phaser scene crops each object using the bounds in `src/game/art.ts`, then adds markings, light, wear, alternate colors and contact shadows.

Run `npm ci` and `npm run art` with Node 24 from the project root. Keep local edits in the source images or scripts. Regeneration rewrites the map, palette, WebP files and frame metadata.

- `scripts/actors.cjs` draws the mercenary as layered 2D shapes. The separate boots and vest sheets replace the earlier Flare armor in play. Its original notices remain beside the unused legacy PNGs.
- The four weapon SVGs are original game assets in `public/assets/engineer`.
