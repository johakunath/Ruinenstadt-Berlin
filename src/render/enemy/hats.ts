// Hats, faces and held pieces built from primitives: Pickelhaube, moustache, speaker head, riot shield, tunic, glass fan, top hat.

import { BoxGeometry, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { cable, type GearKit, type Part, tf } from './kit';

/** The Prussian eagle (Pickelhaube plate, `w` wide), extruded thin, facing +z. */
function eagle(w: number): BufferGeometry {
  const right: Array<[number, number]> = [[0, 1], [0.14, 0.9], [0.22, 0.95], [0.16, 0.72], [0.4, 0.78], [0.66, 1], [1, 0.86], [0.86, 0.6], [0.98, 0.44], [0.76, 0.3], [0.86, 0.08], [0.5, 0.06], [0.24, 0.16], [0.24, -0.32], [0.46, -0.6], [0.28, -0.62], [0.16, -0.46], [0.14, -0.78], [0, -1]];
  const pts = [...right, ...right.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
  const s = new Shape(pts.map(([x, y]) => new Vector2(x * w * 0.5, y * w * 0.45)));
  return new ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 2 });
}
/** A moustache under the nose at `nose` (head mount space): two tubes, upturned (`up` > 0) or drooping. */
export function moustache(nose: Vector3, w: number, up: number, r: number, mat: keyof GearKit): Part[] {
  const at = (x: number, y: number, z: number): [number, number, number] => [nose.x + x, nose.y + y, nose.z + z];
  return [-1, 1].map((s): Part => [cable([at(0, 0, 0.004), at(s * w * 0.35, -0.012, -0.004), at(s * w * 0.75, -0.012 + up * 0.4, -0.02), at(s * w, up, -0.04)], r), mat]);
}

/** A speaker box head (Boxenkopf, Bassprediger), built on the neck: box, two cones with pulsing rings, a cyan eye strip. */
export function speakerHead(w: number, h: number, d: number): Part[] {
  const cones: Part[] = [];
  for (const [y, r] of [[h * 0.72, w * 0.26], [h * 0.3, w * 0.33]] as const) {
    cones.push([tf(new CylinderGeometry(r * 0.35, r, 0.06, 14), 0, y, d / 2 + 0.01, Math.PI / 2), 'cone']);
    cones.push([tf(new TorusGeometry(r * 1.02, 0.018, 4, 18), 0, y, d / 2 + 0.03), 'pulse']);
  }
  // Lit edges round the top, so the box reads from the camera on every side.
  const rim = (x: number, z: number, lx: number, lz: number): Part => [tf(new BoxGeometry(lx, 0.025, lz), x, h + 0.02, z), 'pulse'];
  return [
    [tf(new BoxGeometry(w, h, d), 0, h / 2, 0), 'speaker'],
    [tf(new BoxGeometry(w * 1.04, 0.03, d * 1.04), 0, h, 0), 'cone'],
    rim(0, d / 2, w, 0.025), rim(0, -d / 2, w, 0.025), rim(w / 2, 0, 0.025, d), rim(-w / 2, 0, 0.025, d),
    [tf(new BoxGeometry(w * 0.4, 0.025, 0.012), -w * 0.2, h * 0.94, d / 2 + 0.006), 'cyan'],
    ...cones,
  ];
}

/** Pickelhaube: dome, brim, peak, spike and the gold eagle plate. Built around the origin at the brow line. */
/** `brim`: width of the band and the peaks (H3: the Feldwebel's narrower at the bottom, Johannes). */
export function pickelhaube(brim = 1): Part[] {
  const shell: keyof GearKit = 'dark';
  return [
    [tf(new SphereGeometry(0.14, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1.1), 0, 0, 0), shell],
    [tf(new CylinderGeometry(0.142, 0.142 + 0.008 * brim, 0.03, 16).scale(1, 1, 1.1), 0, 0.005, 0), shell],
    [tf(new CylinderGeometry(0.11 * brim, 0.12 * brim, 0.012, 12, 1, false, -0.9, 1.8).scale(1, 1, 1.25), 0, -0.012, 0.03, 0.22), shell],
    [tf(new CylinderGeometry(0.1 * brim, 0.11 * brim, 0.012, 12, 1, false, Math.PI - 1, 2).scale(1.1, 1, 1.2), 0, -0.004, -0.03, -0.25), shell],
    [tf(new ConeGeometry(0.024, 0.15, 8), 0, 0.235, 0), 'brass'],
    [tf(new CylinderGeometry(0.038, 0.045, 0.035, 10), 0, 0.152, 0), 'brass'],
    [tf(new CylinderGeometry(0.06, 0.06, 0.01, 10), 0, 0.136, 0), 'brass'],
    [tf(eagle(0.13), 0, 0.075, 0.145, -0.42), 'brass'],
    [tf(new TorusGeometry(0.146, 0.008, 4, 18).scale(1, 1.1, 1), 0, 0.02, 0, Math.PI / 2), 'brass'],
  ];
}

