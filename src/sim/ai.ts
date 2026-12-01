// Enemy brains (M12; 2D enemy block in js/update.js): what each type does beyond walking up and
// striking. A special is always wind-up (readable on the ground), action, then a punish window
// in which the body stands open. Bosses run two or three specials on their own cooldowns.
// M12b (Xhain): rats zig-zag in; Grenzer, Brandmeister, Rattenmutter and Spreehexe reuse the blocks
// (barrage, ring, summon, slam, flame, roar, hazards) plus a five-shot volley and Molotov circles.
// M12c (Mitte): the Kabelghul's leap, the Boxenkopf's bass ring; Türsteher (shove, grab and hold),
// Wachdrohne (searchlight, laser volley, landing), Dirigent (beat rings, Fortissimo) and Bassprediger
// (shock charge, sermon rings) reuse the same blocks with their own numbers (`docs/tasks/m12c-mitte-enemies.md`).
// M15 (Alexanderplatz): Wurzler roots, Kernspeier seed fans; the Wurzel-Mutter, the Großer
// Uhrwerkläufer (charge, wound down, key), the Volkseigene Koloss (slabs, gear spiral) and the
// Weltzeituhr (hour sectors, orbit spiral, minute hand, Stillstand).
// WP5 (backlog P12): the Zünder lights its fuse and blows up, the Heuler keeps back and howls the others on.
// M16 (Charlottenburg, `docs/tasks/m12d-charlottenburg-enemies.md`): the Scherbentänzerin's pirouette, the
// Logenbrecher's Faustschlag, the Spiegelsouffleur's cue and shard fan; the Conférencier (acts, spotlight, cane),
// the Ringvater (guards, charging blow), the Spiegelpaar (a reflection, crossing pirouettes, the swap) and the
// Diva (fans, prism rays, gown tiers).
// M18 (Wedding, `docs/tasks/m12e-wedding-enemies.md`): no new brain. The Tee-Ifrit throws one Molotov glass, the
// Teppichschlinger's dive line is marked, Der Zugezogene (charge, coffee cups) and the Bauherr call Zecher and a crew, the Hauptgericht is
// the Rex's brain, Sultan Nimmersatt the Diva's with his numbers (`divaOf`).
//
// Files: this one holds the plain bodies' brains (`think`) and the cooldowns; the wind-up of a special and boss adds
// are in `ai-specials.ts`, its release and run in `ai-release.ts`, the boss brains and their ground work in `ai-boss.ts`.
import { BOSS, THREAT, type EliteMod } from '../data/enemies';
import { addHazard } from './threats';
import { vanish } from './combat';
import { DT, type Enemy, type Sim } from './types';
import { zeitwartThink } from './zeitwart';
import { BLOCKS, begin, damageOf, divaOf, range } from './ai-specials';
import { bossThink } from './ai-boss';

export { BLOCKS, isRush, summon } from './ai-specials';
export { runSpecial } from './ai-release';
export { passive } from './ai-boss';

/** What `think` wants the body to do this step while it is in `chase`. */
export interface Plan {
  /** `flow`: walk to the hero (flow field); `dir`: walk along x, z; `hold`: stand. */
  mode: 'flow' | 'dir' | 'hold';
  x: number;
  z: number;
  /** Speed factor. */
  speed: number;
  /** May start its melee strike when in range. */
  melee: boolean;
  /** Turns the walking direction by this angle (rats zig-zag). */
  turn: number;
}
const plan: Plan = { mode: 'flow', x: 0, z: 0, speed: 1, melee: true, turn: 0 };

/** Cooldowns run in every state, so a body that is busy striking still comes back to its special. */
export function tickCooldowns(e: Enemy): void {
  const rate = DT * (e.rage ? BOSS.rageRate : 1);
  e.cd[0] -= rate;
  e.cd[1] -= rate;
  e.cd[2] -= rate;
  if (e.gap > 0) e.gap -= DT;
}

