// Boss brains (split out of `ai.ts`): which special each boss picks when its pause is over (`bossThink`, one
// named function per boss brain), and the ground work bosses do beside it in every state (`passive`).
// Der Zeitwart has his own file (`zeitwart.ts`).
import { BOSS, type AiKind } from '../data/enemies';
import { addHazard, addZone, fireShot } from './threats';
import { spawnEnemy } from './enemies';
import { guarded } from './combat';
import { DT, type Enemy, type Sim } from './types';
import { begin, damageOf, divaOf, range, summon } from './ai-specials';
import { divaFan } from './ai-release';

type BossBrain = (sim: Sim, e: Enemy, dist: number) => void;

/** A clear line from the boss to the hero (asked last, as it costs the most). */
const sees = (sim: Sim, e: Enemy): boolean => sim.flow.clearLine(e.x, e.z, sim.player.x, sim.player.z);

/** Starts the boss's next special once its pause is over. */
export function bossThink(sim: Sim, e: Enemy, dist: number): void {
  if (e.gap > 0) return;
  BOSS_BRAINS[e.def.ai]?.(sim, e, dist);
}

/** Feldwebel (M18: Der Zugezogene, who has a volley of coffee cups beside it): adds, charge. */
function feldwebel(sim: Sim, e: Enemy, dist: number): void {
  const F = e.kind === 'zugezogene' ? BOSS.zugezogene : BOSS.feldwebel;
  // M18: Der Zugezogene's scooter run is short (the pub is 18 × 13 m).
  const [c0, c1] = e.kind === 'zugezogene' ? [BOSS.zugezogene.chargeMin, BOSS.zugezogene.chargeMax] : [3, BOSS.charge.range];
  if (e.cd[1] <= 0) {
    e.cd[1] = F.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist < c1 && dist > c0 && sees(sim, e)) {
    e.cd[0] = range(sim, F.charge);
    begin(sim, e, 'charge');
  } else if (e.kind === 'zugezogene' && e.cd[2] <= 0 && dist < BOSS.zugezogene.volleyRange && sees(sim, e)) {
    // M18: his one block of his own, a volley of coffee cups.
    e.cd[2] = BOSS.zugezogene.volley;
    begin(sim, e, 'volley');
  }
}

function waechter(sim: Sim, e: Enemy, dist: number): void {
  const W = BOSS.waechter;
  if (e.cd[0] <= 0 && dist < 16) {
    e.cd[0] = W.barrage;
    begin(sim, e, 'barrage');
  } else if (e.cd[1] <= 0) {
    e.cd[1] = W.ring;
    begin(sim, e, 'ring');
  } else if (e.cd[2] <= 0 && dist < BOSS.slam.range) {
    e.cd[2] = W.slam;
    begin(sim, e, 'bossSlam');
  }
}

function rex(sim: Sim, e: Enemy, dist: number): void {
  const X = BOSS.rex;
  if (e.cd[2] <= 0 && dist < X.tailRadius) {
    e.cd[2] = X.tail;
    begin(sim, e, 'tail');
  } else if (e.cd[1] <= 0 && dist < BOSS.roar.max) {
    e.cd[1] = X.roar;
    begin(sim, e, 'roar');
  } else if (e.cd[0] <= 0 && dist < BOSS.charge.range && dist > 4 && sees(sim, e)) {
    e.cd[0] = X.charge[e.rage ? 1 : 0];
    begin(sim, e, 'charge');
  }
}

function grenzer(sim: Sim, e: Enemy, dist: number): void {
  const G = BOSS.grenzer;
  if (e.cd[2] <= 0) {
    e.cd[2] = G.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist < 16 && sees(sim, e)) {
    e.cd[0] = G.barrage;
    begin(sim, e, 'barrage');
  } else if (e.cd[1] <= 0 && dist < 14 && sees(sim, e)) {
    e.cd[1] = G.volley;
    begin(sim, e, 'volley');
  }
}

function brandmeister(sim: Sim, e: Enemy, dist: number): void {
  const M = BOSS.brandmeister;
  if (e.cd[2] <= 0 && dist < M.close) {
    e.cd[2] = M.flame;
    begin(sim, e, 'flame');
  } else if (e.cd[0] <= 0 && dist < 14) {
    e.cd[0] = M.molotov;
    begin(sim, e, 'molotov');
  } else if (e.cd[1] <= 0) {
    e.cd[1] = M.ring;
    begin(sim, e, 'ring');
  }
}

