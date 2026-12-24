# Architecture

Where code lives and the rules each folder keeps. Read only the section your task touches.

## Folders

| Folder or file | Rule |
|---|---|
| `src/sim` | Game state and rules at a fixed 60 Hz step. No Three.js, no DOM, no `Math.random` (use `sim.rng`). Every rule has a unit test. Ground plane is XZ in meters; facing θ means direction `(sin θ, cos θ)` |
| `src/shared` | Pure helpers used by sim and data: `math.ts` (ground-plane math, `Rng`). No imports. `src/sim/math.ts` re-exports it |
| `src/data` | Typed tuning and map data, single source for sim footprints and render meshes. One file per district map (`koepenick.ts`, `xhain.ts`, `alexanderplatz.ts`, `mitte.ts`, `charlottenburg.ts`, `wedding.ts`, `fernsehturm.ts`, `tunnel.ts`, `camp-map.ts`); `courtyard.ts` is the gate 1 yard (`?map=hof`); `combat.ts` attack timing per weapon; `powers.ts` powers and cast times; `enemies.ts` roster, elite modifiers, special and boss tuning |
| `src/bot` | Balance bot (M14): plays the sim through `SimInput`, no DOM. `node tools/balance.mjs` (`--campaign`: the whole game with tunnels, camp and a Schrott table); rerun after balance changes and compare with `docs/balance.md` |
| `src/render` | Three.js scene. Reads sim state, interpolates between steps, never writes to it. One-shot clips are posed from sim time so pose and hitbox match |
| `src/input` | Devices → move vector plus buffered actions. Polled every render frame, also during hitstop |
| `src/audio` | WebAudio synth, music, boss voices |
| `src/ui` | DOM overlay: menus, HUD widgets, trade, camp and talk screens |
| `src/game` | Orchestration of a page (2026-12-01): session (which map), persistence (the one owner of the loaded save), run stats, loot exit, sim events to the outside, HUD per frame, landmark reveal, `window.__game` debug hook. May import every folder above |
| `src/main.ts` | Bootstrap (renderer, map, assets), run flow and the frame loop; wires `src/game` |
| `src/boot.ts` | Entry: the light start screen; loads `main.ts` with `import()` only on play (U3) |
| `src/save.ts` | localStorage wrapper for the save (three slots); never throws. An unusable save keeps its text under `<slot key>.broken` (`loadSave`, `discardBrokenSave`). Format and parser: `src/sim/save-format.ts`; build and restore: `src/sim/save.ts` |
| `src/sync.ts`, `src/cloud.ts` | Optional cloud save without login (same Apps Script as 2D); `cloud.ts` holds the page's one cloud save for boot and main |
| `src/telemetry.ts` | One anonymous record per run, queued in localStorage, sent to the 2D sheet "Telemetrie" |
| `src/options.ts` | Start options from the URL and the options menu |
| `assets/` | Built GLBs. Every file has a row in `assets/LICENSES.md` |
| `tools/` | Asset builds and dev tools (see Tools) |

## Import directions

| Folder | May import |
|---|---|
| `src/shared` | nothing |
| `src/sim` | `shared`, `data` |
| `src/data` | `shared`; `sim` types. Runtime exceptions: `map-level.ts` (`Level`, `WalkGrid`, rest, reach), `map-geom.ts` (`onFerryPier`), `courtyard.ts` (`Level`), `fernsehturm.ts` (`sim/turm` constants) |
| `src/render`, `src/audio`, `src/bot` | `sim`, `data` |
| `src/input` | `data` |
| `src/ui` | `sim`, `data`, `input`, top-level `options`, `save`, `sync`, `cloud`. Exception: `settings.ts` imports `render/profile` |
| `src/game`, `src/main.ts` | everything |

Tests may cross these lines (`cut.test.ts` and `tram.test.ts` read render constants, `lines.test.ts` reads `ui/maps`, `items.test.ts` uses the bot).

## Where does X live

