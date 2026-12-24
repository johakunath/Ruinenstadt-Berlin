import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { moundY, rubbleHeap } from './rubble';

const box = (size: number, seed: number): Box3 => {
  const all = new Box3(), v = new Vector3();
  for (const { geo, m } of rubbleHeap(size, seed)) {
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) all.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m));
  }
  return all;
};

describe('rubble heap', () => {
  it('stays near its collider and below the hero, for every size and many seeds', () => {
    for (const size of [0.5, 0.8, 1.1, 2.2]) for (let seed = 0; seed < 25; seed++) {
      const b = box(size, seed * 977 + 3);
      const reach = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z);
      expect(reach).toBeLessThan(size * 1.5 + 0.35);
      expect(b.max.y).toBeLessThan(size * 0.95 + 0.4);
      expect(Number.isFinite(b.min.y)).toBe(true);
    }
  });

  it('is the same heap for the same seed and keeps to a triangle budget', () => {
    const count = (s: number, seed: number): number => rubbleHeap(s, seed).reduce((n, { geo }) => n + (geo.index?.count ?? geo.getAttribute('position').count) / 3, 0);
    expect(box(1, 5).equals(box(1, 5))).toBe(true);
    expect(count(1, 5)).toBeLessThan(1800);
  });

  it('has a mound that is highest in the middle and ends at the ground', () => {
    expect(moundY(1, 0, 0, 1)).toBeGreaterThan(moundY(1, 0.6, 0, 1));
    expect(moundY(1, 1.3, 0, 1)).toBe(0);
  });
});
