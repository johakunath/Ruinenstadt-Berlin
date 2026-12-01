import { describe, expect, it } from 'vitest';
import type { Level } from '../sim/level';
import { deathLine, RunStats, type StatsSim } from './run-stats';

const level = { encounters: [{}, {}, {}, {}] } as unknown as Level;
const sim = (o: { time?: number; kills?: number; index?: number; endless?: number; scrap?: number; best?: number } = {}): StatsSim => ({
  time: o.time ?? 0, kills: o.kills ?? 0,
  run: { index: o.index ?? 0, endless: o.endless },
  inventory: { scrap: o.scrap ?? 0, camp: o.best !== undefined ? { endlessBest: o.best } : undefined },
});

describe('death line', () => {
  it('no summary, no line', () => {
    expect(deathLine(null)).toBe('');
  });
  it('one killer alone gives only the cause', () => {
    expect(deathLine({ by: 'Rex', recent: [{ by: 'Rex', share: 0.8, hits: 2 }] })).toBe('<div class="death-by">Tod durch <b>Rex</b></div>');
  });
  it('several sources list the recent shares in percent', () => {
    const line = deathLine({ by: 'Rex', recent: [{ by: 'Läufer', share: 0.55, hits: 3 }, { by: 'Rex', share: 0.304, hits: 1 }] });
    expect(line).toContain('Tod durch <b>Rex</b>');
    expect(line).toContain('<div class="death-recent">Zuletzt: Läufer 55 % · Rex 30 %</div>');
  });
});

describe('run stats', () => {
  it('end stats count from the run start: fights, kills, minutes, Schrott gained', () => {
    const s = new RunStats();
    s.markStart(sim({ time: 100, scrap: 40 }));
    const html = s.endStats(sim({ time: 100 + 150, kills: 12, index: 2, scrap: 65 }), level, false);
    expect(html).toContain('<div>Kampf <b>2</b> von 4</div>');
    expect(html).toContain('<div><b>12</b> Gegner besiegt · 3 min</div>');
    expect(html).toContain('<div>Schrott <b>+25</b></div>');
  });
  it('a won run counts every fight; spent Schrott never shows negative; at least one minute', () => {
    const s = new RunStats();
    s.markStart(sim({ scrap: 50 }));
    const html = s.endStats(sim({ time: 5, index: 1, scrap: 10 }), level, true);
    expect(html).toContain('Kampf <b>4</b> von 4');
    expect(html).toContain('Schrott <b>+0</b>');
    expect(html).toContain('· 1 min');
  });
  it('endless mode shows the wave and the record instead of the fights; no level, no fight line', () => {
    const s = new RunStats();
    expect(s.endStats(sim({ endless: 7, best: 9 }), level, false)).toContain('<div>Endlos · Welle <b>7</b> · Rekord <b>9</b></div>');
    expect(s.endStats(sim(), undefined, false)).not.toContain('Kampf');
  });
  it('the fight reward: time, kills, a nod for no hit, the heal', () => {
    const s = new RunStats();
    s.resetFight(sim({ time: 10, kills: 3 }));
    s.onEvent({ type: 'encounterStart', index: 0 } as never, sim({ time: 20, kills: 5 }));
    expect(s.fightReward(sim({ time: 42.4, kills: 9 }), 15)).toEqual({ title: 'Makellos', line: '22 s · 4 besiegt · ohne Treffer · +15 Leben' });
    s.onEvent({ type: 'playerHit', by: 'Rex', damage: 6 } as never, sim({ time: 30 }));
    expect(s.fightReward(sim({ time: 42.4, kills: 9 }), 0)).toEqual({ title: 'Geschafft', line: '22 s · 4 besiegt' });
  });
  it('the death summary comes from the logged hits, and a new run forgets them', () => {
    const s = new RunStats();
    s.onEvent({ type: 'playerHit', by: 'Rex', damage: 30 } as never, sim({ time: 1 }));
    s.onEvent({ type: 'playerHit', by: 'Läufer', damage: 10 } as never, sim({ time: 2 }));
    const d = s.died(sim({ time: 3 }), 100);
    expect(d?.by).toBe('Läufer');
    expect(s.lastDeath).toBe(d);
    s.resetFight(sim({ time: 4 }));
    expect(s.hitLog).toHaveLength(0);
  });
});
