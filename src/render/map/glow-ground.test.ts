import { describe, expect, it } from 'vitest';
import { GROUND_STEP } from '../ground';
import { drapeGlow, type Ground } from './glow-ground';

const ground = (at: (x: number, z: number) => number): Ground => ({ minX: 0, minZ: 0, at });

describe('glows on sloped ground (K18)', () => {
  it('keeps the flat card on flat ground and off the ground', () => {
    expect(drapeGlow(ground(() => 0), 20, 20, 0, 8, 8, 0, 0.04)).toBeNull();
    expect(drapeGlow(ground((x) => x * 0.2), 20, 20, 0, 8, 8, 9, 0.04)).toBeNull();
  });

  it('lies on the hill at every corner, and the card fits where it should', () => {
    const at = (x: number, z: number): number => x * 0.2 + z * 0.1, g = drapeGlow(ground(at), 21, 21, 0, 9, 6, at(21, 21), 0.04)!;
    const p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      expect(p.getY(i) + at(21, 21)).toBeCloseTo(at(p.getX(i), p.getZ(i)) + 0.04, 4);
      expect(uv.getX(i)).toBeCloseTo((p.getX(i) - 21) / 9 + 0.5, 4);
      expect(uv.getY(i)).toBeCloseTo(0.5 - (p.getZ(i) - 21) / 6, 4);
    }
    // Every triangle faces up.
    const q = g.getIndex()!, [a, b, c] = [q.getX(0), q.getX(1), q.getX(2)];
    const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    expect(up).toBeGreaterThan(0);
  });

  it('stops at a wall', () => {
    const wall = (x: number): number => (x > 21 + GROUND_STEP ? 5 : x * 0.02);
    const g = drapeGlow(ground(wall), 21, 21, 0, 9, 9, wall(21), 0.04)!, q = g.getIndex()!, p = g.getAttribute('position');
    for (let t = 0; t < q.count; t += 3) {
      const ys = [0, 1, 2].map((k) => p.getY(q.getX(t + k)));
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1);
    }
  });
});
