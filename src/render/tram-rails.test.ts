import { describe, expect, it } from 'vitest';
import { railRoughness, tramOffsetPoint, TRAM_GAUGE, TRAM_RAILS, TRAM_SECTION } from './tram-rails';

describe('embedded tram rails', () => {
  it('uses standard gauge measured between the running faces of both tracks', () => {
    const head = TRAM_SECTION.find(s => s.kind === 'head')!;
    for (const first of [0, 2]) {
      expect(TRAM_RAILS[first + 1]!.offset - TRAM_RAILS[first]!.offset - head.width).toBeCloseTo(TRAM_GAUGE);
      expect(TRAM_RAILS[first]!.inward).toBe(1);
      expect(TRAM_RAILS[first + 1]!.inward).toBe(-1);
    }
  });
  it('places the flange groove between the head and the guard, toward the track interior', () => {
    const head = TRAM_SECTION.find(s => s.kind === 'head')!;
    const groove = TRAM_SECTION.find(s => s.kind === 'groove')!;
    const guard = TRAM_SECTION.find(s => s.kind === 'guard')!;
    expect(groove.offset - groove.width / 2).toBeCloseTo(head.width / 2);
    expect(groove.offset + groove.width / 2).toBeCloseTo(guard.offset - guard.width / 2);
    expect(groove.height).toBeLessThan(Math.min(head.height, guard.height));
  });
  it('keeps the perpendicular offset through a bend, instead of leaving gaps between boxes', () => {
    expect(tramOffsetPoint([[0, 0], [0, 10], [10, 10]], 1, 1)).toEqual([1, 9]);
    expect(tramOffsetPoint([[0, 0], [0, 10]], 0, 1)).toEqual([1, 0]);
    expect(tramOffsetPoint([[0, 0], [0, 10]], 1, 1)).toEqual([1, 10]);
    expect(tramOffsetPoint([[0, 0], [0, 10], [10, 10]], 1, -1)).toEqual([-1, 11]);
  });
});

describe('rail steel look (T1b)', () => {
  it('is rougher by default, keeps the old look on ?rails=old and the mirror gloss in Charlottenburg', () => {
    expect(railRoughness('')).toBe(0.5);
    expect(railRoughness('?rails=new&map=xhain', 'xhain')).toBe(0.5);
    expect(railRoughness('?rails=old')).toBe(0.34);
    expect(railRoughness('', 'charlottenburg')).toBe(0.34);
  });
});

describe('tram rails on a bridge deck', () => {
  it('sit on top of the main street ribbon (deck top plus the main street lift), not under it', async () => {
    const { DECK_TOP } = await import('./map-world');
    const { TRAM_BRIDGE_DECK } = await import('../data/tram');
    expect(TRAM_BRIDGE_DECK).toBeGreaterThan(DECK_TOP + 0.025 - 1e-9);
  });
});
