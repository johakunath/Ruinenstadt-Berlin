# K14 The hero's powers on the ground [Claude · Opus high]

Fourteenth part of the graphics pass (Johannes, 2026-12-24). Areas, timing and damage are unchanged. The hero's marks are gold or keep the power's own colour, and never have the teeth, veins or arrows of a danger.

| Effect | Drawing |
|---|---|
| Shock rings (earth, small, blade, guard, acid) | bright crest with ripples behind it |
| Fire fields (Brandstifter, Molotow) | moving flames in gold; an enemy's fire is orange-red |
| Sperrfeuer | gold sight that closes until the impact (was an orange circle like an enemy's) |
| Standarte | double line with rays that reach in |
| Gullydeckel | wall of light with the ribs of a manhole cover |
| Elite enemies | ring with a crown of points in the colour of their trait |

- Code: `src/render/abilities.ts`; ground marks go into the one draw call of `danger-marks.ts`, which `Fx` now shares between hero and enemies.
- More than 8 elites, 10 strikes or 12 shock rings at once now all show (the old pools ended there).
- Cost: measured with 6 strikes and 4 shock rings: 16 extra draw calls before, none now; 6 fewer already at the start of Köpenick (elite rings). Same on Qualität and Leistung.
