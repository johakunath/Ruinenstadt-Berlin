// Mech bodies (Quaternius mechs): the clock gear, the Turmwächter's tower, the mech clips and pose.

import { BoxGeometry, CylinderGeometry, LatheGeometry, Mesh, type Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { BOSS } from '../../data/enemies';
import { lerp } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';
import { alexKit, assemble as assembleAlex, domeParts, emblemParts, keyParts, type Part as AlexPart, shieldParts, tf as tfAlex } from '../enemies-alex';
import type { Materials } from '../materials';
import { BodyFit } from './fit';
import { assemble, gearKit, type Part, tf } from './kit';

/** H3: one kind's gear on a mech body; `bones` scales parts of the body away (Leela's head hull under the Turmwächter's tower). */
export interface MechSet { list: Object3D[]; shield: Object3D | null; key: Object3D | null; bones: Record<string, number>; sparks?: Object3D }
/** H3: the Turmwächter hides Leela's head hull and slims her neck so the shaft can taper (gear mounted after keeps its size). */
export const TOWER_BONES: Record<string, number> = { Neck: 0.55, Head: 0.09 };

/**
 * H3 (Johannes, 2026-11-19): the Turmwächter on Leela, built as the Fernsehturm on two mech legs (bust X03, the
 * H2 look): her head hull hidden, a ribbed shaft over torso and neck that tapers up, the steel sphere on top with
 * its lit cyan window ring, the red-and-white antenna with the beacon, cyan sparks round the top of the shaft
 * (`sparks`, they flicker). Built in Leela's rest pose (`EnemyView.inRest`), fitted to her torso and neck.
 */
export function towerGear(model: Object3D, materials: Materials, castShadow: boolean): MechSet {
  const k = gearKit(materials);
  const fit = new BodyFit(model);
  const list: Object3D[] = [];
  const mount = (name: string, parts: Part[]): Object3D | undefined => {
    const b = model.getObjectByName(name);
    if (!b) return undefined;
    const g = assemble(k, parts, castShadow, undefined, true);
    const p = fit.at(name);
    for (const c of g.children) (c as Mesh).geometry.translate(-p.x, -p.y, -p.z);
    g.position.copy(p);
    model.add(g);
    b.attach(g);
    list.push(g);
    return g;
  };
  // The shaft: a lathe that tapers upwards and holds every torso and neck vertex at each height (never narrower
  // below than above), ribbed like the tower's rings.
  const torso = fit.box(['Torso', 'Chest']), neck = fit.box(['Neck']);
  const cx = 0, cz = (torso.c.z + neck.c.z) / 2;
  const inside = new Set(['Body', 'Torso', 'Chest', 'Neck']);
  const need = (y: number): number => {
    let r = 0;
    fit.pts.forEach((q, i) => { if (inside.has(fit.bone[i]!) && Math.abs(q.y - y) < 0.07) r = Math.max(r, Math.hypot(q.x - cx, q.z - cz)); });
    return r;
  };
  const y0 = torso.min.y - 0.06, top = neck.max.y + 0.42, N = 14;
  const prof = Array.from({ length: N + 1 }, (_, i): [number, number] => { const y = lerp(y0, top + 0.05, i / N); return [Math.max(lerp(0.36, 0.2, i / N), need(y) + 0.03), y]; });
  for (let i = N - 1; i >= 0; i--) prof[i]![0] = Math.max(prof[i]![0], prof[i + 1]![0]);
  const rAt = (y: number): number => { const f = Math.min(N, Math.max(0, ((y - y0) / (top + 0.05 - y0)) * N)), i = Math.min(N - 1, Math.floor(f)); return lerp(prof[i]![0], prof[i + 1]![0], f - i); };
  const section = (ya: number, yb: number, ribs: number): Part[] => {
    const pts = prof.filter(([, y]) => y > ya && y < yb).map(([r, y]) => new Vector2(r, y));
    pts.unshift(new Vector2(rAt(ya), ya));
    pts.push(new Vector2(rAt(yb), yb));
    const out: Part[] = [[new LatheGeometry(pts, 20).translate(cx, 0, cz), 'shaft']];
    for (let i = 0; i < ribs; i++) {
      const y = lerp(ya, yb, (i + 0.5) / ribs);
      out.push([tf(new TorusGeometry(rAt(y) + 0.01, 0.016, 4, 22), cx, y, cz, Math.PI / 2), 'hair']);
    }
    return out;
  };
  // The lower shaft rides the torso (the legs come out of it like hips); the upper shaft and the sphere the neck.
  const split = torso.max.y + 0.05;
  mount('Torso', [
    ...section(y0, split + 0.04, 4),
    // A dark ring where the shaft meets the legs.
    [tf(new TorusGeometry(rAt(y0) + 0.01, 0.035, 5, 22), cx, y0 + 0.02, cz, Math.PI / 2), 'dark'],
  ]);
  const r1 = rAt(top);
  const R = Math.max(0.46, r1 * 2), cy = top + R * 0.72;
  const eye = R * 0.12, er = Math.sqrt(R * R - eye * eye);
  const sphere: Part[] = [
    ...section(split, top + 0.05, 6),
    [new SphereGeometry(R, 24, 16).translate(cx, cy, cz), 'tower'],
    // The window ring just above the sphere's middle, split by dark frames; seams above and below it.
    [tf(new CylinderGeometry(er + 0.012, er + 0.012, 0.1, 28, 1, true), cx, cy + eye, cz), 'window'],
    ...Array.from({ length: 16 }, (_, n): Part => {
      const a = (n / 16) * Math.PI * 2;
      return [tf(new BoxGeometry(0.02, 0.11, 0.022), cx + Math.sin(a) * (er + 0.016), cy + eye, cz + Math.cos(a) * (er + 0.016), 0, a), 'dark'];
    }),
    ...[eye + 0.085, eye - 0.085, eye + 0.2, -R * 0.45].map((y): Part => [tf(new TorusGeometry(Math.sqrt(Math.max(0.01, R * R - y * y)) + 0.003, 0.009, 4, 28), cx, cy + y, cz, Math.PI / 2), 'dark']),
    // The antenna: a drum on the cap, the mast with red-and-white sections, the lit beacon.
    [tf(new CylinderGeometry(0.1, 0.13, 0.1, 14), cx, cy + R + 0.01, cz), 'tower'],
    [tf(new CylinderGeometry(0.022, 0.034, 0.8, 6), cx, cy + R + 0.46, cz), 'white'],
    ...[0.24, 0.42, 0.6].map((y): Part => [tf(new CylinderGeometry(0.032, 0.036, 0.09, 6), cx, cy + R + y, cz), 'red']),
    [tf(new SphereGeometry(0.04, 8, 6), cx, cy + R + 0.88, cz), 'beacon'],
  ];
  mount('Neck', sphere);
  // Cyan sparks jump round the top of the shaft under the sphere (their own mesh, they flicker: `sparks`).
  const bolt = (pts: Array<[number, number, number]>): Part[] => pts.slice(1).map((q, n): Part => {
    const a = new Vector3(...pts[n]!), b = new Vector3(...q), d = b.clone().sub(a);
    const g = new CylinderGeometry(0.012, 0.012, d.length(), 4).applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()));
    return [g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), 'cyan'];
  });
  const zig = (a: number, y: number, h: number): Array<[number, number, number]> => [0, 1, 2, 3, 4].map((n): [number, number, number] => {
    const r = rAt(y) + 0.06 + n * 0.05, b = a + (n % 2 ? 0.12 : -0.05);
    return [cx + Math.sin(b) * r, y + h * (1 - n / 4), cz + Math.cos(b) * r];
  });
  const sparks = mount('Neck', [
    ...bolt(zig(1.3, top - 0.35, 0.45)), ...bolt(zig(-1.4, top - 0.3, 0.5)), ...bolt(zig(2.6, top - 0.1, 0.35)), ...bolt(zig(-2.4, top - 0.2, 0.4)),
  ]);
  return { list, shield: null, key: null, bones: TOWER_BONES, sparks };
}

