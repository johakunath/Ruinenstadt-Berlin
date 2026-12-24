// M15 Xhain (1981) in code: the Wall (UL 12.41 elements, East Side Gallery murals), the Stadtbahn
// track field with the Warschauer Brücke deck, the north-bank death strip, the green U1 Hochbahn, and the Xhain landmarks (Oberbaumbrücke, S Warschauer Straße,
// Ostbahnhof, U1 stations with Schlesisches Tor, St. Thomas, Bethanien, Rauch-Haus, NKZ, the BT-11
// watchtower, the Görlitzer Bahnhof ruin and the old freight yard in the Görli), plus Kreuzberg dressing
// on the generated lots (graffiti, squat banners). Colliders live in `src/data/map.ts`; this only draws.
// Painted maps from T6 (`assets/textures/xhain/`, code placeholders as the fallback); 2D reference `js/geo.js` (oberbaum, ostbahnhof, viaduct,
// esg) for colors and silhouettes; Köpenick helpers reused: `walls`, `gableRoof`, `gableEnds`, `steppedGable`,
// `buildAltbauLot` (Rauch-Haus, NKZ), the rubble and tank-trap props, the M11c graffiti atlas.
//
// Cost: everything is merged per material into the chunk batches of `map-world.ts`. New materials, each
// one draw call in the chunks that use it: green riveted steel, yellow brick, the sign atlas, the mural
// atlas, the banner atlas (alpha-tested card), a cold glow and a searchlight beam (FX layer). No lights:
// the searchlight is a halo, a beam card and a ground decal; signs and lamp heads are emissive only.
// About 21k triangles for the 620 m of Wall, 15k for the Hochbahn, 1-4k per landmark. Measured on Leistung,
// default camera, cloud (2026-11-18): +32 calls / +66k triangles on the Skalitzer Straße, +58 / +30k at the
// Warschauer Brücke, +44 / +32k at the East Side Gallery (on top of the generated map).
import { type Landmark, type LandmarkKind, type Lot, type MapDef, areaAt, inPoly } from '../data/map';
import { Rng } from '../sim/math';
import type { CutPart } from '../data/cut';
import { Materials } from './materials';
import { FLOOR_H, GROUND_H, Run } from './world';
import { type ChunkBuilder, type MapMats, blockFacades } from './map-world';
import { buildDeckBridge, buildGrenzstreifen, buildRailYard, buildWall } from './xhain/border';
import { type Ctx, banner, tag } from './xhain/helpers';
import type { RailCut } from './alex-world';
import { buildHochbahn } from './xhain/hochbahn';
import { buildBethanien, buildGoerliYard, buildGoerlitzer, buildNkz, buildRauchhaus, buildWachturm } from './xhain/landmarks-kreuzberg';
import { buildOberbaum, buildOstbahnhof, buildWarschauer } from './xhain/landmarks-spree';
import { buildThomaskirche, buildU1Station, landmarkCaps } from './xhain/landmarks-u1';
import { BANNER, xhainMats } from './xhain/mats';
export { landmarkCaps };

export const XHAIN_KINDS = new Set<LandmarkKind>(['warschauer', 'ostbahnhof', 'oberbaum', 'wachturm', 'thomaskirche', 'bethanien', 'rauchhaus', 'nkz', 'u1station', 'goerlitzer']);
/** Kreuzberg areas: graffiti and squat banners (East Berlin stays clean, 1981). */
const WEST_AREAS = new Set(['so36', 'mariannenplatz', 'kotti', 'goerli', 'wrangelkiez']);

function buildXLandmark(c: Ctx, b: ChunkBuilder, l: Landmark): void {
  switch (l.kind) {
    case 'oberbaum': buildOberbaum(c, b, l); break;
    case 'warschauer': buildWarschauer(c, b, l); break;
    case 'ostbahnhof': buildOstbahnhof(c, b, l); break;
    case 'u1station': buildU1Station(c, b, l); break;
    case 'thomaskirche': buildThomaskirche(c, b, l); break;
    case 'bethanien': buildBethanien(c, b, l); break;
    case 'rauchhaus': buildRauchhaus(c, b, l); break;
    case 'nkz': buildNkz(c, b, l); break;
    case 'wachturm': buildWachturm(c, b, l); break;
    case 'goerlitzer': buildGoerlitzer(c, b, l); break;
    default: break;
  }
}

// ---------------------------------------------------------------- Kreuzberg dressing on lots

/**
 * Graffiti on the ground floor of about half the Kreuzberg fronts and squat banners on about one in
 * six intact Altbau fronts (1981: the Instandbesetzer). East Berlin lots stay clean. Cards only.
 */
