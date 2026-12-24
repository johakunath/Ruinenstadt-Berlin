// Body shapes per kind on the shared zombie mesh: a bloated belly, a swollen throat. The skin itself is pushed out in
// the bind pose (its picture and weights stay), so nothing is stuck on and nothing clips. Built once per mesh and kind.

import { type BufferAttribute, type BufferGeometry, type Object3D, Vector3 } from 'three';
import type { EnemyKind } from '../../data/enemies';
import { bodyMeshes } from './tailor';

type Push = (p: Vector3, out: Vector3) => void;
const bell = (x: number, c: number, w: number): number => Math.exp(-(((x - c) / w) ** 2));

/** A belly round the waist: `size` m in front, less at the sides, hardly at the back; it sags. */
const belly = (size: number, y = 1.06, h = 0.13): Push => (p, out) => {
  if (Math.abs(p.x) > 0.27 || p.y > 1.42) return;
  const a = Math.atan2(p.x, p.z + 0.04), k = bell(p.y, y, p.y < y ? h * 0.75 : h) * (0.05 + 0.95 * (0.5 + 0.5 * Math.cos(a)) ** 1.5);
  out.x += Math.sin(a) * size * k * 0.9;
  out.z += Math.cos(a) * size * k;
  out.y -= size * 0.12 * k * Math.max(0, Math.cos(a));
};
/** A swollen throat under the chin. */
const throat = (size: number): Push => (p, out) => {
  const k = bell(p.y, 1.535, 0.055) * bell(p.x, 0, 0.1) * (p.z > -0.05 ? 1 : bell(p.z, -0.05, 0.03));
  const a = Math.atan2(p.x, p.z + 0.05);
  out.x += Math.sin(a) * size * k;
  out.z += Math.cos(a) * size * k;
};

const SCULPT: Partial<Record<EnemyKind, Push[]>> = {
  spitter: [belly(0.17, 1.1, 0.2), throat(0.045)],
  heuler: [throat(0.05)],
  loge: [belly(0.14, 1.14, 0.2)],
  brute: [belly(0.05, 1.1, 0.17)],
};

const made = new Map<string, BufferGeometry>();
function shaped(g: BufferGeometry, kind: EnemyKind, push: Push[]): BufferGeometry {
  const key = `${g.uuid}|${kind}`;
  let s = made.get(key);
  if (s) return s;
  s = g.clone();
  made.set(key, s);
  const pos = s.attributes.position as BufferAttribute, nor = s.attributes.normal as BufferAttribute;
  const p = new Vector3(), n = new Vector3(), o = new Vector3(), a = new Vector3(), b = new Vector3(), t = new Vector3(), u = new Vector3();
  const move = (q: Vector3, to: Vector3): Vector3 => { o.set(0, 0, 0); for (const f of push) f(q, o); return to.copy(q).add(o); };
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    // The normal from two moved tangents.
    t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
    u.crossVectors(n, t);
    const c = move(p, new Vector3());
    move(t.multiplyScalar(0.004).add(p), a).sub(c);
    move(u.multiplyScalar(0.004).add(p), b).sub(c);
    a.cross(b).normalize();
    if (a.dot(n) < 0) a.negate();
    pos.setXYZ(i, c.x, c.y, c.z);
    nor.setXYZ(i, a.x, a.y, a.z);
  }
  return s;
}

/** Gives `model` the body shape of `kind` (or its plain one back). Returns the shape's name: clothes cut for one do not fit another. */
export function sculpt(model: Object3D, kind: EnemyKind | null): EnemyKind | 'plain' {
  const push = kind ? SCULPT[kind] : undefined;
  for (const mesh of bodyMeshes(model)) {
    const plain = (mesh.userData.plain ??= mesh.geometry) as BufferGeometry;
    mesh.geometry = push && kind ? shaped(plain, kind, push) : plain;
  }
  return push && kind ? kind : 'plain';
}
