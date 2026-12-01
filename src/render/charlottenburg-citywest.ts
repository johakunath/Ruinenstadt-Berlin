// M16 Charlottenburg step 4: City West: Bahnhof Zoo, the Zoo, the church square, the Tauentzien.
// Built from pre-1930 photos (`docs/maps/landmarks.md`, `docs/tasks/m16-charlottenburg.md`). This file owns these kinds:
//   zoobahnhof loewentor elefantentor aquarium musikpavillon antilopenhaus
//   ufapalast capitol gedaechtniskirche romanischescafe kadewe wittenbergplatz
//
// Contract: `buildCitywest` returns true when it drew the landmark, false otherwise; `buildCharlottenburgLandmark`
// asks this file, then the other two, then falls back to the step 2 massing in `charlottenburg-world.ts`.
// Colliders stay in `src/data`; this only draws, inside each footprint and `OPEN_PARTS`. Check a kind with
// `tools/landmark-sheet.mjs`.
//
// Photo cues (* = below 5 m, what the game camera sees): see the header of each builder.
//
// Cost: one new material, the sign atlas (`paintSigns`: 1024 × 1280 colour plus emissive map, about 14 MB of GPU
// memory with mipmaps, made once per map), for the period lettering, the bulb letters of the cinemas, film
// billboards, shop fascias, the Aquarium reliefs and the Ufa emblems, and since 2026-11-19 the eight peeling period posters
// (`paintPosters`, two more rows: 1024 × 1536, about 17 MB); it adds one draw call in each chunk that
// shows a sign (the sights sit in about eight chunks), glows by its emissive map, no light. Everything else merges into the shared batches (stucco, brick, slate, enamel, iron, glass, concrete, dark wood, linen,
// lamp glass, window atlas). No lights. Triangles (measured on the landmark sheet, wear included): Bahnhof Zoo
// 4.9k, Löwentor 1.4k, Elefantentor 2.1k, Aquarium 0.5k, Musikpavillon 1.5k, Antilopenhaus 3.8k, Ufa-Palast 1.2k,
// Capitol 1.9k, Gedächtniskirche 5.3k, Romanisches Café 2.6k, KaDeWe 9.2k, Wittenbergplatz 1.0k (before the worn-surface pass of
// 2026-11-19; totals after it in `docs/tasks/m16-charlottenburg.md`). From `charlottenburg-world.ts` (it imports this file) only
// types and functions called while building (`paintPosters`, `wallFace`, `wornFace`, `wornSpot`), never at load.
import type { LandmarkKind } from '../data/map';
import { frameOf } from './landmarks';
import type { Ctx, Grime } from './charlottenburg-world';
import { signMat } from './charlottenburg/citywest-atlas';
import { gedaechtniskirche, romanischescafe } from './charlottenburg/citywest-church';
import { capitol, ufapalast } from './charlottenburg/citywest-cinemas';
import type { K } from './charlottenburg/citywest-helpers';
import { kadewe, wittenbergplatz } from './charlottenburg/citywest-tauentzien';
import { antilopenhaus, aquarium, musikpavillon } from './charlottenburg/citywest-zoo';
import { elefantentor, loewentor, zoobahnhof } from './charlottenburg/citywest-zoo-gates';
export { paintSigns } from './charlottenburg/citywest-atlas';

/** The kinds this file owns (one builder each once step 4 is done). */
export const CITYWEST_KINDS: ReadonlySet<LandmarkKind> = new Set<LandmarkKind>(['zoobahnhof', 'loewentor', 'elefantentor', 'aquarium', 'musikpavillon', 'antilopenhaus', 'ufapalast', 'capitol', 'gedaechtniskirche', 'romanischescafe', 'kadewe', 'wittenbergplatz']);

/**
 * Worn surfaces per sight (Johannes 2026-11-19: too even, too clean): the recipe of the shared pass in
 * `charlottenburg-world.ts` (`weather`), tuned per sight. Stone sights get damp, moss and soot but no fallen
 * plaster; rendered ones lose plaster to the brick; the burnt KaDeWe is the sootiest.
 */
export const GRIME: Partial<Record<LandmarkKind, Grime>> = {
  zoobahnhof: { tris: 120, drift: 0.24, bay: 2.6, damp: 0.8, soot: 0.9, stains: 3.2, streaks: 2 },
  loewentor: { tris: 130, drift: 0.18, bay: 1.2, damp: 1.1, moss: 1.0, soot: 0.6, stains: 4.8, streaks: 2 },
  elefantentor: { tris: 60, drift: 0.18, bay: 1.4, damp: 1.0, moss: 0.8, soot: 0.5, stains: 3.2 },
  aquarium: { tris: 34, drift: 0.3, bay: 2.4, damp: 1.0, moss: 0.7, soot: 0.6, stains: 2.4, streaks: 1, spall: 0.8 },
  musikpavillon: { tris: 40, drift: 0.18, damp: 0.8, moss: 0.6, soot: 0.4, stains: 3.2 },
  antilopenhaus: { tris: 330, drift: 0.24, bay: 2.0, damp: 0.9, moss: 0.6, soot: 0.8, sootBays: 0.3, stains: 2.4, streaks: 1, spall: 0.6 },
  ufapalast: { tris: 130, drift: 0.27, bay: 2.6, damp: 0.8, soot: 1.0, sootBays: 0.4, stains: 2.4, streaks: 3, patch: 0.4, ghosts: 0.8 },
  capitol: { tris: 200, drift: 0.33, bay: 2.4, damp: 0.7, soot: 0.5, stains: 2.4, streaks: 2, spall: 0.9, patch: 1.0, ghosts: 1.2 },
  gedaechtniskirche: { tris: 360, drift: 0.18, bay: 2.2, damp: 1.1, moss: 0.8, soot: 1.1, sootBays: 0.3, stains: 2.9, streaks: 2.5 },
  romanischescafe: { tris: 260, drift: 0.22, bay: 2.2, damp: 1.0, moss: 0.5, soot: 0.9, sootBays: 0.45, stains: 2.9, streaks: 2, ghosts: 0.5 },
  kadewe: { tris: 850, drift: 0.3, bay: 3.0, damp: 0.9, moss: 0.3, soot: 1.2, sootBays: 0.6, stains: 2.6, streaks: 3, spall: 0.7, patch: 0.3 },
  wittenbergplatz: { tris: 110, drift: 0.3, bay: 2.4, damp: 0.8, soot: 0.5, stains: 1.9, streaks: 1.5, spall: 0.8, patch: 0.7, ghosts: 1.4 },
};

// ---------------------------------------------------------------- entry

/** Draws `c.l` if it is one of this file's kinds; false otherwise. */
export function buildCitywest(c: Ctx): boolean {
  if (!CITYWEST_KINDS.has(c.l.kind)) return false;
  const k: K = { ...c, F: frameOf(c.l), S: signMat(c.M) };
  const fn: Partial<Record<LandmarkKind, (k: K) => void>> = {
    zoobahnhof, loewentor, elefantentor, aquarium, musikpavillon, antilopenhaus, ufapalast, capitol, gedaechtniskirche, romanischescafe, kadewe, wittenbergplatz,
  };
  const f = fn[c.l.kind];
  if (!f) return false;
  f(k);
  return true;
}
