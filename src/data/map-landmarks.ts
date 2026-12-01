// Landmark colliders: the footprint box, the fitted parts of figures and open landmarks, the Tor bars.
import type { Collider } from '../sim/collide';
import type { BarrierDef } from '../sim/level';
import type { Landmark, LandmarkKind } from './map-format';

export function landmarkCollider(l: Landmark): Collider {
  return { kind: 'box', x: l.x, z: l.z, hx: l.hx, hz: l.hz, rot: l.rot };
}

/**
 * Extra blocking boxes for figures whose low parts reach past the main footprint (Codex review of
 * M11d): the Spreepark dinosaurs' necks, heads and tails. Local frame of the landmark as drawn in
 * `src/render/landmarks.ts` (x along the front, z out of it): center, half extents, turn.
 */
export const DINO_PARTS: ReadonlyArray<ReadonlyArray<{ x: number; z: number; hx: number; hz: number; rot: number }>> = [
  // P17 statues (local Pixal3D models, `src/render/landmarks.ts` DINO_GLB), fitted to their footprint below 2.5 m.
  // Standing sauropod (head toward +z): legs and belly, and the tail tip where it touches the ground.
  [{ x: 1, z: 0.5, hx: 3, hz: 3, rot: 0 }, { x: 3.2, z: -5, hx: 0.7, hz: 1.2, rot: 0 }],
  // Triceratops on its side, legs toward +x: frill and head, chest with the front legs, hips with the hind legs.
  [{ x: -0.4, z: 3.7, hx: 1.8, hz: 1.2, rot: 0 }, { x: 0.6, z: 1.5, hx: 4.0, hz: 1.2, rot: 0 }, { x: 1.8, z: -1.2, hx: 2.6, hz: 1.3, rot: 0 }],
  // T-Rex on its side, legs toward +x, the tail raised overhead: head, body, feet.
  [{ x: -1.7, z: 2.9, hx: 1.8, hz: 1.3, rot: 0 }, { x: -0.6, z: 0.4, hx: 1.8, hz: 1.7, rot: 0 }, { x: 4.1, z: -0.3, hx: 0.5, hz: 0.9, rot: 0 }],
];

/**
 * M15 Mitte: landmarks the hero walks through or into block only with these parts, not with their
 * footprint (local frame as `DINO_PARTS`; the footprint still keeps lots and props away).
 */