/**
 * WP5 Schildträger riot shield, `w` × `h` m, hanging from its top edge (origin): a rounded plate with a bevel,
 * a rim tube round it, a viewing window in the top third, rivets along the rim and two scratches.
 */
export function riotShield(w: number, h: number): Part[] {
  const r = 0.07, hw = w / 2;
  const outline = new Shape();
  outline.moveTo(-hw + r, 0);
  outline.lineTo(hw - r, 0);
  outline.quadraticCurveTo(hw, 0, hw, -r);
  outline.lineTo(hw, -h + r);
  outline.quadraticCurveTo(hw, -h, hw - r, -h);
  outline.lineTo(-hw + r, -h);
  outline.quadraticCurveTo(-hw, -h, -hw, -h + r);
  outline.lineTo(-hw, -r);
  outline.quadraticCurveTo(-hw, 0, -hw + r, 0);
  const plate = new ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 });
  plate.translate(0, 0, -0.01).rotateX(0.06);
  const rimPts = outline.getSpacedPoints(48).map((q) => new Vector3(q.x, q.y, 0.02));
  const rim = new TubeGeometry(new CatmullRomCurve3(rimPts, true), 96, 0.012, 6, true).rotateX(0.06);
  const window: Part = [tf(new BoxGeometry(w * 0.62, 0.1, 0.01), 0, -h * 0.22, 0.024, 0.06), 'visor'];
  const rivets: Part[] = [];
  for (const q of outline.getSpacedPoints(18).slice(0, 18)) rivets.push([tf(new SphereGeometry(0.009, 6, 4), q.x * 0.9, q.y * 0.94 - h * 0.03, 0.028, 0.06), 'steel']);
  const scratches: Part[] = [
    [tf(new BoxGeometry(0.2, 0.008, 0.004), 0.06, -h * 0.55, 0.026, 0.06, 0, 0.5), 'dark'],
    [tf(new BoxGeometry(0.14, 0.006, 0.004), -0.1, -h * 0.7, 0.026, 0.06, 0, -0.3), 'dark'],
  ];
  return [[plate, 'plate'], [rim, 'riot'], window, ...rivets, ...scratches];
}

/** Uniform tunic: a shell around the chest, collar, buttons. */
export function tunic(coat: keyof GearKit, trim: keyof GearKit): Part[] {
  return [
    [tf(new CylinderGeometry(0.2, 0.165, 0.46, 10, 1, true).scale(1.22, 1, 0.92), 0, -0.13, 0.01), coat],
    [tf(new TorusGeometry(0.1, 0.028, 5, 12).scale(1.15, 1, 1), 0, 0.11, 0, Math.PI / 2), trim],
    ...[0, 1, 2, 3].map((i): Part => [tf(new SphereGeometry(0.018, 6, 4), 0, 0.04 - i * 0.1, 0.19 - i * 0.004), 'brass']),
  ];
}

/** M16: a cut-glass shard, `w` wide and `h` long, pointing along +y from its base at the origin (a flat four-sided cone). */
export const shard = (w: number, h: number): BufferGeometry => new ConeGeometry(w, h, 4).scale(1, 1, 0.22).translate(0, h / 2, 0);
/**
 * M16: a fan of `n` glass blades from the origin, spread over `arc` radians round +y in the x-y plane (facing +z),
 * each `len` long, with a silver rib per blade. Returns [glass, silver] parts.
 */
export function glassFan(n: number, arc: number, len: number, w = 0.05): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const a = n > 1 ? (i / (n - 1) - 0.5) * arc : 0;
    out.push([shard(w, len).rotateZ(-a), 'glass']);
    out.push([new CylinderGeometry(0.004, 0.004, len * 0.9, 3).translate(0, len * 0.45, 0.006).rotateZ(-a), 'silver']);
  }
  return out;
}
/** M16: a 1920s top hat (crown, brim, band) built from the brow line. */
export const topHat = (h = 0.24, r = 0.12): Part[] => [
  [tf(new CylinderGeometry(r, r * 0.94, h, 16), 0, h / 2 + 0.02, 0), 'tux'],
  [tf(new CylinderGeometry(r * 1.7, r * 1.7, 0.014, 18).scale(1, 1, 1.12), 0, 0.02, 0), 'tux'],
  [tf(new CylinderGeometry(r * 0.96, r * 0.96, 0.04, 16, 1, true), 0, 0.06, 0), 'velvet'],
];
