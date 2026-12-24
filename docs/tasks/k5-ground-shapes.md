# K5 Shapes on the ground: grass patches, Allee track, park paths [Claude · Opus high]

Fifth part of the graphics pass (Johannes, 2026-12-23), after K4.

| Part | Where |
|---|---|
| Overgrown and muddy patches have irregular shapes. Before, their mask had a diagonal wave in it and painted parallel streaks across every square | `patches` in `src/render/map/patch-noise.ts`, used by `groundSplat` |
| Grass tufts on the track in the middle of the Allee streets (Ku'damm, Tauentzien, Bismarckstraße, Schloßstraße), off the rails, open at junctions | `trackGrass` in `src/render/map/grass.ts` |
| Park paths with a trodden, uneven edge | `pathEdge` in `src/render/map/streets.ts` |

Rule: do not use `wobble` (`src/data/map-geom.ts`) as a mask for visible patches; it stays for river banks, because colliders depend on it. The area covered by grass is about the same as before, and walking, water and spawns do not change (render only).

Cost: no extra draw calls; on the Ku'damm (26,179) on Qualität 654k → 662k triangles. That spot has 494 draw calls with or without K5, the highest measured in this pass, so check it first on hardware. Leistung has no tufts, as in K2.

Next: fps on real hardware on the Ku'damm, row 81 in `docs/tasks/pt-hardware-checks.md`.