/** Elite specials by modifier (2D elite tactics). Returns true when one started. */
function eliteThink(sim: Sim, e: Enemy, mod: EliteMod | 'brute', dist: number): boolean {
  if (e.cd[0] > 0) return false;
  const reach = mod === 'flink' ? THREAT.lunge.range : mod === 'spaltend' ? THREAT.fan.range : mod === 'brennend' ? THREAT.flame.range : THREAT.slam.range;
  if (dist > reach) return false;
  e.cd[0] = range(sim, THREAT.slam.every);
  begin(sim, e, mod === 'flink' ? 'lunge' : mod === 'spaltend' ? 'fan' : mod === 'brennend' ? 'flame' : mod === 'gepanzert' ? 'stomp' : 'slam');
  return true;
}

/**
 * Decides what a chasing body does this step. May start a special (the state changes) or
 * return how to move. `dist`, `toX`, `toZ`: the hero relative to the body.
 */
export function think(sim: Sim, e: Enemy, dist: number, toX: number, toZ: number): Plan {
  plan.mode = 'flow';
  plan.speed = 1;
  plan.turn = 0;
  plan.melee = e.def.attackRange > 0;
  const p = sim.player;
  if (p.state === 'dead') return plan;
  const ux = toX / (dist || 1);
  const uz = toZ / (dist || 1);
  const ai = e.def.ai;
  // M12c: a special that follows another (rage shove, the Basspredigt) comes first, past the pause.
  if (e.queue) {
    e.queue.t -= DT;
    if (e.queue.t <= 0) {
      const k = e.queue.kind;
      e.queue = undefined;
      begin(sim, e, k, true);
      return plan;
    }
    // The pause before it: no strike and no other special takes its place (Codex on PR 53).
    plan.melee = false;
    plan.mode = 'hold';
    return plan;
  }
  // Elite Brennend leaves fire where it walks.
  if (e.elite === 'brennend') {
    e.trailT -= DT;
    if (e.trailT <= 0 && e.speed > 0.3) {
      e.trailT = THREAT.flame.trailEvery;
      addHazard(sim, { x: e.x, z: e.z, r: THREAT.flame.trailRadius, t: THREAT.flame.trailTime, damage: damageOf(e, THREAT.flame.trailDamage), kind: 'fire' });
    }
  }

  // Every brain below either starts a special (and the step ends with `plan` as it is) or sets how to move.
  switch (ai) {
    case 'melee':
      if (e.elite && eliteThink(sim, e, e.elite, dist)) return plan;
      break;
    case 'brute': thinkBrute(sim, e, dist); break;
    case 'spitter': thinkSpitter(sim, e, dist, ux, uz); break;
    case 'pouncer': thinkPouncer(sim, e, dist); break;
    case 'bass': thinkBass(sim, e, dist); break;
    case 'crow': thinkCrow(sim, e, dist, ux, uz); break;
    case 'wurzler': thinkWurzler(sim, e, dist); break;
    case 'kernspeier': thinkKernspeier(sim, e, dist, ux, uz); break;
    case 'zuender': thinkZuender(sim, e, dist); break;
    case 'heuler': thinkHeuler(sim, e, dist, ux, uz); break;
    case 'spiegelbild': thinkSpiegelbild(sim, e); break;
    case 'rat':
      // 2D: the heading swings ±0.6 rad seven times a second while closing in; straight for the bite.
      if (dist > 1.6) plan.turn = Math.sin(sim.time * 7 + jitter(e.id, 5) * Math.PI * 2) * 0.6;
      break;
    case 'grenzer':
    case 'wachdrohne':
    case 'diva':
      thinkKeepDistance(sim, e, dist, ux, uz);
      bossThink(sim, e, dist);
      break;
    case 'zeitwart':
      // M17: his own picks per phase; still during a gear hold and a Zeitsprung.
      zeitwartThink(sim, e, dist, plan, BLOCKS);
      break;
    default:
      bossThink(sim, e, dist);
      break;
  }
  return plan;
}

/** M16 Logenbrecher: no slam on the hero; his own Faustschlag in front of him (and an elite's special beside it). */
function thinkBrute(sim: Sim, e: Enemy, dist: number): void {
  if (e.kind === 'loge') {
    if (e.elite && eliteThink(sim, e, e.elite, dist)) return;
    if (e.cd[1] <= 0 && dist < THREAT.faust.range) {
      e.cd[1] = range(sim, THREAT.faust.every);
      begin(sim, e, 'faust');
    }
    return;
  }
  eliteThink(sim, e, e.elite ?? 'brute', dist);
}

