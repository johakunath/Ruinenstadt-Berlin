// The save of this page: the one owner of the loaded `SaveV1`, the foreign-run rule (another map's waiting
// checkpoint survives a visit here) and every write (local slot plus its cloud mirror).
import { clearSave, deviceClass, discardBrokenSave, loadSave, writeSave } from '../save';
import type { CloudSave } from '../sync';
import type { DifficultyId } from '../data/difficulty';
import { createSim, type SimOptions } from '../sim/sim';
import { profileOf, simFromSave, snapshot, type SaveV1 } from '../sim/save';
import type { Level } from '../sim/level';
import type { Sim } from '../sim/types';

type RunSave = NonNullable<SaveV1['run']>;

export class SaveStore {
  /** The save as last read or written; null on debug starts and after a wipe. */
  save: SaveV1 | null;
  /** A checkpoint of another map waits while this one is played (M20: a visit to the camp must not drop it). */
  private foreignRun: RunSave | null;
  /** Cloud save (Q6/M6b): started by the boot on the title screen (`src/boot.ts`); the game only queues uploads. Set by main.ts right after construction. */
  cloud: CloudSave | null = null;

  constructor(readonly persist: boolean, private readonly mapName: string, private readonly level: Level | undefined) {
    this.save = persist ? loadSave() : null;
    const save = this.save;
    this.foreignRun = save?.run && (save.run.map !== mapName || !level) ? save.run : null;
    if (this.foreignRun) this.save = { ...save!, run: null };
  }

  /** Writes the save; with no run of this map, another map's waiting checkpoint stays in it. */
  private store(s: SaveV1): void {
    const out = !s.run && this.foreignRun ? { ...s, run: this.foreignRun } : s;
    this.put(out);
  }
  /** Local save plus its cloud mirror; the device class goes on the slot card (M6b). */
  private put(s: SaveV1): void {
    const out = { ...s, dev: deviceClass() };
    writeSave(out);
    this.cloud!.queue(out);
  }

  /** The sim the page starts with: the saved one, or a fresh one when there is none or it is unusable. */
  freshSim(base: SimOptions, difficulty: DifficultyId): Sim {
    try { if (this.save) return simFromSave(this.save, base, false); } catch (err) { console.warn('Save unbrauchbar', err); this.save = null; discardBrokenSave(); }
    return createSim({ ...base, difficulty });
  }

  /** Wave checkpoint (B1) or, after the last encounter, the profile alone. */
  saveNow(sim: Sim, withRun: boolean): void {
    if (!this.persist) return;
    // Mid-fight there is no checkpoint to write (fights are open: a shop or a hidden blessing can be
    // reached during a wave). Keep the last one instead of replacing it with "no run".
    if (withRun && this.level && sim.run.phase === 'fight' && sim.player.state !== 'dead') return;
    this.save = snapshot(sim, this.mapName, withRun);
    this.store(this.save);
  }

  /** Camp changes at the title: the profile is written, a waiting checkpoint stays. */
  saveProfile(sim: Sim): void {
    if (!this.persist) return;
    this.save = this.save ? { ...this.save, t: Date.now(), profile: profileOf(sim) } : snapshot(sim, this.mapName, false);
    this.store(this.save);
  }

  /** Title › Spielen drops the old checkpoint; true when there was one. */
  dropRun(difficulty: DifficultyId): boolean {
    if (!this.save?.run) return false;
    this.save = { ...this.save, run: null, difficulty, t: Date.now() };
    this.put(this.save);
    return true;
  }

  /** Ganz neu anfangen: the slot is wiped, other maps' checkpoints too (Codex review). */
  wipe(): void {
    clearSave();
    this.save = null;
    this.foreignRun = null;
  }

  /** After a wipe: the fresh profile is written at once. */
  writeFresh(sim: Sim): void {
    if (this.persist) { this.save = snapshot(sim, this.mapName, false); this.put(this.save); }
  }

  /** Title › Weiter label: the encounter a waiting checkpoint resumes at. */
  resumeLabel(): string | null {
    const r = this.save?.run;
    if (!r || !this.level) return null;
    return `Kampf ${Math.min(r.index + 1, this.level.encounters.length)}`;
  }
}

/** A retry starts at the first encounter of the zone the hero fell in. */
export function checkpoint(level: Level | undefined, sim: Sim): number {
  if (!level) return 0;
  // M17: a death at the ending choice comes back to it, not to the boss fight.
  if (sim.run.phase === 'choice') return sim.run.index;
  const i = Math.min(sim.run.index, level.encounters.length - 1);
  const zone = level.encounters[i]?.zone ?? 0;
  return level.encounters.findIndex((e) => e.zone === zone);
}