function rattenmutter(sim: Sim, e: Enemy, dist: number): void {
  const R = BOSS.rattenmutter;
  if (e.cd[2] <= 0) {
    // Real seconds as in 2D: undo the rage tick rate for this one.
    e.cd[2] = R.summon[e.rage ? 1 : 0] * (e.rage ? BOSS.rageRate : 1);
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist < BOSS.slam.range) {
    e.cd[0] = R.slam;
    begin(sim, e, 'bossSlam');
  }
}

function spreehexe(sim: Sim, e: Enemy, dist: number): void {
  const H = BOSS.spreehexe;
  if (e.cd[2] <= 0 && dist < BOSS.roar.max) {
    e.cd[2] = H.wave;
    begin(sim, e, 'roar');
  } else if (e.cd[1] <= 0) {
    e.cd[1] = H.ring;
    begin(sim, e, 'ring');
  } else if (e.cd[0] <= 0 && dist < BOSS.slam.range) {
    e.cd[0] = H.slam;
    begin(sim, e, 'bossSlam');
  }
}

/** Gästeliste, Schubser up close, Griff from a few meters. */
function tuersteher(sim: Sim, e: Enemy, dist: number): void {
  const T = BOSS.tuersteher;
  if (e.cd[2] <= 0) {
    e.cd[2] = T.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist < T.shoveRange) {
    e.cd[0] = T.shove;
    begin(sim, e, 'shove');
  } else if (e.cd[1] <= 0 && dist > T.grabMin && dist < T.grabMax && sees(sim, e)) {
    e.cd[1] = T.grab;
    begin(sim, e, 'grab');
  }
}

/** Drones and volleys on their cooldowns; every third special she lands instead. */
function wachdrohne(sim: Sim, e: Enemy, dist: number): void {
  const W = BOSS.wachdrohne;
  const due = e.cd[2] <= 0 ? 'summon' : e.cd[0] <= 0 && dist < 14 && sees(sim, e) ? 'volley' : null;
  if (!due) return;
  if (due === 'summon') e.cd[2] = W.summon;
  else e.cd[0] = W.volley;
  begin(sim, e, ++e.cycle % W.landEvery === 0 ? 'land' : due);
}

/** Orchester at the start and once more at half life; then the beat, every fourth one a Fortissimo. */
function dirigent(sim: Sim, e: Enemy): void {
  const D = BOSS.dirigent;
  const calls = e.calls ?? 0;
  if (calls < (e.rage ? 2 : 1)) {
    e.calls = calls + 1;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0) {
    e.cd[0] = D.beat;
    begin(sim, e, ++e.cycle % D.fortEvery === 0 ? 'roar' : 'beat');
  }
}

/** Gemeinde, and the Stromstoß along a marked line (the Basspredigt follows from `finish`). */
function bassprediger(sim: Sim, e: Enemy, dist: number): void {
  const B = BOSS.bassprediger;
  if (e.cd[2] <= 0) {
    e.cd[2] = B.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist < B.range && dist > 3 && sees(sim, e)) {
    e.cd[0] = B.charge;
    begin(sim, e, 'charge');
  }
}

function wurzelmutter(sim: Sim, e: Enemy, dist: number): void {
  const W = BOSS.wurzelmutter;
  if (e.cd[2] <= 0 && dist < W.close) {
    e.cd[2] = W.slam;
    begin(sim, e, 'rootRing');
  } else if (e.cd[0] <= 0 && dist < 16) {
    e.cd[0] = W.fields;
    begin(sim, e, 'roots');
  } else if (e.cd[1] <= 0) {
    e.cd[1] = W.summon;
    begin(sim, e, 'summon');
  }
}

/** Charge cycles; every third one it stops to wind its key instead. */
function uhrwerkgross(sim: Sim, e: Enemy, dist: number): void {
  const U = BOSS.uhrwerkgross;
  if (e.cd[0] > 0) return;
  if ((e.cycle + 1) % U.keyEvery === 0) {
    e.cd[0] = U.charge;
    e.cycle++;
    begin(sim, e, 'key');
  } else if (dist < 15 && dist > 3 && sees(sim, e)) {
    e.cd[0] = U.charge;
    e.cycle++;
    begin(sim, e, 'charge');
  }
}