/** Speier: keeps its distance and spits. M18 Tee-Ifrit: the same distance, a tea glass instead of the spit. */
function thinkSpitter(sim: Sim, e: Enemy, dist: number, ux: number, uz: number): void {
  const p = sim.player;
  const tea = e.kind === 'teeifrit';
  const S = tea ? THREAT.tea : THREAT.spit;
  const sight = dist < S.range && sim.flow.clearLine(e.x, e.z, p.x, p.z);
  if (e.elite && sight && eliteThink(sim, e, e.elite, dist)) return;
  if (e.cd[1] <= 0 && sight) {
    e.cd[1] = range(sim, S.every);
    begin(sim, e, tea ? 'molotov' : 'spit');
    return;
  }
  if (dist < S.near) {
    plan.mode = 'dir';
    plan.x = -ux;
    plan.z = -uz;
  } else if (dist < S.far && sight) {
    plan.mode = 'dir';
    plan.x = uz * e.side;
    plan.z = -ux * e.side;
    plan.speed = 0.6;
  }
}

/**
 * Raptor pounce. M12c: the Kabelghul leaps with its own numbers; its cooldown is fixed per body (2D R(2.2, 3)).
 * M16: the Scherbentänzerin's pirouette is the same block with her numbers.
 */
function thinkPouncer(sim: Sim, e: Enemy, dist: number): void {
  const p = sim.player;
  const leap = e.kind === 'kabel', spin = e.kind === 'scherbe';
  const P = leap ? THREAT.leap : spin ? THREAT.pirouette : THREAT.pounce;
  // An elite raptor has its modifier's special beside the pounce.
  if (e.elite && eliteThink(sim, e, e.elite, dist)) return;
  if (e.cd[1] <= 0 && dist < P.range && dist > 1.6 && sim.flow.clearLine(e.x, e.z, p.x, p.z)) {
    const L = spin ? THREAT.pirouette.every : THREAT.leap.every;
    e.cd[1] = leap || spin ? L[0] + (L[1] - L[0]) * jitter(e.id, 6) : THREAT.pounce.every;
    begin(sim, e, leap ? 'leap' : spin ? 'pirouette' : 'pounce');
  }
}

/** Boxenkopf: a Brocken's strike without the slam, and the bass ring. */
function thinkBass(sim: Sim, e: Enemy, dist: number): void {
  const B = THREAT.bass;
  if (e.elite && eliteThink(sim, e, e.elite, dist)) return;
  if (e.cd[1] <= 0 && dist < B.range) {
    e.cd[1] = range(sim, B.every);
    begin(sim, e, 'bass');
  }
}

/** Krähe: circles the hero and dives; after a dive it sits dazed and flutters back slowly. */
function thinkCrow(sim: Sim, e: Enemy, dist: number, ux: number, uz: number): void {
  const p = sim.player;
  const D = THREAT.dive;
  plan.melee = false;
  if (e.rest > 0) {
    e.rest -= DT;
    plan.mode = 'dir';
    plan.x = ux;
    plan.z = uz;
    plan.speed = D.restSpeed / e.def.speed;
    return;
  }
  if (e.cd[1] <= 0 && dist < D.range) {
    e.cd[1] = range(sim, D.every);
    begin(sim, e, 'dive');
    return;
  }
  e.orb += DT * D.orbitSpeed * e.side;
  const tx = p.x + Math.sin(e.orb) * D.orbitX - e.x;
  const tz = p.z + Math.cos(e.orb) * D.orbitZ - e.z;
  const tl = Math.hypot(tx, tz) || 1;
  plan.mode = 'dir';
  plan.x = tx / tl;
  plan.z = tz / tl;
  plan.speed = Math.min(1, tl / 1.3 + 0.3);
}

