import { afterEach, describe, expect, it } from 'vitest';
import type { InstancedBufferAttribute } from 'three';
import { Drift } from './drift';
import { groundY, setGround } from './ground';
import { cardGeo } from './vegetation';
import { setWind, tipOf } from './wind';

/** The GLSL of `tipOf`, worked out in JS. */
const tip = (rows: number, v: number): number => {
  const k = Number(/\* ([\d.]+)\)/.exec(tipOf(rows))![1]);
  return (v * k) % 1;
};

describe('wind', () => {
  it('moves the tip and holds the foot, on plain cards (uv 0 to 1) and on atlas cells', () => {
    expect(tip(1, 0)).toBe(0);
    expect(tip(1, 1)).toBeGreaterThan(0.99);
    const uv = cardGeo('frond').getAttribute('uv'), pos = cardGeo('frond').getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      if (pos.getY(i) > 0.5) expect(tip(2, uv.getY(i))).toBeGreaterThan(0.95);
      else expect(tip(2, uv.getY(i))).toBeLessThan(0.05);
    }
  });
});

describe('drifting leaves', () => {
  afterEach(() => setGround(() => 0));
  it('lie on the ground under them, not at the height of the hero', () => {
    setGround((x) => x * 0.2);
    const d = new Drift(40, 0.25);
    setWind(12, 1, 10, 2, 5);
    d.update(10, 5);
    const spot = d.mesh.geometry.getAttribute('spot') as InstancedBufferAttribute;
    const heights = new Set<number>();
    for (let i = 0; i < spot.count; i++) {
      expect(Math.abs(spot.getX(i) - 10)).toBeLessThanOrEqual(17);
      expect(spot.getY(i)).toBeCloseTo(groundY(spot.getX(i), spot.getZ(i)), 4);
      heights.add(Math.round(spot.getY(i)));
    }
    expect(heights.size).toBeGreaterThan(3);
  });
});
