// Shared helpers of the enemy brain tests (`ai*.test.ts`). Not a test file itself.
import type { EnemyKind } from '../data/enemies';
import { spawnEnemy } from './enemies';
import { createSim, stepSim } from './sim';
import { NO_INPUT, type Enemy, type Sim, type SimEvent } from './types';

/** Open ground, no spawner. The courtyard has props; the hero stands clear of them. */
export function fresh(): Sim {
  const s = createSim({ empty: true });
  s.stats.crit = 0;
  return s;
}
export const put = (s: Sim, kind: EnemyKind, dx: number, dz: number): Enemy => spawnEnemy(s, s.player.x + dx, s.player.z + dz, kind);
/** Steps and collects every event. The hero never dies in these tests unless asked. */
export function run(s: Sim, seconds: number, inp: Partial<typeof NO_INPUT> = {}, immortal = true): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    s.hitstop = 0;
    stepSim(s, { ...NO_INPUT, ...inp });
    if (immortal && s.player.hp < 50) s.player.hp = s.stats.maxHp;
    out.push(...s.events);
    s.events.length = 0;
  }
  return out;
}
export const has = (evs: SimEvent[], type: SimEvent['type']): boolean => evs.some((e) => e.type === type);
export const angleOfHero = (s: Sim, e: Enemy): number => Math.atan2(s.player.x - e.x, s.player.z - e.z);
/** M16: a long fight with a boss that never dies, put back `apart` m from the hero every 3 s; the specials it began. */
export function fight(s: Sim, kind: EnemyKind, seconds: number, apart: number): SimEvent[] {
  const e = put(s, kind, 0, apart);
  e.hp = e.maxHp = 1e6;
  const evs: SimEvent[] = [];
  for (let t = 0; t < seconds; t += 3) {
    if (e.state !== 'special') { e.state = 'chase'; e.x = e.px = s.player.x; e.z = e.pz = s.player.z + apart; }
    evs.push(...run(s, 3));
  }
  return evs;
}
export const specials = (evs: SimEvent[]): string[] => evs.filter((e) => e.type === 'enemySpecial' && e.phase === 'wind').map((e) => (e as { kind: string }).kind);
