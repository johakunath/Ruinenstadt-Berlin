# K4 Street furniture and collapsed houses [Claude · Opus high]

Fourth part of the graphics pass (Johannes, 2026-12-23: "keep improving the game assets and graphics"), after K3.

## Built

| Part | Where |
|---|---|
| Oil drums with dents, ribs, glowing air holes and charred wood | `buildDrum` in `src/render/street-furniture.ts` |
| Construction boards, beacons and road blocks with slanted red and white stripes; concrete barriers with a real profile (they had the cobblestone texture) | `buildWorkBoard`, `buildBeacon`, `buildRoadBlock` |
| Fence panels as bent tube frames with mesh, some with a torn tarp | `buildFencePanel` |
| Park benches with cast sides and single slats, one often broken; cast-iron bollards | `buildBench`, `buildBollard` |
| Camp fires with uneven stones and stacked logs, a third with a kettle on a tripod | `buildCampfire` |
| Collapsed houses at the map edge: the rubble slope is visible, with loose bricks and big pieces of the front | `rubbleWall` in `src/render/props-edge.ts`, `wallPiece` in `src/render/rubble.ts` |

**Bug fixed:** the slope of `rubbleWall` was wound the wrong way round, so it was never drawn and its bricks floated in front of the wall (323 places on six maps). `props-edge.test.ts` guards it.

Dev option: `?propsat=x,z` puts the `?props=` showcase at that spot.

## Rules

- Colliders, lights and flame positions are unchanged; `street-furniture.test.ts` holds size and triangle budget per prop.
- `stripedBoard` paints any red and white board; no texture needed.

## Cost

Counted in the cloud browser on Qualität, K3 → K4. The new parts use the enamel and concrete materials, which some map chunks did not draw before:

| Spot | Draw calls | Triangles |
|---|---|---|
| Xhain -185,-78 | 264 → 276 | 561k → 578k |
| Alexanderplatz -42,-2 | 335 → 344 | 480k → 499k |

Geometry is the same on every profile. If draw calls are too many on Ausgewogen or Leistung, put the concrete parts back into `stucco` first.

**Saved again:** parts that lie flat on the ground or a wall, or glow (litter, panes, doors, shop windows, embers, lamp glass, asphalt patches), no longer draw into the shadow map (`flatMaterials` in `src/render/map-world.ts`). Xhain -185,-78 on Qualität, one shadow frame with `tools/passes.mjs`: shadow pass 114 → 93 calls, whole frame 282 → 261. Screenshots at three spots look the same before and after. A new flat or glowing material belongs in that list. The large saving stays P1b (`docs/tasks/p1b-proxy-passes.md`), which waits for the heat measurements.

## Next

fps on real hardware: row 80 in `docs/tasks/pt-hardware-checks.md`.
