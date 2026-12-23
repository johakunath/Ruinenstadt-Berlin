# K2 Moving world and combat effects [Claude · Opus high]

Second part of the graphics pass (Johannes, 2026-12-23: "keep improving the game assets and graphics"), after K1.

## Built

| Part | Where | Qualität | Ausgewogen | Leistung |
|---|---|---|---|---|
| Wind in ferns, leaves, reeds, flowers and ivy; low plants bend away from the hero | `src/render/wind.ts` | yes | yes | yes |
| Grass tufts on every grassy patch, sway and bend; one instanced draw per 32 m chunk | `src/render/map/grass.ts` | 2.6 per m² | 1 per m² | none |
| Tree crowns, bushes and clipped balls wear a coat of leaf cards instead of a bare faceted lump; one extra draw per chunk with trees | `src/render/vegetation.ts` (`leafCoat`), `src/render/map/trees.ts` | 34 cards per clump | 18 | none (plain crowns) |
| Leaves and newspaper blowing over the ground, one draw | `src/render/drift.ts` | 72 | 72 | 36 |
| Falling leaves and confetti with a real shape that spins | `src/render/weather.ts` | yes | yes | yes |
| Particles painted as flame tongues, spark streaks, smoke puffs and chips instead of round dots | `src/render/fx.ts` (`shapeOf`) | yes | yes | yes |
| Slash trail with brush hairs and a bright cutting line | `src/render/fx.ts` (`Smear`) | yes | yes | yes |
| Cracks that glow and cool after slams and shock rings, soot with embers after fire; 7 s, 20 at most, one draw | `src/render/ground-marks.ts` | yes | yes | yes |
| Shrine: crystal in a shaft of light instead of a blue ball | `src/render/content.ts` | yes | yes | yes |
| Puddles mirror a cloudy sky that slides with the camera, with a bright lip at the edge | `src/render/map/wear.ts` | yes | yes | yes |
| The hero's fill light leaves no mirror image on wet ground (it showed as a floating white ball) | `src/render/map/wear.ts` (`uFill`) | yes | yes | yes |
| Fire barrels: fewer, dimmer flame tongues that stay apart; every near fire burns (the first ones took all particles) | `src/render/fx.ts` | yes | yes | yes |
| Sandbags as filled sacks with dark joints, one shared model for props, camp and Charlottenburg | `src/render/sandbag.ts` | yes | yes | yes |

Also: `lineDist` (`src/data/map-geom.ts`) compares squared distances. It runs for every cell of the walk grid; `Math.hypot` made building the Köpenick level take about 2.9 s in the cloud container, now about 0.8 s. Lots, props, level and water of all six maps are byte-identical to before (scales 1 and 1.3).

## Rules

- Only things on `FX_LAYER` may move in the vertex shader. Solid foliage and crowns are in the outline pre-pass, which does not know the wind: moving them leaves ghost lines.
- A new particle needs no shape: size and gravity pick it (`shapeOf`).
- Under a leaf coat the solid crown core shrinks to 84 %. The mask for the hero's contour keeps the full size, else her contour gets gaps behind the leaves.
- Grass has no collider and casts no shadow, so its amount may differ per profile.

## Next

1. fps on real hardware: row 78 in `docs/tasks/pt-hardware-checks.md`.
2. Johannes' playtest (Playtest table): do the marks and flames keep a big fight readable?
