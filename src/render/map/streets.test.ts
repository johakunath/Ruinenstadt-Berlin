import { describe, expect, it } from 'vitest';
import type { MapDef, Street } from '../../data/map';
import { koepenickMap } from '../../data/koepenick';
import { freeRuns, offsetLine, roundEnd } from './streets';

const cross: Street = { name: 'Quer', kind: 'side', width: 6, pts: [[0, -20], [0, 20]] };
const others = { ...koepenickMap(), streets: [cross] } as MapDef;

describe('street junction cut-outs', () => {
  it('a curb stops at the crossing street and its curb, and goes on behind it', () => {
    // East-west piece from x=-10 to 10, curb line 3 m to the side: crosses the 6 m street at x=0.
    const runs = freeRuns(others, -10, 0, 1, 0, 20, 3, 0.24);
    expect(runs).toHaveLength(2);
    const [a, b] = runs as [[number, number], [number, number]];
    expect(a[0]).toBe(0);
    expect(b[1]).toBe(20);
    // The gap spans the carriageway (±3 m) plus the curb pad, measured from x=-10.
    expect(a[1]).toBeGreaterThan(10 - 3.24 - 0.3);
    expect(a[1]).toBeLessThan(10 - 3.24 + 0.3);
    expect(b[0]).toBeGreaterThan(10 + 3.24 - 0.3);
    expect(b[0]).toBeLessThan(10 + 3.24 + 0.3);
  });

  it('a piece away from every other street stays whole', () => {
    expect(freeRuns(others, 20, 0, 1, 0, 3, 3, 0.24)).toEqual([[0, 3]]);
  });

  it('Köpenick: no curb line of the Bahnhofstraße runs across the Lindenstraße', () => {
    const m = koepenickMap();
    const bahnhof = m.streets.find(s => s.name === 'Bahnhofstraße')!;
    const rest = { ...m, streets: m.streets.filter(s => s !== bahnhof) };
    // Its segment from (9, -100) to (7, -60) is crossed by the Lindenstraße near z = -88.
    const [[ax, az], [bx, bz]] = [bahnhof.pts[1]!, bahnhof.pts[2]!];
    const len = Math.hypot(bx - ax, bz - az);
    const runs = freeRuns(rest, ax, az, (bx - ax) / len, (bz - az) / len, len, bahnhof.width / 2 + 0.12, 0.24);
    expect(runs.length).toBeGreaterThanOrEqual(2);
  });
});

describe('offset lines (curbs round a bend)', () => {
  // A right-angle bend: east along z=0 to (10, 0), then south (+z) to (10, 10).
  const pts: Array<[number, number]> = [[0, 0], [10, 0], [10, 10]];
  it('the inside of the bend gets one miter point, the outside a round arc at the same distance', () => {
    // Left of travel (n = (-dz, dx)): heading east the normal is (0, 1), the inside of a turn to +z.
    const inner = offsetLine(pts, 3, null, null);
    expect(inner).toHaveLength(3);
    expect(inner[1]![0]).toBeCloseTo(7);
    expect(inner[1]![1]).toBeCloseTo(3);
    const outer = offsetLine(pts, -3, null, null);
    expect(outer.length).toBeGreaterThan(4);
    for (const [x, z] of outer.slice(1, -1)) expect(Math.hypot(x - 10, z)).toBeCloseTo(3);
  });
  it('a street that runs on into another rounds its outer corner up to the bisector only', () => {
    const line = offsetLine([[0, 0], [10, 0]], -3, null, [0, 1]);
    const [x, z] = line[line.length - 1]!;
    // Bisector of north (0, -1) and east (1, 0) normals at radius 3.
    expect(x).toBeCloseTo(10 + 3 * Math.SQRT1_2);
    expect(z).toBeCloseTo(-3 * Math.SQRT1_2);
  });
});

describe('round street ends', () => {
  const at = (streets: Street[]): MapDef => ({ ...koepenickMap(), streets }) as MapDef;
  const west: Street = { name: 'West', kind: 'side', width: 7, pts: [[0, 0], [-30, 0]] };
  const east: Street = { name: 'Ost', kind: 'side', width: 7, pts: [[0, 0], [30, 0]] };
  it('a 12 m street ending in the side of a 6 m cross street stays square (the cap would bulge out behind it)', () => {
    expect(roundEnd(others, 0, 0, 6)).toBe(false);
  });
  it('a street as narrow as the cross street gets its round cap', () => {
    expect(roundEnd(others, 0, 0, 3)).toBe(true);
  });
  it('a wide street ending between two narrow streets that run on left and right stays square (Ebertstraße)', () => {
    expect(roundEnd(at([west, east]), 0, 0, 6)).toBe(false);
  });
  it('a wide street turning into one narrow street keeps the cap that rounds the corner', () => {
    expect(roundEnd(at([west]), 0, 0, 6)).toBe(true);
  });
  it('an end away from every street stays square', () => {
    expect(roundEnd(others, 20, 0, 3)).toBe(false);
  });
});