/** Volkseigener Koloss (M18: the Bauherr): slam up close; slabs and the gear spiral by turns, adds every few cycles. */
function volkskoloss(sim: Sim, e: Enemy, dist: number): void {
  const K = BOSS.volkskoloss;
  if (e.cd[2] <= 0 && dist < K.close) {
    e.cd[2] = K.slam;
    begin(sim, e, 'bossSlam');
  } else if (e.cd[0] <= 0) {
    // Real seconds as in 2D (4.4, in rage 3.2): undo the rage tick rate.
    e.cd[0] = K.cycle[e.rage ? 1 : 0] * (e.rage ? BOSS.rageRate : 1);
    e.cycle++;
    // M18 Bautrupp: the Bauherr calls Brocken (with a note) instead of Uhrwerkläufer.
    if (e.cycle % K.addsEvery === 0 && e.kind === 'bauherr') {
      summon(sim, e, 'brute', BOSS.bauherr.adds);
      sim.events.push({ type: 'note', text: '„Bautrupp!“', color: '#f2d14b', x: e.x, z: e.z });
    } else if (e.cycle % K.addsEvery === 0) summon(sim, e, 'uhrwerk', K.adds);
    if (e.cycle % 2) begin(sim, e, 'slabs');
    else {
      e.spin = K.spin;
      e.sprayT = 0;
      sim.events.push({ type: 'enemySpecial', id: e.id, kind: 'ring', phase: 'wind', x: e.x, z: e.z });
    }
  }
}

/** Weltzeituhr: stomp up close; hour sectors (every other one with the orbit spiral), every third cycle the minute hand. */
function weltzeituhr(sim: Sim, e: Enemy, dist: number): void {
  const Z = BOSS.weltzeituhr;
  if (e.cd[2] <= 0 && dist < Z.close) {
    e.cd[2] = Z.stomp;
    begin(sim, e, 'bossSlam');
  } else if (e.cd[0] <= 0) {
    e.cd[0] = Z.cycle;
    e.cycle++;
    if (e.cycle % 3 === 0) begin(sim, e, 'hand');
    else {
      begin(sim, e, 'sectors');
      if (e.cycle % 2 === 0) {
        e.spin = Z.spin;
        e.sprayT = 0;
      }
    }
  }
}

/** Nummer on its cooldown; the Stockstoß from a few meters (the spotlight runs in `passive`). */
function conferencier(sim: Sim, e: Enemy, dist: number): void {
  const C = BOSS.conferencier;
  if (e.cd[2] <= 0) {
    e.cd[2] = C.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist > C.lungeMin && dist < C.lungeMax && sees(sim, e)) {
    e.cd[0] = C.lunge;
    begin(sim, e, 'lunge');
  }
}

/** Leibwache at the entrance and once at half life, Schutzgeld on its cooldown, the Ringschlag. */
function ringvater(sim: Sim, e: Enemy, dist: number): void {
  const R = BOSS.ringvater;
  const calls = e.calls ?? 0;
  if (calls === 0 || (e.rage && calls === 1)) begin(sim, e, 'summon');
  else if (e.cd[2] <= 0) {
    e.cd[2] = R.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[0] <= 0 && dist > 3 && dist < R.range && sees(sim, e)) {
    e.cd[0] = R.charge;
    begin(sim, e, 'charge');
  }
}

/** Tausch, Scherbenregen, Doppelpirouette (the reflection starts its own at the same time). */
function spiegelpaar(sim: Sim, e: Enemy, dist: number): void {
  const S = BOSS.spiegelpaar;
  if (e.cd[2] <= 0 && e.pair !== undefined) {
    // Real seconds in rage (8 s), as the spec gives them.
    e.cd[2] = e.rage ? S.swap[1] * BOSS.rageRate : S.swap[0];
    begin(sim, e, 'swap');
  } else if (e.cd[1] <= 0 && dist < 16) {
    e.cd[1] = S.rain;
    begin(sim, e, 'barrage');
  } else if (e.cd[0] <= 0 && dist > 1.6 && dist < S.lungeRange && sees(sim, e)) {
    e.cd[0] = S.lunge;
    begin(sim, e, 'lunge');
    const m = sim.enemies.find((o) => o.id === e.pair && o.state !== 'dead');
    if (m) begin(sim, m, 'lunge');
  }
}

/** Zugabe, Prismenstrahl, Fächerschlag; phase 3 (two tiers broken) has every cooldown ×0.85 (M18: Sultan Nimmersatt too). */
function diva(sim: Sim, e: Enemy, dist: number): void {
  const D = divaOf(e);
  const k = (e.still ?? 0) >= 2 ? D.phase3 : 1;
  if (e.cd[2] <= 0) {
    e.cd[2] = D.summon * k;
    begin(sim, e, 'summon');
  } else if (e.cd[1] <= 0 && dist < 16) {
    e.cd[1] = D.prism * k;
    begin(sim, e, 'prism');
  } else if (e.cd[0] <= 0 && dist < 13 && sees(sim, e)) {
    e.cd[0] = D.fan * k;
    begin(sim, e, 'fan');
  }
}

