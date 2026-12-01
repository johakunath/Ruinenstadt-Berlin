// What a run brought and how the hero fell: the end screens' stat lines, the death summary and the
// reward line after a fight (P7). No DOM: the lines are HTML strings main.ts puts on the screens.
import { deathSummary, logHit, type DeathSummary, type HitLog } from '../sim/death';
import type { Level } from '../sim/level';
import type { Sim, SimEvent } from '../sim/types';

/** The parts of the sim the stat lines read. */
export type StatsSim = Pick<Sim, 'time' | 'kills'> & {
  run: Pick<Sim['run'], 'index' | 'endless'>;
  inventory: { scrap: number; camp?: { endlessBest?: number } };
};

export const deathLine = (d: DeathSummary | null): string => d ? `<div class="death-by">Tod durch <b>${d.by}</b></div>${d.recent.length > 1 || d.recent[0]?.by !== d.by ? `<div class="death-recent">Zuletzt: ${d.recent.map((r) => `${r.by} ${Math.round(r.share * 100)} %`).join(' · ')}</div>` : ''}` : '';

export class RunStats {
  /** M17 end screen: what the run brought (2D showEnd stats). */
  scrap0 = 0;
  t0 = 0;
  /** Hits of the last seconds (death screen, telemetry). */
  readonly hitLog: HitLog[] = [];
  /** The running fight, for the reward line (P7). */
  readonly fight = { t: 0, kills: 0, dmg: 0 };
  /** The summary of the last death. */
  lastDeath: DeathSummary | null = null;

  /** A run starts: Schrott and time are counted from here. */
  markStart(sim: StatsSim): void {
    this.scrap0 = sim.inventory.scrap; this.t0 = sim.time;
  }

  /** A checkpoint can resume mid-encounter (no encounterStart then): count the fight from here. */
  resetFight(sim: StatsSim): void {
    this.hitLog.length = 0;
    this.fight.t = sim.time; this.fight.kills = sim.kills; this.fight.dmg = 0;
  }

  /** Every sim event passes here first. */
  onEvent(ev: SimEvent, sim: StatsSim): void {
    if (ev.type === 'playerHit') { logHit(this.hitLog, ev.by, ev.damage, sim.time); this.fight.dmg += ev.damage; }
    else if (ev.type === 'encounterStart') { this.fight.t = sim.time; this.fight.kills = sim.kills; this.fight.dmg = 0; }
  }

  /** P7 reward moment: what the fight took, a nod for no hit, the heal. */
  fightReward(sim: StatsSim, heal: number): { title: string; line: string } {
    const secs = Math.round(sim.time - this.fight.t), kills = sim.kills - this.fight.kills;
    const line = [`${secs} s`, `${kills} besiegt`, this.fight.dmg === 0 ? 'ohne Treffer' : '', heal > 0 ? `+${heal} Leben` : ''].filter(Boolean).join(' · ');
    return { title: this.fight.dmg === 0 ? 'Makellos' : 'Geschafft', line };
  }

  /** The hero fell: who did it, from the hits of the last seconds. */
  died(sim: StatsSim, maxHp: number): DeathSummary | null {
    this.lastDeath = deathSummary(this.hitLog, sim.time, maxHp);
    return this.lastDeath;
  }

  endStats(sim: StatsSim, level: Level | undefined, won: boolean): string {
    const min = Math.max(1, Math.round((sim.time - this.t0) / 60)), fights = Math.min(sim.run.index, level?.encounters.length ?? 0), best = sim.inventory.camp?.endlessBest ?? 0;
    const e = sim.run.endless;
    return `${e !== undefined ? `<div>Endlos · Welle <b>${e}</b> · Rekord <b>${best}</b></div>` : level ? `<div>Kampf <b>${won ? level.encounters.length : fights}</b> von ${level.encounters.length}</div>` : ''}<div><b>${sim.kills}</b> Gegner besiegt · ${min} min</div><div>Schrott <b>+${Math.max(0, sim.inventory.scrap - this.scrap0)}</b></div><p class="hint">Beute und Schrott bleiben, Schrott baut das Lager aus. Segen verfallen.</p>`;
  }
}
