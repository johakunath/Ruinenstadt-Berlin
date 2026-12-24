import { describe, expect, it } from 'vitest';
import { patches } from './patch-noise';

/** Mean difference between points `d` m apart along a direction: low where the pattern runs in streaks. */
function change(dx: number, dz: number, d = 2.5): number {
  let sum = 0, n = 0;
  for (let i = 0; i < 90; i++) for (let j = 0; j < 90; j++) { const x = i * 4.3 - 190, z = j * 3.9 - 170; sum += Math.abs(patches(x, z) - patches(x + dx * d, z + dz * d)); n++; }
  return sum / n;
}

describe('patch noise', () => {
  it('has no direction: both diagonals and both axes change alike', () => {
    const r = Math.SQRT1_2, all = [change(1, 0), change(0, 1), change(r, r), change(r, -r)];
    expect(Math.max(...all) / Math.min(...all)).toBeLessThan(1.15);
  });

  it('covers about a third of the ground above 0.2', () => {
    let over = 0, n = 0;
    for (let x = -300; x < 300; x += 3.1) for (let z = -300; z < 300; z += 3.3) { n++; if (patches(x, z) > 0.2) over++; }
    expect(over / n).toBeGreaterThan(0.26);
    expect(over / n).toBeLessThan(0.44);
  });
});
