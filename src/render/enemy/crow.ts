// The crow: a few boxes with a procedural wing beat.

import { BoxGeometry, BufferGeometry, ConeGeometry, Group, Mesh, type Object3D, SphereGeometry } from 'three';
import { lerp } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';
import type { LitMaterial, Materials } from '../materials';
import { tf } from './kit';

export interface Crow { model: Group; wingL: Group; wingR: Group; tipL: Group; tipR: Group; head: Group; mats: LitMaterial[]; eyes: LitMaterial }

export function buildCrow(materials: Materials, castShadow: boolean): Crow {
  const black = materials.surface({ color: 0x1a1c22, roughness: 0.55, metalness: 0.15, doubleSided: true });
  const beakM = materials.surface({ color: 0x8a8068, roughness: 0.6 });
  const eyes = materials.surface({ color: 0x401010, emissive: 0xff3a2a, emissiveIntensity: 2.6 });
  const model = new Group();
  const mk = (g: BufferGeometry, m: LitMaterial, parent: Object3D): Mesh => {
    const mesh = new Mesh(g, m);
    mesh.castShadow = castShadow;
    parent.add(mesh);
    return mesh;
  };
  // Body along +Z: chest, tail fan, ragged rib cut.
  mk(tf(new SphereGeometry(0.16, 8, 6).scale(0.8, 0.75, 1.5), 0, 0, 0), black, model);
  mk(tf(new BoxGeometry(0.2, 0.02, 0.3), 0, 0, -0.33, 0.1), black, model);
  mk(tf(new BoxGeometry(0.1, 0.02, 0.3), 0.11, 0, -0.3, 0.1, -0.3), black, model);
  mk(tf(new BoxGeometry(0.1, 0.02, 0.3), -0.11, 0, -0.3, 0.1, 0.3), black, model);
  const head = new Group();
  head.position.set(0, 0.07, 0.24);
  model.add(head);
  mk(new SphereGeometry(0.085, 8, 6), black, head);
  mk(tf(new ConeGeometry(0.035, 0.17, 5), 0, -0.01, 0.13, Math.PI / 2), beakM, head);
  for (const s of [-1, 1]) mk(tf(new SphereGeometry(0.02, 6, 4), s * 0.055, 0.03, 0.05), eyes, head);
  const wing = (s: number): [Group, Group] => {
    const root = new Group();
    root.position.set(s * 0.1, 0.04, 0.04);
    model.add(root);
    mk(tf(new BoxGeometry(0.34, 0.02, 0.26), s * 0.17, 0, 0), black, root);
    const tip = new Group();
    tip.position.set(s * 0.34, 0, 0);
    root.add(tip);
    mk(tf(new BoxGeometry(0.36, 0.015, 0.2), s * 0.18, 0, -0.02), black, tip);
    for (let i = 0; i < 3; i++) mk(tf(new BoxGeometry(0.05, 0.012, 0.16), s * (0.14 + i * 0.09), 0, -0.14 - i * 0.02, 0, -s * 0.3), black, tip);
    return [root, tip];
  };
  const [wingL, tipL] = wing(1);
  const [wingR, tipR] = wing(-1);
  return { model, wingL, wingR, tipL, tipR, head, mats: [black, beakM], eyes };
}

/** The view fields the function below uses. */
type CrowView = Pick<EnemyView, 'crow' | 'inner' | 'seed' | 'time'>;
export function poseCrow(v: CrowView, e: Enemy, t: number): void {
  const c = v.crow!;
  const m = v.inner;
  let y = 1.6 + 0.08 * Math.sin(v.time * 3 + v.seed * 6);
  let beat = Math.sin(v.time * 15) * 0.7;
  let fold = 0;
  let pitch = 0;
  let roll = 0.25 * e.side;
  switch (e.state) {
    case 'chase':
      if (e.rest > 0) {
        // Dazed on the ground after a dive.
        y = 0.16 + 0.03 * Math.abs(Math.sin(v.time * 9));
        beat = Math.sin(v.time * 22) * 0.12;
        fold = 0.9;
        roll = 0;
      }
      break;
    case 'special': {
      const sp = e.sp;
      if (!sp) break;
      if (t < sp.wind) {
        // Rears up with spread wings before it drops.
        y = 1.6 + 0.5 * (t / sp.wind);
        beat = Math.sin(v.time * 30) * 0.35 + 0.5;
        pitch = -0.5;
      } else {
        const g = Math.min(1, (t - sp.wind) / sp.go);
        y = lerp(2.1, 0.75, Math.min(1, g * 2.2));
        beat = -0.2;
        fold = 0.55;
        pitch = 0.6 * (1 - g);
      }
      roll = 0;
      break;
    }
    case 'stagger':
      roll = Math.sin(t * 20) * 0.6;
      beat = Math.sin(v.time * 34) * 0.9;
      break;
    case 'dead':
      y = Math.max(0.1, 1.4 - t * t * 9);
      beat = 0.9;
      roll = Math.min(2.4, t * 7);
      break;
    default:
      break;
  }
  m.position.y += (y - m.position.y) * (e.state === 'dead' ? 1 : 0.25);
  m.rotation.x += (pitch - m.rotation.x) * 0.3;
  m.rotation.z += (roll - m.rotation.z) * 0.2;
  c.wingL.rotation.z = beat - fold * 0.2;
  c.wingR.rotation.z = -beat + fold * 0.2;
  c.wingL.rotation.y = -fold;
  c.wingR.rotation.y = fold;
  c.tipL.rotation.z = beat * 0.6 - fold * 0.6;
  c.tipR.rotation.z = -beat * 0.6 + fold * 0.6;
  c.head.rotation.x = 0.2 + 0.1 * Math.sin(v.time * 5);
}
