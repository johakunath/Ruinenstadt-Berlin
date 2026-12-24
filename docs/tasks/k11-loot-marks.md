# K11 Loot rings and beams [Claude · Opus high]

Eleventh part of the graphics pass (Johannes, 2026-12-24). Ring and beam stay the rarity signal (`wp4-equipment-visuals.md`, G2 A); before, all rings were the same circle in another colour and the beams plain flat strips.

| Drop | Ring | Beam |
|---|---|---|
| Material, food, common | thin circle | none |
| Magic | circle in quarters | none |
| Rare | two circles with ticks | 2.8 m |
| Legendary | clock with cog teeth and a sweeping hand of light | 6 m |
| Set piece | two linked broken circles that turn against each other | 2.8 m, 6 m when legendary |

- The rarity reads by shape too, not only by colour.
- Beams have a hot core, a soft halo and rising sparks. When a drop lands, ring and beam shoot up with a short flash (none for the thin circle).
- The ground below a ring is darkened a little, so it reads on bright paving.
- Code: `src/render/loot-marks.ts` (drawn in the shader, no textures), used by `src/render/loot.ts`. Test: `loot-marks.test.ts`.
- Cost: 2 draw calls for all drops together (3 before); same look on all three profiles.
