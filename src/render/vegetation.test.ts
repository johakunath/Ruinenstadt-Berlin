import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { COAT_CARDS, leafCoat } from './vegetation';

describe('leaf coat', () => {
  it('covers the unit clump with cards whose normals point away from its middle', () => {
    const g = leafCoat(COAT_CARDS.qualitaet), p = g.getAttribute('position'), n = g.getAttribute('normal');
    expect(p.count).toBe(COAT_CARDS.qualitaet * 4);
    const a = new Vector3(), b = new Vector3();
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(n, i);
      expect(b.length()).toBeCloseTo(1, 4);
      expect(a.normalize().dot(b)).toBeGreaterThan(0.99);
    }
    g.computeBoundingSphere();
    expect(g.boundingSphere!.radius).toBeLessThan(1.8);
  });
  it('Leistung keeps the plain crowns', () => { expect(COAT_CARDS.leistung).toBe(0); });
});
