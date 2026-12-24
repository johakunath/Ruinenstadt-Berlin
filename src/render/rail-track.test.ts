import { Matrix4, MeshBasicMaterial, type Material } from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../sim/math';
import { BatchSet, boxGeo, type RGB } from './batch';
import type { ChunkBuilder } from './map-world';
import { layTrack, RAIL_TOP } from './rail-track';

describe('railway track', () => {
  it('fills its length, stays in its width and under the rail top, and is cheap', () => {
    const solid = new BatchSet(), cards = new BatchSet(), known = new Map<string | symbol, Material>();
    const mm = new Proxy({}, { get: (_, k) => { if (!known.has(k)) known.set(k, new MeshBasicMaterial()); return known.get(k); } });
    const box = (mat: Material, m: Matrix4, x: number, y: number, z: number, c?: RGB): void => solid.of(mat).add(boxGeo(x, y, z, 0.5), m, c);
    layTrack({ mm, solid, cards, box } as unknown as ChunkBuilder, new Matrix4(), 10, new Rng(3));
    let tris = 0, end = 0;
    for (const { geometry: g } of solid.meshes()) {
      tris += g.index!.count / 3;
      const b = g.boundingBox!;
      end = Math.max(end, b.max.z);
      expect(Math.max(-b.min.x, b.max.x)).toBeLessThan(1.7);
      expect(b.max.y).toBeLessThan(RAIL_TOP + 0.1);
      expect(b.min.y).toBeGreaterThan(-0.01);
    }
    expect(end).toBeCloseTo(5, 1);
    expect(tris).toBeLessThan(320);
  });
});
