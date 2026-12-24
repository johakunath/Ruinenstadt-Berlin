// Clothes and gear of the normal enemies, sewn by the tailor (`tailor.ts`) from the body's own mesh. Places are in the
// bind pose (metres, T-pose, +z front): waist 1.0, chest 1.3, shoulders 1.5, skull 1.6 to 1.81, elbow x 0.46, wrist 0.7.
// Layers from the skin out: shirt 1.2 cm, jacket 2, belt 3, armour 3 to 4. Animated parts come first (gear [0]).

import { BoxGeometry, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, OctahedronGeometry, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { sunflowerHead } from '../enemies-alex';
import type { GearCtx, GearKind } from './gear';
import { riotShield, shard, speakerHead } from './hats';
import { type Part, tf } from './kit';
import { above, below, both, type Field, front, type Mat, neckline, open, sleeveless, sleeves, stripe, type Tailor, torn, without } from './tailor';

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
/** Broken mirror (board Charlottenburg): silver, cold blue, lilac, a warm glint. */
const MIRROR = [0xcfd6e2, 0x9aa8c0, 0x7884a4, 0xb6a8cc, 0xe6ebf2, 0x5f6788, 0xd8c8c0, 0xa8b8cc];
const LEATHER = 0x3a2a1c, DARK = 0x1c1a1c, STEEL = 0x8a9096, BRASS = 0xc9a23a;
const SIDES = [1, -1] as const;
const TORSO: Field = sleeveless(0.21, 1.3);
/** An arm between `a` and `b` out from the middle. */
const arm = (a: number, b: number): Field => (p) => Math.min(Math.abs(p.x) - a, b - Math.abs(p.x), p.y - 1.2);
/** A band running down from (`x0`, `y0`) that drifts sideways by `k` per metre. */
const stripe2 = (x0: number, y0: number, k: number, half: number): Field => (p) => half - Math.abs(p.x - x0 - k * (y0 - p.y));
/** Two vertical straps over the shoulders. */
const braces = (x: number, half: number): Field => (p) => half - Math.abs(Math.abs(p.x) - x);

/** A belt with a buckle. */
function belt(t: Tailor, y: number, mat: number, buckle: number | null = BRASS, half = 0.024, pad = 0.028): void {
  t.cut({ mat, keep: [TORSO, stripe(y, half)], pad, drape: 3, grime: 0.6 });
  if (buckle === null) return;
  const at = t.on({ y, out: 0.004 });
  t.pin(new BoxGeometry(0.062, half * 2.3, 0.012), buckle, at).pin(new BoxGeometry(0.036, half * 1.2, 0.014), DARK, at);
}
/** Buttons down the front. */
function buttons(t: Tailor, xs: number[], ys: number[], mat = BRASS, r = 0.0115): void {
  for (const x of xs) for (const y of ys) t.pin(new SphereGeometry(r, 6, 4).scale(1, 1, 0.55), mat, { x, y, out: 0.001 });
}
/** A twisted scarf round the neck with a loose end. */
function scarf(t: Tailor, mat: number, tail = true): void {
  t.cut({ mat, keep: [above(1.485), below(1.575), (p) => 0.135 - Math.hypot(p.x, p.z + 0.045)], pad: 0.03, drape: 5, grime: 0.8 });
  const roll: Vector3[] = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; roll.push(V(Math.sin(a) * 0.112, 1.525 - 0.026 * Math.cos(a) + 0.008 * Math.sin(a * 3), -0.04 + Math.cos(a) * 0.12)); }
  t.add(new TubeGeometry(new CatmullRomCurve3(roll, true), 28, 0.026, 7, true), mat);
  if (tail) t.cut({ mat, keep: [above(1.29), below(1.52), stripe2(0.055, 1.52, 0.24, 0.036), front], pad: 0.026, drape: 4, grime: 0.9 });
}
/** Peaked cap, pillbox or flat cap on the skull (bind pose: the brow is at y 1.725). */
function pillbox(t: Tailor, mat: number, band: number, tilt: number, r = 0.082): void {
  const at = (g: BufferGeometry): BufferGeometry => g.rotateZ(tilt).translate(-Math.sin(tilt) * 0.1, 1.795, -0.015);
  t.add(at(new CylinderGeometry(r * 0.98, r, 0.075, 18)), mat, 'Head');
  t.add(at(new CylinderGeometry(r * 1.03, r * 1.03, 0.014, 18, 1, true).translate(0, -0.03, 0)), band, 'Head');
  t.add(at(new CylinderGeometry(r * 1.01, r * 1.01, 0.01, 18, 1, true).translate(0, 0.033, 0)), band, 'Head');
  t.add(at(new SphereGeometry(0.012, 6, 5).translate(0, 0.045, 0)), band, 'Head');
}

