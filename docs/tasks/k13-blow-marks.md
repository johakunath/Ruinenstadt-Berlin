# K13 Blows, roar rings, searchlights, rings under bodies [Claude · Opus high]

Thirteenth part of the graphics pass (Johannes, 2026-12-24), the rest of what enemies draw on the ground. Areas, timing and colours are unchanged.

| Mark | Drawing |
|---|---|
| Normal blow | thin arc with a front that runs to its reach, three claw marks when it lands; quieter than the special attacks |
| Roar ring | bright crest with ripples behind it; a harmless one is only a broken line |
| Searchlight spot | turning sight that closes while the hero stands in it, red when it locks |
| Open enemy (punish window) | white ring with three arrows that point at the body |
| Bass, beat or howl building up | pink ring with spokes |
| Guarded Ringvater, real Spiegelpaar | double ring with beads |
| Hero held or rooted | teeth that close in; winding roots with thorns |

- Code: `src/render/danger-marks.ts` (shapes `arc`, `wave`, `spot`, `ring`), used by `src/render/threats.ts`; the class `Telegraphs` in `fx.ts` is gone. More than 14 blows at once now all show (the old pool ended there).
- Cost: one draw call with the marks of K12. Measured with 10 enemies striking at once: 40 extra calls before, 1 now, on Qualität and Leistung alike.
- Test: the quad of a blow covers its arc for every enemy (`danger-marks.test.ts`).

## Light effects drawn once

Three.js draws transparent double-sided materials in two passes (back, then front). For additive light and flat sheets one pass gives the same picture, so these materials now set `forceSinglePass: true` (`content.ts`, `barriers.ts`, `searchlights.ts`, `abilities.ts`, `threats.ts`, `tunnel-view.ts`, `turm-city.ts`, `charlottenburg-riddles.ts`, `world.ts`). Checked in an isolated scene pixel by pixel. Use it for every new additive double-sided material.

At the start of the map, all profiles: Köpenick 7 draw calls fewer, Alexanderplatz 8, Charlottenburg 9.