function dressLots(c: Ctx, lots: Lot[], lotCut: (l: Lot) => { id: number; y: number } | undefined): void {
  for (const l of lots) {
    if (l.kind === 'tree' || l.kind === 'special' || l.kind === 'house') continue;
    const area = areaAt(c.m, l.x, l.z);
    if (!area || !WEST_AREAS.has(area.id)) continue;
    const rng = new Rng(l.seed * 31 + 7), b = c.chunkOf(l.x, l.z);
    const s = blockFacades(l)[0]!;
    const run = new Run({ id: 'xd', style: 'altbau', ax: s.a[0], az: s.a[1], bx: s.b[0], bz: s.b[1], depth: 1, floors: 0, tone: 'cream', features: [], seed: 1 });
    const y0 = c.ground(l.x, l.z);
    // V1 B cutaway: the dressing of a cut lot belongs to its part, so it goes with the facade.
    const cut = lotCut(l);
    const dress = (fn: () => void): void => (cut ? b.cut(cut.id, cut.y, () => b.on(y0, fn)) : b.on(y0, fn));
    dress(() => {
      if (rng.next() < 0.6) for (let k = 0; k < 1 + rng.int(3); k++) tag(b, run.mat(rng.range(1, s.len - 1), rng.range(0.5, 2.3), 0.07), rng.range(1.1, 2.4), rng);
      if (!l.ruin && l.kind === 'altbau' && l.floors > 0 && rng.next() < 0.18) {
        const y = GROUND_H + rng.int(l.floors) * FLOOR_H + 0.25;
        banner(b, c.X, rng.pick([BANNER.besetzt, BANNER.besetzt, BANNER.bleiben, BANNER.abriss]), run.mat(s.len / 2 + rng.range(-1.5, 1.5), y, 0.05), Math.min(s.len - 2, rng.range(5, 7.5)), rng);
      }
    });
  }
}

// ---------------------------------------------------------------- entry

/** M15 hook from `buildMapWorld`: Wall, viaducts, Xhain landmarks and Kreuzberg dressing. */
export function buildXhainWorld(materials: Materials, m: MapDef, lots: Lot[], mm: MapMats, chunkOf: (x: number, z: number) => ChunkBuilder, ground: (x: number, z: number) => number, cutOf: (l: Landmark) => CutPart | undefined = () => undefined, lotCut: (l: Lot) => { id: number; y: number } | undefined = () => undefined, railCut?: RailCut): void {
  const land = m.landmarks.filter((l) => XHAIN_KINDS.has(l.kind));
  if (!m.walls?.length && !m.viaducts?.length && !m.railYards?.length && !land.length) return;
  const decks = m.terraces.filter((t) => t.bridge);
  const low = (x: number, z: number): number => (decks.some((t) => inPoly(t.poly, x, z) || t.stairs.some((s) => Math.hypot(x - s.x, z - s.z) < s.len / 2 + s.width)) ? 0 : ground(x, z));
  const c: Ctx = { mm, X: xhainMats(materials), m, chunkOf, ground, low };
  // M16: hedges, fences and the Zoo platform are Charlottenburg's (`charlottenburg-world.ts`); only the Wall is drawn here.
  for (const w of m.walls ?? []) if (!w.kind) buildWall(c, w);
  for (const v of m.viaducts ?? []) if (v.kind === 'hochbahn') buildHochbahn(c, v, railCut);
  for (const r of m.railYards ?? []) buildRailYard(c, r);
  for (const t of m.terraces) if (t.bridge && !t.platform) buildDeckBridge(c, t);
  if (m.areas.some((a) => a.id === 'grenzstreifen')) buildGrenzstreifen(c);
  const base = (x: number, z: number, r: number): number => Math.min(ground(x, z), ground(x - r, z - r), ground(x + r, z - r), ground(x - r, z + r), ground(x + r, z + r));
  for (const l of land) {
    const b = chunkOf(l.x, l.z);
    const y0 = l.walkUnder || l.kind === 'oberbaum' ? 0 : base(l.x, l.z, Math.max(l.hx, l.hz));
    const cut = cutOf(l), build = (): void => b.on(y0, () => b.wearLandmark(l, () => buildXLandmark(c, b, l)));
    b.solid.captureOccluder(cut ? () => b.cut(cut.id, y0 + cut.h, build, landmarkCaps(l), l.kind === 'bethanien' ? 'plain' : 'hall') : build);
    if (l.kind === 'goerlitzer') buildGoerliYard(c, l);
  }
  if (m.id === 'xhain') dressLots(c, lots, lotCut);
}
