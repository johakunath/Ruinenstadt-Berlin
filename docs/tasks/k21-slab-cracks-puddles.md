# K21 Cracks in the slabs, puddles in the colour of the sky [Claude · Opus high]

Seen in a close look at Alexanderplatz (2026-12-24); both came from the ground of K4 and the water package.

| Part | Where |
|---|---|
| Cracked slabs: jagged lines in every direction, some with a branch. Before, the number that picked the slab also set the direction, so all cracks were the same short curved dash | `SLABS` in `src/render/map/wear.ts` |
| Puddles take a hint of the map's sky instead of one blue-grey for all maps, with a thinner bright edge. The hint stays small (30 %): a strongly violet pool in Mitte read as poison | `skyTint`, `uSkyTint` in `src/render/map/wear.ts`; set in `applySky` |

Cost: no draw calls, no triangles; a few more shader steps per slab pixel (not measured, no GPU in the cloud).
