// Per-frame overlay of an expedition (minimap, edge triangles, objective line, boss bar), the live map of
// the pause menu and the device input turned into a `SimInput` for one sim step.
import { mapSvg } from '../data/map-svg';
import type { Input } from '../input/input';
import { groundY } from '../render/ground';
import type { GameRenderer } from '../render/renderer';
import type { Level } from '../sim/level';
import { dropColor, importantDrops, nearestImportantDrop } from '../sim/loot';
import { autoAttackTarget } from '../sim/player';
import { contentMarks, EVENT_TEXT } from '../sim/runcontent';
import { travelTarget } from '../sim/turm';
import type { Sim, SimInput } from '../sim/types';
import { EdgeMarkers, type Minimap } from '../ui/minimap';
import { PROFILES } from '../render/profile';
import { opts } from '../ui/settings';
import { tunnelObjective } from '../ui/tunnel-notice';
import type { Ui } from '../ui/ui';
import type { GameMap } from './session';

export class ExpeditionHud {
  private readonly edges = new EdgeMarkers();

  constructor(
    private readonly ui: Ui,
    private readonly minimap: Minimap | null,
    private readonly winText: string,
    private readonly sim: () => Sim,
    private readonly renderer: () => GameRenderer | null,
  ) {}

  /** `playing`: the loop's phase is 'play'; `searching`: the loot search runs. */
  update(dt: number, level: Level, playing: boolean, searching: boolean): void {
    const { ui, minimap } = this;
    const sim = this.sim(), renderer = this.renderer();
    const p = sim.player;
    const enc = level.encounters[sim.run.index];
    const alive = sim.enemies.filter((e) => e.state !== 'dead');
    const travel = sim.run.phase === 'travel';
    minimap?.show(playing);
    minimap?.update(dt, p, alive.map((e) => ({ x: e.x, z: e.z, boss: !!e.def.boss })), importantDrops(sim).map((d) => ({ x: d.x, z: d.z, color: dropColor(d) })));
    // Edge triangles: the objective while travelling, the last three enemies of a wave (2D rule).
    const marks: Array<{ x: number; y: number; color: string }> = [];
    if (renderer && playing) {
      const to = travel ? travelTarget(sim) : null;
      if (enc && to) marks.push({ ...renderer.screenOf(to.x, 0, to.z), color: '#43d1cf' });
      if (!travel && sim.run.toSpawn <= 0 && sim.run.bossesToSpawn.length === 0 && alive.length <= 3) {
        for (const e of alive) marks.push({ ...renderer.screenOf(e.x, 1, e.z), color: e.def.boss ? '#ff6a2a' : '#c23a2e' });
      }
    }
    // Open events: trader, captive, cache, zone, supply drop.
    if (renderer && playing) for (const m of contentMarks(sim)) marks.push({ ...renderer.screenOf(m.x, groundY(m.x, m.z) + 1, m.z), color: EVENT_TEXT[m.kind].color });
    if (searching && renderer) {
      const d = nearestImportantDrop(sim);
      if (d) marks.push({ ...renderer.screenOf(d.x, groundY(d.x, d.z) + 0.5, d.z), color: dropColor(d) });
    }
    this.edges.update(marks);
    const searchTarget = searching ? nearestImportantDrop(sim) : null;
    if (searchTarget) {
      const dx = searchTarget.x - p.x;
      const dz = searchTarget.z - p.z;
      ui.objective(`Beute · ${Math.round(Math.hypot(dx, dz))} m`, Math.atan2(dx, -dz));
    } else if (sim.run.endless !== undefined) {
      ui.objective(`Endlos · Welle ${sim.run.endless + (sim.run.phase === 'fight' ? 1 : 0)}`, null);
    } else if (sim.run.phase === 'choice') {
      // M17 (T10): the two rings at the main switch.
      const ring = sim.choice ? level.ending.find((q) => q.id === sim.choice!.id) : undefined;
      ui.objective(ring ? (ring.id === 'gestellt' ? 'Uhr stellen …' : 'Stehen lassen …') : 'Uhr stellen · Stehen lassen', null);
    } else if (!enc) {
      ui.objective(this.winText, null);
    } else if (sim.run.phase === 'travel') {
      // M17: the lift ring or the fight's walkable spot (`travelTarget`); elsewhere the fight centre.
      const to = travelTarget(sim) ?? enc;
      const dx = to.x - p.x;
      const dz = to.z - p.z;
      // The camera looks north: world X is screen right, world -Z is screen up.
      ui.objective(`${'lift' in to && to.lift ? 'Aufzug' : enc.name} · ${Math.round(Math.hypot(dx, dz))} m`, Math.atan2(dx, -dz));
    } else if (tunnelObjective(sim)) {
      ui.objective(tunnelObjective(sim)!, null);
    } else {
      ui.objective(enc.waves.length > 1 ? `${enc.name} · Welle ${Math.min(sim.run.wave + 1, enc.waves.length)}/${enc.waves.length}` : enc.name, null);
    }
    const boss = sim.enemies.find((e) => e.def.boss && e.state !== 'dead');
    ui.boss(boss ? boss.def.name : null, boss ? boss.hp / boss.maxHp : 0);
  }
}

