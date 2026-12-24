# K20 The U1 in Xhain opens over the hero [Claude · Opus high]

K7 left the U1 viaduct closed away from its stations. On the Skalitzer Straße one walks and fights under its deck, so the hero was only an outline there (2026-12-24).

| Part | Where |
|---|---|
| Deck, girders, cross beams, rails and railings open in pieces of about 24 m, 14 m ahead along the line (the whole screen); the green pillars stay up | `RAIL.hochbahn`, `railPieces` in `src/data/cut.ts`; `src/render/xhain/hochbahn.ts` |
| Stations open together with their deck and as early as the pieces beside them | `cutPlan`, `railCut` in `src/render/map-world.ts` |
| Fix: the three stations lay crosswise to the line in the map data (wrong angle convention), and so did their zones. The model was right, since it follows the rails | `alongRail` in `src/data/xhain.ts`; lots unchanged (same 386) |

Cost: none measured. Draw calls and triangles are the same as before at three spots on Qualität and Leistung. fps not measured (no GPU in the cloud).

Next: row 83 in `docs/tasks/pt-hardware-checks.md` (walk the Skalitzer Straße, `?map=xhain`).
