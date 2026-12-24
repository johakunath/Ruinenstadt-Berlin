# K3 Rooms in cut buildings, roofs, rubble, lamps and slabs [Claude · Opus high]

Third part of the graphics pass (Johannes, 2026-12-23: "keep improving the game assets and graphics"), after K2.

## Built

| Part | Where | Notes |
|---|---|---|
| Open rooms instead of a near-black lid where the camera cuts a building: brick wall section, plastered walls, floors, furniture | `src/render/cut-rooms.ts`, called by `ChunkBuilder.cut` | `home` (houses), `hall` (landmarks: stone flags, column stumps, rubble), `plain` (Schloss, Müggelturm, Bethanien: own ceiling right below the cut), round caps as a ring. Drawn only while cut |
| Flat roofs: strips of felt, patches, chimneys with clay pots, hatch, vents, TV aerial | `src/render/map/flat-roof.ts` | full detail up to `SEEN_FLOORS` (2) upper floors; the camera never looks onto taller ones |
| Späti roof garden: parapet, raised beds, solar panel, fan, rain barrel, deck chair | `spatiRoof` in `src/render/map/flat-roof.ts` | hides with the roof while the hero is inside |
| Rubble: mound, broken wall pieces with brick courses, concrete with rebar, beam, loose bricks | `src/render/rubble.ts` | shared by the prop, the ruins and the halls |
| Cast-iron lantern; dead lamps bent over, beheaded or leaning | `src/render/street-lamp.ts` | the kind comes from the position |
| Pavement slabs: own shade, cracks, sunken and missing slabs | `src/render/map/wear.ts` (`SLABS`) | in the ground shader, no draw calls |
| Thickets, hedges and saplings wear leaves; Checkpoint Charlie uses real sandbags | `src/render/props-edge.ts`, `src/render/vegetation.ts`, `src/render/mitte-kultur.ts` | plain on Leistung, like K2 |

## Rules

- A new cut landmark gets `hall`. If it has a ceiling or floor less than 1 m below the cut, use `plain`, else that ceiling pokes through.
- Caps must follow the real footprint (`lotBoxesLocal`), not the lot rectangle, else the facade stands inside a room.
- `tar` is very dark (texture and colour): a roof needs vertex colours of about 3 to 7 to read as grey felt.

## Cost

Counted in the cloud browser on Qualität, K2 → K3 (Ausgewogen is not comparable there: it draws the shadow map only every other frame):

| Spot | Draw calls | Triangles |
|---|---|---|
| Xhain -185,-78 | 253 → 264 | 527k → 561k |
| Alexanderplatz -42,-2 | 334 → 335 | 453k → 480k |

Leistung: 125 calls, 269k triangles at the Xhain spot. Leaf coats on hedges are off there; roofs, rubble and rooms are the same on every profile.

## Next

1. Johannes chooses the look of the cut: rooms (built), `?lid=flat` or `?lid=black`.
2. fps on real hardware: row 79 in `docs/tasks/pt-hardware-checks.md`.
