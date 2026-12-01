// Code-built Alexanderplatz bodies: the Bauherr's scaffold on the Koloss, the Kernspeier, Koloss and Weltzeituhr poses.

import { BoxGeometry, CylinderGeometry, Group, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { lerp, lerpAngle } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import { CLOCK } from '../alex-world';
import type { EnemyView } from '../enemies';
import { CLOCK_LEG, KOLOSS, reachLeg } from '../enemies-alex';
import { groundY } from '../ground';
import type { Materials } from '../materials';
import { assemble, gearKit, type Part, tf } from './kit';
import { smooth } from './mech';

/**
 * M18 Der Ewige Bauherr on the Koloss slab (slab space, front +z): scaffold poles, ledgers and planks, green net on
 * the sides, a hi-vis band, a cream banner over the GDR one, a hard hat on the cab, and a cement mixer on the back
 * (turns like the clock ring did). Merged per material (`paint`): a few draws.
 */
export function bauherrSet(materials: Materials, castShadow: boolean, slab: Group): { group: Group; mixer: Group } {
  const k = gearKit(materials), K = KOLOSS;
  const X = K.slabW / 2 + 0.15, Z = K.slabD / 2 + 0.15, top = K.slabH + 0.75;
  const parts: Part[] = [];
  for (const x of [-X, X]) for (const z of [-Z, Z]) parts.push([tf(new CylinderGeometry(0.04, 0.04, top, 6), x, top / 2 + 0.1, z), 'steel']);
  for (const y of [1.3, 2.4, 3.5]) {
    for (const z of [-Z, Z]) parts.push([tf(new CylinderGeometry(0.03, 0.03, X * 2, 6), 0, y, z, 0, 0, Math.PI / 2), 'steel']);
    for (const x of [-X, X]) parts.push([tf(new CylinderGeometry(0.03, 0.03, Z * 2, 6), x, y, 0, Math.PI / 2), 'steel']);
  }
  for (const y of [1.25, 2.35]) parts.push([tf(new BoxGeometry(X * 2, 0.05, 0.3), 0, y, Z + 0.1), 'stagecloth']);
  for (const x of [-X - 0.02, X + 0.02]) parts.push([tf(new PlaneGeometry(Z * 2, top - 0.6).rotateY(Math.PI / 2), x, top / 2 + 0.3, 0), 'net']);
  parts.push([tf(new PlaneGeometry(X * 2, 1.3), 0, top - 0.8, -Z - 0.02), 'net']);
  parts.push([tf(new BoxGeometry(K.slabW + 0.04, 0.24, K.slabD + 0.04), 0, 1.85, 0), 'vest']);
  for (const y of [1.79, 1.91]) parts.push([tf(new BoxGeometry(K.slabW + 0.05, 0.03, K.slabD + 0.05), 0, y, 0), 'reflect']);
  parts.push([tf(new PlaneGeometry(1.0, 2.3), -1.35, 2.1, K.slabD / 2 + 0.06), 'paper']);
  for (const y of [1.2, 3.0]) parts.push([tf(new PlaneGeometry(1.0, 0.12), -1.35, y, K.slabD / 2 + 0.07), 'velvet']);
  parts.push([tf(new SphereGeometry(0.62, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), 0.8, K.slabH + 0.72, -0.1), 'hazard']);
  parts.push([tf(new CylinderGeometry(0.74, 0.74, 0.05, 16), 0.8, K.slabH + 0.74, -0.1), 'hazard']);
  const group = assemble(k, parts, castShadow, undefined, true);
  slab.add(group);
  const mixer = new Group();
  mixer.position.set(0, 2.1, -K.slabD / 2 - 0.55);
  mixer.add(assemble(k, [
    [tf(new CylinderGeometry(0.55, 0.95, 1.1, 14), 0, 0, 0, Math.PI / 2), 'vest'],
    [tf(new CylinderGeometry(0.3, 0.55, 0.35, 12), 0, 0, -0.7, Math.PI / 2), 'vest'],
    ...[-0.25, 0.2].map((z): Part => [tf(new TorusGeometry(0.85 - (z + 0.25) * 0.4, 0.04, 4, 18), 0, 0, z), 'steel']),
    ...[0, 1, 2].map((i): Part => [tf(new BoxGeometry(0.06, 0.3, 1.0), Math.sin(i * 2.1) * 0.8, Math.cos(i * 2.1) * 0.8, 0, 0, 0, -i * 2.1), 'steel']),
  ], castShadow, undefined, true));
  group.add(mixer);
  return { group, mixer };
}

/** The view fields the function below uses. */
type KernView = Pick<EnemyView, 'inner' | 'kern' | 'seed' | 'time'>;
/** Kernspeier: hops when it moves; plants (squashes, head back, mouth open), then snaps the head forward. */
export function poseKern(v: KernView, e: Enemy, t: number): void {
  const c = v.kern!;
  let hop = 0, squash = 1, head = 0.1, mouth = 1, roll = 0, lean = 0;
  switch (e.state) {
    case 'chase':
      if (e.speed > 0.2) { hop = Math.abs(Math.sin(v.time * 9 + v.seed * 5)) * 0.14; lean = 0.15; }
      head = 0.1 + 0.08 * Math.sin(v.time * 2.3 + v.seed * 4);
      if (e.open > 0) head = 0.65;
      break;
    case 'windup':
      head = -0.3 * Math.min(1, t / e.def.windup);
      break;
    case 'strike':
      head = 0.5;
      break;
    case 'special': {
      const sp = e.sp;
      if (!sp) break;
      const w = Math.min(1, t / sp.wind);
      if (t < sp.wind) { squash = 1 - 0.12 * w; head = -0.6 * w; mouth = 1 + 0.6 * w; }
      else { head = 0.45; mouth = 1.2; }
      break;
    }
    case 'stagger':
      roll = Math.sin(t * 28) * 0.25;
      break;
    case 'dead':
      roll = Math.min(Math.PI / 2, t * 4);
      head = 0.8;
      break;
    default:
      break;
  }
  c.model.position.y += (hop - c.model.position.y) * 0.5;
  c.pot.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6);
  c.stem.rotation.x += (lean - c.stem.rotation.x) * 0.3;
  c.head.rotation.x += (head - c.head.rotation.x) * 0.35;
  c.mouth.scale.setScalar(mouth);
  v.inner.rotation.z += (roll - v.inner.rotation.z) * 0.3;
}

