# K12 Danger marks on the ground [Claude · Opus high]

Twelfth part of the graphics pass (Johannes, 2026-12-24). Area, timing and colours of every attack are unchanged; only the drawing is new.

| Danger | Drawing |
|---|---|
| Blows, stomps, shoves, clock sectors | teeth pointing inward from the border |
| Fire, bombs, tea glass | moving veins of fire |
| Acid, roots | slow swirls |
| Glass, prism ray, applause | crossing splinters |
| Rush lines | arrows that run ahead; the strip fills to its end |
| Burning ground, acid pools | flames; slime with a bright rim and bubbles |

- All fill with a bright front that reaches the border when the attack hits, and turn hot just before.
- The ground below a mark is darkened, so it reads on bright paving too.
- Code: `src/render/danger-marks.ts`, used by `src/render/threats.ts`. Test: `danger-marks.test.ts`.
- Cost: one draw call for all marks together. Measured with 8 circles and 4 fires: 33 extra calls before, 1 now, on Qualität and Leistung alike.
- Rings under bodies, searchlights, roar rings and the arcs of normal blows followed in K13 (`k13-blow-marks.md`).
