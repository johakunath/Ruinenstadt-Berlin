// A running enemy special (split out of `ai.ts`): the release at the end of the wind-up (`release`, one named
// function per special with more than a line to it), the rush and the hold while it runs (`runSpecial`), and
// the punish window after it (`finish`). The wind-up is in `ai-specials.ts`.
import { BOSS, THREAT, type EnemyKind } from '../data/enemies';
import { fireShot, laserVolley, pushPlayer, threatHit, type Special } from './threats';
import { PLAYER } from '../data/combat';
import { killEnemy } from './combat';
import { angleOf } from './math';
import type { Enemy, Sim } from './types';
import { zeitwartSummon } from './zeitwart';
import { BLOCKS, RUSH, damageOf, divaOf, summon } from './ai-specials';

/** Rings of a roar (default: two of the 2D bass waves); the Dirigent's Fortissimo and the Basspredigt have their own. */
function roarOf(e: Enemy): { n: number; gap: number; max: number; damage: number; floor: number } {
  const R = BOSS.roar;
  if (e.kind === 'dirigent') { const D = BOSS.dirigent; return { n: 2, gap: D.fortGap, max: D.fortMax, damage: D.fortDamage, floor: D.fortFloor }; }
  if (e.kind === 'bassprediger') { const B = BOSS.bassprediger; return { n: 2, gap: B.gap, max: B.max, damage: B.ringDamage, floor: B.ringFloor }; }
  // M16 Vorhang: one ring when a gown tier bursts.
  if (e.def.ai === 'diva') { const D = divaOf(e); return { n: 1, gap: 0, max: D.curtain, damage: D.curtainDamage, floor: D.curtainFloor }; }
  return { n: 2, gap: R.gap, max: R.max, damage: R.damage, floor: R.floor };
}

/** The release at the end of the wind-up. */
function release(sim: Sim, e: Enemy, sp: Special): void {
  const p = sim.player;
  const aim = angleOf(p.x - e.x, p.z - e.z);
  switch (sp.kind) {
    case 'spit':
      fireShot(sim, e, aim, THREAT.spit.speed, damageOf(e), THREAT.spit.life, THREAT.spit.radius);
      sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: false });
      break;
    case 'fan': releaseFan(sim, e, aim); break;
    case 'swap': releaseSwap(sim, e); break;
    case 'dive': releaseDive(sim, e, sp); break;
    case 'volley':
      // The Wachdrohne's laser volley (also fired by a searchlight lock).
      if (e.kind === 'wachdrohne') {
        laserVolley(sim, e);
        return;
      }
      releaseVolley(sim, e, aim);
      break;
    case 'seeds': releaseSeeds(sim, e, aim); break;
    case 'key': releaseKey(sim, e); break;
    case 'ring': releaseRing(sim, e); break;
    case 'bass': releaseBass(sim, e); break;
    case 'fuse':
      // The blast is the zone (it kills the Zünder when it goes off); this only covers a zone that is gone.
      e.blown = true;
      killEnemy(sim, e, false);
      break;
    case 'howl': releaseHowl(sim, e); break;
    case 'beat': {
      // Takt: one ring on the beat.
      const D = BOSS.dirigent;
      sim.threats.waves.push({ x: e.x, z: e.z, r: 0, max: D.beatMax, speed: BOSS.roar.speed, damage: damageOf(e, D.beatDamage), floor: D.beatFloor, width: BOSS.roar.width, hit: false });
      break;
    }
    case 'roar': releaseRoar(sim, e); break;
    case 'summon': releaseSummon(sim, e); break;
    default:
      break;
  }
  sim.events.push({ type: 'enemySpecial', id: e.id, kind: sp.kind, phase: 'go', x: e.x, z: e.z });
}

