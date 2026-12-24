import { Box3, type BufferGeometry, type Material, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../sim/math';
import { buildDeadLamp, buildLantern } from './street-lamp';
import type { Builder } from './world';

/** Records what a lamp adds: bounds and triangles. */
function measure(build: (b: Builder) => void): { box: Box3; tris: number } {
  const box = new Box3(), v = new Vector3();
  let tris = 0;
  const mats = new Proxy({}, { get: (_, k) => k }) as Builder['mats'];
  const geo = (_: Material, g: BufferGeometry, m: Matrix4): void => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
    tris += (g.index?.count ?? p.count) / 3;
  };
  build({ mats, geo } as unknown as Builder);
  return { box, tris };
}

describe('street lamps', () => {
  it('a lit lantern stands upright on its foot', () => {
    const { box, tris } = measure(b => buildLantern(b, new Matrix4()));
    expect(box.min.y).toBeGreaterThan(-0.01);
    expect(box.max.y).toBeGreaterThan(3.5);
    expect(box.max.x).toBeLessThan(0.4);
    expect(tris).toBeLessThan(700);
  });

  it('dead ones, all three kinds, stay above the ground and near their collider', () => {
    for (const kind of [0, 1, 2]) for (let seed = 1; seed < 20; seed++) {
      const { box, tris } = measure(b => buildDeadLamp(b, new Matrix4(), kind, new Rng(seed)));
      expect(box.min.y, `kind ${kind} seed ${seed}`).toBeGreaterThan(-0.25);
      expect(box.max.y).toBeLessThan(4.2);
      expect(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z)).toBeLessThan(2.6);
      expect(tris).toBeLessThan(1600);
    }
  });
});
