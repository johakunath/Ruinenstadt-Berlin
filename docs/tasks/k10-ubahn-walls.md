# K10 Low tunnel walls on the camera side [Claude · Opus high]

Tenth part of the graphics pass (Johannes, 2026-12-24). The 4.6 m tunnel walls south of the tracks hid a strip of floor about as wide, often with the hero, enemies and loot in it. End walls on that side were already low since 2026-12-02; now the side walls are too.

| Part | Where |
|---|---|
| Walls facing the camera are 1.4 m high with a light coping; their wall lamps sit on it | `facesCamera`, `wallHeight` in `src/render/map/tunnel.ts` |
| Strip lamps of the end station on the coping of the low side | `buildTunnelView` in `src/render/tunnel-view.ts` |
| No leaves or weeds on the rock outside the tubes, which is in view now | `buildScatter` in `src/render/map/greenery.ts` |

Side passages running north to south keep high walls. Collision and the walk grid are unchanged. Test: `src/render/map/tunnel.test.ts`.

Cost on `?map=tunnel&line=1`: 6 to 15 draw calls fewer on Qualität and 7 to 9 fewer on Leistung than before. Triangles: about 1 to 3 % fewer, in the end station 5 % more on Qualität. fps not measured (no GPU in the cloud).
