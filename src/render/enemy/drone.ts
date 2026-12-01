// M12c drones built in code: the small quadcopter and the Wachdrohne, rotors spun from time.

import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOSS } from '../../data/enemies';
import { lerp } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';
import type { LitMaterial, Materials } from '../materials';
import { tf } from './kit';

export interface Drone { model: Group; tilt: Group; rotors: InstancedMesh; hubs: Vector3[]; size: number; light: LitMaterial | null; mats: LitMaterial[]; eyes: LitMaterial }
/** Shared drone geometry (built once): small quadcopter and the Wachdrohne; frame, lit parts, one rotor. */
let droneGeo: { small: BufferGeometry; smallLit: BufferGeometry; big: BufferGeometry; bigLit: BufferGeometry; bigLamp: BufferGeometry; rotor: BufferGeometry } | null = null;
const SMALL_ARM = 0.26, BIG_ARM = 0.95;

/**
 * M12c drones in code. Small: a 0.5 m quadcopter with a magenta lens (Mitte palette). Wachdrohne: a flat
 * octagonal surveillance body 1.9 m across, four rotors, one cyan lens and a searchlight under it.
 * Draws per body: frame, lit parts, rotors (one instanced mesh of four), the boss's lamp: 3, the boss 4.
 */
export function buildDrone(materials: Materials, castShadow: boolean, big: boolean): Drone {
  const flat = (list: BufferGeometry[]): BufferGeometry => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
  const arms = (r: number, w: number, h: number, motor: number): BufferGeometry[] => [0, 1, 2, 3].flatMap((i) => {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    return [
      tf(new BoxGeometry(w, h, r), Math.sin(a) * r * 0.5, 0, Math.cos(a) * r * 0.5, 0, a),
      tf(new CylinderGeometry(motor, motor, motor * 1.6, 8), Math.sin(a) * r, motor * 0.4, Math.cos(a) * r),
    ];
  });
  droneGeo ??= {
    small: flat([tf(new BoxGeometry(0.2, 0.08, 0.26), 0, 0, 0), tf(new SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.03, 0), ...arms(SMALL_ARM, 0.035, 0.025, 0.03)]),
    smallLit: flat([tf(new SphereGeometry(0.04, 8, 6), 0, -0.01, 0.14), tf(new BoxGeometry(0.12, 0.012, 0.012), 0, -0.045, -0.08)]),
    big: flat([
      tf(new CylinderGeometry(0.7, 0.82, 0.2, 8), 0, 0, 0, 0, Math.PI / 8),
      tf(new CylinderGeometry(0.42, 0.55, 0.14, 8), 0, 0.17, 0, 0, Math.PI / 8),
      tf(new BoxGeometry(0.5, 0.12, 0.2), 0, -0.14, 0.45),
      ...arms(BIG_ARM, 0.12, 0.08, 0.09),
    ]),
    bigLit: flat([
      tf(new SphereGeometry(0.13, 10, 8), 0, -0.14, 0.58),
      ...[0, 1, 2, 3].map((i) => tf(new SphereGeometry(0.03, 6, 4), Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * 0.82, 0.02, Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * 0.82)),
    ]),
    bigLamp: flat([tf(new CylinderGeometry(0.2, 0.26, 0.1, 12), 0, -0.15, 0), tf(new TorusGeometry(0.27, 0.025, 4, 16), 0, -0.13, 0, Math.PI / 2)]),
    rotor: flat([new BoxGeometry(1, 0.01, 0.09), new BoxGeometry(0.09, 0.01, 1)]),
  };
  const G = droneGeo;
  const frame = materials.surface({ color: big ? 0x3a3e46 : 0x2a2c32, roughness: 0.45, metalness: 0.6 });
  const eyes = materials.surface({ color: 0x102a2a, emissive: big ? 0x43d1cf : 0xff4fa3, emissiveIntensity: 3 });
  const model = new Group();
  const tilt = new Group();
  model.add(tilt);
  const mk = (g: BufferGeometry, m: LitMaterial, shadow: boolean): Mesh => {
    const mesh = new Mesh(g, m);
    mesh.castShadow = shadow;
    tilt.add(mesh);
    return mesh;
  };
  mk(big ? G.big : G.small, frame, castShadow);
  mk(big ? G.bigLit : G.smallLit, eyes, false);
  let light: LitMaterial | null = null;
  if (big) {
    light = materials.surface({ color: 0x2a3a3a, emissive: 0xd8fff8, emissiveIntensity: 3 });
    mk(G.bigLamp, light, false);
  }
  const arm = big ? BIG_ARM : SMALL_ARM;
  const hubs = [0, 1, 2, 3].map((i) => new Vector3(Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * arm, big ? 0.2 : 0.07, Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * arm));
  const blur = materials.surface({ color: 0x1a1a1e, roughness: 0.6, doubleSided: true });
  const rotors = new InstancedMesh(G.rotor, blur, 4);
  rotors.castShadow = false;
  rotors.frustumCulled = false;
  tilt.add(rotors);
  return { model, tilt, rotors, hubs, size: big ? 0.62 : 0.24, light, mats: [frame, blur], eyes };
}
const rotorM = new Matrix4();
const rotorS = new Vector3();

