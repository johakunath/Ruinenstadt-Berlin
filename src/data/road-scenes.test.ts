// Roadside scenes (K1 step 3) on every district: they decorate the way between fights and never close it.
import { describe, expect, it } from 'vitest';
import { alexMap } from './alexanderplatz';
import { charlottenburgMap } from './charlottenburg';
import { propCollider } from './courtyard';
import { koepenickMap } from './koepenick';
import { generateLots, generateProps, type MapDef, type Pt, streetDist } from './map';
import { ROAD_SCENES } from './map-props';
import { mitteMap } from './mitte';
import { weddingMap } from './wedding';
import { xhainMap } from './xhain';
import { mapLevel } from './map-level';

const maps: Array<[string, MapDef]> = [['koepenick', koepenickMap(1)], ['xhain', xhainMap(1)], ['alex', alexMap(1)], ['mitte', mitteMap(1)], ['charlottenburg', charlottenburgMap(1)], ['wedding', weddingMap(1)]];

describe('roadside scenes', () => {
  it('hold nothing breakable and no light', () => {
    for (const scene of ROAD_SCENES) for (const [kind] of scene) expect(['crates', 'crate', 'bins', 'lantern', 'fireBarrel', 'campfire', 'workLamp']).not.toContain(kind);
  });

  for (const [name, m] of maps) {
    it(`${name}: stand at the kerb, off the fights, with a lane of 2 m free beside them`, () => {
      const lots = generateLots(m), props = generateProps(m, lots);
      const own = props.filter((p) => p.kind === 'tankTrap' || p.kind === 'planks').filter((p) => streetDist(m, p.x, p.z).d < -0.2);
      expect(own.length).toBeGreaterThan(0);
      const colliders = props.flatMap((p) => { const c = propCollider(p); return c && p.kind !== 'bus' ? [c] : []; });
      const blocked = (x: number, z: number): boolean => colliders.some((c) => {
        if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + 0.4;
        const dx = x - c.x, dz = z - c.z, k = Math.cos(c.rot), s = Math.sin(c.rot);
        return Math.abs(dx * k - dz * s) < c.hx + 0.4 && Math.abs(dx * s + dz * k) < c.hz + 0.4;
      });
      for (const p of own) {
        const s = streetDist(m, p.x, p.z).street!;
        for (const e of m.encounters) expect(Math.hypot(p.x - e.x, p.z - e.z), `${e.id}`).toBeGreaterThan(e.r);
        // A cross section through the part: some run of 2 m is free.
        let best = 0;
        for (let i = 1; i < s.pts.length; i++) {
          const [ax, az] = s.pts[i - 1] as Pt, [bx, bz] = s.pts[i] as Pt, len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
          const t = (p.x - ax) * dx + (p.z - az) * dz;
          if (t < 0 || t > len) continue;
          let run = 0;
          for (let w = -s.width / 2; w <= s.width / 2; w += 0.1) { run = blocked(ax + dx * t - dz * w, az + dz * t + dx * w) ? 0 : run + 0.1; best = Math.max(best, run); }
        }
        // `blocked` already keeps 0.4 m on both sides of the walker's centre.
        expect(best, `${p.kind} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`).toBeGreaterThan(1.15);
      }
      expect(mapLevel(m, lots, props).colliders.length).toBeGreaterThan(0);
    });
  }
});
