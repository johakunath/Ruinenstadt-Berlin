// The rat (M12b): six small meshes on shared geometry, a run cycle from sim time.

import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, type Object3D, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';
import type { LitMaterial, Materials } from '../materials';
import { tf } from './kit';

export interface Rat { model: Group; body: Group; front: Mesh; back: Mesh; tail: Mesh; mats: LitMaterial[]; eyes: LitMaterial }
/** Shared rat geometry (built once): body with head, ears and snout; a leg pair; the tail. */
let ratGeo: { body: BufferGeometry; skin: BufferGeometry; legs: BufferGeometry; tail: BufferGeometry; eyes: BufferGeometry } | null = null;

/** 2D rat colors: fur #5a4e44, head #6a5e52, pink ears, nose and tail, red eyes. Along +Z, 0.55 m long. */
export function buildRat(materials: Materials, castShadow: boolean): Rat {
  const flat = (list: BufferGeometry[]): BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  ratGeo ??= {
    body: flat([
      tf(new SphereGeometry(0.1, 8, 6).scale(1, 0.8, 1.9), 0, 0.15, -0.02),
      tf(new SphereGeometry(0.075, 8, 6).scale(1, 0.85, 1.25), 0, 0.17, 0.2),
      tf(new ConeGeometry(0.045, 0.1, 6), 0, 0.15, 0.31, Math.PI / 2),
    ]),
    skin: flat([
      tf(new SphereGeometry(0.035, 6, 4).scale(1, 1, 0.4), 0.05, 0.24, 0.17),
      tf(new SphereGeometry(0.035, 6, 4).scale(1, 1, 0.4), -0.05, 0.24, 0.17),
      tf(new SphereGeometry(0.016, 5, 4), 0, 0.15, 0.36),
    ]),
    legs: flat([tf(new BoxGeometry(0.035, 0.11, 0.04), 0.07, -0.055, 0), tf(new BoxGeometry(0.035, 0.11, 0.04), -0.07, -0.055, 0)]),
    tail: tf(new CylinderGeometry(0.018, 0.006, 0.34, 5), 0, 0, -0.17, Math.PI / 2),
    eyes: flat([tf(new SphereGeometry(0.014, 5, 4), 0.035, 0.2, 0.27), tf(new SphereGeometry(0.014, 5, 4), -0.035, 0.2, 0.27)]),
  };
  const fur = materials.surface({ color: 0x5a4e44, roughness: 0.95 });
  const skin = materials.surface({ color: 0xb07a74, roughness: 0.7 });
  const eyes = materials.surface({ color: 0x401010, emissive: 0xff4030, emissiveIntensity: 2.4 });
  const model = new Group();
  const body = new Group();
  model.add(body);
  const mk = (g: BufferGeometry, m: LitMaterial, parent: Object3D, shadow = castShadow): Mesh => {
    const mesh = new Mesh(g, m);
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  mk(ratGeo.body, fur, body);
  mk(ratGeo.skin, skin, body, false);
  mk(ratGeo.eyes, eyes, body, false);
  const front = mk(ratGeo.legs, fur, body, false);
  front.position.set(0, 0.11, 0.12);
  const back = mk(ratGeo.legs, fur, body, false);
  back.position.set(0, 0.11, -0.12);
  const tail = mk(ratGeo.tail, skin, body, false);
  tail.position.set(0, 0.13, -0.19);
  return { model, body, front, back, tail, mats: [fur, skin], eyes };
}

/** The view fields the function below uses. */
type RatView = Pick<EnemyView, 'inner' | 'rat' | 'seed' | 'time'>;
/** Scurry: legs swing in pairs at a rate from the walking speed, the body bobs, the tail swishes. */
export function poseRat(v: RatView, e: Enemy, t: number): void {
  const r = v.rat!;
  const m = v.inner;
  const run = e.state === 'chase' && e.speed > 0.2;
  const ph = v.time * (run ? 7 + e.speed * 3.2 : 0) + v.seed * 6;
  let pitch = 0, roll = 0, y = 0, legs = run ? Math.sin(ph) * 0.9 : 0;
  switch (e.state) {
    case 'chase':
      y = run ? Math.abs(Math.sin(ph)) * 0.035 : 0;
      break;
    case 'windup':
      // Rears up on its hind legs, then snaps forward.
      pitch = -0.55 * Math.min(1, t / e.def.windup);
      legs = 0.5;
      break;
    case 'strike':
      pitch = 0.35;
      y = 0.04;
      break;
    case 'recover':
      pitch = 0.35 * (1 - Math.min(1, t / e.def.recovery));
      break;
    case 'stagger':
      roll = Math.sin(t * 30) * 0.4;
      break;
    case 'dead':
      roll = Math.min(Math.PI * 0.55, t * 9);
      legs = 0.7 + Math.sin(v.time * 30) * Math.max(0, 0.4 - t);
      break;
    default:
      break;
  }
  m.position.y += (y - m.position.y) * 0.5;
  m.rotation.x += (pitch - m.rotation.x) * 0.4;
  m.rotation.z += (roll - m.rotation.z) * 0.4;
  r.front.rotation.x = legs;
  r.back.rotation.x = -legs;
  r.tail.rotation.y = Math.sin(v.time * 6 + v.seed * 4) * 0.45;
  r.tail.rotation.x = -0.15 + 0.1 * Math.sin(ph * 0.5);
}