/** The view fields the function below uses. */
type DroneView = Pick<EnemyView, 'drone' | 'inner' | 'root' | 'seed' | 'time'>;
/** Hover and bob, tilt into the flight, rotors from time; dazed drones sink to 0.6 m, the Wachdrohne lands. */
export function poseDrone(v: DroneView, e: Enemy, t: number): void {
  const d = v.drone;
  if (!d) return;
  const m = v.inner;
  const big = e.kind === 'wachdrohne';
  const W = BOSS.wachdrohne;
  const hover = big ? W.height : 1.8;
  let y = hover + (big ? 0.06 : 0.08) * Math.sin(v.time * (big ? 1.7 : 2.6) + v.seed * 6);
  let pitch = Math.min(0.3, e.speed * (big ? 0.06 : 0.05));
  let roll = 0, spin = 1, lamp = 1, ease = big ? 0.08 : 0.25;
  switch (e.state) {
    case 'chase':
      if (e.rest > 0) {
        // Dazed after a dive: low, wobbling, rotors stuttering.
        y = 0.6 + 0.04 * Math.sin(v.time * 21);
        roll = 0.35 * Math.sin(v.time * 7);
        spin = 0.35;
      }
      if (big && e.open > 0) {
        y = 0.5;
        lamp = 0;
        spin = 0.2;
        pitch = 0;
      }
      break;
    case 'special': {
      const sp = e.sp;
      if (!sp) break;
      const w = Math.min(1, t / sp.wind);
      const g = Math.min(1, Math.max(0, (t - sp.wind) / sp.go));
      if (sp.kind === 'dive') {
        if (t < sp.wind) { y = hover + 0.4 * w; pitch = -0.4; }
        else { y = lerp(hover + 0.4, 0.7, Math.min(1, g * 2.2)); pitch = 0.7 * (1 - g); }
        ease = 0.3;
      } else if (sp.kind === 'land') {
        // Sinks onto the marked circle, the searchlight goes out.
        y = lerp(hover, 0.5, t < sp.wind ? w * w : 1);
        lamp = 1 - w;
        ease = 0.25;
      } else if (sp.kind === 'volley') pitch = 0.28 * w;
      else roll = 0.08 * Math.sin(v.time * 12);
      break;
    }
    case 'stagger':
      roll = Math.sin(t * 20) * 0.45;
      break;
    case 'dead':
      y = Math.max(big ? 0.25 : 0.12, hover - t * t * (big ? 6 : 9));
      roll = Math.min(big ? 0.5 : 2.4, t * 6);
      spin = Math.max(0, 1 - t * 2);
      ease = 1;
      break;
    default:
      break;
  }
  // Heights are world meters; the root carries the body scale.
  y /= v.root.scale.y || 1;
  m.position.y += (y - m.position.y) * ease;
  d.tilt.rotation.x += (pitch - d.tilt.rotation.x) * 0.2;
  d.tilt.rotation.z += (roll - d.tilt.rotation.z) * 0.25;
  if (d.light) d.light.emissiveIntensity += (3 * lamp - d.light.emissiveIntensity) * 0.2;
  const a = v.time * 46 * spin;
  d.hubs.forEach((h, i) => {
    rotorM.makeRotationY(a + i * 0.8 * (i % 2 ? -1 : 1));
    rotorM.scale(rotorS.setScalar(d.size));
    rotorM.setPosition(h);
    d.rotors.setMatrixAt(i, rotorM);
  });
  d.rotors.instanceMatrix.needsUpdate = true;
}
