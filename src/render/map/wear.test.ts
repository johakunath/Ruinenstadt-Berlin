import { describe, expect, it } from 'vitest';
import { bankDistance, coarseGrid, equalNoise } from './wear';

describe('wet ground fields (K1 step 2)', () => {
  it('equalNoise: a threshold is a share of the ground, and it tiles', () => {
    const n = 64, f = equalNoise(n, 4, 3, 5);
    for (const share of [0.1, 0.25, 0.6]) expect(f.filter((v) => v > 1 - share).length / f.length).toBeCloseTo(share, 1);
    // Neighbours across the seam are as close as neighbours inside.
    let seam = 0, inside = 0;
    for (let y = 0; y < n; y++) { seam += Math.abs(f[y * n]! - f[y * n + n - 1]!); inside += Math.abs(f[y * n + 20]! - f[y * n + 21]!); }
    expect(seam).toBeLessThan(inside * 2.5);
  });

  it('coarseGrid: the same picture as asking every point, with far fewer questions', () => {
    let asked = 0;
    const river = (i: number, j: number): boolean => { asked++; return Math.abs(j - 40 - 12 * Math.sin(i / 14)) < 7; };
    const got = coarseGrid(120, 90, 4, river), calls = asked;
    let wrong = 0;
    for (let j = 0; j < 90; j++) for (let i = 0; i < 120; i++) if (got[j * 120 + i] !== +river(i, j)) wrong++;
    expect(wrong / got.length).toBeLessThan(0.003);
    expect(calls).toBeLessThan(got.length * 0.5);
  });

  it('bankDistance: 0 on land, metres to the bank on water, capped', () => {
    const w = 30, d = bankDistance(w, 5, (i) => i >= 10, 0.5, 4);
    expect(d[2 * w + 9]).toBe(0);
    expect(d[2 * w + 10]).toBeCloseTo(0.5);
    expect(d[2 * w + 14]).toBeCloseTo(2.5);
    expect(d[2 * w + 29]).toBe(4);
  });
});
