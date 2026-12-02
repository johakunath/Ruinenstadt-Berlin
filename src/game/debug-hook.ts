// `window.__game`: the hook for the smoke test and the headless perf run. Not used by the game itself.
import type { GameRenderer } from '../render/renderer';
import { collectItem } from '../sim/inventory';
import type { Item } from '../sim/items';
import { setLoadout } from '../sim/loadout';
import { stepSim } from '../sim/sim';
import type { Equipment, StatContext } from '../sim/stats';
import { NO_INPUT, type Sim, type SimInput } from '../sim/types';
import type { Phase } from './session';

declare global {
  interface Window {
    __game?: {
      phase(): Phase;
      sim(): Sim;
      perf(): { fps: number; p95: number; calls: number; triangles: number; simMs: number; gearFx: { sprites: number; particles: number; emitters: number; ms: number } } | null;
      start(): void;
      setLoadout(equipment: Equipment, context?: Partial<StatContext>): void;
      collectItem(item: Item): boolean;
      /** Stops the automatic sim steps so a script can step by hand. */
      hold(on: boolean): void;
      step(input: Partial<SimInput>, steps: number): void;
      /** Puts the hero at (x, z) and snaps camera and sky there (screenshot tools). */
      teleport(x: number, z: number): void;
    };
  }
}

export interface GameHookSource {
  phase(): Phase;
  sim(): Sim;
  renderer(): GameRenderer | null;
  start(): void;
  hold(on: boolean): void;
  drainEvents(): void;
}

export function installGameHook(g: GameHookSource): void {
  window.__game = {
    phase: () => g.phase(),
    sim: () => g.sim(),
    perf: () => { const renderer = g.renderer(); return renderer ? { fps: renderer.perf.fps, p95: renderer.perf.p95, calls: renderer.perf.calls, triangles: renderer.perf.triangles, simMs: renderer.perf.simMs, gearFx: { ...renderer.gearFxStats } } : null; },
    start: () => g.start(),
    setLoadout: (equipment, context) => setLoadout(g.sim(), equipment, context),
    collectItem: item => collectItem(g.sim(), item),
    hold: (on) => g.hold(on),
    teleport: (x, z) => {
      Object.assign(g.sim().player, { x, z, px: x, pz: z });
      g.renderer()?.jumpTo(x, z);
    },
    step: (partial, steps) => {
      for (let i = 0; i < steps; i++) {
        stepSim(g.sim(), { ...NO_INPUT, ...partial });
        g.drainEvents();
      }
    },
  };
}
