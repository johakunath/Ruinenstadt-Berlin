// The start of an enemy special (split out of `ai.ts`): the timing table, the wind-up with the marks it lays
// on the ground (`begin`, one named function per special that marks something), and boss adds (`summon`).
// The release and the rest of a running special are in `ai-release.ts`, the boss picks in `ai-boss.ts`.
import { BOSS, ENEMIES, THREAT, type EnemyKind } from '../data/enemies';
import { freeSpot, lineClear } from './reach';
import { inRoom } from './level';
import { addZone, type Special, type SpecialKind } from './threats';
import { DEG, angleOf } from './math';
import { aliveOf, spawnEnemy } from './enemies';
import type { Enemy, Sim } from './types';
import type { Blocks } from './zeitwart';

/** M18: the Diva's brain runs on her numbers or Sultan Nimmersatt's. */
export const divaOf = (e: Enemy): typeof BOSS.diva | typeof BOSS.sultan => (e.kind === 'sultan' ? BOSS.sultan : BOSS.diva);

/** Base timing of one special: wind-up, action, punish window, rush speed. */
type Timing = { wind: number; go: number; open: number; speed?: number };

const SPECIAL: Record<SpecialKind, Timing> = {
  spit: { wind: THREAT.spit.wind, go: 0.25, open: 0 },
  fan: { wind: THREAT.fan.wind, go: 0.25, open: THREAT.fan.open },
  pounce: { wind: THREAT.pounce.wind, go: THREAT.pounce.time, open: THREAT.pounce.open, speed: THREAT.pounce.speed },
  lunge: { wind: THREAT.lunge.wind, go: THREAT.lunge.time, open: THREAT.lunge.open, speed: THREAT.lunge.speed },
  dive: { wind: THREAT.dive.wind, go: THREAT.dive.time, open: 0, speed: THREAT.dive.speed },
  slam: { wind: THREAT.slam.wind, go: 0.3, open: THREAT.slam.open },
  stomp: { wind: THREAT.slam.wind, go: 0.3, open: THREAT.stomp.open },
  flame: { wind: THREAT.flame.wind, go: 0.3, open: THREAT.flame.open },
  bossSlam: { wind: BOSS.slam.wind, go: 0.35, open: 0 },
  charge: { wind: BOSS.charge.wind, go: BOSS.charge.time, open: BOSS.charge.open, speed: BOSS.charge.speed },
  summon: { wind: BOSS.summon.wind, go: 0.5, open: 0 },
  ring: { wind: BOSS.ring.wind, go: 0.4, open: 0 },
  roar: { wind: BOSS.roar.wind, go: 0.7, open: 0.6 },
  barrage: { wind: 0.6, go: 0.6, open: 0 },
  tail: { wind: BOSS.rex.tailWind, go: 0.3, open: 0.5 },
  volley: { wind: BOSS.grenzer.volleyWind, go: 0.25, open: 0 },
  molotov: { wind: 0.6, go: 0.5, open: 0 },
  leap: { wind: THREAT.leap.wind, go: THREAT.leap.time, open: THREAT.leap.open, speed: THREAT.leap.speed },
  bass: { wind: THREAT.bass.wind, go: 0.3, open: THREAT.bass.open },
  shove: { wind: BOSS.tuersteher.shoveWind, go: 0.3, open: BOSS.tuersteher.shoveOpen },
  grab: { wind: BOSS.tuersteher.grabWind, go: BOSS.tuersteher.grabTime, open: BOSS.tuersteher.grabOpen, speed: BOSS.tuersteher.grabSpeed },
  land: { wind: BOSS.wachdrohne.landWind, go: 0.25, open: BOSS.wachdrohne.landed },
  beat: { wind: BOSS.dirigent.beatWind, go: 0.3, open: 0 },
  roots: { wind: 0.9, go: 0.05, open: THREAT.roots.open },
  seeds: { wind: THREAT.seeds.wind, go: 0.2, open: THREAT.seeds.open },
  rootRing: { wind: BOSS.wurzelmutter.ringWind, go: 0.3, open: 0.6 },
  key: { wind: BOSS.uhrwerkgross.key, go: 0.4, open: 0 },
  slabs: { wind: 0.5, go: 0.3, open: 0 },
  sectors: { wind: BOSS.weltzeituhr.sectorWind, go: 0.3, open: 0 },
  hand: { wind: BOSS.weltzeituhr.handWind, go: BOSS.weltzeituhr.handTime, open: 1 },
  fuse: { wind: THREAT.fuse.wind, go: 0.05, open: 0 },
  howl: { wind: THREAT.howl.wind, go: 0.3, open: THREAT.howl.open },
  pirouette: { wind: THREAT.pirouette.wind, go: THREAT.pirouette.time, open: THREAT.pirouette.open, speed: THREAT.pirouette.speed },
  faust: { wind: THREAT.faust.wind, go: 0.3, open: THREAT.faust.open },
  prism: { wind: BOSS.diva.prismWind, go: BOSS.diva.prismTime, open: BOSS.diva.prismOpen },
  swap: { wind: BOSS.spiegelpaar.swapWind, go: 0.2, open: BOSS.spiegelpaar.swapOpen },
};