/** 2D `wurz`: roots under the hero within 10 m, slower when close; open after the cast. */
function thinkWurzler(sim: Sim, e: Enemy, dist: number): void {
  const R = THREAT.roots;
  if (e.cd[1] <= 0 && dist < R.range) {
    e.cd[1] = range(sim, R.every);
    begin(sim, e, 'roots');
    return;
  }
  if (dist < R.near) plan.speed = R.nearSpeed;
}

/** 2D `kern`: walks into range, plants itself, spits three seeds; backs off when the hero comes close. */
function thinkKernspeier(sim: Sim, e: Enemy, dist: number, ux: number, uz: number): void {
  const p = sim.player;
  const K = THREAT.seeds;
  const sight = dist < K.range && sim.flow.clearLine(e.x, e.z, p.x, p.z);
  if (e.cd[1] <= 0 && sight) {
    e.cd[1] = range(sim, K.every);
    begin(sim, e, 'seeds');
    return;
  }
  if (dist < K.near) {
    plan.mode = 'dir';
    plan.x = -ux;
    plan.z = -uz;
    plan.speed = 0.7;
  } else if (dist < K.far && sight) {
    plan.mode = 'dir';
    plan.x = uz * e.side;
    plan.z = -ux * e.side;
    plan.speed = 0.4;
  }
}

/** 2D `bomb`: walks up; within 2 m with a clear line it stops and lights the fuse. */
function thinkZuender(sim: Sim, e: Enemy, dist: number): void {
  const p = sim.player;
  const F = THREAT.fuse;
  if (dist < F.range && sim.flow.clearLine(e.x, e.z, p.x, p.z)) begin(sim, e, 'fuse');
}

/**
 * 2D `howl`: backs off when the hero comes close, strafes at mid range, howls on its cooldown.
 * M16 Spiegelsouffleur: the same with his distance and cues, and a shard fan halfway between two cues.
 */
function thinkHeuler(sim: Sim, e: Enemy, dist: number, ux: number, uz: number): void {
  const p = sim.player;
  const souf = e.kind === 'souffleur';
  const H = souf ? THREAT.cue : THREAT.howl;
  if (e.elite && eliteThink(sim, e, e.elite, dist)) return;
  if (e.cd[1] <= 0 && dist < H.range) {
    e.cd[1] = range(sim, H.every);
    if (souf) { e.cd[2] = e.cd[1] / 2; e.cycle = 1; }
    begin(sim, e, 'howl');
    return;
  }
  if (souf && e.cycle === 1 && e.cd[2] <= 0 && dist < THREAT.cue.fanRange && sim.flow.clearLine(e.x, e.z, p.x, p.z)) {
    e.cycle = 0;
    begin(sim, e, 'fan');
    return;
  }
  if (dist < H.near) {
    plan.mode = 'dir';
    plan.x = -ux;
    plan.z = -uz;
  } else if (dist < H.far) {
    plan.mode = 'dir';
    plan.x = uz * e.side;
    plan.z = -ux * e.side;
    plan.speed = H.strafe;
  }
}

/** M16: the reflection glides to the point reflection of the real one through the arena centre. */
function thinkSpiegelbild(sim: Sim, e: Enemy): void {
  plan.melee = false;
  const host = sim.enemies.find((o) => o.id === e.mirrorOf && o.state !== 'dead');
  if (!host || !e.mirror) { vanish(e); return; }
  const tx = 2 * e.mirror.x - host.x - e.x, tz = 2 * e.mirror.z - host.z - e.z, d = Math.hypot(tx, tz);
  if (d < 1e-3) { plan.mode = 'hold'; return; }
  plan.mode = 'dir';
  plan.x = tx / d;
  plan.z = tz / d;
  plan.speed = Math.min(d / DT, Math.max(host.speed * 1.05, BOSS.spiegelpaar.back)) / e.def.speed / (e.buff > 0 ? THREAT.buffSpeed : 1);
}

