import { Matrix4, MeshBasicMaterial, type BufferGeometry, type Material } from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../../sim/math';
import { BatchSet, boxGeo, type RGB } from '../batch';
import type { ChunkBuilder } from '../map-world';
import { BED, layBallast, layEdge, layPlatform } from './track-bed';

function builder(): { b: ChunkBuilder; solid: BatchSet } {
  const solid = new BatchSet(), known = new Map<string | symbol, Material>();
  const mm = new Proxy({}, { get: (_, k) => { if (!known.has(k)) known.set(k, new MeshBasicMaterial({ name: String(k) })); return known.get(k); } });
  const geo = (mat: Material, g: BufferGeometry, m: Matrix4, c?: RGB): void => solid.of(mat).add(g, m, c);
  const box = (mat: Material, m: Matrix4, x: number, y: number, z: number, c?: RGB): void => geo(mat, boxGeo(x, y, z, 0.5), m, c);
  return { b: { mm, solid, geo, box } as unknown as ChunkBuilder, solid };
}

describe('U-Bahn floor', () => {
  it('ballast faces up, stays flat for walking and leaves the sleepers standing out', () => {
    for (const end of [[14, 0], [0, 14], [-9, 6]] as const) {
      const { b, solid } = builder();
      layBallast(() => b, [0, 0], [end[0], end[1]], new Rng(2));
      const bed = solid.meshes().find((m) => (m.material as Material).name === 'cobbles')!.geometry, n = bed.getAttribute('normal'), p = bed.getAttribute('position');
      for (let i = 0; i < n.count; i++) {
        expect(n.getY(i)).toBeGreaterThan(0.9);
        expect(p.getY(i)).toBeLessThanOrEqual(BED.y + 1e-6);
      }
    }
  });

  it('platform and edge stay under 0.11 m, inside their strip, and are cheap', () => {
    const { b, solid } = builder();
    layPlatform(b, new Matrix4(), 2.6, 40, new Rng(3));
    layEdge(b, new Matrix4(), 40, new Rng(4));
    let tris = 0;
    for (const { geometry: g } of solid.meshes()) {
      tris += g.index!.count / 3;
      expect(g.boundingBox!.max.y).toBeLessThan(0.11);
      expect(g.boundingBox!.max.x).toBeLessThan(1.31);
      expect(g.boundingBox!.max.z).toBeLessThan(20.05);
    }
    expect(tris).toBeLessThan(2000);
  });
});