/** Own timing of a shared block for one kind (M12c: the Bassprediger's charge, the Dirigent's Fortissimo, the Wachdrohne's volley). */
function own(e: Enemy, kind: SpecialKind): Partial<Pick<Special, 'wind' | 'go' | 'open' | 'speed' | 'mul' | 'floor'>> | null {
  if (kind === 'charge' && e.kind === 'bassprediger') { const B = BOSS.bassprediger; return { wind: B.wind, go: B.time, open: B.open, speed: B.speed }; }
  if (kind === 'roar' && e.kind === 'dirigent') return { wind: BOSS.dirigent.beatWind, open: BOSS.dirigent.fortOpen };
  if (kind === 'volley' && e.kind === 'wachdrohne') return { wind: BOSS.wachdrohne.volleyWind };
  // M16 rushes with their own hit: the Stockstoß, the Ringschlag, the Doppelpirouette (the reflection's speed is set in `begin`).
  if (kind === 'lunge' && e.kind === 'conferencier') { const C = BOSS.conferencier; return { wind: C.lungeWind, go: C.lungeTime, open: C.lungeOpen, speed: C.lungeSpeed, mul: C.lungeDamage }; }
  if (kind === 'charge' && e.kind === 'zugezogene') { const Z = BOSS.zugezogene; return { wind: Z.chargeWind, go: Z.chargeTime, speed: Z.chargeSpeed }; }
  if (kind === 'charge' && e.kind === 'ringvater') { const R = BOSS.ringvater; return { wind: R.wind, go: R.time, open: R.open, speed: R.speed, mul: R.damage, floor: R.floor }; }
  if (kind === 'lunge' && (e.kind === 'spiegelpaar' || e.kind === 'spiegelbild')) {
    const S = BOSS.spiegelpaar;
    return { wind: S.wind, go: S.time, open: S.open, speed: S.speed, mul: e.kind === 'spiegelbild' ? S.mirrorDamage : S.damage };
  }
  if (kind === 'fan' && e.kind === 'souffleur') return { wind: THREAT.cue.fanWind, open: THREAT.cue.fanOpen };
  if (kind === 'fan' && e.def.ai === 'diva') return { wind: divaOf(e).fanWind, open: 0 };
  if (kind === 'roar' && e.def.ai === 'diva') return { open: divaOf(e).curtainOpen };
  if (kind === 'prism' && e.def.ai === 'diva') { const D = divaOf(e); return { wind: D.prismWind, go: D.prismTime, open: D.prismOpen }; }
  // M18: the Tee-Ifrit's glass (the Brandmeister's bottle block), the carpet's longer marked dive.
  if (kind === 'molotov' && e.kind === 'teeifrit') return { wind: THREAT.tea.wind, open: THREAT.tea.open };
  if (kind === 'dive' && e.kind === 'teppich') return { wind: THREAT.carpetDive.wind };
  return null;
}

/** Specials that move the body along a locked line and hit on contact. */
export const RUSH: Partial<Record<SpecialKind, number>> = { pounce: THREAT.pounce.damage, lunge: 0, dive: 0, charge: 0, leap: 0, grab: 0, pirouette: 0 };

export const isRush = (e: Enemy): boolean => e.state === 'special' && !!e.sp && e.sp.kind in RUSH && e.stateT >= e.sp.wind;

export const damageOf = (e: Enemy, mul = 1): number => e.def.damage * e.dmgMul * mul;

export const range = (sim: Sim, r: readonly [number, number] | readonly number[]): number => sim.rng.range(r[0]!, r[1]!);