/**
 * Mech clips (Quaternius Animated Mech Pack): the strike clip per body, where it lands and how far the
 * walk clip carries the body per second (looked at with `tools/enemy-sheet.mjs`, see the task handover).
 */
export const MECH = {
  // Leela's Kick: the leg is out from 0.55 to 0.67 of the clip; Mike's Punch: the fist is out from 0.5 to 0.62.
  mech: { strike: 'Kick', hit: 0.55, swipe: 0.12, walk: 1.1, run: 3 },
  mechBig: { strike: 'Punch', hit: 0.5, swipe: 0.12, walk: 1.5, run: 4 },
} as const;
export const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The view fields the function below uses. */
type MechGearView = Pick<EnemyView, 'castShadow' | 'glow' | 'materials'>;
/** The clock-face shield on the chest, a dome and chimney (Uhrwerkläufer) or the wind-up key (Großer), the emblem plate, a glowing lens. */
export function mechGear(v: MechGearView, model: Object3D, skin: 'mech' | 'mechBig'): MechSet {
  const k = alexKit(v.materials);
  model.updateMatrixWorld(true);
  const p = new Vector3();
  const list: Object3D[] = [];
  const at = (name: string, parts: AlexPart[], x: number, y: number, z: number): Object3D | null => {
    const b = model.getObjectByName(name);
    if (!b) return null;
    const g = assembleAlex(k, parts, v.castShadow);
    b.getWorldPosition(p);
    model.worldToLocal(p);
    g.position.set(p.x + x, p.y + y, p.z + z);
    model.add(g);
    b.attach(g);
    list.push(g);
    return g;
  };
  const big = skin === 'mechBig';
  // The shield hangs from its top edge so it can swing down when the guard opens.
  const r = big ? 0.85 : 0.42;
  // Mike punches with the right: his shield sits on the left of the chest.
  const shield = at('Chest', shieldParts(r).map(([g, m]): AlexPart => [tfAlex(g, 0, -r, 0), m]), big ? 0.45 : 0, big ? 0.55 : 0.32, big ? 0.85 : 0.5);
  let key: Object3D | null = null;
  if (big) {
    key = at('Chest', keyParts(1.1), 0, 0.2, -0.75);
    at('Chest', emblemParts(0.45).map(([g, m]): AlexPart => [tfAlex(g, 0, 0, 0, 0, 0, 0), m]), 0.75, 0.45, 0.45);
    at('Head', [[tfAlex(new SphereGeometry(0.09, 8, 6), 0.16, 0.1, 0.42), 'lens'], [tfAlex(new SphereGeometry(0.09, 8, 6), -0.16, 0.1, 0.42), 'lens']], 0, 0, 0);
  } else {
    at('Head', domeParts(0.34), 0, 0.46, 0);
    at('Chest', emblemParts(0.22).map(([g, m]): AlexPart => [tfAlex(g, 0, 0, 0, 0, Math.PI), m]), 0, 0.05, -0.42);
    at('Head', [[tfAlex(new SphereGeometry(0.11, 10, 8), 0, 0.15, 0.45), 'lens']], 0, 0, 0);
  }
  v.glow.push(k.lens);
  return { list, shield, key, bones: {} };
}

