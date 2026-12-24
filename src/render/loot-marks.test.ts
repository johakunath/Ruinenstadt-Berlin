import { describe, expect, it } from 'vitest';
import { landFlash, MARK, markOf, rise } from './loot-marks';

describe('loot marks', () => {
  it('every rarity has its own drawing, a set piece shows as a set at any rarity', () => {
    expect([0, 1, 2, 3].map((r) => markOf(r, false))).toEqual([MARK.plain, MARK.magic, MARK.rare, MARK.legendary]);
    expect(markOf(-1, false)).toBe(MARK.plain);
    for (const r of [0, 1, 2, 3]) expect(markOf(r, true)).toBe(MARK.set);
  });

  it('ring and beam rise from nothing, pass their size a little and settle at it; the flash is gone soon', () => {
    expect(rise(0)).toBeCloseTo(0);
    const steps = Array.from({ length: 60 }, (_, i) => rise(i / 60));
    expect(Math.min(...steps)).toBeGreaterThan(-1e-9);
    expect(Math.max(...steps)).toBeGreaterThan(1.03);
    expect(Math.max(...steps)).toBeLessThan(1.2);
    expect(rise(5)).toBe(1);
    expect(landFlash(0)).toBe(1);
    expect(landFlash(1)).toBe(0);
  });
});