export function begin(sim: Sim, e: Enemy, kind: SpecialKind, queued = false): void {
  const p = sim.player;
  const k = SPECIAL[kind];
  const dx = p.x - e.x;
  const dz = p.z - e.z;
  const d = Math.hypot(dx, dz) || 1;
  e.state = 'special';
  e.stateT = 0;
  e.sp = { kind, wind: k.wind, go: k.go, open: k.open, dx: dx / d, dz: dz / d, speed: k.speed ?? 0, fired: false, hit: false, ...own(e, kind), ...(queued ? { queued } : {}) };
  e.facing = angleOf(dx, dz);
  const src = e.id;
  const sp = e.sp;
  // M16 Doppelpirouette: the reflection's line reaches the hero from wherever it stands (at most `mirrorMax` m/s).
  if (kind === 'lunge' && e.kind === 'spiegelbild') {
    const S = BOSS.spiegelpaar;
    sp.speed = Math.min(S.mirrorMax, Math.max(S.speed, (d + 0.4) / sp.go));
  }
  // The Großer Uhrwerkläufer charges slower and winds down longer than the Feldwebel.
  if (kind === 'charge' && e.kind === 'uhrwerkgross') {
    const U = BOSS.uhrwerkgross;
    e.sp.speed = U.speed;
    e.sp.go = U.time;
    e.sp.open = U.open;
  }
  switch (kind) {
    case 'fuse': beginFuse(sim, e, k); break;
    case 'roots': beginRoots(sim, e, sp); break;
    case 'rootRing': beginRootRing(sim, e, k); break;
    case 'slabs': beginSlabs(sim, e); break;
    case 'sectors': beginSectors(sim, e, k); break;
    case 'hand': beginHand(sim, e, k, dx, dz); break;
    case 'slam':
      addZone(sim, { x: p.x, z: p.z, r: THREAT.slam.radius, t: k.wind, max: k.wind, damage: damageOf(e, THREAT.slam.damage), floor: THREAT.slam.floor, kind: 'slam', src });
      break;
    case 'stomp':
      addZone(sim, { x: p.x, z: p.z, r: THREAT.stomp.radius, t: k.wind, max: k.wind, damage: damageOf(e, THREAT.stomp.damage), floor: THREAT.slam.floor, kind: 'slam', src });
      break;
    case 'flame':
      addZone(sim, { x: e.x, z: e.z, r: THREAT.flame.radius, t: k.wind, max: k.wind, damage: damageOf(e, THREAT.flame.damage), floor: THREAT.flame.floor, kind: 'flame', src });
      break;
    case 'bossSlam':
      addZone(sim, { x: p.x, z: p.z, r: BOSS.slam.radius, t: k.wind, max: k.wind, damage: damageOf(e, BOSS.slam.damage), floor: BOSS.slam.floor, kind: 'slam', src });
      break;
    case 'tail':
      addZone(sim, { x: e.x, z: e.z, r: BOSS.rex.tailRadius, t: k.wind, max: k.wind, damage: damageOf(e, e.kind === 'rex' ? BOSS.rex.tailDamage : 1), floor: e.kind === 'rex' ? BOSS.rex.tailFloor : BOSS.slam.floor, kind: 'tail', src });
      break;
    case 'barrage': beginBarrage(sim, e); break;
    case 'molotov': beginMolotov(sim, e, sp); break;
    case 'faust': beginFaust(sim, e, sp); break;
    case 'prism': beginPrism(sim, e, sp, dx, dz); break;
    case 'shove': beginShove(sim, e, sp); break;
    case 'land': beginLand(sim, e, sp); break;
    case 'roar': beginRoar(sim, e, sp); break;
    default:
      break;
  }
  sim.events.push({ type: 'enemySpecial', id: e.id, kind, phase: 'wind', x: e.x, z: e.z });
}

/** WP5 Zünder: the blast circle round it fills while the fuse burns; it goes off whatever happens (free). */
function beginFuse(sim: Sim, e: Enemy, k: Timing): void {
  const F = THREAT.fuse;
  addZone(sim, { x: e.x, z: e.z, r: F.radius, t: k.wind, max: k.wind, damage: damageOf(e, F.damage), floor: F.floor, kind: 'bomb', src: e.id, free: true, blast: { share: F.enemyShare, knock: F.knock } });
}

