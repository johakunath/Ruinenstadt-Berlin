# Migration: Ruinenstadt (2D) → Ruinenstadt Berlin (3D)

This repo is the game; only it is developed (Johannes, 2026-11-15). The 2D repo `johakunath/Ruinenstadt` is a read-only reference for data, rules and feel.

## Queue — read this first

Open work only. Read `CLAUDE.md`, then the linked task and only its source and target files. Built features waiting for Johannes' playtest are listed once in `docs/tasks/pt-hardware-checks.md` › Playtest; finished task details stay in `docs/tasks/`, current features in `docs/status.md`. Owner tags are recommendations.

| Task | Owner | Status / start file |
|---|---|---|
| K1 Light per map, wet ground and streets with life, all maps (Johannes, 2026-12-23) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k1-koepenick-light.md` |
| K2 Moving world, leafy trees and combat effects, all maps (Johannes, 2026-12-23) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k2-motion-effects.md` |
| K3 Rooms in cut buildings, roofs, rubble, lamps and slabs, all maps (Johannes, 2026-12-23) | Claude · Opus high | built, waits for his choice of the cut look and an fps check: `docs/tasks/k3-ruins-roofs.md` |
| K4 Street furniture and collapsed houses, all maps (Johannes, 2026-12-23) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k4-street-furniture.md` |
| K5 Shapes on the ground: grass patches, Allee track, park paths (Johannes, 2026-12-23) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k5-ground-shapes.md` |
| K6 Clear view behind landmarks, tram wreck, railway tracks (Johannes, 2026-12-23) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k6-clear-view.md` |
| K7 Clear view behind houses and viaducts, halls one walks into (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k7-clear-streets.md` |
| K8 Alexanderplatz light, two proposals (2026-12-24) | Claude · Opus high | waits for Johannes' pick: `docs/tasks/k8-alex-light.md` |
| K9 U-Bahn floor: ballast, tiled platforms (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest and fps check: `docs/tasks/k9-ubahn-floor.md` |
| K10 low tunnel walls on the camera side (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k10-ubahn-walls.md` |
| K11 loot rings and beams, one drawing per rarity (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k11-loot-marks.md` |
| K12 danger marks on the ground in one draw call (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k12-danger-marks.md` |
| K13 blows, roar rings, searchlights and rings under bodies in the same draw call (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k13-blow-marks.md` |
| K14 the hero's powers on the ground, elite rings (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k14-hero-marks.md` |
| K15 what enemies shoot: embers, acid, lasers, gears, glass (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k15-enemy-shots.md` |
| K16 the hero's contour behind giant bosses (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k16-giants-outline.md` |
| K17 danger marks shine through giant bosses (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k17-danger-through-giants.md` |
| K18 fixes from a walk through all maps: lamp glow on slopes, still ponds (Johannes, 2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k18-survey-fixes.md` |
| K19 Charlottenburg, Premierennacht: two brighter light proposals (2026-12-24) | Claude · Opus high | Johannes picks A, B or C: `docs/tasks/k19-premiere-light.md` |
| K20 The U1 in Xhain opens over the hero (2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k20-u1-open.md` |
| K21 Cracks in the slabs, puddles in the colour of the sky (2026-12-24) | Claude · Opus high | built, waits for playtest: `docs/tasks/k21-slab-cracks-puddles.md` |
| LA Local AI asset trials (Johannes, 2026-11-22: "start the local asset test"): LA1 T9a Charlottenburg stucco with FLUX.2 klein, then LA2 one Pixal3D prop, then LA3 hero clothing. Runs on the PC only (ComfyUI) | Claude · Opus medium (LA1), Opus high (LA2, LA3) · PC | LA1 built 2026-11-22, round 2 (icons K4/K5, roofs T9e, iron T9i) and LA2 (Schlossgarten urn) built 2026-11-22 (Johannes looks at them, Playtest rows); LA3 built 2026-11-22 (Regenponcho, Quaternius Ranger boots); open: Johannes' hand clean-up on a second prop and the playtest rows: `docs/local-ai-assets.md` › Trials |
| P1b Proxy passes: one draw call per chunk in the pre-pass and the shadow pass (draw calls about −50 %) | Claude · Opus high (spec: Fable high) | open, after Johannes' heat measurements (checks 1 to 3): `docs/tasks/p1b-proxy-passes.md` |
| M14 balance calibration to Johannes (B9, B10) | Claude · Fable high | after the playtest: `docs/tasks/m14-balance-bot.md`, `docs/balance.md` |
| Painted textures, local (W1 FLUX.2 klein, Codex paused): T6, T9a to T9e, T9i, T9j, T11, T12, T14 built (PR #96, #97); round 3 merged (PR #98, 2026-11-24): T8 decayed skin, T9 tweed, knit and straw, P3 Trabi, P44 bus. round 4 (2026-11-25): T9g posters, T13 Wedding signs, T9f/T9h Charlottenburg atlas regions (FLUX paints, code letters); T11 ribs and a kit glass map dropped. KA (`docs/tasks/kit-texture-atlas.md`, designed by Fable high, 0 draw calls): A1 and B1 mechanisms merged (PR #105, #106); A2 T10 filo and brass in the shared kit atlas, B2 T9 denim, chainmail and patchwork as the coat detail (2026-11-25). A3 T8 ear skin built, mirror and tea glass dropped. T9 decals built in code (back print, crest). P3 Wartburg and BVG bus built (Pixal3D, 2026-11-25). Open: Johannes' verdicts in `docs/tasks/pt-hardware-checks.md`; the last former Codex asset jobs are backlog LA4 | Claude · Opus high · PC | done (verdicts open); art rules in `docs/local-ai-assets.md` › W1, `docs/asset-pipeline.md` › Texture queue |
| Texture performance and rail follow-up: T1b and P47 | Claude and Johannes | built 2026-11-26 (`docs/tasks/t1b-ground-polish.md`); Johannes: rails old or new, 512 or 1024 ground on Qualität; hardware rows in `docs/tasks/pt-hardware-checks.md` |
| WP4 Hero, weapons and loot visuals: equipment on the hero (P32), pickups per kind (P10), legendary and set looks (P31), 2D #2 close-out, daggers (2D #38). Step 1 (weapon model per base, weapon types, rendered icons) is built | Claude · Opus high (spec: Fable high, done) | open: step 2 (clothing) built 2026-11-19, tunnel set waits for Johannes' pick; step 3 next; `docs/tasks/wp4-equipment-visuals.md` (gates G2 to G4 need Johannes before steps 3, 5, 6b); 2026-11-26/27: step 3 (20 pickup models, G2 A), step 5 (legendary looks, G3 B), step 5b head lamp, W9 AI hats and W10 AI outfits built on `finish-visuals`; step 6 dropped (no daggers) |
| H3/H4 boss bodies: every humanoid boss has an own Pixal3D body (PRs #99 to #101, 2026-11-24/25, `docs/local-ai-assets.md` › W8). Open: Johannes' playtest row; the Rattenmutter (zombie rig, rat head) and the Turmwächter (mech) keep their bodies; the Scherbentänzerin, the only humanoid normal enemy, got one too (LA4d, 2026-11-26); the ghouls stay on the zombie body | Claude · Opus high · PC | open: `docs/tasks/h3-humanoid-bosses.md` steps 6 to 8, playtest row in `docs/tasks/pt-hardware-checks.md` |
| M16 Charlottenburg step 8 rest: tier calibration with the bot once B2 is decided (C4; tier 32 … 54 and U2 west 41 … 46 are provisional; also Wedding 40 … 62 and the U9 49 … 54, M18 W4) | Claude · Opus medium | after B2: `docs/tasks/m16-charlottenburg.md` › Handover step 8 |
| B2 Economy, enemy roles, tunnel pacing (playtest 2026-11-18): steps 1 to 3 built 2026-11-23 (bot economy, calibration, harder bosses and tunnel roles); step 4 heat is P1b | Johannes (playtest), then P1b | waits for the playtest rows in `docs/tasks/pt-hardware-checks.md`: `docs/tasks/b2-economy-pacing.md` |
| M17 Fernsehturm finale, layout A „Aufstieg“ (Johannes, 2026-11-21; started 2026-11-23 beside Wedding step 3): steps 1 to 3 merged (engine, look, Der Zeitwart, echoes, ending choice, Telespargel), step 4 flow built (PR): the tower opens at the Alex once all six districts are freed. Step 5 textures built locally 2026-11-24/25 (`docs/asset-pipeline.md` T11, T12). Open: step 6 playtest (Johannes, `docs/tasks/pt-hardware-checks.md` rows 57 to 60 and the Playtest row) | Claude · Opus high (plan: Fable high, done); Johannes step 6 | open for Johannes: `docs/tasks/m17-fernsehturm.md`, spec `docs/maps/fernsehturm.md` |

Finish a task: task file status and a handover of at most 8 lines, update this queue (delete the row when done; add a Playtest row in `docs/tasks/pt-hardware-checks.md` when Johannes must try it), update `docs/status.md` only for player-visible changes. Draft PR, one review, fixes, then ready and CI.

## Parity with 2D (milestone P1)

Reached 2026-11-18 for Köpenick: map, loot, inventory, save, weapons, powers, blessings, enemies, bosses, run content, side branches, camp, Späti trader, menus, endless mode, tunnels and sound are built; their playtests are in `docs/tasks/pt-hardware-checks.md` › Playtest. Still open from P1: own models for the humanoid bosses and the ghoul (H2), boss voices (S3, tool Q9); the trade screen of its own and the trade rules (M13b) are built 2026-11-26, trader balance goes to the next balance pass (B10). Not in P1: XP levels, threat levels (Bedrohung), daily fight.

## How each area moves

| Area | Way |
|---|---|
| Vision, story, style, district directions, workflow | Copied/adapted (done) |
| Item, crafting, progression data | Ported exactly, typed, tested |
| Item and stat rules | Ported into `src/sim`, seeded |
| Weapons, powers, bosses | Redesigned: 2D names, roles and ratios; new moves, arcs, timing |
| Enemies | Roles, resistances, ratios ported; behavior rebuilt |
| Maps, tunnels, camp place | Rebuilt from scratch |
| Menus | Rebuilt as DOM UI after a mockup |
| Menu art (icons, portraits) | Painted icons, Kodex and camp portraits, illustrated intro; compare against evolved 3D bodies (Q5) |
| In-world sprites | Not copied |
| Save | New versioned format, no 2D import |
| Audio | [Original adaptive score and effects](tasks/adaptive-score.md) built on the S1/S3 mix |
| Balance bot | Rebuilt on the 3D sim (M14), 2D skill model |
| Run and performance telemetry | Done early (2026-11-16): `src/telemetry.ts` sends one anonymous row per run to the 2D sheet "Telemetrie" (same Apps Script). Off in Optionen ("Spieldaten senden"); never from localhost or automated browsers |

## Decided (Johannes, 2026-11-15)

| # | Question | Decision |
|---|---|---|
| D | 3D or 2D | 3D only; 2D is reference |
| Q1 | Run structure | Walk a zone, fight at fixed encounters |
| Q2 | XP levels | None; progression from items, blessings, camp. Confirmed for P1 |
| Q3 | Weapon order | Klinge, Hammer, Speer, Werfer |
| Q4 | 2D saves | Not imported |
| Q7 | Map size | Concept first, size set by the Tab S9 |
| Q8 | Districts | Köpenick, Xhain, Alexanderplatz, Mitte/Potsdamer Platz, Charlottenburg, Wedding, Fernsehturm finale. Each redrawn. Wedding is a district again (Johannes, 2026-11-21; M18, `docs/maps/wedding.md`): after Charlottenburg, index 5, U9 from Zoologischer Garten, small scope. Not migrated: Tempelhof, Spandau, Marzahn |
| Q8a | Fernsehturm finale | Johannes, 2026-11-21: layout A „Aufstieg“, five decks inside the tower with the lift between, ring arenas, existing enemies of all eras, echo bosses, the ending choice as a card and a flag; opens when all other districts are freed. Not on the ground at the tower: the Alexanderplatz map already plays there. Johannes approved the humanoid robot look for Der Zeitwart. `docs/maps/fernsehturm.md` |
| Q8b | Order | Johannes, 2026-11-21: Charlottenburg, Wedding, then the Fernsehturm finale. The finale starts after Wedding is complete and merged |
| Q10 | Parity scope | P1 above: with endless mode and one tunnel; without threat levels and daily fight |
| Q11 | Camp | Menu first; walkable 3D camp later. Walkable camp built in M20 (2026-11-18): opens with the S3 at Warschauer Straße, stations unlock as build sites |

## Open

| # | Question | Default |
|---|---|---|
| Q5 | Menu art: keep ChatGPT icons and portraits or render 3D items? | Item icons: decided 2026-11-19, rendered from the 3D models (`docs/tasks/wp4-equipment-visuals.md` › D10). Portraits: keep as placeholders |
| Q6 | Online save and telemetry (2D `js/sync.js`) | Decided 2026-11-16: reuse the 2D Google Sheet + Apps Script, no login, anonymous 8 character code, browser save stays primary. Built in M6 (`src/sync.ts`); needs a playtest against the live script. No new database |
| Q9 | Tool for enemy and boss voices | Synthesis and CC0 in S2; tool in S3 |
