# K7 Clear view behind houses and viaducts [Claude · Opus high]

Seventh part of the graphics pass (Johannes, 2026-12-24), after K6. Until now only Köpenick opened ordinary houses that hide a street or a fight (P42).

| Part | Where |
|---|---|
| Street fronts open on Xhain, Alexanderplatz, Mitte, Charlottenburg and Wedding as well: 95 more buildings | `cutStreets: true` in the map data |
| Brick S-Bahn viaducts open in pieces of about 24 m at 2 m height, with the street decks; the open arches show brick vaults with crates | `railPieces`, `cutPlan` in `src/data/cut.ts`, `RailCut` in `src/render/alex-world.ts`, room kind `vault` in `src/render/cut-rooms.ts` |
| Station Marx-Engels-Platz opens with its deck | `src/data/alexanderplatz.ts` |
| Halls one walks into (Sony Center, KaDeWe, Hochzeitspalast) open around the hero outside and in their passages, and keep their walls while she is in the hall | `Landmark.cut.room` |

Not opened: the U1 viaduct in Xhain away from its stations (done in K20), the girder bridge over the Panke, Bahnhof Zoo.

## Cost

- Nothing open: within 2 draw calls and about 2 % triangles of `?cut=off` on Qualität (Alexanderplatz -60,-90, Xhain -103,-30).
- A large hall while it is open: up to about 15,000 triangles per pass (Reichstag; 29,000 before the rubble was thinned out).
- fps was not measured (no GPU in the cloud).

Next: row 83 in `docs/tasks/pt-hardware-checks.md`.