/** A Wurzler: one field under the hero. The Wurzel-Mutter: one under, two beside (four in rage). */
function beginRoots(sim: Sim, e: Enemy, sp: Special): void {
  const p = sim.player;
  const R = THREAT.roots;
  const W = BOSS.wurzelmutter;
  const n = e.kind === 'wurzelmutter' ? 1 + W.extra + (e.rage ? 1 : 0) : 1;
  const raw = damageOf(e, R.damage);
  for (let i = 0; i < n; i++) {
    // Beside: across the boss-to-hero line, alternating sides; the fourth one behind the hero.
    const side = i === 0 ? 0 : i % 2 ? 1 : -1;
    const back = i === 3 ? W.beside : 0;
    const x = p.x + sp.dz * side * W.beside + sp.dx * back;
    const z = p.z - sp.dx * side * W.beside + sp.dz * back;
    addZone(sim, { x, z, r: R.radius, t: R.wind, max: R.wind, damage: raw, floor: 0, kind: 'root', src: e.id, free: true, root: R.hold });
  }
}

/** The Wurzel-Mutter's root ring round her. */
function beginRootRing(sim: Sim, e: Enemy, k: Timing): void {
  const W = BOSS.wurzelmutter;
  addZone(sim, { x: e.x, z: e.z, r: W.ringRadius, t: k.wind, max: k.wind, damage: damageOf(e, 1), floor: BOSS.slam.floor, kind: 'root', src: e.id, root: THREAT.roots.hold });
}

/** Slab drops (2D v 8): the first on the hero, two more around, landing one after the other. */
function beginSlabs(sim: Sim, e: Enemy): void {
  const p = sim.player;
  const K = BOSS.volkskoloss;
  for (let i = 0; i < K.slabs; i++) {
    const t = K.slabFirst + i * K.slabStep;
    const x = i ? p.x + sim.rng.range(-K.spreadX, K.spreadX) : p.x;
    const z = i ? p.z + sim.rng.range(-K.spreadZ, K.spreadZ) : p.z;
    addZone(sim, { x, z, r: K.slabRadius, t, max: t, damage: damageOf(e, K.slabDamage), floor: K.slabFloor, kind: 'slab', src: e.id, free: true });
  }
}

/** Zeitzonen: hour sectors of the ring round the clock, the first where the hero stands. */
function beginSectors(sim: Sim, e: Enemy, k: Timing): void {
  const p = sim.player;
  const Z = BOSS.weltzeituhr;
  const n = Z.sectors + (e.rage ? 1 : 0);
  const step = (Math.PI * 2) / 24;
  const at = Math.round(angleOf(p.x - e.x, p.z - e.z) / step);
  const picked = [at];
  while (picked.length < n) {
    const h = at + 2 + Math.floor(sim.rng.next() * 21);
    if (!picked.some((q) => (((q - h) % 24) + 24) % 24 === 0)) picked.push(h);
  }
  for (const h of picked) addZone(sim, { x: e.x, z: e.z, r: Z.r1, t: k.wind, max: k.wind, damage: damageOf(e, Z.sectorDamage), floor: Z.sectorFloor, kind: 'hour', src: e.id, sector: { r0: Z.r0, a: h * step, half: step / 2 } });
}

/** The minute hand starts a little behind the hero, so its slow part reaches them first. */
function beginHand(sim: Sim, e: Enemy, k: Timing, dx: number, dz: number): void {
  const Z = BOSS.weltzeituhr;
  sim.threats.sweeps.push({
    x: e.x, z: e.z, r: Z.hand, r0: e.def.radius * 0.5, a: angleOf(dx, dz) - 50 * DEG, t: 0, wind: k.wind, dur: k.go,
    w0: Z.handFrom, w1: Z.handTo, damage: damageOf(e, Z.handDamage), floor: Z.handFloor, width: Z.handWidth, hit: false, src: e.id,
  });
}

