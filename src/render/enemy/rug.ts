// M18 Teppichschlinger: the code-built flying carpet and its wave.

import { BoxGeometry, Color, ConeGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry, SphereGeometry, type Texture } from 'three';
import { lerp } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';
import type { LitMaterial, Materials } from '../materials';
import { loadPaintedTexture } from '../surface-textures';
import { assemble, gearKit, type Part, tf } from './kit';

/** M18 Teppichschlinger: one waving cloth (CPU wave on a small grid), a woven face with teeth at the front, tassels. */
export interface Rug { model: Group; cloth: Mesh; base: Float32Array; face: Group; mats: LitMaterial[]; eyes: LitMaterial }
const RUG = { w: 0.75, l: 1.5, nx: 4, nz: 16 } as const;

/**
 * The carpet along +z (front edge at +l/2), painted in vertex colours (ruby field, gold border, an emerald
 * medallion and stripes). Draws: cloth, face paint, eyes: 3.
 */
/** T10 (local FLUX.2 klein from the old vertex pattern): one painted carpet shared by every rug; it replaces the vertex colours. */
let rugMap: Texture | undefined;
const rugWaiting: LitMaterial[] = [];
function paintRug(mat: LitMaterial): void {
  const apply = (m: LitMaterial, t: Texture): void => { m.map = t; m.vertexColors = false; m.needsUpdate = true; };
  if (rugMap) return apply(mat, rugMap);
  if (typeof document === 'undefined') return;
  rugWaiting.push(mat);
  if (rugWaiting.length > 1) return;
  loadPaintedTexture(new URL('../../../assets/textures/wedding/rug.webp', import.meta.url).href, 4, (t) => {
    rugMap = t;
    for (const m of rugWaiting.splice(0)) apply(m, t);
  }, false);
}

export function buildRug(materials: Materials, castShadow: boolean): Rug {
  const { w, l, nx, nz } = RUG;
  const g = new PlaneGeometry(w, l, nx * 2, nz).rotateX(-Math.PI / 2);
  const pos = g.attributes.position!;
  const col = new Float32Array(pos.count * 3);
  const ruby = new Color(0x9a1c3a), gold = new Color(0xd4a62a), emerald = new Color(0x1f6a4a), dark = new Color(0x5a1028);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const edge = Math.min(w / 2 - Math.abs(x), l / 2 - Math.abs(z));
    const diamond = Math.abs(x) / (w * 0.3) + Math.abs(z) / (l * 0.22) < 1;
    const c = edge < 0.06 ? gold : diamond ? emerald : Math.abs(z) % 0.3 < 0.06 ? dark : ruby;
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  const clothMat = materials.surface({ color: 0xffffff, roughness: 0.9, vertexColors: true, doubleSided: true });
  paintRug(clothMat);
  const cloth = new Mesh(g, clothMat);
  cloth.castShadow = castShadow;
  const model = new Group();
  model.add(cloth);
  const k = gearKit(materials);
  const face = assemble(k, [
    // Woven brows and a dark mouth with two rows of teeth along the front edge; tassels at the corners.
    ...[-1, 1].map((sd): Part => [tf(new BoxGeometry(0.16, 0.02, 0.04), sd * 0.14, 0.05, -0.1, 0, sd * 0.3), 'brass']),
    [tf(new BoxGeometry(0.4, 0.03, 0.1), 0, 0.012, -0.02), 'dark'],
    ...[-3, -2, -1, 0, 1, 2, 3].map((i): Part => [tf(new ConeGeometry(0.025, 0.07, 4), i * 0.055, 0.03, 0.02, Math.PI / 2), 'bone']),
    ...[-1, 1].map((sd): Part => [tf(new ConeGeometry(0.035, 0.14, 5), sd * (w / 2), -0.04, 0, Math.PI), 'brass']),
  ], false, undefined, true);
  // On the reared front edge, turned to look ahead and down at the hero.
  face.position.set(0, 0.4, l / 2 - 0.02);
  face.rotation.x = -0.5;
  face.scale.setScalar(1.4);
  const eyes = materials.surface({ color: 0x3a2a08, emissive: 0xffc84a, emissiveIntensity: 2.6, roughness: 0.4 });
  for (const sd of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.04, 8, 6), eyes);
    eye.position.set(sd * 0.14, 0.04, -0.16);
    face.add(eye);
  }
  model.add(face);
  const tails = assemble(k, [-1, 1].map((sd): Part => [tf(new ConeGeometry(0.035, 0.14, 5), sd * (w / 2), -0.04, -l / 2, Math.PI), 'brass']), false, undefined, true);
  model.add(tails);
  return { model, cloth, base: Float32Array.from(pos.array as Float32Array), face, mats: [clothMat], eyes };
}

/** The view fields the function below uses. */
type RugView = Pick<EnemyView, 'inner' | 'root' | 'rug' | 'seed' | 'time'>;
/** M18 Teppichschlinger: flies at 1.6 m and waves (a wave runs from the face to the tail); the drone's dive and daze. */
export function poseRug(v: RugView, e: Enemy, t: number): void {
  const r = v.rug!;
  let y = 1.6 + 0.1 * Math.sin(v.time * 2.4 + v.seed * 6), pitch = 0, roll = 0, wave = 1, ease = 0.25;
  if (e.state === 'chase' && e.rest > 0) { y = 0.5 + 0.05 * Math.sin(v.time * 17); roll = 0.3 * Math.sin(v.time * 6); wave = 0.4; }
  else if (e.state === 'special' && e.sp?.kind === 'dive') {
    const sp = e.sp, w = Math.min(1, t / sp.wind), g = Math.min(1, Math.max(0, (t - sp.wind) / sp.go));
    if (t < sp.wind) { y = 1.6 + 0.5 * w; pitch = -0.5 * w; wave = 1 + 1.5 * w; }
    else { y = lerp(2.1, 0.5, Math.min(1, g * 2.2)); pitch = 0.6 * (1 - g); wave = 2.5; }
    ease = 0.35;
  } else if (e.state === 'stagger') roll = Math.sin(t * 20) * 0.4;
  else if (e.state === 'dead') { y = Math.max(0.05, 1.6 - t * t * 8); wave = Math.max(0, 1 - t); roll = Math.min(0.3, t); ease = 1; }
  y /= v.root.scale.y || 1;
  v.inner.position.y += (y - v.inner.position.y) * ease;
  v.inner.rotation.x += (pitch - v.inner.rotation.x) * 0.2;
  v.inner.rotation.z += (roll - v.inner.rotation.z) * 0.25;
  const pos = r.cloth.geometry.attributes.position!, b = r.base, L = RUG.l;
  for (let i = 0; i < pos.count; i++) {
    const z = b[i * 3 + 2]!, u = (L / 2 - z) / L;
    // The front quarter rears up like a snake's head (board), the rest waves behind it.
    const rear = Math.max(0, 1 - u / 0.28) ** 2 * 0.42;
    pos.setY(i, rear + wave * 0.14 * Math.sin(v.time * 6 - u * 7) * u ** 0.7 + 0.04 * Math.sin(b[i * 3]! * 6 + v.time * 3) * u);
  }
  pos.needsUpdate = true;
  r.cloth.geometry.computeVertexNormals();
}