| System | Files |
|---|---|
| Combat and hits | `src/sim/combat.ts`: every hit on an enemy goes through `strike`, every hit on the hero through `hurtPlayer`; blessing rules live there. Timing and arcs: `src/data/combat.ts` |
| Powers and consumables | `src/sim/abilities.ts`; data `src/data/powers.ts` |
| Blessings | Choice: `src/sim/blessings.ts`; data `src/data/progression.ts` |
| Trade | `src/sim/trade.ts`: Späti and trader stock, Schrott prices, every trade action (buy, sell, Aufsatz, blessing buy, swap, Stärkung; M13b). Screen `src/ui/trade.ts` |
| Run content | `src/sim/runcontent.ts`: events between fights, hidden blessings, shrines, who can be talked to |
| Enemy AI | `src/sim/ai.ts` (think dispatcher), `ai-specials.ts` (wind-up, `begin`), `ai-release.ts` (release, `runSpecial`, punish window), `ai-boss.ts` (boss brains, `passive`), `zeitwart.ts` (final boss). Tests `ai-<district>.test.ts` |
| Threats | `src/sim/threats.ts`: marked zones (also root circles and hour sectors), shots, ground hazards, roar rings, the minute hand; they hurt through `threatHit` |
| Level and director | `src/sim/level.ts`: colliders in a spatial hash plus a walk grid (water); `src/sim/director.ts` runs waves on expedition maps |
| Fernsehturm (M17) | Decks, waves, layout `src/data/fernsehturm.ts` (`MapDef.decks`, `deckWalk` in the walk grid); lift, clock hands, revolving band `src/sim/turm.ts` (stepped in `stepSim`); set and moving parts `src/render/turm-world.ts` |
| Camp | Rules `src/sim/camp.ts`, map `src/data/camp-map.ts`, set `src/render/camp-world.ts`, screens `src/ui/camp.ts` |
| Save and cloud | `src/save.ts`, `src/sim/save-format.ts`, `src/sim/save.ts`, `src/sync.ts`, `src/cloud.ts`, `src/game/persistence.ts` |
| Map data | `src/data/map.ts` re-exports: `map-format.ts` (`MapDef`), `map-geom.ts` (queries, heights, water), `map-landmarks.ts` (landmark colliders), `map-lots.ts` (seeded lots), `map-props.ts` (seeded props, lights), `map-edge.ts` (closed map edge), `map-level.ts` (the only one that builds `Level`/`WalkGrid`) |
| Light and air per map | `src/render/sky.ts` (`Sky`, `skyFor`), `src/render/sky-blend.ts`, fog, lamp halos and shafts `src/render/air.ts` (`Sky.air`, one pass in `src/render/post.ts`) |
| Wet ground, cracks, water, mirror | `src/render/map/wear.ts` (shader patch on the ground materials), `src/render/mirror.ts` (screen-space mirror, Qualität) |
| Wind, grass, blowing leaves | `src/render/wind.ts` (uniforms and sway patch for plant cards), `src/render/map/grass.ts`, `src/render/drift.ts` |
| Combat particles, cracks and soot | `src/render/fx.ts` (`shapeOf`), `src/render/ground-marks.ts` |
| Drums, boards, road blocks, fences, benches, bollards, camp fires | `src/render/street-furniture.ts` |
| Cut-open rooms, flat roofs, rubble, street lamps | `src/render/cut-rooms.ts`, `src/render/map/flat-roof.ts`, `src/render/rubble.ts`, `src/render/street-lamp.ts` |
| Map rendering | `src/render/map-world.ts` (`ChunkBuilder`, `buildMapWorld`, 32 m chunks) + `src/render/map/*.ts` (ground, streets, buildings, ruins, trees, water, tunnel, edge, materials); district sets `src/render/<district>-world.ts` (Xhain parts in `src/render/xhain/*.ts`, Ku'damm and City West sights in `src/render/charlottenburg/*.ts`); Köpenick landmarks `landmarks.ts`; gate 1 yard `world.ts` |
| Enemy bodies | `src/render/enemies.ts` (`EnemyView`) + `src/render/enemy/*.ts`: `tables.ts` (looks per kind), `kit.ts` (materials, `assemble`), `fit.ts` (coats), `hats.ts`, `gear.ts` and `gear-<family>.ts`; the normal ghouls' clothes are cut from the body mesh: `tailor.ts` (the `Tailor`), `gear-mobs.ts` (outfits), `sculpt.ts` (bellies, throats); look at them with `tools/pose-check.mjs`; one file per body family (`rat`, `crow`, `dino`, `drone`, `mech`, `rug`, `alex-bodies`, `pose-zombie`). Alexanderplatz gear `enemies-alex.ts`; the Weltzeituhr is the landmark's own rig, `clock.ts` |
| Paint textures | `src/render/paint.ts` re-exports `src/render/paint/*.ts` (base helpers, walls, windows, props, urban, plants, map ground, market, landmarks, camp atlas); district paint in `alex-paint.ts`, `mitte-paint.ts`, `turm-paint.ts` |
| Hero outline and cutaway | `src/render/hero-outline.ts`, `src/render/layers.ts`, `src/data/cut.ts`, `src/render/cutaway.ts`, `BatchSet.cut` in `src/render/batch.ts`. Rules below |
| Game loop and events | `src/main.ts` (frame loop); the sim reports through `sim.events`, `src/game/events.ts` hands them to renderer, audio, telemetry and rumble |

## Outline and cutaway rules

- Buildings and large vehicles remain opaque; a depth-tested hero contour appears only behind their explicitly classified geometry (`src/render/hero-outline.ts`).
- Tree crowns and tall props (`isOccluderProp` in `src/render/layers.ts`) and tunnel walls trigger it too (Johannes 2026-11-18); small props, enemies and lamps never do.
- Do not add proximity fades or material-wide clipping.
- The one exception (V1 B, Johannes 2026-11-18): objects flagged in `src/data/cut.ts` (Hinterhof buildings on the camera side, landmarks with `Landmark.cut`) are cut off hard above a height while the hero is in their trigger zone.
- The cut is geometry, not shader: `BatchSet.cut` clips at build time and `src/render/cutaway.ts` blanks index ranges, so every pass agrees and it costs no draw call.

## Split files

A large file split by job keeps its original path as a re-export (`enemies.ts`, `map.ts`, `map-world.ts`, `paint.ts`, `sim/math.ts`), so imports stay as they are. New code goes into the specific file, not the re-export. Keep files under about 700 lines; split one that grows past that along its sections.

## Tools

| Group | Examples |
|---|---|
| Asset builds | `build-assets.mjs` (`npm run assets`), `build-hero.mjs`, `build-human.mjs`, `build-creatures.mjs`, `build-ai-gear.mjs`, `fetch-assets.sh` |
| Look and measure sheets | `clip-swing.mjs`, `clip-sheet.mjs`, `enemy-sheet.mjs`, `item-sheet.mjs`, `landmark-sheet.mjs`, `screenshot.mjs`, `sequence.mjs`, `passes.mjs` (draw calls, triangles) |
| Proofs | `proof-*.mjs` (before/after images of one change), `image-diff.mjs` |
| Balance | `balance.mjs` (`--campaign`) |

`npm run coverage` writes a v8 text summary and `coverage/index.html`.
