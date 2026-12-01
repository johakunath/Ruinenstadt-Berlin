// M16 Charlottenburg step 4: Ku'damm, Kantstraße and Bismarckstraße: cinemas, cafés, theatres, the opera, the Hochschule and the Tor.
// Built from pre-1930 photos (`docs/maps/landmarks.md`, `docs/tasks/m16-charlottenburg.md`). This file owns these kinds:
//   gloriapalast marmorhaus cafewestens revuepalast theaterwestens variete
//   opernhaus schillertheater hochschule chtor chrathaus
//
// Contract: `buildKudamm` returns true when it drew the landmark, false otherwise; `buildCharlottenburgLandmark`
// asks this file, then the other two, then falls back to the step 2 massing in `charlottenburg-world.ts`.
// Helpers (box `blk`, `cyl`, `dome`, `roof`, `windows`, `house`, `figure`, `columns`, `bars`, `openHall`, the
// frame `lm`, the geometry cache `cached`, the 1920 tints `C`, the context `Ctx`) come from there; do not edit
// that file. Colliders stay in `src/data`; this only draws. Check a kind with `tools/landmark-sheet.mjs`.
//
// Every sight is worn (guideline 2026-11-18, no graffiti in 1920): soot and cracks come from `landmark-wear.ts` on the
// stucco boxes; here: boarded and broken windows, missing pieces, rubble and shards at the foot.
// Cues per kind (* = below 5 m, what the game camera sees) are listed at each builder.
//
// Cost: one new material, the Ku'damm sign atlas (`atlas`, 1024 × 1280 since 2026-11-19, map + emissive map: lettering, white
// and pink marquee bulbs, the lit foyer and Varieté hall, posters, velvet, fan glass and marble, the strip of eight peeling
// period posters from `paintPosters` at the foot), cached per map materials; one draw call
// per chunk where it is in view. No lights: bulbs and lit foyers are emissive atlas cells. Everything else is merged
// into the shared batches (stucco, slate, enamel, iron, glass, dark, darkWood, lampGlass, clock, ivy cards).
import type { LandmarkKind } from '../data/map';
import type { Ctx, Grime } from './charlottenburg-world';
import { chrathaus, chtor, schillertheater } from './charlottenburg/kudamm-bismarck';
import { cafewestens, gloriapalast, marmorhaus, theaterwestens } from './charlottenburg/kudamm-boulevard';
import { hochschule, opernhaus } from './charlottenburg/kudamm-hochschule-oper';
import { revuepalast, variete } from './charlottenburg/kudamm-revue';
export { paintAtlas } from './charlottenburg/kudamm-atlas';

/** The kinds this file owns (one builder each once step 4 is done). */
export const KUDAMM_KINDS: ReadonlySet<LandmarkKind> = new Set<LandmarkKind>(['gloriapalast', 'marmorhaus', 'cafewestens', 'revuepalast', 'theaterwestens', 'variete', 'opernhaus', 'schillertheater', 'hochschule', 'chtor', 'chrathaus']);

/**
 * Worn surfaces per sight (Johannes 2026-11-19: too even, too clean): the recipe of the shared pass in
 * `charlottenburg-world.ts` (`weather`). The cinemas and theatres keep their fronts readable (soot high up,
 * grime low); the Café des Westens and the Schiller-Theater are the shabbiest render; stone gets moss.
 */
export const GRIME: Partial<Record<LandmarkKind, Grime>> = {
  gloriapalast: { tris: 260, drift: 0.21, bay: 2.4, damp: 0.9, moss: 0.6, soot: 0.8, sootBays: 0.25, stains: 2.9, streaks: 2, ghosts: 0.5 },
  marmorhaus: { tris: 100, drift: 0.24, bay: 2.2, damp: 0.7, soot: 0.6, stains: 2.4, streaks: 3, spall: 0.6 },
  cafewestens: { tris: 240, drift: 0.39, bay: 2.4, damp: 0.9, soot: 0.8, sootBays: 0.45, stains: 2.9, streaks: 1.5, spall: 1.1, patch: 1.0, ghosts: 0.8 },
  revuepalast: { tris: 210, drift: 0.27, bay: 2.6, damp: 0.7, soot: 0.6, stains: 2.2, streaks: 1.5, spall: 0.6, ghosts: 0.4 },
  theaterwestens: { tris: 340, drift: 0.24, bay: 2.2, damp: 0.8, moss: 0.4, soot: 0.9, sootBays: 0.35, stains: 2.6, streaks: 2.5, spall: 0.5, patch: 0.5 },
  variete: { tris: 40, drift: 0.18, damp: 0.8, moss: 0.6, soot: 0.3, stains: 1.6 },
  opernhaus: { tris: 320, drift: 0.18, bay: 2.6, damp: 1.0, moss: 0.4, soot: 0.8, sootBays: 0.3, stains: 3.2, streaks: 3, patch: 0.6 },
  schillertheater: { tris: 190, drift: 0.33, bay: 2.4, damp: 0.8, soot: 0.7, sootBays: 0.35, stains: 2.6, streaks: 1.5, spall: 1.1, patch: 0.7, ghosts: 1.0 },
  hochschule: { tris: 220, drift: 0.21, bay: 2.6, damp: 0.9, moss: 0.7, soot: 0.6, sootBays: 0.2, stains: 2.6, streaks: 2, patch: 0.4 },
  chtor: { tris: 170, drift: 0.18, bay: 1.8, damp: 1.1, moss: 0.9, soot: 0.5, stains: 4, streaks: 2 },
  chrathaus: { tris: 240, drift: 0.22, bay: 2.4, damp: 0.9, moss: 0.4, soot: 0.8, sootBays: 0.25, stains: 2.6, streaks: 2.5, spall: 0.5, ghosts: 0.8 },
};

/** Draws `c.l` if it is one of this file's kinds and has a step 4 builder; false otherwise. */
export function buildKudamm(c: Ctx): boolean {
  if (!KUDAMM_KINDS.has(c.l.kind)) return false;
  switch (c.l.kind) {
    case 'revuepalast': revuepalast(c); return true;
    case 'variete': variete(c); return true;
    case 'hochschule': hochschule(c); return true;
    case 'opernhaus': opernhaus(c); return true;
    case 'theaterwestens': theaterwestens(c); return true;
    case 'gloriapalast': gloriapalast(c); return true;
    case 'marmorhaus': marmorhaus(c); return true;
    case 'cafewestens': cafewestens(c); return true;
    case 'schillertheater': schillertheater(c); return true;
    case 'chtor': chtor(c); return true;
    case 'chrathaus': chrathaus(c); return true;
    default: return false;
  }
}