/** The view fields the function below uses. */
type KolossView = Pick<EnemyView, 'bauherr' | 'inner' | 'koloss' | 'spinRing' | 'time'>;
/** Koloss: the slab walks on two clockwork legs; the hammer arm rises and slams, the ring spins while it sprays. */
export function poseKoloss(v: KolossView, e: Enemy, t: number, dt: number): void {
  const K = v.koloss!;
  const moving = e.state === 'chase' && e.speed > 0.15;
  const ph = v.time * (1.6 + e.speed * 1.6);
  K.legs.forEach((l, i) => {
    const q = ph + i * Math.PI;
    l.hip.rotation.x += ((moving ? -Math.sin(q) * 0.42 : 0) - l.hip.rotation.x) * 0.25;
    l.knee.rotation.x += ((moving ? Math.max(0, Math.sin(q - 1)) * 0.8 : 0) - l.knee.rotation.x) * 0.25;
  });
  K.slab.position.y = 1.9 + (moving ? Math.abs(Math.cos(ph)) * 0.08 : 0.02 * Math.sin(v.time * 1.5));
  let hammer = 0.1 * Math.sin(v.time * 1.2), compass = -0.1 + 0.08 * Math.sin(v.time * 0.9 + 1), tilt = 0;
  if (e.state === 'special' && e.sp) {
    const sp = e.sp, w = Math.min(1, t / sp.wind), g = Math.min(1, Math.max(0, (t - sp.wind) / sp.go));
    if (sp.kind === 'bossSlam') hammer = t < sp.wind ? -2.6 * w * w : lerp(-2.6, 0.35, Math.min(1, g * 3));
    else if (sp.kind === 'slabs') compass = -2.4 * (t < sp.wind ? w : 1 - g);
  } else if (e.state === 'dead') tilt = Math.min(0.5, t * 0.6);
  K.hammer.rotation.x += (hammer - K.hammer.rotation.x) * 0.35;
  K.compass.rotation.x += (compass - K.compass.rotation.x) * 0.25;
  v.spinRing += dt * ((e.spin ?? 0) > 0 ? 9 : 0.5);
  K.ring.rotation.z = v.spinRing;
  if (v.bauherr) v.bauherr.mixer.rotation.z = v.spinRing;
  v.inner.rotation.x += (tilt - v.inner.rotation.x) * 0.2;
}

