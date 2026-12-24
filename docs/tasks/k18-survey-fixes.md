# K18 Fixes from a walk through all maps [Claude · Opus high]

Eighteenth part of the graphics pass (Johannes, 2026-12-24). 48 pictures between the encounters of the six outdoor maps, not looked at before.

| Flaw | Fix |
|---|---|
| A lamp's glow on a slope ended in a hard arc: it was one flat card and the hill cut it off (older than the graphics pass) | On a slope the glow is made of the ground mesh's own triangles (`src/render/map/glow-ground.ts`, used by `ChunkBuilder.light`); flat ground keeps the card |
| White surf on small forest ponds, in sheets where the water runs past the map's own line | Surf only on waters over 400 m² (`openWater` in `src/render/map/wear.ts`), and only near the bank line |

- Cost at Müggelberge: 3 more draw calls and 3,500 more triangles, the same on Qualität and Leistung.
- Open, for Johannes: western Charlottenburg (measured round 8,153 and -28,100) is almost black away from the lamps. It was so before the graphics pass and is part of that zone's sky, so it was not changed; proposals: K19.