/** The normal enemies' outfits. */
export function gearMobs(c: GearCtx, kind: GearKind): boolean {
  const { mount, wear, hold } = c;
  switch (kind) {
    case 'brute':
      // Bust E02: an open orange high-vis vest with reflective bands over the rags, a work belt with a pouch.
      wear((t) => {
        t.cut({
          mat: 0xd8641c, keep: [above(1.0), sleeveless(0.18, 1.33), neckline(1.545, 0.07, 0.115), open(0.05, 0.085)], pad: 0.02, drape: 5, grime: 1,
          trim: [[stripe(1.075, 0.02), 0xd9dcca], [stripe(1.205, 0.02), 0xd9dcca], [both(above(1.225), braces(0.128, 0.019)), 0xd9dcca]],
        });
        belt(t, 0.975, LEATHER, STEEL);
        const pouch = t.on({ x: 0.115, y: 0.96, out: 0.016, upright: true });
        t.pin(new BoxGeometry(0.075, 0.1, 0.045).translate(0, -0.02, 0), 0x4a3826, pouch).pin(new BoxGeometry(0.08, 0.034, 0.052).translate(0, 0.02, 0), LEATHER, pouch);
        // A spanner through the belt.
        const tool = t.on({ x: -0.115, y: 0.97, out: 0.008, upright: true, roll: 0.12 });
        t.pin(new BoxGeometry(0.02, 0.2, 0.01).translate(0, -0.05, 0), STEEL, tool).pin(new TorusGeometry(0.02, 0.008, 5, 9, 4.6).rotateZ(2.4).translate(0, 0.062, 0), STEEL, { ...tool });
      });
      return true;
    case 'spitter': {
      // Bust E03: a bloated body, the throat sac glows before it spits (gear [0]), acid boils on back, belly and shoulders.
      const sac = SIDES.flatMap((s): Part[] => [[tf(new SphereGeometry(0.036, 10, 8), s * 0.062, 0.012, -0.012), 'acid'], [tf(new SphereGeometry(0.02, 8, 6), s * 0.045, -0.045, 0.012), 'acid']]);
      hold('neck_01', [[new SphereGeometry(0.06, 14, 10).scale(1.15, 0.9, 0.8), 'acid'], ...sac], V(0, 1.53, 0.06));
      wear((t) => {
        for (const [x, y, from, r] of [[0.07, 1.42, 'back', 0.034], [0.115, 1.35, 'back', 0.02], [-0.05, 1.33, 'back', 0.026], [-0.11, 1.44, 'back', 0.022], [0.02, 1.24, 'back', 0.018],
          [0.09, 1.13, 'front', 0.022], [-0.07, 1.02, 'front', 0.018], [0.13, 1.03, 'front', 0.013], [-0.12, 1.16, 'front', 0.014]] as const) t.pin(new SphereGeometry(r, 9, 6).scale(1, 1, 0.62), 'acid', { x, y, from });
        // Rope belt under the belly.
        belt(t, 0.985, 0x6a5a3c, null, 0.015, 0.016);
      });
      return true;
    }
    case 'zuender':
      // Bust E07: dynamite strapped round the chest, a detonator with a dial, a red scarf. The fuse burns at its tip
      // (gear [0]: a spark and a small flame, its origin at the tip so it can flicker in place).
      hold('spine_03', [[new SphereGeometry(0.024, 8, 6), 'spark'], [tf(new ConeGeometry(0.032, 0.11, 8), 0, 0.055, 0), 'flame'], [tf(new ConeGeometry(0.018, 0.075, 6), 0.013, 0.045, 0.01, 0, 0, -0.4), 'flame']], V(0.17, 1.6, 0.13), true);
      wear((t) => {
        t.cut({ mat: LEATHER, keep: [above(1.05), below(1.62), braces(0.115, 0.02), TORSO], pad: 0.014, drape: 2 });
        belt(t, 1.03, LEATHER, null, 0.022, 0.016);
        const n = 7;
        for (let i = 0; i < n; i++) {
          const x = (i / (n - 1) - 0.5) * 0.28, o = t.on({ x, y: 1.215 + (i % 2) * 0.008, out: 0.021, upright: true });
          t.pin(new CylinderGeometry(0.0225, 0.0225, 0.2, 10), 0xb0281e, o);
          t.pin(new CylinderGeometry(0.018, 0.021, 0.022, 10).translate(0, 0.108, 0), 0xd8c49a, o);
          t.pin(new CylinderGeometry(0.0232, 0.0232, 0.034, 10, 1, true).translate(0, 0.005, 0), 0xe2d2a8, o);
        }
        // Two tapes over the sticks, following them round the ribs.
        for (const y of [1.275, 1.15]) t.cord([-0.18, -0.12, -0.06, 0, 0.06, 0.12, 0.18].map((x) => t.on({ x, y, out: 0.006 }).p), 0.009, 0x24221f, 20);
        // Detonator on the belly: box, dial, two wires.
        const box = t.on({ x: -0.03, y: 1.06, out: 0.016, upright: true });
        t.pin(new BoxGeometry(0.12, 0.08, 0.05), 0x2a2c30, box).pin(new CylinderGeometry(0.026, 0.026, 0.01, 14).rotateX(Math.PI / 2).translate(-0.026, 0, 0.028), BRASS, box)
          .pin(new BoxGeometry(0.004, 0.02, 0.004).rotateZ(0.6).translate(-0.026, 0.005, 0.035), DARK, box).pin(new SphereGeometry(0.009, 8, 6).translate(0.03, 0.012, 0.027), 'spark', box);
        t.cable({ x: 0.01, y: 1.08 }, { x: 0.045, y: 1.3 }, 0.05, 0.005, 0xb0281e).cable({ x: -0.07, y: 1.08 }, { x: -0.095, y: 1.3 }, 0.04, 0.005, 0x2a6a9a);
        // The fuse, from the last stick over the collarbone to the flame.
        t.add(new TubeGeometry(new CatmullRomCurve3([t.on({ x: 0.14, y: 1.32 }).p, V(0.16, 1.42, 0.17), V(0.13, 1.51, 0.15), V(0.17, 1.6, 0.13)]), 14, 0.007, 5, false), 0x9a8a6a, 'spine_03');
        scarf(t, 0xa8281e);
      });
      return true;
    case 'schild':
      // Bust E06: riot gear in plates over the body. The shield is gear [0]: it hangs from its top edge on the chest and
      // swings aside while the guard is open.
      mount('spine_03', riotShield(0.5, 0.82), 0.16, 0.36);
      wear((t) => {
        const RIOT = 0x3f4a52, EDGE = 0x20262b;
        t.cut({ mat: 0x2a3036, keep: [above(0.95), below(1.12), TORSO], pad: 0.016, drape: 4, trim: [[stripe(1.0, 0.005), EDGE], [stripe(1.045, 0.005), EDGE], [stripe(1.09, 0.005), EDGE]] });
        t.cut({
          mat: RIOT, keep: [above(1.1), sleeveless(0.2, 1.31), neckline(1.535, 0.05, 0.112)], pad: 0.034, drape: 8, grime: 0.7,
          trim: [[stripe(1.2, 0.005), EDGE], [stripe(1.33, 0.005), EDGE], [(p) => 0.005 - Math.abs(p.x), EDGE]],
        });
        for (const [a, b, pad] of [[0.165, 0.275, 0.05], [0.255, 0.335, 0.034], [0.32, 0.395, 0.022]] as const) t.cut({ mat: RIOT, keep: [arm(a, b), (p) => p.y - 1.44 + 0.03], pad, drape: 5, trim: [[(p) => 0.012 - Math.abs(Math.abs(p.x) - b + 0.012), EDGE]] });
        t.cut({ mat: RIOT, keep: [arm(0.49, 0.67)], pad: 0.016, drape: 4, trim: [[(p) => 0.008 - Math.abs(Math.abs(p.x) - 0.52), EDGE], [(p) => 0.008 - Math.abs(Math.abs(p.x) - 0.64), EDGE]] });
        // Knee and shin guards.
        t.cut({ mat: RIOT, keep: [above(0.46), below(0.63), (p) => p.z + 0.05], pad: 0.03, drape: 6 });
        t.cut({ mat: RIOT, keep: [above(0.17), below(0.45), (p) => p.z + 0.075], pad: 0.02, drape: 5, trim: [[stripe(0.42, 0.008), EDGE]] });
        belt(t, 0.955, DARK, STEEL, 0.026, 0.034);
        // The helmet is the skull itself, grown: it always fits. Visor swung up, neck guard.
        t.cut({ mat: RIOT, keep: [(p) => p.y - 1.665 - 0.055 * (p.z > 0.03 ? 1 : 0) - 0.4 * Math.max(0, Math.min(0.03, p.z)) ], pad: 0.03, drape: 9, trim: [[(p) => 0.012 - Math.abs(p.x), EDGE]] });
        t.add(new CylinderGeometry(0.139, 0.139, 0.1, 18, 1, true, -1.05, 2.1).translate(0, 0, 0).rotateX(-0.75).translate(0, 1.79, 0.02), 0x5f7078, 'Head');
        for (const s of SIDES) t.pin(new CylinderGeometry(0.02, 0.02, 0.014, 10).rotateX(Math.PI / 2), STEEL, { y: 1.745, z: 0.0, from: s > 0 ? 'left' : 'right', out: 0.004 });
      });
      return true;
    case 'heuler':
      // Bust E08: a swollen throat (gear [0]) that bulges while it howls; a torn red shirt.
      hold('neck_01', [[new SphereGeometry(0.056, 16, 12).scale(1.25, 0.95, 0.85), 'flesh'], ...SIDES.map((s): Part => [tf(new SphereGeometry(0.03, 12, 8), s * 0.058, 0.008, -0.014), 'flesh'])], V(0, 1.522, 0.044));
      wear((t) => {
        t.cut({ mat: 0x8a2e26, keep: [torn(1.0, 0.1, 1), (p) => 0.33 - 0.04 * Math.sin(p.z * 60 + p.y * 40) - Math.abs(p.x), neckline(1.525, 0.12, 0.14)], pad: 0.014, drape: 4, grime: 1 });
        belt(t, 0.985, LEATHER, STEEL, 0.02, 0.016);
      });
      return true;
    case 'kabel':
      // Kabelghul (bust E13): cyan cables plugged from the skull into a pack on the back, implants, a red scarf.
      wear((t) => {
        const pack = t.on({ y: 1.33, from: 'back', out: 0.022, upright: true });
        t.pin(new BoxGeometry(0.2, 0.17, 0.06), 0x24262c, pack).pin(new BoxGeometry(0.16, 0.012, 0.006).translate(0, 0.045, 0.031), 'cyan', pack).pin(new BoxGeometry(0.12, 0.05, 0.012).translate(0, -0.03, 0.031), 0x3c4048, pack);
        t.cut({ mat: 0x24262c, keep: [above(1.2), below(1.62), braces(0.11, 0.016), TORSO], pad: 0.012, drape: 2 }).cut({ mat: 0x24262c, keep: [stripe(1.205, 0.016), TORSO], pad: 0.012, drape: 2 });
        for (const [x0, y0, x1, y1, bow] of [[-0.05, 1.77, -0.075, 1.4, 0.13], [0.05, 1.77, 0.075, 1.4, 0.13], [0, 1.79, 0.0, 1.41, 0.17], [-0.065, 1.7, -0.15, 1.42, 0.1], [0.065, 1.7, 0.15, 1.42, 0.1]] as const) {
          const a = { x: x0, y: y0, from: 'back' } as const, b = { x: x1, y: y1, from: 'back' } as const;
          t.cable(a, b, bow, 0.0105, 'cyan');
          for (const e of [a, b]) t.pin(new CylinderGeometry(0.017, 0.021, 0.035, 9).rotateX(Math.PI / 2), 0x17181c, e);
        }
        for (const s of SIDES) {
          t.coil(s, 0.5, 0.67, 2.5, 0.0075, 'cyan', s);
          t.cable({ x: s * 0.16, y: 1.44, from: 'back' }, { x: s * 0.36, y: 1.455, from: 'back' }, 0.05, 0.008, 0x17181c);
        }
        for (const [x, y, r] of [[0.05, 1.745, 0.013], [0.066, 1.7, 0.01]] as const) t.pin(new CylinderGeometry(r, r * 1.2, 0.01, 10).rotateX(Math.PI / 2), 'cyan', { x, y });
        scarf(t, 0xa8281e);
      });
      return true;
    case 'cyber':
      // Neon maps (2D `D.cyber`): three pink cables and two implant dots on the plain bodies.
      wear((t) => {
        for (const [x0, x1, bow] of [[-0.045, -0.1, 0.1], [0, 0.01, 0.13], [0.045, 0.11, 0.1]] as const) {
          const a = { x: x0, y: 1.74, from: 'back' } as const, b = { x: x1, y: 1.36, from: 'back' } as const;
          t.cable(a, b, bow, 0.0105, 'neon');
          for (const e of [a, b]) t.pin(new CylinderGeometry(0.016, 0.02, 0.03, 9).rotateX(Math.PI / 2), 0x17181c, e);
        }
        for (const [x, y, r] of [[0.05, 1.745, 0.014], [0.06, 1.69, 0.011]] as const) t.pin(new CylinderGeometry(r, r * 1.2, 0.01, 10).rotateX(Math.PI / 2), 'neon', { x, y });
      });
      return true;
    case 'bass':
      // Boxenkopf (2D art, board E14): a speaker for a head (gear [0]), a purple vest with a yellow hazard belt.
      mount('neck_01', speakerHead(0.42, 0.5, 0.36), 0.02);
      wear((t) => {
        const VIOLET = 0x54407a;
        t.cut({ mat: VIOLET, keep: [torn(1.0, 0.035, 2), sleeveless(0.185, 1.33), open(0.03, 0.055)], pad: 0.02, drape: 5, grime: 0.8, trim: [[(p) => (p.z > 0 ? 0.085 - Math.abs(p.x) : -1), 0x3c2c5a]] });
        t.cut({ mat: 0xd0a622, keep: [TORSO, stripe(0.985, 0.032)], pad: 0.032, drape: 4, trim: [[(p) => (Math.sin(Math.atan2(p.x, p.z + 0.03) * 13 + p.y * 60) - 0.1) / 90, 0x1c1a18]] });
        t.cut({ mat: 0x1c1a20, keep: [(p) => 0.16 - Math.hypot(p.x, p.z + 0.04), above(1.47)], pad: 0.03, drape: 6 });
        // Two cables from the box into the vest.
        for (const s of SIDES) t.cable({ x: s * 0.07, y: 1.5, from: 'back' }, { x: s * 0.12, y: 1.2, from: 'back' }, 0.14, 0.011, 'neon');
      });
      return true;
    case 'loge': {
      // M16 board: a box-seat bruiser in a torn tux. The smoked-glass front is gear [0]: it hangs from its top edge and
      // swings aside while his guard is down; chandelier drops behind it. Glass shards on shoulders and fists.
      const W = 0.2, H = 0.42, plate = new Shape();
      plate.moveTo(-W, 0); plate.lineTo(W, 0); plate.lineTo(W * 1.08, -H * 0.45); plate.lineTo(W * 0.6, -H); plate.lineTo(-W * 0.6, -H); plate.lineTo(-W * 1.08, -H * 0.45); plate.lineTo(-W, 0);
      const facets: Part[] = [[new ExtrudeGeometry(plate, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 }), 'smoke']];
      for (const [x, y, w, h, r] of [[-0.08, -0.13, 0.04, 0.14, 0.4], [0.09, -0.17, 0.035, 0.15, -0.5], [0, -0.3, 0.05, 0.12, 0.1], [-0.12, -0.33, 0.03, 0.08, -0.6], [0.14, -0.06, 0.03, 0.07, 0.9]] as const) facets.push([tf(shard(w, h), x, y, 0.03, 0, 0, r), 'glass']);
      facets.push([new TubeGeometry(new CatmullRomCurve3(plate.getPoints(1).map((q) => V(q.x, q.y, 0.03)), true), 24, 0.01, 4, true), 'silver']);
      mount('spine_03', facets, 0.06, 0.4);
      wear((t) => {
        const TUX = 0x1d1a22, VELVET = 0x8a1a34, gap = (p: Vector3): number => 0.045 + 0.05 * Math.min(1, Math.max(0, (p.y - 1.0) / 0.4));
        t.cut({ mat: 0xe0dace, keep: [above(0.95), (p) => 0.14 - Math.abs(p.x), front, neckline(1.545, 0.03, 0.1)], pad: 0.012, drape: 5, grime: 0.8 });
        t.cut({
          mat: TUX, keep: [above(0.93), (p) => 0.5 - 0.03 * Math.sin(p.z * 70 + p.y * 50) - Math.abs(p.x), neckline(1.55, 0.1, 0.12), (p) => Math.max(-0.01 - p.z, Math.abs(p.x) - gap(p))], pad: 0.024, drape: 6, grime: 0.5,
          trim: [[(p) => (p.z > -0.02 && p.y > 1.08 ? 0.038 - Math.abs(Math.abs(p.x) - gap(p) - 0.03) : -1), VELVET]],
        });
        t.hang({ mat: TUX, top: 0.97, hem: 0.5, half: 1.75, pad: 0.03, flare: 0.09, jag: 0.07, folds: 4 });
        t.cut({ mat: VELVET, keep: [TORSO, stripe(0.975, 0.032)], pad: 0.03, drape: 4 });
        t.cut({ mat: VELVET, keep: [(p) => 0.15 - Math.hypot(p.x, p.z + 0.05), above(1.5), below(1.585)], pad: 0.03, drape: 4 });
        for (const s of SIDES) {
          t.pin(new ConeGeometry(0.026, 0.055, 4).rotateZ((s * Math.PI) / 2).scale(1, 1, 0.5).translate(-s * -0.03, 0, 0), 0x1a1418, { y: 1.505, out: 0.006 });
          for (let i = 0; i < 4; i++) t.add(shard(0.045, 0.15 - i * 0.022).rotateX(0.35 - i * 0.28).rotateZ(-s * (0.15 + i * 0.22)).translate(s * (0.17 + i * 0.045), 1.535 - i * 0.004, -0.09 + (i % 2) * 0.05), 'smoke');
          for (let i = 0; i < 4; i++) t.add(shard(0.026, 0.085).rotateZ(-s * Math.PI * 0.42).translate(s * 0.79, 1.468 + 0.004 * i, -0.095 + i * 0.024), i % 2 ? 'glass' : 'smoke', `hand_${s > 0 ? 'l' : 'r'}`);
        }
        // Mirror glass grown over forearms and fists, shins and feet.
        t.cut({ mat: 0, keep: [arm(0.47, 0.95)], pad: (p) => 0.012 + 0.03 * Math.min(1, Math.max(0, (Math.abs(p.x) - 0.47) / 0.12)), drape: 3, facet: MIRROR, lip: 0 });
        t.cut({ mat: 0, keep: [below(0.44)], pad: 0.022, drape: 2, facet: MIRROR, lip: 0 });
        // The chandelier on his shirt front.
        t.pin(new TorusGeometry(0.055, 0.006, 5, 16).rotateX(Math.PI / 2.4), BRASS, { y: 1.27, out: 0.022 });
        for (const k of [-1, 0, 1]) t.pin(new OctahedronGeometry(0.024, 0).scale(1, 1.7, 1), 'chandelier', { x: k * 0.045, y: 1.215 - (k ? 0 : 0.03), out: 0.02 });
      });
      return true;
    }
    case 'souffleur':
      // M16 board: the prompter in a long plum coat, a white mirror mask, a fan crest of glass behind the head, violet
      // ribbons trailing from the shoulders. He hovers (`poseZombie`).
      wear((t) => {
        const PLUM = 0x54255f, DEEP = 0x35173f;
        t.hang({ mat: PLUM, top: 1.0, hem: 0.3, half: 2.85, pad: 0.03, flare: 0.13, fold: 0.02, folds: 9, jag: 0.12, cols: 34 });
        t.cut({ mat: PLUM, keep: [above(0.97), sleeves(0.66), neckline(1.56, 0.1, 0.1)], pad: 0.02, drape: 7, trim: [[(p) => (p.z > 0 ? 0.012 - Math.abs(p.x) : -1), DEEP], [(p) => 0.02 - Math.abs(Math.abs(p.x) - 0.64), DEEP]] });
        t.cut({ mat: DEEP, keep: [TORSO, stripe(1.0, 0.026)], pad: 0.032, drape: 4 });
        t.cut({ mat: DEEP, keep: [(p) => 0.17 - Math.hypot(p.x, p.z + 0.05), above(1.495), below(1.62), (p) => 0.6 * -p.z + 0.07 - Math.max(0, p.y - 1.55)], pad: 0.036, drape: 6 });
        // The mask is his face, evened out: white porcelain, dark eyes, a painted tear.
        t.cut({ mat: 0xece6da, keep: [(p) => p.z - 0.012, above(1.605), below(1.79)], pad: 0.012, drape: 10, grime: 0.25 });
        for (const s of SIDES) { const eye = t.on({ x: s * 0.034, y: 1.712, out: 0.001 }); t.pin(new SphereGeometry(0.02, 10, 6).scale(1.15, 0.62, 0.35), 0x120c14, eye).pin(new SphereGeometry(0.0065, 6, 5).translate(0, 0, 0.006), 'chandelier', eye); }
        t.pin(new ConeGeometry(0.007, 0.05, 4).scale(1, 1, 0.4), 0x7a2a8a, { x: 0.034, y: 1.672 });
        t.pin(new BoxGeometry(0.045, 0.006, 0.004), 0x7a1a34, { y: 1.638 });
        // The crest: broken mirror blades in a half circle, long and short in turn.
        for (let i = -4; i <= 4; i++) {
          const len = i % 2 ? 0.27 : 0.35, blade = new Shape();
          blade.moveTo(-0.016, 0.06); blade.lineTo(0.016, 0.06); blade.lineTo(0.058, len * 0.82); blade.lineTo(0.012 * (i % 3), len); blade.lineTo(-0.058, len * 0.86); blade.lineTo(-0.016, 0.06);
          t.shards(new ExtrudeGeometry(blade, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, (i % 2) * 0.01).rotateZ(-i * 0.36).rotateX(-0.22).translate(0, 1.7, -0.115), MIRROR, 'Head');
        }
        for (const a of [2.35, 2.9, 3.4, 3.95]) t.hang({ mat: 0xb9b4d4, top: 1.02, hem: 0.36 + 0.09 * Math.sin(a * 5), at: a, half: 0.11, pad: 0.055, flare: 0.16, fold: 0.012, folds: 1, cols: 3, jag: 0.03 });
      });
      return true;
    case 'wurzler': case 'brigade':
      return alexMobs(c, kind);
    case 'teeifrit':
      return teaSpirit(c);
    case 'baklava': case 'hauptgericht':
      return pastry(c, kind === 'hauptgericht');
    case 'revueTails': case 'revueUsher': case 'revuePage': case 'revueHand': case 'revueTray':
      return revue(c, kind);
    case 'festShirt': case 'festMug':
      // M18 Zecher on `fest` maps: a stained shirt over the rags and a mug in the right hand; the Brocken only the mug.
      mug(c, kind === 'festMug' ? 1.25 : 1);
      if (kind === 'festShirt') wear((t) => {
        const LINEN = 0xd8d0ba, stain = (x: number, y: number, r: number): Field => (p) => (p.z > 0 ? r - Math.hypot(p.x - x, p.y - y) - 0.008 * Math.sin(Math.atan2(p.x - x, p.y - y) * 5) : -1);
        t.cut({ mat: LINEN, keep: [torn(0.93, 0.03, 3), sleeves(0.37), neckline(1.54, 0.1, 0.105)], pad: 0.018, drape: 6, grime: 1, trim: [[stain(0.05, 1.27, 0.045), 0xa8884a], [stain(-0.07, 1.12, 0.035), 0xa8884a], [stain(0.02, 1.05, 0.022), 0x8a5a3a]] });
        t.cut({ mat: 0x6a4a30, keep: [above(0.99), below(1.62), braces(0.1, 0.017), TORSO], pad: 0.024, drape: 5 });
        belt(t, 0.975, LEATHER, BRASS, 0.02, 0.028);
      });
      return true;
    default:
      return false;
  }
}