/** Bomb circles round the hero (Wächter, Grenzer); the Spiegelpaar's Scherbenregen. */
function beginBarrage(sim: Sim, e: Enemy): void {
  const p = sim.player;
  const src = e.id;
  const B = BOSS.barrage;
  if (e.kind === 'spiegelpaar') {
    // M16 Scherbenregen: six shard circles round the hero; in rage the reflection casts a second set later.
    const S = BOSS.spiegelpaar;
    const mirror = sim.enemies.find((o) => o.id === e.pair && o.state !== 'dead');
    for (const [from, delay] of mirror && e.rage ? [[e, 0], [mirror, S.mirrorDelay]] as const : [[e, 0]] as const) {
      for (let i = 0; i < S.drops; i++) {
        const t = B.wind + delay + i * S.step;
        const x = i ? p.x + sim.rng.range(-B.spreadX, B.spreadX) : p.x, z = i ? p.z + sim.rng.range(-B.spreadZ, B.spreadZ) : p.z;
        addZone(sim, { x, z, r: S.radius, t, max: t, damage: damageOf(e, S.rainDamage), floor: S.rainFloor, kind: 'shard', src: from.id, free: true });
      }
    }
    return;
  }
  const n = (e.kind === 'grenzer' ? BOSS.grenzer.extra : BOSS.waechter.extra) + (e.rage ? 2 : 0);
  addZone(sim, { x: p.x, z: p.z, r: B.radius, t: B.wind, max: B.wind, damage: damageOf(e, B.damage), floor: B.floor, kind: 'bomb', src, free: true });
  for (let i = 0; i < n; i++) {
    const t = B.wind + (i + 1) * B.step;
    addZone(sim, { x: p.x + sim.rng.range(-B.spreadX, B.spreadX), z: p.z + sim.rng.range(-B.spreadZ, B.spreadZ), r: B.radius, t, max: t, damage: damageOf(e, B.damage), floor: B.floor, kind: 'bomb', src, free: true });
  }
}

/** The Brandmeister's bottles; M18 Teeglas: the Tee-Ifrit's one glass. */
function beginMolotov(sim: Sim, e: Enemy, sp: Special): void {
  const p = sim.player;
  const src = e.id;
  // M18 Teeglas: one glass on the hero that leaves hot tea.
  if (e.kind === 'teeifrit') {
    const T = THREAT.tea;
    addZone(sim, { x: p.x, z: p.z, r: T.radius, t: sp.wind, max: sp.wind, damage: damageOf(e, T.damage), floor: 0, kind: 'tea', src, free: true, leave: { r: T.puddle, t: T.puddleTime, damage: damageOf(e, T.puddleDamage), kind: 'fire' } });
    return;
  }
  // Bottles in the air: marked circles (the first on the hero) that burn on where they land.
  const M = BOSS.brandmeister;
  const leave = { r: M.fireRadius, t: M.fireTime, damage: damageOf(e, M.fireDamage), kind: 'fire' as const };
  for (let i = 0; i < M.bottles + (e.rage ? 1 : 0); i++) {
    const t = M.wind + i * M.step;
    const x = i ? p.x + sim.rng.range(-M.spread, M.spread) : p.x;
    const z = i ? p.z + sim.rng.range(-M.spread, M.spread) : p.z;
    addZone(sim, { x, z, r: M.radius, t, max: t, damage: damageOf(e, M.damage), floor: M.floor, kind: 'flame', src, free: true, leave });
  }
}

/** M16 Logenbrecher: the fists come down on a circle in front of him. */
function beginFaust(sim: Sim, e: Enemy, sp: Special): void {
  const F = THREAT.faust;
  addZone(sim, { x: e.x + sp.dx * F.ahead, z: e.z + sp.dz * F.ahead, r: F.radius, t: sp.wind, max: sp.wind, damage: damageOf(e, F.damage), floor: F.floor, kind: 'faust', src: e.id });
}

/**
 * M16 Prismenstrahl: strips through the hero, one more per gown tier broken (an X, then three fanned out).
 * M18: the Sultan's carpet strips, the same with his width.
 */
function beginPrism(sim: Sim, e: Enemy, sp: Special, dx: number, dz: number): void {
  const p = sim.player;
  const D = divaOf(e);
  const phase = Math.min(2, e.still ?? 0);
  const offs = phase === 0 ? [0] : phase === 1 ? [-D.cross, D.cross] : [-D.spread3, 0, D.spread3];
  const a0 = angleOf(dx, dz);
  for (const o of offs) addZone(sim, {
    x: p.x, z: p.z, r: D.prismHalf, t: sp.wind, max: sp.wind, damage: damageOf(e, D.prismDamage), floor: D.prismFloor, kind: e.kind === 'sultan' ? 'carpet' : 'prism', src: e.id, free: true,
    line: { dx: Math.sin(a0 + o), dz: Math.cos(a0 + o), half: D.prismHalf, width: D.prismWidth }, act: D.prismTime,
  });
}

