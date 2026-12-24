import { describe, expect, it } from 'vitest';
import { alexMap } from '../data/alexanderplatz';
import { cutActive, cutPlan } from '../data/cut';
import { charlottenburgMap } from '../data/charlottenburg';
import { inPoly, type Landmark, landmarkColliders, type MapDef, TOR_PASSAGES } from '../data/map';
import { mitteMap } from '../data/mitte';
import { weddingMap } from '../data/wedding';
import { landmarkCutCaps } from './landmarks';

const maps: MapDef[] = [alexMap(1), charlottenburgMap(1), mitteMap(1), weddingMap(1)];
const find = (kind: Landmark['kind']): Landmark => maps.flatMap((m) => m.landmarks).find((l) => l.kind === kind)!;
const world = (l: Landmark, x: number, z: number): [number, number] => { const c = Math.cos(l.rot), s = Math.sin(l.rot); return [l.x + c * x + s * z, l.z - s * x + c * z]; };

describe('cut landmarks', () => {
  it('gates keep their passages open when cut', () => {
    const tor = find('tor'), gate = find('beamtentor');
    for (const [x] of TOR_PASSAGES) expect(landmarkCutCaps(tor)!.some((p) => inPoly(p, ...world(tor, x, 0)))).toBe(false);
    expect(landmarkCutCaps(gate)).toHaveLength(2);
    expect(landmarkCutCaps(gate)!.some((p) => inPoly(p, gate.x, gate.z))).toBe(false);
  });

  it('stations one walks under get no floor in the air', () => {
    expect(landmarkCutCaps(find('sbahnalex'))).toEqual([]);
  });

  it('the Maschinenhalle opens from the yard only, its walls stay up during the boss fight inside', () => {
    const m = weddingMap(1), l = m.landmarks.find((k) => k.kind === 'maschinenhalle')!, zone = cutPlan(m, []).zones.find((z) => z.name === l.name)!;
    expect(cutActive(zone, l.x, l.z - l.hz - 1, false)).toBe(true);
    expect(cutActive(zone, l.x, l.z - l.hz + 1.5, false)).toBe(false);
    expect(cutActive(zone, l.x, l.z - l.hz + 1.5, true)).toBe(true); // no flicker at the edge
    expect(cutActive(zone, l.x, l.z, true)).toBe(false);
  });

  it('every closed landmark wide enough to swallow the hero opens when she walks behind it', () => {
    // Left closed on purpose: icons and open structures (their look is the point, or one walks inside them), and the Hotel
    // Stadt Berlin, which nobody gets behind.
    const open = new Set(['hotelstadtberlin', 'fernsehturm', 'neptunbrunnen', 'brunnen', 'weltzeituhr', 'spati', 'kneipe', 'zoobahnhof', 'sbahnhackescher', 'siegessaeule', 'wittenbergplatz', 'musikpavillon', 'stage', 'klinik', 'belvedere', 'elefantentor', 'loewentor', 'chtor', 'ehrenhoftor', 'gartentor', 'ubahn', 'mauerstuecke', 'verkehrsturm', 'checkpoint']);
    const closed = maps.flatMap((m) => m.landmarks.filter((l) => !l.cut && !open.has(l.kind) && landmarkColliders(l).length === 1 && Math.min(l.hx, l.hz) >= 3.5).map((l) => `${m.id} ${l.kind}`));
    expect(closed).toEqual([]);
  });
});