/** The view fields the function below uses. */
type ClockView = Pick<EnemyView, 'clock' | 'root' | 'spinDrum' | 'spinOrbit' | 'time'>;
/**
 * Weltzeituhr: while it wakes the drum and orbit spin up, the body lifts off its base and the four legs
 * unfold to the ground; it then walks on them. Defeated, it walks back onto its base and settles,
 * exactly the landmark's rest pose (the landmark takes over when the body is removed).
 */
export function poseClock(v: ClockView, e: Enemy, t: number, dt: number, alpha: number): void {
  const C = v.clock!, L = CLOCK_LEG;
  const wake = e.def.wake ?? 0;
  let lift = L.lift, legs = 1, drum = 0.25, orbit = 0.6;
  if ((e.wake ?? 0) > 0) {
    const k = 1 - (e.wake ?? 0) / Math.max(0.01, wake);
    lift = smooth(0.25, 0.85, k) * L.lift;
    legs = Math.max(0.01, smooth(0.1, 0.6, k));
    drum = 4 * k;
    orbit = 6 * k;
  } else if (e.state === 'dead') {
    const k = smooth(0, 1.8, t);
    lift = (1 - k) * L.lift;
    legs = Math.max(0.01, 1 - smooth(0.6, 1.8, t));
    drum = 2 * (1 - k);
    orbit = 3 * (1 - k);
    // Back onto its base (the landmark's place).
    if (e.home) {
      const x = lerp(lerp(e.px, e.x, alpha), e.home.x, k), z = lerp(lerp(e.pz, e.z, alpha), e.home.z, k);
      v.root.position.set(x, groundY(x, z), z);
      v.root.rotation.y = lerpAngle(v.root.rotation.y, 0, k);
    }
  } else if (e.state === 'special' && e.sp) {
    drum = e.sp.kind === 'sectors' ? 3 : e.sp.kind === 'hand' ? 1.5 : 0.8;
  }
  if ((e.spin ?? 0) > 0) orbit = 7;
  v.spinDrum += dt * drum;
  v.spinOrbit += dt * orbit;
  // Settled: drum and orbit turn back to the landmark's angles.
  if (e.state === 'dead') {
    const back = smooth(1, 2.2, t);
    C.rig.drum.rotation.y = v.spinDrum * (1 - back);
    C.rig.orbit.rotation.y = v.spinOrbit * (1 - back);
  } else {
    C.rig.drum.rotation.y = v.spinDrum;
    C.rig.orbit.rotation.y = v.spinOrbit;
  }
  const moving = e.state === 'chase' && e.speed > 0.15 && (e.wake ?? 0) <= 0;
  const ph = v.time * (1.8 + e.speed * 2);
  C.rig.body.position.y = lift + (moving ? 0.06 * Math.sin(ph * 2) : 0);
  C.legGroup.scale.setScalar(legs);
  C.legs.forEach((l, i) => {
    const q = ph + (i % 2) * Math.PI;
    const up = moving ? Math.max(0, Math.sin(q)) * 0.6 : 0;
    l.hip.rotation.y = l.angle + (moving ? Math.cos(q) * 0.18 : 0);
    // The foot target in the leg's plane, on the ground below the lifted body (the group scales with `legs`).
    reachLeg(l, (-(CLOCK.drum + C.rig.body.position.y) + up) / legs, (L.foot - L.hip) / Math.max(0.3, legs));
  });
}