export const OPEN_PARTS: Partial<Record<LandmarkKind, ReadonlyArray<{ x: number; z: number; hx: number; hz: number; rot: number }>>> = {
  // Brandenburger Tor: six pillar walls (11 m deep) around five passages (middle 5.65 m, the others
  // 3.8 m, as built), the gate houses at both ends.
  tor: [
    ...[-16.925, -10.525, -4.125, 4.125, 10.525, 16.925].map((x) => ({ x, z: 0, hx: 1.3, hz: 4.5, rot: 0 })),
    { x: -22.5, z: 0, hx: 4, hz: 4.5, rot: 0 }, { x: 22.5, z: 0, hx: 4, hz: 4.5, rot: 0 },
  ],
  // Sony Center: six blocks on a 24 m ring around the forum, open between them (gaps face 30°, 90° … 330°).
  sony: [0, 60, 120, 180, 240, 300].map((d) => ({ x: Math.sin((d * Math.PI) / 180) * 24, z: Math.cos((d * Math.PI) / 180) * 24, hx: 7, hz: 5, rot: (d * Math.PI) / 180 })),
  // M16 Charlottenburg. Zoo gates: two pillars round a 5 m passage (the fences are `MapDef.walls`).
  loewentor: [-3.6, 3.6].map((x) => ({ x, z: 0, hx: 1.1, hz: 1.5, rot: 0 })),
  elefantentor: [-4, 4].map((x) => ({ x, z: 0, hx: 1.4, hz: 1.5, rot: 0 })),
  // Capitol shop row (28 × 10): two front blocks round a 4 m passage, end walls down to the Zoo fence,
  // a 6 m yard behind the row (the side passage with the cache).
  capitol: [{ x: -8, z: 3, hx: 6, hz: 2, rot: 0 }, { x: 8, z: 3, hx: 6, hz: 2, rot: 0 }, { x: -13.5, z: -2.2, hx: 0.5, hz: 3.2, rot: 0 }, { x: 13.5, z: -2.2, hx: 0.5, hz: 3.2, rot: 0 }],
  // KaDeWe (46 × 32), roofless: two doors in the street front (local −13 … −8 and 6 … 11), closed sides and back.
  kadewe: [
    { x: -18, z: -15.5, hx: 5, hz: 0.5, rot: 0 }, { x: -1, z: -15.5, hx: 7, hz: 0.5, rot: 0 }, { x: 17, z: -15.5, hx: 6, hz: 0.5, rot: 0 },
    { x: -22.5, z: 0, hx: 0.5, hz: 16, rot: 0 }, { x: 22.5, z: 0, hx: 0.5, hz: 16, rot: 0 }, { x: 0, z: 15.5, hx: 23, hz: 0.5, rot: 0 },
  ],
  // Orangerie ruin (29 × 24), roofless: a 5.5 m garden door in the north wall (local −2.5 … 3), the south
  // front broken open between stubs (local −8.5 … 8.5) onto the forecourt.
  orangerie: [
    { x: -8.5, z: -11.5, hx: 6, hz: 0.5, rot: 0 }, { x: 8.75, z: -11.5, hx: 5.75, hz: 0.5, rot: 0 },
    { x: -14, z: 0, hx: 0.5, hz: 12, rot: 0 }, { x: 14, z: 0, hx: 0.5, hz: 12, rot: 0 },
    { x: -11.5, z: 11.5, hx: 3, hz: 0.5, rot: 0 }, { x: 11.5, z: 11.5, hx: 3, hz: 0.5, rot: 0 },
  ],
  // Garden gate east of the Neuer Flügel: two pillars round a 5 m passage (the fences are `MapDef.walls`).
  gartentor: [-3.2, 3.2].map((x) => ({ x, z: 0, hx: 0.7, hz: 0.7, rot: 0 })),
  // Charlottenburger Tor: two colonnade halves either side of the 20 m Chaussee.
  chtor: [-13, 13].map((x) => ({ x, z: 0, hx: 2.5, hz: 3, rot: 0 })),
  // M18 Wedding. Beamtentor: two brick towers round a 6 m passage (the yard walls are `MapDef.walls`).
  beamtentor: [-5.6, 5.6].map((x) => ({ x, z: 0, hx: 2.6, hz: 2.4, rot: 0 })),
  // AEG Maschinenhalle (60 × 34), roofless (E3): a 6 m door gap in its east wall (local z −4 … 2), closed elsewhere.
  maschinenhalle: [
    { x: 0, z: -16.5, hx: 30, hz: 0.5, rot: 0 }, { x: 0, z: 16.5, hx: 30, hz: 0.5, rot: 0 }, { x: -29.5, z: 0, hx: 0.5, hz: 17, rot: 0 },
    { x: 29.5, z: -10.5, hx: 0.5, hz: 6.5, rot: 0 }, { x: 29.5, z: 9.5, hx: 0.5, hz: 7.5, rot: 0 },
  ],
};

/**
 * P25: the five passages of the Brandenburger Tor (local x centre, half width): the gaps between the
 * pillar walls of `OPEN_PARTS.tor`. The Türsteher's neon bars close them in rage (`Level.barriers`).
 */
export const TOR_PASSAGES: ReadonlyArray<readonly [number, number]> = [[-13.725, 1.9], [-7.325, 1.9], [0, 2.825], [7.325, 1.9], [13.725, 1.9]];
/** Bar plane in the Tor frame (local +z, the Pariser Platz side, flush with the pier faces); bar half depth and reach into the piers. */
export const TOR_BAR = { z: 4.2, hz: 0.3, into: 0.6 } as const;

/** Bars across the Tor passages, in world space; their colliders are not in the level until shut. */
export function torBarriers(l: Landmark): BarrierDef[] {
  const c = Math.cos(l.rot), sn = Math.sin(l.rot);
  return TOR_PASSAGES.map(([lx, half]) => {
    const x = l.x + c * lx + sn * TOR_BAR.z, z = l.z - sn * lx + c * TOR_BAR.z;
    return { x, z, rot: l.rot, half, collider: { kind: 'box' as const, x, z, hx: half + TOR_BAR.into, hz: TOR_BAR.hz, rot: l.rot } };
  });
}

/** Every blocking box of a landmark: the footprint plus the parts of figures that reach past it (or only the parts of an open one). */
export function landmarkColliders(l: Landmark): Collider[] {
  const open = OPEN_PARTS[l.kind];
  // P17 (Codex review of PR 97): the Spreepark statues block only with their fitted parts; their footprint
  // (`hx`, `hz`, `clear`) only keeps trees, lots and props away (the triceratops' is larger than the statue).
  const out: Collider[] = open || l.kind === 'dino' ? [] : [landmarkCollider(l)];
  const parts = l.kind === 'dino' ? DINO_PARTS[l.variant ?? 0] ?? [] : open ?? [];
  const c = Math.cos(l.rot), sn = Math.sin(l.rot);
  for (const p of parts) out.push({ kind: 'box', x: l.x + c * p.x + sn * p.z, z: l.z - sn * p.x + c * p.z, hx: p.hx, hz: p.hz, rot: l.rot + p.rot });
  return out;
}