/** M15: the Wurzler in a garden apron, roots grown round his limbs; the Brigadeghul in a Blaumann. */
function alexMobs(c: GearCtx, kind: 'wurzler' | 'brigade'): boolean {
  const { wear, mountAlex } = c;
  if (kind === 'wurzler') {
    mountAlex('neck_01', sunflowerHead(0.05, 0.05), 0.02);
    wear((t) => {
      const MOSS = 0x64753e, ROOT = 0x5c4226, BARK = 0x3f2c18;
      // Bib, straps and apron with a pocket.
      t.cut({ mat: MOSS, keep: [above(1.0), below(1.36), (p) => 0.135 - Math.abs(p.x), front], pad: 0.02, drape: 6, grime: 1, trim: [[stripe(1.345, 0.012), 0x48562c]] });
      t.cut({ mat: 0x48562c, keep: [above(1.33), below(1.62), braces(0.105, 0.015), TORSO], pad: 0.018, drape: 3 }).cut({ mat: 0x48562c, keep: [above(1.02), below(1.4), braces(0.02, 0.016), TORSO, without(front)], pad: 0.016, drape: 3 });
      t.hang({ mat: MOSS, top: 1.0, hem: 0.5, at: 0, half: 0.95, pad: 0.028, flare: 0.05, folds: 3, jag: 0.05, grime: 1, trim: [[both(above(0.72), below(0.88), (p) => 0.08 - Math.abs(p.x)), 0x56663a]] });
      t.cut({ mat: ROOT, keep: [TORSO, stripe(0.995, 0.02)], pad: 0.034, drape: 3 });
      // Roots wind round the arms, over the back and up to the flower.
      for (const s of SIDES) {
        t.coil(s, 0.27, 0.72, 3.2, 0.0135, ROOT, s * 0.7, 0.002).coil(s, 0.36, 0.74, -2.4, 0.01, BARK, s * 1.9, 0.006);
        t.cord([t.on({ x: s * 0.12, y: 1.05, from: 'back' }).p, t.on({ x: s * 0.13, y: 1.2, from: 'back', out: 0.004 }).p, t.on({ x: s * 0.075, y: 1.33, from: 'back', out: 0.004 }).p, t.on({ x: s * 0.09, y: 1.45, from: 'back', out: 0.006 }).p, t.on({ x: s * 0.03, y: 1.54, from: 'back', out: 0.01 }).p], 0.014, ROOT, 18);
        t.cord([t.on({ x: s * 0.2, y: 1.42, from: 'back' }).p, t.on({ x: s * 0.13, y: 1.38, from: 'back', out: 0.006 }).p, t.on({ x: s * 0.06, y: 1.42, from: 'back', out: 0.008 }).p, t.on({ x: s * 0.01, y: 1.5, from: 'back', out: 0.01 }).p], 0.011, BARK, 14);
        for (const [x, y, r] of [[0.13, 1.21, 0.5], [0.09, 1.42, -0.4], [0.16, 1.4, 1.1]] as const) t.pin(new SphereGeometry(0.036, 7, 5).scale(1, 0.55, 0.16).translate(0.034, 0, 0), 0x5f8a34, { x: s * x, y, from: 'back', out: 0.014, roll: r + (s < 0 ? Math.PI / 2 : 0) });
      }
    });
    return true;
  }
  wear((t) => {
    const BLAU = 0x35589c, SEAM = 0x24407a;
    t.cut({ mat: BLAU, keep: [torn(0.36, 0.05, 4), (p) => 0.27 - Math.abs(p.x), (p) => (p.z > 0 ? 1.37 : 1.22) + 0.5 * Math.min(0, 0.09 - Math.abs(p.x)) - p.y], pad: 0.018, drape: 6, grime: 0.9, trim: [[stripe(1.36, 0.011), SEAM], [stripe(0.985, 0.012), SEAM]] });
    t.cut({ mat: BLAU, keep: [above(1.17), below(1.62), braces(0.088, 0.02), TORSO], pad: 0.022, drape: 4 });
    t.pin(new BoxGeometry(0.1, 0.085, 0.008), SEAM, { y: 1.255, out: 0.001 });
    buttons(t, [-0.088, 0.088], [1.345]);
    t.cut({ mat: 0xa8281e, keep: [arm(0.3, 0.365), (p) => p.x], pad: 0.012, drape: 2 });
    // Work cap, its peak pulled down.
    t.add(new CylinderGeometry(0.108, 0.1, 0.055, 18).translate(0, 1.79, -0.015), BLAU, 'Head').add(new SphereGeometry(0.108, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1).translate(0, 1.817, -0.015), BLAU, 'Head');
    t.add(new CylinderGeometry(0.1, 0.11, 0.01, 16, 1, false, -1.05, 2.1).scale(1, 1, 1.35).rotateX(0.24).translate(0, 1.757, 0.035), SEAM, 'Head');
  });
  return true;
}

