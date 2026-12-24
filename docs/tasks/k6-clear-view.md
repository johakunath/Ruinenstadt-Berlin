# K6 Clear view behind landmarks, tram wreck, railway tracks [Claude · Opus high]

Sixth part of the graphics pass (Johannes, 2026-12-23), after K5.

| Part | Where |
|---|---|
| Large landmarks on Alexanderplatz, in Mitte, Charlottenburg, Wedding and Xhain open while the hero is behind them (V1 B engine, rooms of K3), cut at 2 m. Before, a wall or a black area filled the screen there | `cut: LOW` in the map data |
| Gates (Brandenburger Tor, Beamtentor) keep their passages when cut; the Alexanderplatz station opens together with the track deck over the street | `openCaps` in `src/render/landmarks.ts`, `buildArches` in `src/render/alex-world.ts` |
| The Hochzeitspalast hall opens from the yard only (`outside`), its walls stay up during the boss fight inside | `src/data/cut.ts`, `src/data/wedding.ts` |
| Facade lights of a cut landmark go with its top. Before, a flagged building lost all light above the cut height even while whole (Marmorhaus) | `lightLandmarks` in `src/render/charlottenburg-lights.ts` |
| Tram on the Dammbrücke as a wreck: broken windscreen, seats, doors, bellows, pantograph, ivy, a lantern inside | `src/render/tram-wreck.ts` |
| S-Bahn tracks with ballast, sleepers, conductor rail and weeds; the Köpenick embankment has brick piers and a coping | `src/render/rail-track.ts` |
| Rips instead of star shapes in the market canopies; no pigeons inside the walk-in pub | `src/render/paint/market.ts`, `src/render/critter-sites.ts` |
| All lamp glows of a map section share one draw call, whatever their colours | `glowCards` in `src/render/map-world.ts` |

Still closed on purpose: `src/render/landmark-cut.test.ts` names them (icons, open structures, places nobody gets behind).

## Cost

- Rooms of cut buildings lie behind the draw range (`capFrom`, `src/render/batch.ts`) and cost nothing until a part is cut. The cuts then add 1 or 2 draw calls and about 2 % triangles on Qualität (Mitte -34,-148 and Ku'damm 26,179, against `?cut=off`).
- Tracks: 11 more draw calls near the Köpenick embankment on Qualität (376 to 387), 5 on Leistung.
- fps was not measured (no GPU in the cloud).

Next: row 82 in `docs/tasks/pt-hardware-checks.md`.

Open for Johannes: ordinary houses hide streets too. Köpenick already opens them (`cutStreets`, P42); the other maps do not.
