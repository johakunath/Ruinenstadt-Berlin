import { type BufferGeometry, type Material, type Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Prop } from '../data/courtyard';
import { Rng } from '../sim/math';
import { buildEdgeProp } from './props-edge';
import type { Builder } from './world';

describe('rubble wall', () => {
  it('its slope faces the sky: wound the wrong way round it is culled and the bricks float', () => {
    const slopes: BufferGeometry[] = [];
    let tris = 0;
    const mats = new Proxy({}, { get: (_, k) => k }) as Builder['mats'];
    const cards = { of: () => ({ add: () => undefined, quad: () => undefined }) };
    const geo = (mat: Material, g: BufferGeometry, _: Matrix4): void => {
      tris += (g.index?.count ?? g.getAttribute('position').count) / 3;
      if ((mat as unknown) === 'brickRuin') slopes.push(g);
    };
    const b = { mats, cards, solid: { ...cards, excludeOccluder: (f: () => void) => f() }, geo, box: () => { tris += 12; }, shadowBox: () => undefined } as unknown as Builder;
    for (let seed = 1; seed < 12; seed++) buildEdgeProp(b, { kind: 'rubbleWall', x: 0, z: 0, rot: 0, size: 8 } as Prop, new Rng(seed));
    expect(slopes.length).toBe(11);
    expect(tris / 11).toBeLessThan(4200);
    const [u, v, w] = [new Vector3(), new Vector3(), new Vector3()];
    for (const g of slopes) {
      const p = g.getAttribute('position'), ix = g.index!;
      let up = 0;
      for (let i = 0; i < ix.count; i += 3) {
        u.fromBufferAttribute(p, ix.getX(i)); v.fromBufferAttribute(p, ix.getX(i + 1)).sub(u); w.fromBufferAttribute(p, ix.getX(i + 2)).sub(u);
        if (v.cross(w).y > 0) up++;
      }
      expect(up / (ix.count / 3)).toBeGreaterThan(0.97);
    }
  });
});