function hauptmann(sim: Sim, e: Enemy, dist: number): void {
  const H = BOSS.hauptmann;
  if (e.cd[2] <= 0) {
    e.cd[2] = H.summon;
    begin(sim, e, 'summon');
  } else if (e.cd[1] <= 0) {
    e.cd[1] = H.ring;
    begin(sim, e, 'ring');
  } else if (e.cd[0] <= 0 && dist > H.chargeFrom && dist < BOSS.charge.range && sees(sim, e)) {
    // „Sturmangriff!“ (playtest 2026-11-18): kiting him no longer works.
    e.cd[0] = range(sim, H.charge);
    begin(sim, e, 'charge');
  } else if (e.cd[0] <= 0 && dist < BOSS.slam.range) {
    e.cd[0] = H.slam;
    begin(sim, e, 'bossSlam');
  }
}

/** The brain of each boss AI (the rest have none here: plain bodies, and Der Zeitwart in `zeitwart.ts`). */
const BOSS_BRAINS: Partial<Record<AiKind, BossBrain>> = {
  feldwebel, waechter, rex, grenzer, brandmeister, rattenmutter, spreehexe, tuersteher, wachdrohne, dirigent,
  bassprediger, wurzelmutter, uhrwerkgross, volkskoloss, weltzeituhr, conferencier, ringvater, spiegelpaar, diva, hauptmann,
};

/**
 * Boss ground work that runs in every state, beside whatever else the body does (M12b): the
 * Rattenmutter's acid trail while she moves, the Spreehexe's acid pool under the hero every 2.2 s.
 */
export function passive(sim: Sim, e: Enemy): void {
  const p = sim.player;
  if (p.state === 'dead') return;
  // M15: a spinning ring sprays shots (Koloss gears in two arms, the Weltzeituhr's planets in three).
  if ((e.spin ?? 0) > 0) {
    const K = BOSS.volkskoloss, Z = BOSS.weltzeituhr, clock = e.kind === 'weltzeituhr';
    e.spin! -= DT;
    e.sprayT = (e.sprayT ?? 0) - DT;
    if (e.sprayT <= 0) {
      e.sprayT = clock ? Z.orbitEvery : K.gearEvery;
      const arms = clock ? Z.arms : 2;
      const a = sim.time * (clock ? Z.orbitTurn : K.gearTurn);
      for (let i = 0; i < arms; i++) {
        const o = a + (i * Math.PI * 2) / arms;
        if (clock) fireShot(sim, e, o, Z.orbitSpeed, damageOf(e, Z.orbitDamage), Z.orbitLife, BOSS.ring.radius);
        else fireShot(sim, e, o, K.gearSpeed, damageOf(e, K.gearDamage), K.gearLife, BOSS.ring.radius);
      }
      // One shot sound per volley of the spiral is enough.
      if (Math.floor(sim.time * 3) !== Math.floor((sim.time - (clock ? Z.orbitEvery : K.gearEvery)) * 3)) sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: true });
    }
  }
  if (e.kind === 'weltzeituhr') {
    // Stillstand at 75, 50 and 25 % life: time stops for the hero, two Uhrwerkläufer drop in.
    const Z = BOSS.weltzeituhr;
    const k = e.still ?? 0;
    if (k < Z.still.length && e.hp < e.maxHp * Z.still[k]!) {
      e.still = k + 1;
      p.slowT = Z.stillTime;
      summon(sim, e, 'uhrwerk', Z.adds);
      sim.events.push({ type: 'note', text: 'Stillstand', color: '#f2d14b', x: p.x, z: p.z });
    }
    return;
  }
  if (e.kind === 'brandmeister') {
    // H3: fire where he walks (2D boss trail), as the Rattenmutter's acid.
    const M = BOSS.brandmeister;
    e.trailT -= DT;
    if (e.trailT <= 0 && e.speed > 0.3) {
      e.trailT = M.trailEvery;
      addHazard(sim, { x: e.x, z: e.z, r: M.trailRadius, t: M.trailTime, damage: damageOf(e, M.trailDamage), kind: 'fire' });
    }
  } else if (e.kind === 'rattenmutter') {
    const R = BOSS.rattenmutter;
    e.trailT -= DT;
    if (e.trailT <= 0 && e.speed > 0.3) {
      e.trailT = R.trailEvery;
      addHazard(sim, { x: e.x, z: e.z, r: R.trailRadius, t: R.trailTime, damage: damageOf(e, R.trailDamage), kind: 'acid' });
    }
  } else if (e.kind === 'wachdrohne') {
    // Searchlights: one while she flies, two in rage, none on the ground.
    const down = e.open > 0 || (e.state === 'special' && e.sp?.kind === 'land');
    keepSpots(sim, e, down ? 0 : e.rage ? 2 : 1);
  } else if (e.kind === 'conferencier') {
    // M16 Spotlicht: always one, two in rage (the Wachdrohne's searchlight; a lock throws applause).
    keepSpots(sim, e, e.rage ? 2 : 1);
  } else if (e.kind === 'ringvater') {
    // M16: the note shows again once a new guard stands by him.
    if (!guarded(sim, e)) e.guardNote = false;
  } else if (e.kind === 'spiegelpaar') {
    // M16: her reflection, through the arena centre (the encounter's; with `?spawn` where the hero stands, so the two face each other across him).
    if (e.pair === undefined) {
      const enc = sim.level.expedition && sim.run.phase === 'fight' ? sim.level.encounters[sim.run.index] : undefined;
      const c = enc ? { x: enc.x, z: enc.z } : { x: p.x, z: p.z };
      const m = spawnEnemy(sim, 2 * c.x - e.x, 2 * c.z - e.z, 'spiegelbild', e.hpMul, e.dmgMul);
      m.mirrorOf = e.id;
      m.mirror = c;
      m.facing = m.pfacing = e.facing + Math.PI;
      e.pair = m.id;
    }
  } else if (e.def.ai === 'diva') {
    divaPassive(sim, e);
  } else if (e.kind === 'spreehexe') {
    // Marked for a moment first in 3D (2D dropped it straight under the hero).
    const H = BOSS.spreehexe;
    e.trailT -= DT * (e.rage ? BOSS.rageRate : 1);
    if (e.trailT > 0) return;
    e.trailT = H.pool;
    addZone(sim, {
      x: p.x + sim.rng.range(-H.poolX, H.poolX), z: p.z + sim.rng.range(-H.poolZ, H.poolZ), r: H.poolRadius, t: H.poolWind, max: H.poolWind,
      damage: 0, floor: 0, kind: 'acid', src: e.id, free: true, leave: { r: H.poolRadius, t: H.poolTime, damage: damageOf(e, H.poolDamage), kind: 'acid' },
    });
  }
}

