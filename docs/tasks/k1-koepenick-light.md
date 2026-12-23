# K1 Köpenick light and air [Claude · Opus high]

Status: three variants built, Johannes picks one. Part of the graphics pass of 2026-12-23: light and air (this task), then streets with life, then wet ground and water, all on the first stretch S-Bahnhof to Forum before any other district.

## Pick

`docs/proof/k1-light/variants.jpg` (Qualität). In the game: `?map=koepenick&sky=a|b|c`; without `sky` the old night stays.

| Variant | Look |
|---|---|
| A Abendglut | Low western sun, long violet shadows, lamps just on (closest to the board) |
| B Blaue Stunde | Bright blue-violet sky light, amber lamps and windows against it |
| C Mondnebel | Darkest: silver moon from the side, fog banks, few warm islands |

## Built

- `KOEPENICK_SKIES` in `src/render/sky.ts`: colours, sun direction, grade; the grade tints are now part of `Look` (`cool`, `warm`).
- `src/render/air.ts`, switched on by `Sky.air`: one full-screen pass after the ink line. Drifting ground fog, a halo round every pooled lamp (closed-form in-scatter, cut off by depth), light shafts marched through the existing shadow map.
- `teleport` in the debug hook snaps the lamp pool, so screenshots need no fade-in.

| Profile | Cost |
|---|---|
| Qualität | One full-screen pass, 20 shadow map reads per pixel for the shafts |
| Ausgewogen | The same pass without shafts, 3 lamps |
| Leistung | None: it draws no pre-pass depth, so it gets the colours only |

## Next

1. Make the pick the default in `skyFor`, delete the other two and the `sky` switch for Köpenick, tune its zones (Müggelberge, Spreepark, Schloss).
2. fps on real hardware: row 76 in `docs/tasks/pt-hardware-checks.md`.