/** M18: the tea spirit: waistcoat and jewellery over the body, below the waist it turns to steam out of a samovar. */
function teaSpirit(c: GearCtx): boolean {
  const { mount, wear } = c;
  // Steam: a twisted tail from the samovar's lid into the waist.
  const tail: Vector2[] = [];
  for (let i = 0; i <= 26; i++) { const k = i / 26; tail.push(new Vector2(0.085 + 0.125 * k ** 1.7, -0.3 + 0.42 * k)); }
  const swirl = new LatheGeometry(tail, 30), pos = swirl.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), a = Math.atan2(pos.getX(i), pos.getZ(i)), r = Math.hypot(pos.getX(i), pos.getZ(i)) * (1 + 0.2 * Math.sin(a * 3 + y * 15) * Math.min(1, (0.14 - y) * 6));
    pos.setXYZ(i, Math.sin(a) * r + 0.02 * Math.sin(y * 16), y, Math.cos(a) * r * 0.86);
  }
  swirl.computeVertexNormals();
  /** Wisps that curl off the smoke. */
  const wisp = (a: number, len: number, y0: number, thick: number): Part => {
    const pts: Vector3[] = [];
    for (let i = 0; i <= 10; i++) { const k = i / 10, r = 0.14 + 0.09 * Math.sin(k * 2.6) + 0.05 * k, f = a + k * 3.4; pts.push(V(Math.sin(f) * r, y0 + len * k, Math.cos(f) * r)); }
    const g = new TubeGeometry(new CatmullRomCurve3(pts), 22, thick, 7, false), q = g.attributes.position!, c = new CatmullRomCurve3(pts), v = new Vector3();
    // Thick in the middle, drawn out to points.
    for (let i = 0; i < q.count; i++) { const k = Math.floor(i / 8) / 22, m = c.getPointAt(Math.min(1, k)); v.fromBufferAttribute(q, i).sub(m).multiplyScalar(0.06 + Math.sin(Math.min(1, k) * Math.PI) ** 0.8).add(m); q.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    return [g, 'steam'];
  };
  mount('pelvis', [
    [tf(new CylinderGeometry(0.15, 0.19, 0.07, 18), 0, -0.9, 0), 'brass'],
    [tf(new CylinderGeometry(0.07, 0.11, 0.16, 14), 0, -0.79, 0), 'brass'],
    [tf(new SphereGeometry(0.25, 20, 14).scale(1, 1.15, 1), 0, -0.48, 0), 'brass'],
    [tf(new TorusGeometry(0.252, 0.018, 6, 24), 0, -0.48, 0, Math.PI / 2), 'tea'],
    [tf(new CylinderGeometry(0.15, 0.19, 0.05, 18, 1, true), 0, -0.235, 0), 'brass'],
    [tf(new TorusGeometry(0.15, 0.012, 5, 20), 0, -0.21, 0, Math.PI / 2), 'rust'],
    [tf(new CylinderGeometry(0.018, 0.018, 0.14, 8), 0, -0.62, 0.27, Math.PI / 2), 'brass'],
    [tf(new SphereGeometry(0.025, 8, 6), 0, -0.62, 0.34), 'tea'],
    ...SIDES.map((sd): Part => [tf(new TorusGeometry(0.05, 0.012, 5, 12), sd * 0.27, -0.42, 0, 0, Math.PI / 2), 'brass']),
  ]);
  mount('pelvis', [[swirl, 'steam'], wisp(0.3, 0.44, -0.27, 0.024), wisp(1.4, 0.3, -0.2, 0.016), wisp(2.5, 0.36, -0.24, 0.026), wisp(3.6, 0.42, -0.16, 0.015), wisp(4.6, 0.47, -0.27, 0.022)]);
  for (const sd of ['l', 'r']) mount(`hand_${sd}`, [
    [tf(new CylinderGeometry(0.034, 0.025, 0.085, 10), 0, -0.08, 0.05), 'tea'],
    [tf(new CylinderGeometry(0.052, 0.052, 0.01, 14), 0, -0.125, 0.05), 'brass'],
    [tf(new TorusGeometry(0.035, 0.004, 4, 14), 0, -0.04, 0.05, Math.PI / 2), 'brass'],
  ]);
  wear((t) => {
    const RUBY = 0x7a1f2c, GOLD = 0xd0a23a, edge = (p: Vector3): number => 0.05 + 0.05 * Math.min(1, Math.max(0, (p.y - 1.05) / 0.4));
    t.cut({
      mat: RUBY, keep: [above(1.09), sleeveless(0.19, 1.33), neckline(1.545, 0.06, 0.12), (p) => Math.max(-0.01 - p.z, Math.abs(p.x) - edge(p))], pad: 0.018, drape: 5, grime: 0.3,
      trim: [[(p) => (p.z > -0.02 ? 0.011 - Math.abs(Math.abs(p.x) - edge(p) - 0.013) : -1), GOLD], [stripe(1.102, 0.013), GOLD], [(p) => (p.y > 1.31 ? 0.011 - Math.abs(Math.abs(p.x) - 0.179) : -1), GOLD]],
    });
    t.cut({ mat: 0xc87a2a, keep: [stripe(1.0, 0.062), TORSO], pad: 0.022, drape: 4, grime: 0.5, trim: [[stripe(1.055, 0.007), GOLD], [stripe(0.945, 0.007), GOLD], [stripe(1.0, 0.006, 0.25), 0x8a4a18]] });
    t.pin(new OctahedronGeometry(0.026, 0).scale(1, 1.2, 0.5), 'tea', { y: 1.0, out: 0.004 }).pin(new TorusGeometry(0.03, 0.006, 5, 14), GOLD, { y: 1.0, out: 0.003 });
    for (const [a, b] of [[0.315, 0.35], [0.6, 0.69]] as const) t.cut({ mat: GOLD, keep: [arm(a, b)], pad: 0.012, drape: 2, grime: 0.6 });
    t.cut({ mat: GOLD, keep: [stripe(1.735, 0.014, 0)], pad: 0.01, drape: 4, grime: 0.4 }).pin(new OctahedronGeometry(0.017, 0).scale(1, 1.4, 0.5), 'tea', { y: 1.738, out: 0.003 });
    // A necklace of coins.
    for (let i = -3; i <= 3; i++) t.pin(new CylinderGeometry(0.0125, 0.0125, 0.005, 10).rotateX(Math.PI / 2), GOLD, { x: i * 0.024, y: 1.45 - 0.045 * Math.cos(i * 0.45), out: 0.004 });
  });
  return true;
}

