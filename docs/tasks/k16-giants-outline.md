# K16 The hero behind giant bosses [Claude · Opus high]

Sixteenth part of the graphics pass (Johannes, 2026-12-24). Found in the K15 boss fights: behind the Weltzeituhr the hero was gone completely, because only buildings and props counted as cover.

- Rex, both Koloss bosses, Weltzeituhr and Großer Uhrwerkläufer now count as cover for the hero and hidden finds: gold contour as behind houses, plus a dark fill so it reads on a pale body.
- Code: `src/render/hero-outline.ts` (`GIANT` holds the box per body; a new huge body gets a row there), fed by `renderer.ts`.
- Not covered: other enemies behind a giant get no contour (all enemies share one depth picture), and danger marks under a giant stay hidden by it.
- Cost, only while the giant covers the hero, same on Qualität and Leistung: Weltzeituhr 26 more draw calls (it has that many parts), Rex 3; depth only, cut to the hero's rectangle. The enemy depth is skipped when no building is involved; at the measured spot on Alexanderplatz that saved nothing.