/** Three shots across the hero's line; the Souffleur's shard fan; the Diva's Fächerschlag. */
function releaseFan(sim: Sim, e: Enemy, aim: number): void {
  if (e.kind === 'souffleur') {
    // M16 Scherbenfächer: five shards across the hero's line.
    const C = THREAT.cue;
    for (let i = 0; i < C.shots; i++) fireShot(sim, e, aim + (i - (C.shots - 1) / 2) * C.spread, C.speed, damageOf(e, C.damage), C.life, THREAT.spit.radius);
  } else if (e.def.ai === 'diva') {
    // M16 Fächerschlag: one fan now, the next ones from `passive` (phase 2: one more, phase 3: two more).
    const D = divaOf(e);
    const phase = Math.min(2, e.still ?? 0);
    divaFan(sim, e, aim + (phase === 2 ? -D.turn3 : 0));
    if (phase > 0) e.fans = { n: phase, t: D.fanGap, aim, k: 1 };
  } else for (const o of [-THREAT.fan.spread, 0, THREAT.fan.spread]) fireShot(sim, e, aim + o, THREAT.fan.speed, damageOf(e), THREAT.spit.life, THREAT.spit.radius);
  sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: !!e.def.boss });
}

/** M16 Tausch: the real one and her reflection change places (the sash and the ring go with her). */
function releaseSwap(sim: Sim, e: Enemy): void {
  const m = sim.enemies.find((o) => o.id === e.pair && o.state !== 'dead');
  // The reflection flies; she walks. No swap onto ground she cannot stand on (water, a wall): she keeps her place.
  if (m && !sim.level.blocked(m.x, m.z, e.def.radius)) {
    const x = e.x, z = e.z;
    e.x = e.px = m.x;
    e.z = e.pz = m.z;
    m.x = m.px = x;
    m.z = m.pz = z;
    m.sp = null;
    m.state = 'chase';
    m.stateT = 0;
  }
}

/** The crow commits when it drops, not when it screeches. M18: the carpet keeps the line it marked at the start. */
function releaseDive(sim: Sim, e: Enemy, sp: Special): void {
  if (e.kind === 'teppich') return;
  const p = sim.player;
  const d = Math.hypot(p.x - e.x, p.z - e.z) || 1;
  sp.dx = (p.x - e.x) / d;
  sp.dz = (p.z - e.z) / d;
}

/** A boss-strength fan: five rifle shots across the hero's line. */
function releaseVolley(sim: Sim, e: Enemy, aim: number): void {
  const G = BOSS.grenzer;
  for (let i = 0; i < G.shots; i++) fireShot(sim, e, aim + (i - (G.shots - 1) / 2) * G.spread, G.volleySpeed, damageOf(e, G.volleyDamage), G.volleyLife, BOSS.ring.radius);
  sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: true });
}

/** Kernspeier (2D `kern`): three seeds ±15° at 70 % of its hit. */
function releaseSeeds(sim: Sim, e: Enemy, aim: number): void {
  const K = THREAT.seeds;
  for (const o of [-K.spread, 0, K.spread]) fireShot(sim, e, aim + o, K.speed, damageOf(e, K.damage), K.life, K.radius);
  sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: false });
}

/** The Großer Uhrwerkläufer's key is wound: a ring of sparks. */
function releaseKey(sim: Sim, e: Enemy): void {
  const n = BOSS.uhrwerkgross.shots;
  e.orb += 0.37;
  for (let i = 0; i < n; i++) fireShot(sim, e, (i / n) * Math.PI * 2 + e.orb, BOSS.ring.speed, damageOf(e, BOSS.ring.damage), BOSS.ring.life, BOSS.ring.radius);
  sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: true });
}

/** Shots in a boss's ring (default: the Turmwächter's twelve). */
const RING_SHOTS: Partial<Record<EnemyKind, number>> = { hauptmann: BOSS.hauptmann.shots, brandmeister: BOSS.brandmeister.shots, spreehexe: BOSS.spreehexe.shots };

/** A boss's ring of shots, turned a little each time. */
function releaseRing(sim: Sim, e: Enemy): void {
  const n = RING_SHOTS[e.kind] ?? BOSS.waechter.shots;
  e.orb += 0.37;
  for (let i = 0; i < n; i++) fireShot(sim, e, (i / n) * Math.PI * 2 + e.orb, BOSS.ring.speed, damageOf(e, BOSS.ring.damage), BOSS.ring.life, BOSS.ring.radius);
  sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: true });
}

