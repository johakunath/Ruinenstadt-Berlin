// The sandbag every wall and barricade is built from: a filled sack, 62 cm long (x), 25 cm high, 38 cm deep, flat
// where it lies on the row below, sagging in the middle, with a tied neck at one end. Dark in the joints (vertex
// colors), so a stack reads as single bags without extra shadow. Origin: centre of its underside.
import { BufferAttribute, type BufferGeometry, Matrix4, SphereGeometry } from 'three';
import { Rng } from '../sim/math';

export const BAG = { w: 0.62, h: 0.25, d: 0.38 } as const;
let bag: BufferGeometry | undefined;

export function sandbagGeo(): BufferGeometry {
  if (bag) return bag;
  // Poles along x: the ends are the pinched corners.
  const g = new SphereGeometry(1, 10, 8).rotateZ(Math.PI / 2), pos = g.getAttribute('position'), col = new Float32Array(pos.count * 3);
  const box = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;
  for (let i = 0; i < pos.count; i++) {
    const x = box(pos.getX(i), 0.62), y = pos.getY(i), z = box(pos.getZ(i), 0.7);
    const end = Math.max(0, Math.abs(x) - 0.55) / 0.45, neck = x > 0.93 ? 1 : 0;
    const sag = 1 - 0.14 * (1 - Math.min(1, Math.abs(x) * 1.6)) * (y > 0 ? 1 : 0);
    const lumps = 1 + 0.05 * Math.sin(x * 9 + z * 4) * Math.cos(z * 7);
    const up = Math.max(-0.72, box(y, 0.75) * sag * lumps * (1 - 0.3 * end * end));
    pos.setXYZ(i, x * (BAG.w / 2) + neck * 0.05, (up + 0.72) * (BAG.h / 1.72), z * (BAG.d / 2) * (1 - 0.22 * end * end));
    const ao = 0.42 + 0.58 * Math.min(1, Math.max(0, (up + 0.8) / 1.2)) - 0.2 * end * end;
    col.set([ao, ao * 0.98, ao * 0.94], i * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new BufferAttribute(col, 3));
  return (bag = g);
}

/**
 * A free-standing wall: bags along x, headers and stretchers staggered, `rows` high, each bag a little off. `thick`:
 * bags behind one another; `step`: how many bags shorter each row is (0 keeps the ends upright, for a built wall).
 */
export function bagStack(length: number, rows: number, seed: number, thick = 2, step = 1): Array<{ m: Matrix4; shade: number }> {
  const rng = new Rng(seed), out: Array<{ m: Matrix4; shade: number }> = [];
  const m4 = new Matrix4();
  for (let r = 0; r < rows; r++) {
    // Each row is half a bag shorter, so the wall steps down at both ends.
    const span = length - (step ? r * BAG.w * step : (r % 2) * BAG.w * 0.5), n = Math.max(1, Math.round(span / (BAG.w * 0.96))), deep = step && r === rows - 1 ? 1 : thick;
    for (let i = 0; i < n; i++) for (let k = 0; k < deep; k++) {
      const x = ((i + 0.5) / n - 0.5) * span + rng.range(-0.03, 0.03), z = (k - (deep - 1) / 2) * BAG.d * 0.92 + rng.range(-0.025, 0.025);
      const m = new Matrix4().makeTranslation(x, r * BAG.h * 0.84, z).multiply(m4.makeRotationY(rng.range(-0.09, 0.09) + (rng.next() < 0.5 ? Math.PI : 0)));
      out.push({ m: m.multiply(new Matrix4().makeRotationZ(rng.range(-0.05, 0.05))), shade: rng.range(0.82, 1.12) });
    }
  }
  return out;
}
