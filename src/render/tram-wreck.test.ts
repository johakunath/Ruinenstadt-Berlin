import { Matrix4, MeshBasicMaterial, type Material } from 'three';
import { describe, expect, it } from 'vitest';
import { propCollider } from '../data/courtyard';
import { Rng } from '../sim/math';
import { type BatchSet, BatchSet as Batches, boxGeo, type RGB } from './batch';
import { buildTram } from './tram-wreck';
import type { Builder } from './world';

function build(seed: number): BatchSet {
  const solid = new Batches(), known = new Map<string | symbol, Material>();
  const mats = new Proxy({}, { get: (_, k) => { if (!known.has(k)) known.set(k, new MeshBasicMaterial()); return known.get(k); } });
  const geo = (mat: Material, g: Parameters<Builder['geo']>[1], m: Matrix4, c?: RGB): void => solid.of(mat).add(g, m, c);
  const box = (mat: Material, m: Matrix4, x: number, y: number, z: number, c?: RGB): void => geo(mat, boxGeo(x, y, z, 0.5), m, c);
  buildTram({ mats, solid, geo, box, cards: new Batches() } as unknown as Builder, new Matrix4(), new Rng(seed));
  return solid;
}

describe('tram wreck', () => {
  it('fits its collider, stands on the rails and stays in its triangle budget', () => {
    const c = propCollider({ kind: 'tram', x: 0, z: 0, rot: 0, size: 1 });
    if (c?.kind !== 'box') throw new Error('the tram has a box collider');
    for (let seed = 1; seed < 12; seed++) {
      let tris = 0;
      for (const { geometry: g } of build(seed).meshes()) {
        tris += g.index!.count / 3;
        const p = g.getAttribute('position'), n = g.getAttribute('normal');
        for (let i = 0; i < p.count; i++) {
          // A zero or NaN normal blacks out the whole picture through the bloom pass.
          expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeGreaterThan(0.9);
          expect(Math.abs(p.getX(i))).toBeLessThan(c.hx + 0.05);
          expect(Math.abs(p.getZ(i))).toBeLessThan(c.hz + 0.05);
          expect(p.getY(i)).toBeGreaterThan(-0.05);
          expect(p.getY(i)).toBeLessThan(4.4);
        }
      }
      expect(tris).toBeLessThan(7500);
    }
  });
});