/** A cross-section of a pastry block: centre, half sizes. */
interface Slab { c: Vector3; a: number; b: number }
/** A block with cut corners lofted through `rings` (`along` y: a = x, b = z; along x: a = y, b = z), closed at both ends (`caps`). */
function block(rings: Slab[], along: 'x' | 'y', caps = true): BufferGeometry {
  const turn = [0, 38, 52, 90, 128, 142, 180, 218, 232, 270, 308, 322, 360].map((a) => (a * Math.PI) / 180), n = turn.length - 1, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const pt = (r: Slab, j: number): Vector3 => {
    const c = Math.cos(turn[j]!), s = Math.sin(turn[j]!), m = 1 / Math.max(Math.abs(c), Math.abs(s)), u = c * m * r.a, w = s * m * r.b;
    return along === 'y' ? new Vector3(r.c.x + w * (r.a / r.b), r.c.y, r.c.z + u * (r.b / r.a)) : new Vector3(r.c.x, r.c.y + u, r.c.z + w);
  };
  rings.forEach((r, i) => { for (let j = 0; j <= n; j++) { const p = pt(r, j); pos.push(p.x, p.y, p.z); uv.push((j / 3) % 1.0001, i / (rings.length - 1)); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  if (caps) for (const e of [0, rings.length - 1]) {
    const r = rings[e]!, m = pos.length / 3;
    pos.push(r.c.x, r.c.y, r.c.z); uv.push(0.5, 0.5);
    for (let j = 0; j <= n; j++) { const p = pt(r, j); pos.push(p.x, p.y, p.z); uv.push(0.5 + 0.5 * Math.cos(turn[j]!), 0.5 + 0.5 * Math.sin(turn[j]!)); }
    for (let j = 0; j < n; j++) idx.push(...(e ? [m, m + 1 + j, m + 2 + j] : [m, m + 2 + j, m + 1 + j]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // Outwards.
  const p0 = V(pos[idx[0]! * 3]!, pos[idx[0]! * 3 + 1]!, pos[idx[0]! * 3 + 2]!), p1 = V(pos[idx[1]! * 3]!, pos[idx[1]! * 3 + 1]!, pos[idx[1]! * 3 + 2]!), p2 = V(pos[idx[2]! * 3]!, pos[idx[2]! * 3 + 1]!, pos[idx[2]! * 3 + 2]!);
  if (p1.clone().sub(p0).cross(p2.clone().sub(p0)).dot(p0.clone().sub(rings[0]!.c)) < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2]!, idx[k + 1]!];
  const flat = g.setIndex(idx).toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/**
 * M18: the Baklava-Brocken and Das Hauptgericht (`boss`): filo slabs with honey between them all over the body; they
 * bend with it, so no body shows. Gear [0] is the Brocken's silver tray (hangs from its top edge, swings aside while
 * open) or the boss's meat spit, which he turns in the right hand (his tray is in the left).
 */
function pastry(c: GearCtx, boss: boolean): boolean {
  const { mount, wear } = c;
  if (boss) {
      mount('hand_r', [
        // Held upright like a torch: the rod through the fist, the meat cone above it.
        [tf(new CylinderGeometry(0.022, 0.022, 1.2, 6), 0, 0.35, 0.04), 'steel'],
        [tf(new CylinderGeometry(0.18, 0.1, 0.55, 12), 0, 0.45, 0.04), 'meat'],
        ...[0.3, 0.45, 0.6].map((y): Part => [tf(new TorusGeometry(0.11 + (y - 0.3) * 0.13, 0.014, 4, 14), 0, y, 0.04, Math.PI / 2), 'filo']),
        [tf(new SphereGeometry(0.05, 8, 6), 0, 0.97, 0.04), 'brass'],
        [tf(new CylinderGeometry(0.1, 0.1, 0.02, 12), 0, 0.15, 0.04), 'steel'],
      ]);
      mount('hand_l', [
        [tf(new CylinderGeometry(0.3, 0.3, 0.02, 20), 0, -0.06, 0.12), 'silver'],
        [tf(new TorusGeometry(0.3, 0.014, 4, 22), 0, -0.05, 0.12, Math.PI / 2), 'brass'],
        ...[[-0.1, -0.06], [0.08, -0.1], [0, 0.1], [0.12, 0.08]].map(([x, z]): Part => [tf(new BoxGeometry(0.1, 0.05, 0.1), x!, -0.02, 0.12 + z!, 0, 0.4), 'filo']),
      ]);
  } else mount('spine_03', [
    [tf(new CylinderGeometry(0.34, 0.34, 0.025, 28), 0, -0.34, 0, Math.PI / 2), 'silver'],
    [tf(new TorusGeometry(0.34, 0.016, 6, 32), 0, -0.34, 0.012), 'brass'],
    [tf(new TorusGeometry(0.22, 0.008, 5, 26), 0, -0.34, 0.016), 'brass'],
    [tf(new SphereGeometry(0.03, 10, 8), 0, -0.34, 0.02), 'brass'],
  ], 0.16, 0.42);
  mount('neck_01', [
    [tf(new BoxGeometry(0.34, 0.28, 0.3), 0, 0.16, 0.02), 'filo'],
    ...[0.08, 0.17, 0.25].map((y): Part => [tf(new BoxGeometry(0.352, 0.022, 0.312), 0, y, 0.02), 'honey']),
    ...[[-0.1, 0.06], [0.04, -0.05], [0.11, 0.08], [-0.03, 0.1], [0.08, -0.08]].map(([x, z]): Part => [tf(new BoxGeometry(0.04, 0.025, 0.04), x!, 0.31, z!, 0, x! * 6), 'pistachio']),
    ...SIDES.map((sd): Part => [tf(new SphereGeometry(0.034, 10, 8), sd * 0.075, 0.18, 0.175), 'acid']),
    [tf(new BoxGeometry(0.16, 0.03, 0.02), 0, 0.09, 0.172), 'dark'],
  ]);
  wear((t) => {
    // Honey all over the body under the slabs, so the joints show honey and never a ghoul.
    t.cut({ mat: 0xb86a14, keep: [below(1.56)], pad: 0.012, drape: 2, grime: 0.6 });
    /** Slabs from `from` to `to` with honey in between. */
    const stack = (n: number, along: 'x' | 'y', at: (k: number) => Slab, w: (p: Vector3) => ReturnType<typeof t.body.near>): void => {
      for (let i = 0; i < n; i++) {
        const k0 = i / n, k1 = (i + 0.84) / n, k2 = (i + 1) / n, grow = 1 + 0.035 * Math.sin(i * 2.7);
        const r = (k: number, g: number): Slab => { const s = at(k); return { c: s.c, a: s.a * g, b: s.b * g }; };
        t.add(block([r(k0, grow), r((k0 + k1) / 2, grow * 1.02), r(k1, grow)], along), 'filo', w);
        t.add(block([r(k1 - 0.01, 0.95), r(k2 + 0.01, 0.95)], along, false), 'honey', w);
      }
    };
    const hang = (p: Vector3): ReturnType<typeof t.body.near> => t.body.hanging(p);
    stack(7, 'y', (k) => ({ c: V(0, 0.9 + 0.68 * k, -0.02), a: 0.215 + 0.05 * Math.sin(k * Math.PI * 0.75), b: 0.16 + 0.028 * Math.sin(k * Math.PI) }), hang);
    for (const s of SIDES) {
      const side = s > 0 ? 'l' : 'r', near = (p: Vector3): ReturnType<typeof t.body.near> => t.body.near(V(p.x, 1.455, -0.07));
      stack(3, 'x', (k) => ({ c: V(s * (0.2 + 0.23 * k), 1.45, -0.07), a: 0.115 - 0.015 * k, b: 0.115 - 0.015 * k }), near);
      stack(3, 'x', (k) => ({ c: V(s * (0.49 + 0.2 * k), 1.45, -0.075), a: 0.085, b: 0.085 }), near);
      t.add(new SphereGeometry(0.082, 12, 9).scale(1.15, 0.95, 1).translate(s * 0.78, 1.452, -0.06), 'honey', `hand_${side}`);
      stack(3, 'y', (k) => ({ c: V(s * 0.122, 0.89 - 0.3 * k, -0.03), a: 0.122 - 0.016 * k, b: 0.142 - 0.024 * k }), hang);
      stack(3, 'y', (k) => ({ c: V(s * 0.114, 0.52 - 0.44 * k, -0.07), a: 0.1 - 0.02 * k, b: 0.112 - 0.024 * k }), hang);
      t.add(new BoxGeometry(0.15, 0.09, 0.25).translate(s * 0.115, 0.045, 0.01), 'filo', `foot_${side}`);
    }
    // Honey drips over the front, pistachio on the shoulders.
    for (const [x, y, l] of [[-0.15, 1.36, 2.6], [0.05, 1.18, 2.2], [0.16, 1.4, 1.9], [-0.07, 1.05, 1.7]] as const) t.add(new SphereGeometry(0.024, 8, 6).scale(1, l, 0.7).translate(x, y, 0.175), 'honey', hang);
    for (const [x, z] of [[-0.17, 0.05], [-0.13, -0.08], [0.15, 0.02], [0.19, -0.06]] as const) t.add(new BoxGeometry(0.042, 0.026, 0.042).rotateY(x * 9).translate(x, 1.592, z), 'pistachio', hang);
  });
  return true;
}

/** A beer mug with a handle and foam in the right hand. */
function mug(c: GearCtx, s: number): void {
  c.mount('hand_r', [
    [tf(new CylinderGeometry(0.052 * s, 0.047 * s, 0.14 * s, 14), 0, -0.08, 0.065), 'beer'],
    [tf(new TorusGeometry(0.036 * s, 0.009 * s, 6, 14), 0.075 * s, -0.08, 0.065), 'beer'],
    [tf(new CylinderGeometry(0.054 * s, 0.054 * s, 0.022 * s, 14), 0, -0.08 + 0.075 * s, 0.065), 'shirt'],
    ...[0, 1, 2, 3].map((i): Part => [tf(new SphereGeometry(0.024 * s, 8, 6), Math.sin(i * 1.7) * 0.028 * s, -0.08 + 0.09 * s, 0.065 + Math.cos(i * 1.7) * 0.028 * s), 'shirt']),
  ]);
}

/** M16: 1920s dress for the plain Zeitlose on `revue` maps. */
function revue(c: GearCtx, kind: 'revueTails' | 'revueUsher' | 'revuePage' | 'revueHand' | 'revueTray'): boolean {
  const { wear } = c;
  const RED = 0x8f1f36, GOLD = 0xcaa23c;
  /** A closed red uniform jacket with gold piping. */
  const uniform = (t: Tailor, hem: number, arms = 0.66): void => {
    t.cut({
      mat: RED, keep: [above(hem), sleeves(arms), neckline(1.555, 0.03, 0.085)], pad: 0.019, drape: 6, grime: 0.6,
      trim: [[(p) => 0.011 - Math.abs(Math.abs(p.x) - arms + 0.02), GOLD], [(p) => 0.009 - Math.abs(p.y - hem - 0.013), GOLD], [(p) => (p.z > 0 && p.y < 1.5 ? 0.005 - Math.abs(p.x) : -1), 0x5a1222]],
    });
    t.cut({ mat: RED, keep: [(p) => 0.125 - Math.hypot(p.x, p.z + 0.045), above(1.515), below(1.575)], pad: 0.022, drape: 4, trim: [[above(1.562), GOLD]] });
    buttons(t, [-0.052, 0.052], [1.1, 1.18, 1.26, 1.34, 1.42], GOLD);
  };
  wear((t) => {
    switch (kind) {
      case 'revueTails': {
        const TUX = 0x201d26, gap = (p: Vector3): number => 0.03 + 0.055 * Math.min(1, Math.max(0, (p.y - 1.03) / 0.35));
        t.cut({ mat: 0xe2dccf, keep: [above(0.98), (p) => 0.125 - Math.abs(p.x), front, neckline(1.56, 0.02, 0.085)], pad: 0.01, drape: 5, grime: 0.8 });
        t.cut({ mat: 0xe2dccf, keep: [arm(0.655, 0.69)], pad: 0.012, drape: 2 });
        t.cut({
          mat: TUX, keep: [above(1.02), sleeves(0.665), neckline(1.56, 0.1, 0.1), (p) => Math.max(-0.01 - p.z, Math.abs(p.x) - gap(p))], pad: 0.021, drape: 6, grime: 0.5,
          trim: [[(p) => (p.z > -0.02 && p.y > 1.1 ? 0.024 - Math.abs(Math.abs(p.x) - gap(p) - 0.02) : -1), 0x3a3444]],
        });
        for (const s of SIDES) t.hang({ mat: TUX, top: 1.05, hem: 0.46, at: Math.PI - s * 0.5, half: 0.48, pad: 0.026, flare: 0.05, fold: 0.006, folds: 1, cols: 7, jag: 0.03 });
        for (const s of SIDES) t.pin(new ConeGeometry(0.021, 0.042, 4).rotateZ((s * Math.PI) / 2).scale(1, 1, 0.5).translate(s * 0.022, 0, 0), 0x9a1a30, { y: 1.525, out: 0.006 });
        buttons(t, [0], [1.12, 1.2, 1.28, 1.36], 0x201d26, 0.008);
        // A dented top hat, pushed back.
        const hat = (g: BufferGeometry): BufferGeometry => g.rotateX(-0.12).rotateZ(0.1).translate(-0.008, 1.775, -0.02);
        t.add(hat(new CylinderGeometry(0.1, 0.09, 0.17, 18, 3).translate(0, 0.095, 0)), TUX, 'Head').add(hat(new CylinderGeometry(0.155, 0.155, 0.01, 22).scale(1, 1, 1.12)), TUX, 'Head').add(hat(new CylinderGeometry(0.094, 0.093, 0.03, 18, 1, true).translate(0, 0.03, 0)), 0x9a1a30, 'Head');
        break;
      }
      case 'revueUsher':
        uniform(t, 0.98);
        belt(t, 1.005, 0x1d1a1c, GOLD, 0.02, 0.028);
        for (const s of SIDES) {
          t.pin(new BoxGeometry(0.11, 0.012, 0.062), GOLD, { x: s * 0.165, y: 1.7, z: -0.055, from: 'top', out: 0.007 });
        }
        pillbox(t, RED, GOLD, 0, 0.098);
        t.add(new CylinderGeometry(0.1, 0.108, 0.009, 16, 1, false, -1.0, 2.0).scale(1, 1, 1.3).rotateX(0.25).translate(0, 1.757, 0.03), 0x1a181a, 'Head');
        break;
      case 'revuePage':
        uniform(t, 1.06);
        t.cut({ mat: GOLD, keep: [(p) => (p.z > 0 && p.y > 1.08 && p.y < 1.44 ? 0.0045 - Math.abs(((p.y * 12.5) % 1) - 0.5) / 12.5 : -1), (p) => 0.052 - Math.abs(p.x)], pad: 0.0215, drape: 2, lip: 0 });
        pillbox(t, RED, GOLD, -0.3);
        // Chin strap.
        t.cord([[-0.09, 1.77, 0.0], [-0.088, 1.69, 0.045], [-0.05, 1.622, 0.075], [0, 1.606, 0.085], [0.05, 1.622, 0.075], [0.088, 1.69, 0.045], [0.09, 1.75, 0.0]].map(([x, y, z]) => V(x!, y!, z!)), 0.0045, 0x1a181a, 24, 'Head');
        break;
      case 'revueHand': {
        // The stagehand: a leather apron, a flat cap, a coil of rope over one shoulder.
        const HIDE = 0x6e5238;
        t.cut({ mat: HIDE, keep: [above(0.99), below(1.38), (p) => 0.15 - 0.25 * Math.max(0, p.y - 1.2) - Math.abs(p.x), front], pad: 0.018, drape: 7, grime: 1, trim: [[stripe(1.37, 0.01), LEATHER]] });
        t.hang({ mat: HIDE, top: 1.0, hem: 0.5, at: 0, half: 1.05, pad: 0.026, flare: 0.05, folds: 3, fold: 0.01, grime: 1, trim: [[both(above(0.74), below(0.9), (p) => 0.09 - Math.abs(p.x)), 0x5a4230]] });
        t.cut({ mat: LEATHER, keep: [(p) => p.y - (p.z > -0.02 ? 1.355 : 1.0), below(1.62), braces(0.098, 0.014), TORSO], pad: 0.016, drape: 3 });
        belt(t, 0.995, LEATHER, STEEL, 0.02, 0.034);
        // Rope, three turns from the left shoulder to the right hip.
        const loops: Vector3[][] = [];
        for (let i = 0; i < 3; i++) {
          const loop: Vector3[] = [], d = i * 0.034;
          for (const [x, y] of [[0.15, 1.5], [0.1, 1.4], [0.03, 1.27], [-0.05, 1.15], [-0.12, 1.06]] as const) loop.push(t.on({ x: x - d * 0.6, y: y - d * 0.5, out: 0.012 }).p);
          loop.push(t.on({ y: 1.04 - d * 0.6, from: 'right', out: 0.012 }).p);
          for (const [x, y] of [[-0.12, 1.08], [-0.05, 1.19], [0.03, 1.31], [0.1, 1.43], [0.15, 1.5]] as const) loop.push(t.on({ x: x - d * 0.6, y: y - d * 0.5, from: 'back', out: 0.012 }).p);
          loop.push(t.on({ x: 0.155 - d * 0.6, y: 1.8, z: -0.05, from: 'top', out: 0.012 }).p);
          loops.push(loop);
        }
        for (const loop of loops) t.add(new TubeGeometry(new CatmullRomCurve3(loop, true), 60, 0.0125, 6, true), 0xb8a47a);
        t.add(new SphereGeometry(0.118, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.48, 1.12).rotateX(0.1).translate(0, 1.768, -0.005), 0x4a443c, 'Head');
        t.add(new CylinderGeometry(0.09, 0.1, 0.012, 16, 1, false, -1.0, 2.0).scale(1, 1, 1.25).rotateX(0.2).translate(0, 1.765, 0.055), 0x39342e, 'Head');
        break;
      }
      case 'revueTray': {
        // The cigarette seller: a short red vest over the belly, a tray on a strap, a pillbox hat.
        t.cut({ mat: RED, keep: [above(1.19), sleeveless(0.185, 1.33), neckline(1.55, 0.08, 0.115), open(0.05, 0.09)], pad: 0.018, drape: 5, grime: 0.6, trim: [[(p) => 0.009 - Math.abs(p.y - 1.203), GOLD], [(p) => (p.z > -0.02 && Math.abs(p.x) < 0.125 ? 0.012 - (Math.abs(p.x) - 0.05) : -1), 0x6a1426]] });
        const y = 1.115, z = 0.36, W = 0.4, D = 0.2;
        const tray = (g: BufferGeometry, m: Mat): void => { t.add(g.translate(0, y, z), m, 'spine_01'); };
        tray(new BoxGeometry(W, 0.014, D), 0x5a3a20);
        for (const s of SIDES) { tray(tf(new BoxGeometry(0.012, 0.05, D), (s * W) / 2, 0.02, 0), GOLD); tray(tf(new BoxGeometry(W, 0.05, 0.012), 0, 0.02, (s * D) / 2), GOLD); }
        for (let i = 0; i < 8; i++) { const x = -0.15 + (i % 4) * 0.1, d = i < 4 ? -0.045 : 0.045; tray(tf(new BoxGeometry(0.062, 0.05, 0.03), x, 0.034, d, 0, 0.12 * Math.sin(i * 3)), [0xe8e0cc, 0xa8283a, 0x2f5a4a, 0xe8e0cc][(i * 3) % 4]!); tray(tf(new BoxGeometry(0.064, 0.014, 0.032), x, 0.05, d, 0, 0.12 * Math.sin(i * 3)), GOLD); }
        for (const s of SIDES) t.cord([t.on({ x: s * 0.06, y: 1.53, from: 'back', out: 0.012 }).p, V(s * 0.115, 1.575, -0.05), t.on({ x: s * 0.13, y: 1.47, out: 0.022 }).p, t.on({ x: s * 0.15, y: 1.33, out: 0.03 }).p, V(s * 0.19, 1.2, 0.24), V(s * 0.195, y + 0.03, z - 0.06)], 0.0085, 0x1f1a1c, 24);
        pillbox(t, RED, GOLD, 0.28);
        break;
      }
    }
  });
  return true;
}