/**
 * M16 Vorhang at 66 and 33 % life: the tier bursts (one ring, her blades in flight fall), then she stands open.
 * M18: the Sultan's courses (Hauptgang, Nachtisch) the same way. Then the fans after the first.
 */
function divaPassive(sim: Sim, e: Enemy): void {
  const D = divaOf(e);
  const k = e.still ?? 0;
  if (k < D.tiers.length && e.hp < e.maxHp * D.tiers[k]!) {
    e.still = k + 1;
    e.fans = undefined;
    const T = sim.threats.shots;
    for (let i = T.length - 1; i >= 0; i--) if (T[i]!.src === e.id) T.splice(i, 1);
    e.queue = { kind: 'roar', t: 0 };
    sim.events.push({ type: 'divaTier', id: e.id, tier: k + 1, x: e.x, z: e.z });
    if (e.kind === 'sultan') sim.events.push({ type: 'note', text: k === 0 ? '„Hauptgang!“' : '„Nachtisch!“', color: '#f2d14b', x: e.x, z: e.z });
    else if (k + 1 === D.tiers.length) sim.events.push({ type: 'note', text: '„Der Vorhang fällt“', color: '#ff9fd8', x: e.x, z: e.z });
  }
  // The fans after the first (phase 2: half a gap turned, phase 3: −20°, 0, +20°).
  if (e.fans) {
    e.fans.t -= DT;
    if (e.fans.t <= 0) {
      const off = (e.still ?? 0) >= 2 ? (e.fans.k - 1) * D.turn3 : D.cone / (D.blades - 1) / 2;
      divaFan(sim, e, e.fans.aim + off);
      sim.events.push({ type: 'enemyShot', x: e.x, z: e.z, boss: true });
      e.fans.k++;
      e.fans.t = D.fanGap;
      if (--e.fans.n <= 0) e.fans = undefined;
    }
  }
}

/** The searchlights of `e` (M12c Wachdrohne, M16 Conférencier): `want` of them, slot 1 circles round the hero. */
function keepSpots(sim: Sim, e: Enemy, want: number): void {
  const list = sim.threats.spots;
  let have = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i]!.src !== e.id) continue;
    if (list[i]!.slot >= want) list.splice(i, 1);
    else have |= 1 << list[i]!.slot;
  }
  for (let slot = 0; slot < want; slot++) if (!(have & (1 << slot))) list.push({ x: e.x, z: e.z, px: e.x, pz: e.z, r: BOSS.wachdrohne.spotRadius, src: e.id, slot, inT: 0, flash: 0, cool: 0 });
}
