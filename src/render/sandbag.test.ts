import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BAG, bagStack, sandbagGeo } from './sandbag';

describe('sandbags', () => {
  it('a bag lies on its underside and keeps its size', () => {
    const g = sandbagGeo();
    g.computeBoundingBox();
    const b = g.boundingBox!;
    expect(b.min.y).toBeCloseTo(0, 2);
    expect(b.max.y).toBeLessThan(BAG.h * 1.1);
    expect(b.max.x - b.min.x).toBeLessThan(BAG.w * 1.2);
  });
  it('a wall stays within its collider (2 x 1 m) and steps down at the ends', () => {
    const v = new Vector3(), bags = bagStack(2.05, 3, 7).map((b) => v.setFromMatrixPosition(b.m).clone());
    for (const p of bags) {
      expect(Math.abs(p.x) + BAG.w / 2).toBeLessThan(1.1);
      expect(Math.abs(p.z) + BAG.d / 2).toBeLessThan(0.5);
    }
    const reach = (top: boolean): number => Math.max(...bags.filter((p) => (p.y > BAG.h * 1.2) === top).map((p) => Math.abs(p.x)));
    expect(reach(true)).toBeLessThan(reach(false));
  });
});
