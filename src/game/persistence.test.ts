import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSim } from '../sim/sim';
import { snapshot, type SaveV1 } from '../sim/save';
import type { Level } from '../sim/level';
import type { Sim } from '../sim/types';
import type { CloudSave } from '../sync';
import { slotKey } from '../save';
import { checkpoint, SaveStore } from './persistence';

describe('save store: the foreign-run rule', () => {
  const store = new Map<string, string>();
  const queued: SaveV1[] = [];
  const cloud = { queue: (s: SaveV1) => void queued.push(s) } as unknown as CloudSave;
  beforeEach(() => {
    store.clear();
    queued.length = 0;
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const sim = createSim({ empty: true });
  const level = { encounters: [{ zone: 0 }] } as unknown as Level;
  const run: NonNullable<SaveV1['run']> = { map: 'Xhain', index: 2, wave: -1, hp: 50, x: 0, z: 0, facing: 0, rng: 1, nextId: 1, itemId: 1, lootWaves: 0, kills: 0, broken: [], restSeen: [], drops: [] };
  const stored = (): SaveV1 => JSON.parse(store.get(slotKey(1))!) as SaveV1;

  it('another map\'s checkpoint is set aside and written back with every profile save', () => {
    store.set(slotKey(1), JSON.stringify({ ...snapshot(sim, 'Xhain', false, 1), run }));
    const s = new SaveStore(true, 'Köpenick', level);
    s.cloud = cloud;
    expect(s.save?.run ?? null).toBeNull();
    expect(s.resumeLabel()).toBeNull();
    s.saveProfile(sim);
    expect(stored().run?.map).toBe('Xhain');
    expect(queued[0]?.run?.map).toBe('Xhain');
    expect(s.save?.run ?? null).toBeNull();
  });

  it('a wipe drops the waiting checkpoint too', () => {
    store.set(slotKey(1), JSON.stringify({ ...snapshot(sim, 'Xhain', false, 1), run }));
    const s = new SaveStore(true, 'Köpenick', level);
    s.cloud = cloud;
    s.wipe();
    expect(store.has(slotKey(1))).toBe(false);
    s.writeFresh(sim);
    expect(stored().run).toBeNull();
  });

  it('a checkpoint of this map stays; Spielen drops it', () => {
    store.set(slotKey(1), JSON.stringify({ ...snapshot(sim, 'Köpenick', false, 1), run: { ...run, map: 'Köpenick' } }));
    const s = new SaveStore(true, 'Köpenick', { encounters: [{}, {}, {}, {}] } as unknown as Level);
    s.cloud = cloud;
    expect(s.resumeLabel()).toBe('Kampf 3');
    expect(s.dropRun('normal')).toBe(true);
    expect(stored().run).toBeNull();
    expect(s.dropRun('normal')).toBe(false);
  });

  it('debug starts neither read nor write', () => {
    store.set(slotKey(1), JSON.stringify(snapshot(sim, 'Köpenick', false, 1)));
    const s = new SaveStore(false, 'Köpenick', level);
    expect(s.save).toBeNull();
    s.saveProfile(sim);
    s.saveNow(sim, true);
    expect(queued).toHaveLength(0);
  });
});

describe('checkpoint', () => {
  const level = { encounters: [{ zone: 0 }, { zone: 1 }, { zone: 1 }, { zone: 2 }] } as unknown as Level;
  const at = (index: number, phase = 'fight'): Sim => ({ run: { index, phase } }) as unknown as Sim;
  it('a retry starts at the first encounter of the zone the hero fell in', () => {
    expect(checkpoint(level, at(2))).toBe(1);
    expect(checkpoint(level, at(0))).toBe(0);
    expect(checkpoint(level, at(9))).toBe(3);
  });
  it('the ending choice comes back to itself; no level, no checkpoint', () => {
    expect(checkpoint(level, at(2, 'choice'))).toBe(2);
    expect(checkpoint(undefined, at(2))).toBe(0);
  });
});