/** Keeps the watchtower distance: backs off when the hero comes close, strafes in range (M16: the Diva glides at 4 to 8 m). */
function thinkKeepDistance(sim: Sim, e: Enemy, dist: number, ux: number, uz: number): void {
  const p = sim.player;
  const G = e.def.ai === 'wachdrohne' ? BOSS.wachdrohne : e.def.ai === 'diva' ? divaOf(e) : BOSS.grenzer;
  if (dist < G.near && dist > e.def.attackRange) {
    plan.mode = 'dir';
    plan.x = -ux;
    plan.z = -uz;
    plan.speed = 0.75;
  } else if (dist < G.far && sim.flow.clearLine(e.x, e.z, p.x, p.z)) {
    plan.mode = 'dir';
    plan.x = uz * e.side;
    plan.z = -ux * e.side;
    plan.speed = 0.5;
  }
}

/** Per-body variation in 0..1 from its id, so spawning draws nothing from the run's random stream. */
export function jitter(id: number, n: number): number {
  const v = Math.sin(id * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** First cooldowns when a body spawns (so a pack does not act in unison). */
export function initCooldowns(e: Enemy): void {
  const r = (lo: number, hi: number, n: number): number => lo + (hi - lo) * jitter(e.id, n);
  switch (e.def.ai) {
    case 'spitter': e.cd = [r(2, 4, 1), r(1.5, 2.5, 2), 0]; break;
    case 'pouncer': e.cd = [r(2, 4, 1), r(1, 2, 2), 0]; break;
    case 'crow': e.cd = [0, r(2, 3.5, 2), 0]; break;
    case 'feldwebel': e.cd = [3, 6, e.kind === 'zugezogene' ? 2.5 : 0]; break;
    case 'waechter': e.cd = [2.5, 5, 3.5]; break;
    case 'rex': e.cd = [3, 6, 2]; break;
    case 'hauptmann': e.cd = [2.5, 4, 6]; break;
    case 'grenzer': e.cd = [3, 1.5, 7]; break;
    case 'brandmeister': e.cd = [2, 5, 0]; break;
    case 'rattenmutter': e.cd = [2.5, 0, 2]; e.trailT = 0; break;
    case 'spreehexe': e.cd = [2.5, 4.5, 3]; e.trailT = 1.5; break;
    case 'rat': e.cd = [0, 0, 0]; break;
    case 'bass': e.cd = [r(THREAT.slam.first[0], THREAT.slam.first[1], 1), r(THREAT.bass.first[0], THREAT.bass.first[1], 2), 0]; break;
    case 'tuersteher': e.cd = [1.5, 3, 5]; break;
    case 'wachdrohne': e.cd = [2, 0, 6]; break;
    case 'dirigent': e.cd = [3, 0, 0]; break;
    case 'bassprediger': e.cd = [2.5, 0, 6]; break;
    case 'wurzler': e.cd = [0, r(2, 3.5, 2), 0]; break;
    case 'kernspeier': e.cd = [0, r(1.5, 2.5, 2), 0]; break;
    case 'zuender': e.cd = [0, 0, 0]; break;
    case 'heuler': e.cd = [r(THREAT.slam.first[0], THREAT.slam.first[1], 1), r(THREAT.howl.first[0], THREAT.howl.first[1], 2), 0]; break;
    case 'wurzelmutter': e.cd = [2, 6, 0]; break;
    case 'uhrwerkgross': e.cd = [2.5, 0, 0]; break;
    case 'volkskoloss': e.cd = [2, 0, 1]; break;
    case 'weltzeituhr': e.cd = [1.5, 0, 2]; break;
    // M16 Charlottenburg.
    case 'brute': e.cd = e.kind === 'loge' ? [r(THREAT.slam.first[0], THREAT.slam.first[1], 1), r(THREAT.faust.first[0], THREAT.faust.first[1], 2), 0] : [r(THREAT.slam.first[0], THREAT.slam.first[1], 1), 0, 0]; break;
    case 'conferencier': e.cd = [3, 0, 2]; break;
    case 'ringvater': e.cd = [2.5, 0, 8]; break;
    case 'spiegelpaar': e.cd = [2, 4, 8]; break;
    case 'spiegelbild': e.cd = [99, 99, 99]; break;
    case 'diva': e.cd = [1.5, 4, 6]; break;
    case 'zeitwart': e.cd = [2, 3, 6]; break;
    default: e.cd = [r(THREAT.slam.first[0], THREAT.slam.first[1], 1), 0, 0]; break;
  }
}
