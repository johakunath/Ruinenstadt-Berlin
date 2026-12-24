# K9 U-Bahn floor [Claude · Opus high]

Ninth part of the graphics pass (Johannes, 2026-12-24), after the board `docs/style/ubahn.png`. Before, the rails lay on pavement with patches of grass, and the platform texture was stretched into streaks.

| Part | Where |
|---|---|
| Ballast with an uneven edge and loose stones under both tracks, flat enough to walk on | `layBallast` in `src/render/map/track-bed.ts` |
| Platforms with green tiles, some missing, and a yellow tiled edge | `layPlatform`, `layEdge` in the same file |
| No grass underground, dirt instead | `groundSplat` in `src/render/map/ground.ts` |

Cost on `?map=tunnel&line=1`: 16 to 18 more draw calls on Qualität (255 to 271 in the station), 4 to 5 on Leistung; 7 to 19 % more triangles. fps was not measured (no GPU in the cloud); check it with row 83 in `docs/tasks/pt-hardware-checks.md`.
