import { Box3, BoxGeometry, type BufferGeometry, type Material, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../sim/math';
import { buildBeacon, buildBench, buildBollard, buildCampfire, buildDrum, buildFencePanel, buildRoadBlock, buildWorkBoard } from './street-furniture';
import type { Builder } from './world';

/** Bounds and triangles of what a prop adds. */
function measure(build: (b: Builder) => void): { box: Box3; tris: number } {
  const box = new Box3(), v = new Vector3();
  let tris = 0;
  const geo = (_: Material, g: BufferGeometry, m: Matrix4): void => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
    tris += (g.index?.count ?? p.count) / 3;
  };
  const mats = new Proxy({}, { get: (_, k) => k }) as Builder['mats'];
  build({ mats, geo, box: (mat: Material, m: Matrix4, x: number, y: number, z: number) => geo(mat, new BoxGeometry(x, y, z), m) } as unknown as Builder);
  return { box, tris };
}

// Half width, half depth, height and triangles each prop may reach: its collider plus what a hero may brush through.
const I = new Matrix4();
const PROPS: Array<[string, (b: Builder, r: Rng) => void, number, number, number, number]> = [
  ['drum', (b, r) => buildDrum(b, I, r), 0.75, 0.75, 1.45, 1300],
  ['work board', b => buildWorkBoard(b, I, [1, 1, 1]), 0.7, 0.35, 1.2, 420],
  ['beacon', (b, r) => buildBeacon(b, I, r.range(-0.09, 0.09)), 0.4, 0.3, 1.45, 320],
  ['road block', (b, r) => buildRoadBlock(b, I, 4, r), 2.1, 0.55, 1.45, 1000],
  ['fence panel', (b, r) => buildFencePanel(b, I, 3.5, r), 1.95, 0.42, 2.05, 1100],
  ['bench', (b, r) => buildBench(b, I, r), 0.95, 0.42, 1.05, 1300],
  ['bollard', b => buildBollard(b, I, 0.3), 0.45, 0.2, 1.1, 340],
  ['camp fire', (b, r) => buildCampfire(b, I, r), 1, 1, 1.55, 1100],
];

describe('street furniture', () => {
  it.each(PROPS)('%s stays near its collider, on the ground and in its triangle budget', (_, build, hx, hz, h, most) => {
    for (let seed = 1; seed < 25; seed++) {
      const { box, tris } = measure(b => build(b, new Rng(seed * 31)));
      expect(Math.max(-box.min.x, box.max.x)).toBeLessThan(hx);
      expect(Math.max(-box.min.z, box.max.z)).toBeLessThan(hz);
      // Camp fire stones and logs sink a little into the ground.
      expect(box.min.y).toBeGreaterThan(-0.2);
      expect(box.max.y).toBeLessThan(h);
      expect(tris).toBeLessThan(most);
    }
  });
});