/** Basswelle: one ring to roll through; the bodies around are driven on. */
function releaseBass(sim: Sim, e: Enemy): void {
  const B = THREAT.bass;
  sim.threats.waves.push({ x: e.x, z: e.z, r: B.start, max: B.max, speed: BOSS.roar.speed, damage: damageOf(e, B.damage), floor: B.floor, width: BOSS.roar.width, hit: false });
  for (const o of sim.enemies) if (o !== e && o.state !== 'dead' && Math.hypot(o.x - e.x, o.z - e.z) < B.buffRange) o.buff = B.buff;
}

/** Heuler (2D `howl`): every other body within range is driven on; a harmless pink ring shows how far. */
function releaseHowl(sim: Sim, e: Enemy): void {
  const H = THREAT.howl;
  for (const o of sim.enemies) if (o !== e && o.state !== 'dead' && Math.hypot(o.x - e.x, o.z - e.z) < H.buffRange) o.buff = Math.max(o.buff, H.buff);
  sim.threats.waves.push({ x: e.x, z: e.z, r: e.def.radius, max: H.buffRange, speed: BOSS.roar.speed, damage: 0, floor: 0, width: BOSS.roar.width, hit: true });
}

/** Roar rings (`roarOf`); the bodies around are driven on; the Rex's raptors, the Spreehexe's rats in rage. */
function releaseRoar(sim: Sim, e: Enemy): void {
  const R = BOSS.roar;
  const ro = roarOf(e);
  for (let i = 0; i < ro.n; i++) sim.threats.waves.push({ x: e.x, z: e.z, r: -i * ro.gap, max: ro.max, speed: R.speed, damage: damageOf(e, ro.damage), floor: ro.floor, width: R.width, hit: false });
  if (e.kind === 'dirigent') sim.events.push({ type: 'note', text: 'Fortissimo!', color: '#ff4fa3', x: e.x, z: e.z });
  for (const o of sim.enemies) if (o !== e && o.state !== 'dead' && Math.hypot(o.x - e.x, o.z - e.z) < R.buffRange) o.buff = R.buff;
  if (e.kind === 'rex' && ++e.cycle % BOSS.rex.raptorsEvery === 0) summon(sim, e, 'raptor', 2);
  // Spreewelle: in rage the river washes rats up with every wave.
  if (e.kind === 'spreehexe' && e.rage) summon(sim, e, 'rat', BOSS.spreehexe.rageAdds);
}

