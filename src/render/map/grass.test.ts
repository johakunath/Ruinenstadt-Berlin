import { describe, expect, it } from 'vitest';
import { xhainMap } from '../../data/xhain';
import { charlottenburgMap } from '../../data/charlottenburg';
import { GRASS_DENSITY, GrassField, grassSpots, trackGrass } from './grass';

describe('grass tufts', () => {
  const m = xhainMap(1), field = new GrassField(0, 0, 32, 32, 1);
  for (let z = 0; z <= 16; z++) for (let x = 0; x <= 32; x++) field.set(x, z, 1);
  const cx = 0, cz = 0;

  it('grow only on grass, off what stands there, the same on every load', () => {
    const free = (x: number): boolean => x > 8;
    const a = grassSpots(m, field, free, cx, cz, 2);
    expect(a.spot.length).toBeGreaterThan(400);
    for (let i = 0; i < a.spot.length; i += 4) {
      expect(a.spot[i]!).toBeGreaterThan(8);
      expect(a.spot[i + 2]!).toBeLessThan(16);
    }
    expect(grassSpots(m, field, free, cx, cz, 2)).toEqual(a);
  });

  it('outside the field there is none', () => { expect(field.at(-5, 3)).toBe(0); expect(field.at(99, 3)).toBe(0); });

  it('Leistung draws none, Ausgewogen fewer than Qualität', () => {
    expect(GRASS_DENSITY.leistung).toBe(0);
    expect(GRASS_DENSITY.ausgewogen).toBeLessThan(GRASS_DENSITY.qualitaet / 2);
  });

  it('the Allee track is planted, its lanes, junctions and other maps are not', () => {
    const c = charlottenburgMap(1), on = trackGrass(c)!;
    // Middle of the Kurfürstendamm, then 5 m to the side on the carriageway, then the crossing at Breitscheidplatz.
    expect(on(8, 178)).toBe(true);
    expect(on(8, 184)).toBe(false);
    expect(on(108, 157)).toBe(false);
    expect(trackGrass(m)).toBeNull();
    const none = new GrassField(0, 160, 32, 192, 1), planted = grassSpots(c, none, () => false, 0, 160, 2, on).spot;
    expect(planted.length / 4).toBeGreaterThan(100);
  });
});