/** The pause menu's map with live marks (U2 legend): unused Litfaßsäulen, the enemies alive and the hero. */
export function liveMapSvg(map: GameMap, sim: Sim): string {
  const p = sim.player;
  // Marks scale with the map (playtest 2026-11-18: in the 86 m camp the hero arrow covered a room).
  const k = Math.min(1, Math.max(map.def.bounds.maxX - map.def.bounds.minX, map.def.bounds.maxZ - map.def.bounds.minZ) / 420);
  const marks = sim.content.shrines.filter(h => !h.used).map(h => `<circle cx="${h.x.toFixed(1)}" cy="${h.z.toFixed(1)}" r="3.2" fill="#7dd3ff" stroke="#14282b" stroke-width="0.8"/>`).join('')
    + sim.enemies.filter(e => e.state !== 'dead').map(e => `<circle cx="${e.x.toFixed(1)}" cy="${e.z.toFixed(1)}" r="${e.def.boss ? 3.5 : 1.8}" fill="#c23a2e"/>`).join('');
  const svg = mapSvg(map.def, map.lots, { trees: false, encounters: false }).replace('</svg>', `${marks}</svg>`);
  // The hero: the same arrow as on the minimap, in a ring so it is found at a glance (playtest 2026-11-17).
  const at = `translate(${p.x.toFixed(1)} ${p.z.toFixed(1)}) scale(${k.toFixed(2)})`;
  return svg.replace('</svg>', `<circle transform="${at}" r="9" fill="none" stroke="#f2d14b" stroke-width="1.2" opacity="0.8"/><polygon transform="${at} rotate(${(180 - (p.facing * 180) / Math.PI).toFixed(0)})" points="0,-7 5,5 0,2.5 -5,5" fill="#fff" stroke="#000" stroke-width="1" stroke-linejoin="round"/></svg>`);
}

/** Reused for every step: the sim reads it, never keeps it. */
const simInput: SimInput = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, aimAssist: true, attack: false, dodge: false };

/** Devices to the sim's input for one step (mouse aim through the renderer's ground point, Auto-Angriff). */
export function readInput(sim: Sim, input: Input, renderer: GameRenderer | null): SimInput {
  const p = sim.player;
  simInput.moveX = input.enabled ? input.moveX : 0;
  simInput.moveZ = input.enabled ? input.moveZ : 0;
  simInput.aimX = 0;
  simInput.aimZ = 0;
  simInput.aimAssist = true;
  if (input.device === 'mouse') {
    // Mouse attacks go exactly where the cursor is.
    const g = renderer?.groundPoint(input.pointerX, input.pointerY);
    if (g) {
      const dx = g.x - p.x;
      const dz = g.z - p.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.05) {
        simInput.aimX = dx / len;
        simInput.aimZ = dz / len;
        simInput.aimAssist = false;
      }
    }
  } else if (input.stickX !== 0 || input.stickZ !== 0) {
    simInput.aimX = input.stickX;
    simInput.aimZ = input.stickZ;
  }
  simInput.attack = input.buffer.has('attack');
  simInput.dodge = input.buffer.has('dodge');
  simInput.power = input.buffer.has('power');
  simInput.ultimate = input.buffer.has('ultimate');
  simInput.verband = input.buffer.has('verband');
  simInput.molotow = input.buffer.has('molotow');
  // Auto-Angriff (2D autoAtk): press for the player and aim at the target, unless they pressed anything
  // themselves this step (a power or throw keeps the player's own aim).
  if (opts.autoAttack && input.enabled && !simInput.attack && !simInput.dodge && !simInput.power && !simInput.ultimate && !simInput.verband && !simInput.molotow) {
    const t = autoAttackTarget(sim);
    if (t) {
      const len = Math.hypot(t.x - p.x, t.z - p.z);
      simInput.attack = true;
      if (len > 0.05) { simInput.aimX = (t.x - p.x) / len; simInput.aimZ = (t.z - p.z) / len; simInput.aimAssist = false; }
    }
  }
  return simInput;
}

/** The `?debug=perf` lines. */
export function perfText(pf: GameRenderer['perf'], sim: Sim): string {
  return `${pf.fps.toFixed(0)} fps · p95 ${pf.p95.toFixed(1)} ms · sim ${pf.simMs.toFixed(2)} ms · render ${pf.renderMs.toFixed(1)} ms\n` +
    `${pf.calls} draw calls · ${(pf.triangles / 1000).toFixed(0)}k Dreiecke · ${sim.enemies.length} Gegner\n` +
    `${PROFILES[opts.profile].label}${pf.scale < 1 ? ` ${Math.round(pf.scale * 100)} %` : ''} · x ${sim.player.x.toFixed(1)} z ${sim.player.z.toFixed(1)}`;
}

/** Q1: on Ausgewogen, after 20 s of play under 40 fps, one hint per session. */
export class SlowHint {
  private slowFor = 0;
  private shown = false;
  constructor(private readonly toast: (html: string, secs: number) => void) {}
  frame(frameMs: number, hasRenderer: boolean): void {
    if (this.shown || opts.profile !== 'ausgewogen' || !hasRenderer) return;
    this.slowFor = frameMs > 25 ? this.slowFor + frameMs / 1000 : Math.max(0, this.slowFor - frameMs / 2000);
    if (this.slowFor < 20) return;
    this.shown = true;
    this.toast('Ruckelt es? <span style="color:#ef9f27">Optionen › Grafik › Leistung</span>', 6);
  }
}
