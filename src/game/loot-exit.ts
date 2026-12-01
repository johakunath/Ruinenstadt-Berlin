// The exit warning (valuable loot left behind), the loot search it can lead to, and the two chips of the
// freed map: the loot chip (search running) and Abschließen (playtest 2026-11-20). Owns `mode` and the chips.
import { activePad } from '../input/pad';
import type { Input } from '../input/input';
import { importantDrops } from '../sim/loot';
import type { Sim } from '../sim/types';

export type LootMode = 'off' | 'ask' | 'search';
/** Where the exit warning leads after "Weiterziehen". */
export type AfterLoot = 'again' | 'camp' | 'map';

export interface LootExitHooks {
  input: Input;
  sim(): Sim;
  /** The loop's phase is 'play'. */
  playing(): boolean;
  showWon(): void;
  explore(): void;
  again(): void;
  toCamp(): void;
  /** Leaves for the map the victory opens. */
  toNextMap(): void;
}

export class LootExit {
  /** Exit warning: 'ask' shows the modal, 'search' leads the hero to the valuable loot left behind. */
  mode: LootMode = 'off';
  /** Where the exit warning leads after "Weiterziehen". */
  private after: AfterLoot = 'again';
  readonly lootWarn = document.getElementById('lootwarn') as HTMLDivElement;
  readonly lootChip = document.getElementById('loot-chip') as HTMLButtonElement;
  readonly exitChip = document.getElementById('exit-chip') as HTMLButtonElement;
  /** Playtest 2026-11-20: Abschließen sits in the middle while the freed map is explored; one confirm. */
  private exitArmed = 0;
  /**
   * Gamepad for the exit warning: D-pad or stick switches between the two buttons, A activates, B
   * searches. During the search, Select leaves. Button state is tracked all the time, so a button
   * held when the dialog opens does not fire.
   */
  private padDown: boolean[] = [];

  /** Registers the chip and dialog listeners, Escape included (main.ts constructs it where they were registered before). */
  constructor(private readonly h: LootExitHooks) {
    const exitChip = this.exitChip;
    exitChip.addEventListener('click', () => {
      if (this.exitArmed > 0) { this.exitArmed = 0; exitChip.classList.remove('armed'); exitChip.textContent = 'Abschließen'; h.showWon(); return; }
      this.exitArmed = 3;
      exitChip.classList.add('armed');
      exitChip.textContent = 'Wirklich abschließen?';
    });
    document.getElementById('loot-find')!.addEventListener('click', () => this.finish(false));
    document.getElementById('loot-leave')!.addEventListener('click', () => this.finish(true));
    this.lootChip.addEventListener('click', () => this.endSearch());
    window.addEventListener('keydown', (e) => {
      if (this.mode === 'ask' && e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.finish(false);
      }
    }, { capture: true });
  }

  /** No warning, no search: a run starts or the map is left. */
  reset(): void {
    this.mode = 'off';
    this.lootWarn.hidden = true;
    this.lootChip.hidden = true;
  }

  /** The way out returns once the loot search ends (it stayed hidden before: playtest 2026-11-20). */
  endSearch(): void {
    this.mode = 'off';
    this.lootChip.hidden = true;
    const sim = this.h.sim();
    if (this.h.playing() && sim.run.phase === 'won' && sim.player.state !== 'dead') this.exitChip.hidden = false;
  }

  /** Leaving the freed map with valuable loot on the ground opens the warning; false when there is none to warn about. */
  ask(after: AfterLoot): boolean {
    const sim = this.h.sim();
    if (importantDrops(sim).length > 0 && this.mode !== 'ask' && sim.player.state !== 'dead') { this.mode = 'ask'; this.after = after; document.getElementById('won')!.hidden = true; this.lootWarn.hidden = false; document.getElementById('loot-find')?.focus(); return true; }
    return false;
  }

  private finish(leave: boolean): void {
    const { input } = this.h;
    this.lootWarn.hidden = true;
    input.enabled = this.h.playing();
    input.clear();
    if (leave) {
      this.mode = 'off';
      this.lootChip.hidden = true;
      if (this.after === 'camp') { this.after = 'again'; this.h.toCamp(); return; }
      if (this.after === 'map') { this.after = 'again'; this.h.toNextMap(); return; }
      this.h.again();
    } else {
      // Back into the map to fetch it.
      this.mode = 'search';
      this.h.explore();
    }
  }

  pollPad(): void {
    const pad = activePad();
    if (!pad) { this.padDown = []; return; }
    const down = pad.buttons.map((b) => b.pressed || b.value > 0.5);
    const edge = (i: number): boolean => !!down[i] && !this.padDown[i];
    if (this.mode === 'ask') {
      const find = document.getElementById('loot-find') as HTMLButtonElement;
      const leave = document.getElementById('loot-leave') as HTMLButtonElement;
      if (edge(12) || edge(13) || edge(14) || edge(15)) (document.activeElement === find ? leave : find).focus();
      else if (edge(0)) (document.activeElement === leave ? leave : find).click();
      else if (edge(1)) this.finish(false);
    } else if (this.mode === 'search' && edge(8)) {
      this.endSearch();
    }
    this.padDown = down;
  }

  /** The hero fell: the loot search ends with them (review 2026-11-20). */
  endOnDeath(sim: Sim): void {
    if (sim.player.state === 'dead' && this.mode === 'search') { this.mode = 'off'; this.lootChip.hidden = true; }
  }

  /** Abschließen falls back from its confirm after three seconds. */
  tickArmed(dt: number): void {
    if (this.exitArmed > 0 && (this.exitArmed -= dt) <= 0) { this.exitArmed = 0; this.exitChip.classList.remove('armed'); this.exitChip.textContent = 'Abschließen'; }
  }

  /** While searching: the chip counts the valuable drops left; none left ends the search. */
  updateSearch(sim: Sim, gamepad: boolean): void {
    if (this.mode !== 'search') return;
    const left = importantDrops(sim).length;
    if (left === 0) {
      this.endSearch();
    } else {
      this.lootChip.hidden = false; this.exitChip.hidden = true;
      document.getElementById('loot-n')!.textContent = String(left);
      document.getElementById('loot-pad')!.hidden = !gamepad;
    }
  }
}
