import { describe, expect, it } from 'vitest';
import { LINES } from '../../data/lines';
import { tunnelMap, tunnelWalls } from '../../data/tunnel';
import { wallHeight } from './tunnel';

describe('tunnel wall height', () => {
  it('no wall between the camera and the floor is taller than the hero, the far walls stay high', () => {
    LINES.forEach((_, line) => {
      const walls = tunnelWalls(tunnelMap(line).tunnel!.tubes);
      for (const w of walls) if (w.nz > 0.75) expect(wallHeight(w)).toBeLessThan(1.5);
      expect(walls.filter((w) => w.nz < -0.75 && wallHeight(w) > 4).length).toBeGreaterThan(200);
    });
  });
});