/** The Türsteher's Schubser: a circle in front of him; whoever stands in it is shoved out (Zone.push). */
function beginShove(sim: Sim, e: Enemy, sp: Special): void {
  const T = BOSS.tuersteher;
  addZone(sim, { x: e.x + sp.dx * T.shoveAhead, z: e.z + sp.dz * T.shoveAhead, r: T.shoveRadius, t: sp.wind, max: sp.wind, damage: damageOf(e, T.shoveDamage), floor: T.shoveFloor, kind: 'shove', src: e.id, push: T.push });
}

/** The Wachdrohne sinks onto the marked circle under her; it hits on touchdown. */
function beginLand(sim: Sim, e: Enemy, sp: Special): void {
  const W = BOSS.wachdrohne;
  addZone(sim, { x: e.x, z: e.z, r: W.landRadius, t: sp.wind, max: sp.wind, damage: damageOf(e, W.landDamage), floor: W.landFloor, kind: 'land', src: e.id });
}

/** Fortissimo: every Boxenkopf alive pulses with the Dirigent. */
function beginRoar(sim: Sim, e: Enemy, sp: Special): void {
  if (e.kind === 'dirigent') for (const o of sim.enemies) {
    if (o.kind !== 'bass' || o.state === 'dead') continue;
    o.open = 0;
    begin(sim, o, 'bass');
    o.sp!.wind = sp.wind;
    o.cd[1] = range(sim, THREAT.bass.every);
  }
}

/** M17: the shared blocks Der Zeitwart's brain uses (`src/sim/zeitwart.ts`, `updateZeitwart` in `stepSim`). */
export const BLOCKS: Blocks = { begin: (sim, e, kind) => begin(sim, e, kind), summon: (sim, e, kind, n) => summon(sim, e, kind, n) };

export function summon(sim: Sim, e: Enemy, kind: EnemyKind, count: number): void {
  let alive = 0;
  // Sleeping side-passage guards (lot types) are not adds: on a map full of them no boss could call (M12c fix).
  // M16: nor is a reflection.
  for (const o of sim.enemies) if (o.state !== 'dead' && !o.def.boss && o.sleep === undefined && o.mirrorOf === undefined) alive++;
  // M12c: kinds with a cap (Boxenkopf) never go past it.
  const cap = ENEMIES[kind].cap;
  const n = Math.min(count, BOSS.summon.maxAdds - alive, cap === undefined ? Infinity : cap - aliveOf(sim, kind));
  // M18 walk-in room (Codex review of PR 81): a boss inside its encounter's room calls its adds inside the walls too.
  const room = e.enc === undefined ? undefined : sim.level.encounters[e.enc]?.room;
  const inside = room && inRoom(room, e.x, e.z) ? (x: number, z: number): boolean => inRoom(room, x, z, ENEMIES[kind].radius + 0.1) : undefined;
  // B2 step 2: an add comes out of the boss, so never from behind a wall (a Tee-Ifrit summoned behind the
  // Hochzeitspalast front stood in a strip the hero could not reach, and the fight never ended).
  const r = ENEMIES[kind].radius;
  const ok = (x: number, z: number): boolean => (!inside || inside(x, z)) && lineClear(sim.level, e.x, e.z, x, z, r * 0.8);
  for (let i = 0; i < n; i++) {
    // No spot found: a free point on a ring around the boss (same rules: inside its room, not behind a wall, not in a
    // collider), else just off its centre (bodies at one point get no push apart).
    const fd = e.def.radius + r + 0.1;
    let q = freeSpot(sim.level, sim.rng, e.x, e.z, e.def.radius + 0.6, e.def.radius + BOSS.summon.spread, r + 0.1, ok);
    for (let k = 0; k < 6 && !q; k++) {
      const a = i * 2.4 + (k * Math.PI) / 3, x = e.x + Math.sin(a) * fd, z = e.z + Math.cos(a) * fd;
      if (ok(x, z) && !sim.level.blocked(x, z, r)) q = { x, z };
    }
    q ??= { x: e.x + Math.sin(i * 2.4) * 0.05, z: e.z + Math.cos(i * 2.4) * 0.05 };
    // A boss's adds belong to its fight (`Enemy.enc`).
    spawnEnemy(sim, q.x, q.z, kind, e.hpMul, e.dmgMul).enc = e.enc;
  }
  if (n > 0) sim.events.push({ type: 'summon', id: e.id, x: e.x, z: e.z, count: n });
}