/** The view fields the function below uses. */
type MechView = Pick<EnemyView, 'anim' | 'inner' | 'key' | 'materials' | 'mechSet' | 'seed' | 'shield' | 'time'>;
/** Mechs: walk and run clips by speed, the strike clip posed from sim time, the shield swings aside while the guard is open. */
export function poseMech(v: MechView, e: Enemy, t: number, k: (typeof MECH)['mech' | 'mechBig'], dt: number): void {
  const a = v.anim!;
  const def = e.def;
  const lean = v.inner.rotation;
  let pitch = 0, sink = 0, spin = 0;
  const hitT = a.duration(k.strike) * k.hit, swipe = a.duration(k.strike) * k.swipe;
  switch (e.state) {
    case 'chase':
      // The clips' stride grows with the body (H3: the Turmwächter walks on Leela at 1.3).
      if (e.speed > k.run * def.scale * 0.6) a.loop('Run', 0.15, Math.min(2, e.speed / (k.run * def.scale)));
      else if (e.speed > 0.15) a.loop('Walk', 0.2, Math.min(2.4, Math.max(0.6, e.speed / (k.walk * def.scale))));
      else a.loop('Idle', 0.25);
      if (e.open > 0) pitch = 0.18;
      break;
    case 'windup':
      a.pose(k.strike, lerp(0, hitT, Math.min(1, t / def.windup)), 0.12);
      break;
    case 'strike':
      a.pose(k.strike, hitT + swipe * Math.min(1, t / def.active), 0.03);
      break;
    case 'recover':
      a.pose(k.strike, lerp(hitT + swipe, a.duration(k.strike), Math.min(1, t / def.recovery)), 0.05);
      break;
    case 'special': {
      const sp = e.sp;
      if (!sp) break;
      const w = Math.min(1, t / sp.wind), going = t >= sp.wind;
      const g = Math.min(1, Math.max(0, (t - sp.wind) / sp.go));
      if (sp.kind === 'charge') {
        if (going) a.loop('Run', 0.06, 2.2);
        else { a.loop('Idle', 0.15); pitch = 0.25 * w; }
      } else if (sp.kind === 'key') a.loop('Yes', 0.15, 1.4);
      else if (sp.kind === 'barrage') {
        // H3 Turmwächter: the tower leans back while the sphere charges, then fires the volley from it (a jolt per shell).
        a.loop('Idle', 0.15);
        pitch = going ? lerp(-0.22, 0, g) + 0.07 * Math.abs(Math.sin(((t - sp.wind) / BOSS.barrage.step) * Math.PI)) : -0.22 * w * (2 - w);
      } else if (sp.kind === 'ring') {
        // Crouches into its legs while the ring charges, then rises and turns once as the shots fly out.
        a.loop('Idle', 0.15);
        sink = going ? lerp(0.16, 0, g) : 0.16 * w;
        spin = going ? Math.PI * 2 * smooth(0, 1, g) : 0;
      } else if (sp.kind === 'bossSlam') {
        // Lifts a foot (the kick up to its peak) and stamps it down when the shock goes off, leaning into it.
        a.pose(k.strike, going ? lerp(hitT, a.duration(k.strike), g) : lerp(0, hitT, w), going ? 0.03 : 0.1);
        pitch = going ? lerp(0.2, 0, g) : -0.1 * w;
      } else a.loop('Idle', 0.15);
      break;
    }
    case 'stagger':
      a.pose('HitRecieve_1', (t / Math.max(0.01, e.staggerDur)) * a.duration('HitRecieve_1'), 0.04);
      break;
    case 'dead':
      a.pose('Death', t * 1.2, 0.06);
      break;
  }
  lean.x += (pitch - lean.x) * 0.3;
  lean.y = spin;
  v.inner.position.y += (-sink - v.inner.position.y) * 0.3;
  if (v.mechSet?.sparks) towerFx(v, e, v.mechSet.sparks);
  // Guard open: the dial swings down and out of the way; a little sway otherwise.
  if (v.shield) {
    const open = e.state !== 'dead' && (e.guardOpen ?? 0) > 0;
    v.shield.rotation.x += ((open ? 1.25 : 0.05 * Math.sin(v.time * 2)) - v.shield.rotation.x) * 0.2;
  }
  if (v.key) v.key.rotation.z += dt * (e.state === 'special' && e.sp?.kind === 'key' ? 9 : 1.2);
}

/** The view fields the function below uses. */
type TowerView = Pick<EnemyView, 'materials' | 'seed' | 'time'>;
/**
 * H3 Turmwächter: the sparks jump (on and off, a new place round the shaft every few frames); the window ring
 * flares while he charges a volley or a ring and dims when he dies.
 */
export function towerFx(v: TowerView, e: Enemy, sparks: Object3D): void {
  const step = Math.floor(v.time * 9 + v.seed * 7);
  sparks.visible = e.state !== 'dead' && Math.sin(step * 12.9898 + v.seed) * 43758.5 % 1 > -0.6;
  sparks.rotation.y = Math.sin(step * 7.31) * 0.5;
  const sp = e.state === 'special' ? e.sp : null;
  const charge = sp && (sp.kind === 'barrage' || sp.kind === 'ring') ? (e.stateT < sp.wind ? e.stateT / sp.wind : 1 - Math.min(1, (e.stateT - sp.wind) / sp.go) * 0.6) : 0;
  gearKit(v.materials).window.emissiveIntensity = e.state === 'dead' ? 0.3 : 2.4 + 0.3 * Math.sin(v.time * 3) + 3.2 * charge;
}