/** A boss calls its adds: who comes, and the line it calls them with, per boss. */
function releaseSummon(sim: Sim, e: Enemy): void {
  if (e.kind === 'conferencier') {
    // Nummer: „Tanz“ and „Kraftakt“ by turns, both in rage.
    const C = BOSS.conferencier;
    const dance = e.rage || e.cycle % 2 === 0, act = e.rage || e.cycle % 2 === 1;
    e.cycle++;
    if (dance) summon(sim, e, 'scherbe', C.dance);
    if (act) summon(sim, e, 'loge', C.act);
    sim.events.push({ type: 'note', text: '„Die nächste Nummer!“', color: '#f2d14b', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'ringvater') {
    // Leibwache at the entrance and once more at half life; Schutzgeld (his collectors) on the cooldown.
    const R = BOSS.ringvater;
    const calls = e.calls ?? 0;
    if (calls === 0 || (e.rage && calls === 1)) {
      e.calls = calls + 1;
      summon(sim, e, 'loge', calls === 0 ? R.escort : R.rageGuards);
      sim.events.push({ type: 'note', text: '„Leibwache!“', color: '#f2d14b', x: e.x, z: e.z });
    } else {
      summon(sim, e, 'runner', R.adds);
      sim.events.push({ type: 'note', text: '„Schutzgeld!“', color: '#f2d14b', x: e.x, z: e.z });
    }
    return;
  }
  if (e.kind === 'zeitwart') {
    zeitwartSummon(sim, e, BLOCKS);
    return;
  }
  if (e.kind === 'diva') {
    const D = BOSS.diva;
    summon(sim, e, 'scherbe', D.adds);
    if ((e.still ?? 0) >= 2) summon(sim, e, 'souffleur', 1);
    sim.events.push({ type: 'note', text: '„Zugabe!“', color: '#ff9fd8', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'sultan') {
    // M18 Nachschlag: tea spirits, from the dessert on a carpet too.
    const S = BOSS.sultan;
    summon(sim, e, 'teeifrit', S.adds);
    if ((e.still ?? 0) >= 2) summon(sim, e, 'teppich', S.carpets);
    sim.events.push({ type: 'note', text: '„Nachschlag!“', color: '#f2d14b', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'zugezogene') {
    // M18: two Zecher (a Schlurfer and a Hetzer), in rage a Brocken too.
    const G = BOSS.zugezogene;
    summon(sim, e, 'walker', G.adds);
    summon(sim, e, 'runner', G.runners);
    if (e.rage) summon(sim, e, 'brute', G.rageBrutes);
    sim.events.push({ type: 'note', text: '„Bald nur noch Hafermilch!“', color: '#f2d14b', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'tuersteher') {
    summon(sim, e, 'kabel', e.rage ? BOSS.tuersteher.rageAdds : BOSS.tuersteher.adds);
    sim.events.push({ type: 'note', text: '„Nicht auf der Liste!“', color: '#ff4fa3', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'wachdrohne') {
    summon(sim, e, 'drone', BOSS.wachdrohne.adds);
    return;
  }
  if (e.kind === 'dirigent') {
    summon(sim, e, 'bass', BOSS.dirigent.adds);
    return;
  }
  if (e.kind === 'bassprediger') {
    const B = BOSS.bassprediger;
    if (e.rage) summon(sim, e, 'bass', B.rageAdds);
    else summon(sim, e, 'kabel', B.adds);
    sim.events.push({ type: 'note', text: '„Gemeinde!“', color: '#ff4fa3', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'grenzer') {
    summon(sim, e, 'runner', BOSS.grenzer.adds);
    sim.events.push({ type: 'note', text: '„Alarm!“', color: '#f2d14b', x: e.x, z: e.z });
    return;
  }
  if (e.kind === 'rattenmutter') {
    summon(sim, e, 'rat', BOSS.rattenmutter.adds);
    return;
  }
  if (e.kind === 'wurzelmutter') {
    summon(sim, e, 'kernspeier', e.rage ? BOSS.wurzelmutter.rageAdds : BOSS.wurzelmutter.adds);
    return;
  }
  if (e.kind === 'feldwebel') summon(sim, e, 'walker', BOSS.feldwebel.adds);
  else summon(sim, e, e.rage ? 'runner' : 'walker', BOSS.hauptmann.adds);
  sim.events.push({ type: 'note', text: '„Antreten!“', color: '#f2d14b', x: e.x, z: e.z });
}

/** M16 Fächerschlag: `blades` blades over the cone round `aim` (M18: the Sultan's tea glasses). */
export function divaFan(sim: Sim, e: Enemy, aim: number): void {
  const D = divaOf(e);
  for (let i = 0; i < D.blades; i++) fireShot(sim, e, aim + (i / (D.blades - 1) - 0.5) * D.cone, D.bladeSpeed, damageOf(e, D.bladeDamage), D.bladeLife, BOSS.ring.radius);
}

/** One step of a running special. Writes the body's velocity into `out`. */
export function runSpecial(sim: Sim, e: Enemy, out: { x: number; z: number }): void {
  const sp = e.sp;
  out.x = out.z = 0;
  if (!sp) {
    e.state = 'chase';
    e.stateT = 0;
    return;
  }
  const p = sim.player;
  if (e.stateT < sp.wind) {
    // Shooters keep tracking the hero while they wind up; rushes hold their marked line.
    if (!(sp.kind in RUSH) || sp.kind === 'dive') e.facing = angleOf(p.x - e.x, p.z - e.z);
    return;
  }
  if (!sp.fired) {
    sp.fired = true;
    release(sim, e, sp);
    if (e.state === 'dead') return;
    if (sp.kind in RUSH) e.facing = angleOf(sp.dx, sp.dz);
  }
  // M12c Türsteher: holding the hero. A roll (or a leap away) breaks free; else the throw ends it.
  if (sp.kind === 'grab' && sp.hit) {
    const T = BOSS.tuersteher;
    const d = Math.hypot(p.x - e.x, p.z - e.z) || 1;
    const held = p.rootBy === e.id && p.state !== 'dead' && d < e.def.radius + PLAYER.radius + 1.2;
    if (held && p.root > 0) return;
    if (held && threatHit(sim, e, damageOf(e, T.throwDamage), 0, (p.x - e.x) / d, (p.z - e.z) / d)) pushPlayer(sim, (p.x - e.x) / d, (p.z - e.z) / d, T.throwPush);
    if (p.rootBy === e.id) { p.root = 0; p.rootBy = 0; }
    finish(sim, e, sp);
    return;
  }
  if (sp.speed > 0) {
    out.x = sp.dx * sp.speed;
    out.z = sp.dz * sp.speed;
    if (!sp.hit && Math.hypot(p.x - e.x, p.z - e.z) < e.def.radius + PLAYER.radius + 0.15) {
      const boss = sp.kind === 'charge';
      const C = e.kind === 'bassprediger' ? BOSS.bassprediger : BOSS.charge;
      const mul = sp.mul ?? (sp.kind === 'lunge' ? THREAT.lunge.damage : boss ? C.damage : sp.kind === 'grab' ? BOSS.tuersteher.grabDamage : sp.kind === 'leap' ? THREAT.leap.damage : sp.kind === 'pirouette' ? THREAT.pirouette.damage : 1);
      const raw = RUSH[sp.kind] ? RUSH[sp.kind]! * e.dmgMul : damageOf(e, mul);
      if (threatHit(sim, e, raw, sp.floor ?? (boss ? C.floor : 0), sp.dx, sp.dz)) {
        sp.hit = true;
        if (sp.kind === 'grab') {
          // Caught: the hero is held where it stands.
          sp.speed = 0;
          out.x = out.z = 0;
          p.root = BOSS.tuersteher.hold;
          p.rootBy = e.id;
          sim.events.push({ type: 'note', text: 'Festgehalten', color: '#ff4fa3', x: p.x, z: p.z });
          return;
        }
      }
    }
  }
  if (e.stateT < sp.wind + sp.go) return;
  finish(sim, e, sp);
}

/** A special is over: punish window (crows sit dazed instead), what follows it, a short pause. */
function finish(sim: Sim, e: Enemy, sp: Special): void {
  let open = sp.open;
  // M12c: the Türsteher shoves twice in rage (the second without the first's opening);
  // the Bassprediger preaches after every second charge, after every charge in rage.
  if (sp.kind === 'shove' && e.rage && !sp.queued) {
    e.queue = { kind: 'shove', t: BOSS.tuersteher.rageGap };
    open = 0;
  }
  if (sp.kind === 'charge' && e.kind === 'bassprediger' && (++e.cycle % BOSS.bassprediger.sermonEvery === 0 || e.rage)) e.queue = { kind: 'roar', t: 0 };
  // M16: in rage the Ringvater's Ringschlag comes twice (the second along a new line, the first without its opening).
  // M18: Der Zugezogene charges twice the same way on his e-scooter.
  if (sp.kind === 'charge' && (e.kind === 'ringvater' || e.kind === 'zugezogene') && e.rage && !sp.queued) {
    e.queue = { kind: 'charge', t: e.kind === 'zugezogene' ? BOSS.zugezogene.rageGap : BOSS.ringvater.rageGap };
    open = 0;
  }
  // Playtest 2026-11-18: in rage the Hauptmann fires a second ring right after the first.
  if (sp.kind === 'ring' && e.kind === 'hauptmann' && e.rage && !sp.queued) e.queue = { kind: 'ring', t: BOSS.hauptmann.ringGap };
  if (sp.kind === 'dive') e.rest = THREAT.dive.rest;
  else if (open > 0) {
    e.open = open;
    sim.events.push({ type: 'note', text: 'Offen!', color: '#f2d14b', x: e.x, z: e.z });
  }
  e.sp = null;
  e.state = 'chase';
  e.stateT = 0;
  e.gap = e.rage ? 0.6 : 1;
}
