import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ALEX_SKIES, KOEPENICK_SKY, MITTE_SKY, WEDDING_SKY, XHAIN_SKY } from '../sky';
import { bankDistance, coarseGrid, equalNoise, openWater, skyTint } from './wear';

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

  it('openWater: a river has surf, a pond beside it lies still', () => {
    const w = 40, h = 10, wet = new Uint8Array(w * h);
    for (let i = 0; i < w; i++) for (let j = 0; j < 3; j++) wet[j * w + i] = 1;
    for (let i = 5; i < 9; i++) for (let j = 5; j < 8; j++) wet[j * w + i] = 1;
    const open = openWater(w, h, wet, 50);
    expect(open[1 * w + 20]).toBe(1);
    expect(open[6 * w + 6]).toBe(0);
    expect(open.reduce((a, b) => a + b, 0)).toBe(3 * w);
  });

  it('skyTint: puddles are equally bright under every sky and never strongly coloured', () => {
    for (const sky of [KOEPENICK_SKY, XHAIN_SKY, MITTE_SKY, WEDDING_SKY, ...Object.values(ALEX_SKIES)]) {
      const c = skyTint(sky, new Vector3());
      expect(c.x * 0.3 + c.y * 0.6 + c.z * 0.1).toBeCloseTo(0.195, 5);
      expect(Math.max(c.x, c.y, c.z) / Math.min(c.x, c.y, c.z)).toBeLessThan(2);
    }
  });
});
