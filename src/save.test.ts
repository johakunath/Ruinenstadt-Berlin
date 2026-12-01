import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSim } from './sim/sim';
import { snapshot } from './sim/save';
import { discardBrokenSave, loadSave, parseSaveCode, saveCode, slotKey, writeSave } from './save';

describe('Spielstand kopieren und laden (2D exportSave/importSave)', () => {
  const save = snapshot(createSim({ empty: true }), 'koepenick', false, 123);
  save.profile.inventory.scrap = 77;

  it('a copied code loads back to the same save, also with spaces and line breaks around it', () => {
    const code = saveCode(save);
    expect(parseSaveCode(code)).toEqual(save);
    expect(parseSaveCode(`  ${code.slice(0, 20)}\n${code.slice(20)}  `)).toEqual(save);
  });

  it('a cut-off, foreign or damaged code is refused', () => {
    const code = saveCode(save);
    expect(parseSaveCode(code.slice(0, code.length - 10))).toBeNull();
    expect(parseSaveCode('RS1:abc\nEND')).toBeNull();
    expect(parseSaveCode('RB1:!!!!\nEND')).toBeNull();
    expect(parseSaveCode('')).toBeNull();
  });
});

describe('an unusable save is kept, not lost', () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  const save = snapshot(createSim({ empty: true }), 'koepenick', false, 123);

  it('a stored text that does not parse (other version, damaged) is copied to .broken on load', () => {
    const old = JSON.stringify({ ...save, v: 99 });
    store.set(slotKey(1), old);
    expect(loadSave(1)).toBeNull();
    expect(store.get(slotKey(1) + '.broken')).toBe(old);
    writeSave(save, 1);
    expect(store.get(slotKey(1) + '.broken')).toBe(old);
  });

  it('a good save loads and leaves no .broken copy', () => {
    writeSave(save, 1);
    expect(loadSave(1)).toEqual(save);
    expect(store.has(slotKey(1) + '.broken')).toBe(false);
  });

  it('discarding a save that parsed but did not load keeps its text', () => {
    writeSave(save, 2);
    const text = store.get(slotKey(2));
    discardBrokenSave(2);
    expect(store.has(slotKey(2))).toBe(false);
    expect(store.get(slotKey(2) + '.broken')).toBe(text);
  });
});
