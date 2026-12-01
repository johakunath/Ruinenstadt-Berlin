// Direct tests of the threat engine (`threats.ts`): the shapes' hit tests at their edges, the timing of marked
// zones, shots, burning ground, rings, the minute hand and searchlights, and that each hit goes through
// `threatHit` once. The specials that lay these threats are tested with their enemies in `ai*.test.ts`.
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../data/combat';
import { BOSS, THREAT } from '../data/enemies';
import { colliderDistance } from './collide';
import { spawnEnemy } from './enemies';
import { createSim } from './sim';
import {
  addHazard, clearThreats, inZone, lineOffset, pushPlayer, sweepAngle, threatHit, updateThreats,
  type EnemyShot, type Sweep, type Wave, type Zone,
} from './threats';
import { DT, type Enemy, type Sim, type SimEvent } from './types';

/** Open ground in the courtyard, hero at (3, 0), no enemies, no spawner. */
function open(): Sim {
  const s = createSim({ empty: true });
  const p = s.player;
  p.x = p.px = 3;
  p.z = p.pz = 0;
  return s;
}

/** Runs only the threat step `n` times; with `fresh`, the hero's hit grace is over before every step. */
function tick(s: Sim, n = 1, fresh = false): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    if (fresh) s.player.hurtT = 99;
    updateThreats(s);
    out.push(...s.events);
    s.events.length = 0;
  }
  return out;
}
const hits = (evs: SimEvent[]): number => evs.filter((e) => e.type === 'playerHit').length;

/** A marked circle at (x, z) that goes off after `t` s (free: whatever happens to its source). */
const zone = (x: number, z: number, over: Partial<Zone> = {}): Zone => ({ x, z, r: 1.5, t: 0.5, max: 0.5, damage: 10, floor: 0, kind: 'slam', src: -1, free: true, ...over });

/** A body that stands still in a special (non-free zones and sweeps need their source busy). */
function busy(s: Sim, x: number, z: number): Enemy {
  const e = spawnEnemy(s, x, z, 'walker');
  e.state = 'special';
  e.stateT = 0;
  return e;
}

/** Pad the zone step gives the hero's centre (half the body). */
const PAD = PLAYER.radius * 0.5;

describe('hit shapes', () => {
  it('a circle counts its radius plus the pad, not a hair more', () => {
    const z = zone(0, 0);
    expect(inZone(z, z.r + PAD - 0.01, 0, PAD)).toBe(true);
    expect(inZone(z, z.r + PAD + 0.01, 0, PAD)).toBe(false);
    expect(inZone(z, 0, -(z.r - 0.01), 0)).toBe(true);
  });

  it('an hour sector counts only its slice from r0 out, across the ±π seam too', () => {
    const half = Math.PI / 24;
    const z = zone(0, 0, { r: 6, sector: { r0: 2, a: Math.PI - 0.01, half } });
    const at = (a: number, d: number): [number, number] => [Math.sin(a) * d, Math.cos(a) * d];
    expect(inZone(z, ...at(Math.PI - 0.01, 4), 0)).toBe(true);
    // Just inside the slice on the far side of the seam (angles there read near −π).
    expect(inZone(z, ...at(-Math.PI + 0.02, 4), 0)).toBe(true);
    // Past the slice's edge, inside r0, past r.
    expect(inZone(z, ...at(Math.PI - 0.01 + half * 1.2, 4), 0)).toBe(false);
    expect(inZone(z, ...at(Math.PI - 0.01, 1.9), 0)).toBe(false);
    expect(inZone(z, ...at(Math.PI - 0.01, 6.1), 0)).toBe(false);
    // The pad widens the slice by pad / d at distance d.
    expect(inZone(z, ...at(Math.PI - 0.01 + half + 0.4 / 4 - 0.01, 4), 0.4)).toBe(true);
  });

  it('a line strip is `width` wide and ends `half` m each way (its radius does not count)', () => {
    const line = { dx: 1, dz: 0, half: 5, width: 2 };
    const z = zone(0, 0, { r: 0.1, line });
    expect(lineOffset(z, 4.9, 0.5)).toBeCloseTo(0.5);
    expect(lineOffset(z, 5.1, 0)).toBe(Infinity);
    expect(lineOffset(z, -5.1, 0)).toBe(Infinity);
    expect(inZone(z, 4.9, line.width / 2 - 0.01, 0)).toBe(true);
    expect(inZone(z, 4.9, line.width / 2 + 0.01, 0)).toBe(false);
    expect(inZone(z, 0, line.width / 2 + 0.2, 0.3)).toBe(true);
  });

  it('the minute hand turns from `a` with a turn rate rising from w0 to w1, and stops at `dur`', () => {
    const w = { a: 1, w0: 0.5, w1: 2.5, dur: 2 } as Sweep;
    expect(sweepAngle(w, -1)).toBe(1);
    expect(sweepAngle(w, 2)).toBeCloseTo(1 + ((0.5 + 2.5) / 2) * 2);
    expect(sweepAngle(w, 5)).toBe(sweepAngle(w, 2));
    // Slow at the start, fast at the end: the first half turns less than the second.
    expect(sweepAngle(w, 1) - sweepAngle(w, 0)).toBeLessThan(sweepAngle(w, 2) - sweepAngle(w, 1));
  });
});

describe('threatHit', () => {
  it('misses a dead, rolling or just-hit hero; else it hurts and starts the hit grace', () => {
    const s = open();
    const p = s.player;
    p.invuln = 0.1;
    expect(threatHit(s, null, 10, 0, 1, 0)).toBe(false);
    p.invuln = 0;
    p.hurtT = PLAYER.hitGrace - 0.01;
    expect(threatHit(s, null, 10, 0, 1, 0)).toBe(false);
    expect(p.hp).toBe(s.stats.maxHp);
    p.hurtT = PLAYER.hitGrace;
    expect(threatHit(s, null, 10, 0, 1, 0)).toBe(true);
    expect(p.hp).toBeLessThan(s.stats.maxHp);
    expect(p.hurtT).toBe(0);
    p.state = 'dead';
    p.hurtT = 99;
    const hp = p.hp;
    expect(threatHit(s, null, 10, 0, 1, 0)).toBe(false);
    expect(p.hp).toBe(hp);
  });

  it('`floor` is the least share of max life a hit starts from', () => {
    const lost = (raw: number, floor: number): number => {
      const s = open();
      threatHit(s, null, raw, floor, 1, 0);
      return s.stats.maxHp - s.player.hp;
    };
    const f = 0.2;
    const maxHp = open().stats.maxHp;
    expect(lost(1, f)).toBeCloseTo(lost(f * maxHp, 0));
    expect(lost(1, f)).toBeGreaterThan(lost(1, 0));
    // A raw hit above the floor is not lowered to it.
    expect(lost(f * maxHp + 5, f)).toBeGreaterThan(lost(1, f));
  });
});

describe('marked zones', () => {
  it('fill for `t` s, go off once on the step the time runs out, and are gone', () => {
    const s = open();
    const t = 0.5 + DT / 2;
    s.threats.zones.push(zone(s.player.x, s.player.z, { t, max: t }));
    const n = Math.ceil(t / DT);
    expect(hits(tick(s, n - 1, true))).toBe(0);
    expect(s.threats.zones).toHaveLength(1);
    const evs = tick(s, 1, true);
    expect(hits(evs)).toBe(1);
    expect(evs.find((e) => e.type === 'zoneHit')).toMatchObject({ kind: 'slam', hit: true });
    expect(s.threats.zones).toHaveLength(0);
    expect(hits(tick(s, 30, true))).toBe(0);
  });

  it('hit a hero standing on the edge (radius + pad) and miss one just past it', () => {
    for (const [off, hit] of [[-0.01, 1], [0.01, 0]] as const) {
      const s = open();
      const z = zone(s.player.x + 1.5 + PAD + off, s.player.z, { r: 1.5 });
      s.threats.zones.push(z);
      expect(hits(tick(s, Math.ceil(z.t / DT) + 1, true))).toBe(hit);
    }
  });

  it('a zone fizzles when its source left its special; a free one goes off anyway', () => {
    for (const free of [false, true]) {
      const s = open();
      const e = busy(s, s.player.x, s.player.z + 6);
      s.threats.zones.push(zone(s.player.x, s.player.z, { free, src: e.id }));
      e.state = 'chase';
      const evs = tick(s, 40, true);
      expect(hits(evs)).toBe(free ? 1 : 0);
      // A fizzled zone shows nothing either.
      expect(evs.some((v) => v.type === 'zoneHit')).toBe(free);
      expect(s.threats.zones).toHaveLength(0);
    }
    // Its source still busy: a bound zone lands too.
    const s = open();
    const e = busy(s, s.player.x, s.player.z + 6);
    s.threats.zones.push(zone(s.player.x, s.player.z, { free: false, src: e.id }));
    expect(hits(tick(s, 40, true))).toBe(1);
  });

  it('a zone with no damage and no floor only marks its ground; what it leaves burns on', () => {
    const s = open();
    const leave = { r: 2, t: 3, damage: 4, kind: 'acid' as const };
    s.threats.zones.push(zone(s.player.x, s.player.z, { damage: 0, floor: 0, leave }));
    const evs = tick(s, 31);
    expect(evs.find((e) => e.type === 'zoneHit')).toMatchObject({ hit: false });
    expect(s.threats.hazards).toHaveLength(1);
    expect(s.threats.hazards[0]).toMatchObject({ r: leave.r, damage: leave.damage, kind: leave.kind, max: leave.t });
    // The acid it left hurts on the next tick.
    expect(hits(evs)).toBe(1);
  });

  it('a shove drives the hero away from its source, not from the circle centre', () => {
    const s = open();
    const p = s.player;
    const e = busy(s, p.x - 2, p.z);
    s.threats.zones.push(zone(p.x, p.z + 1, { free: false, src: e.id, push: 2 }));
    expect(hits(tick(s, 31, true))).toBe(1);
    expect(p.kx).toBeCloseTo(2 * PLAYER.pushDamp);
    expect(p.kz).toBeCloseTo(0);
  });

  it('roots hold a standing hero, not one mid-roll or still immune, and the hit lands either way', () => {
    for (const how of ['stand', 'roll', 'immune'] as const) {
      const s = open();
      const p = s.player;
      if (how === 'roll') p.state = 'dodge';
      if (how === 'immune') p.rootI = 1;
      s.threats.zones.push(zone(p.x, p.z, { kind: 'root', root: THREAT.roots.hold }));
      expect(hits(tick(s, 31, true))).toBe(1);
      expect(p.root).toBe(how === 'stand' ? THREAT.roots.hold : 0);
      if (how === 'stand') expect(p.rootI).toBe(THREAT.roots.immune);
    }
  });

  it('a line zone stays active `act` s and hits whoever walks in once; empty, it ends after `act`', () => {
    const s = open();
    const p = s.player;
    const act = 0.5;
    // The strip lies along x, 3 m north of the hero.
    s.threats.zones.push(zone(p.x, p.z + 3, { t: DT / 2, max: DT / 2, r: 0.5, line: { dx: 1, dz: 0, half: 6, width: 1 }, act, kind: 'prism' }));
    const on = tick(s, 1, true);
    expect(on.filter((e) => e.type === 'zoneHit')).toHaveLength(1);
    expect(hits(on)).toBe(0);
    expect(s.threats.zones[0]!.on).toBe(true);
    expect(hits(tick(s, 10, true))).toBe(0);
    p.z = 3;
    expect(hits(tick(s, 1, true))).toBe(1);
    expect(s.threats.zones).toHaveLength(0);
    // Nobody steps in: gone once `act` is over, and its burst showed only once.
    const r = open();
    r.threats.zones.push(zone(r.player.x, r.player.z + 3, { t: DT / 2, max: DT / 2, line: { dx: 1, dz: 0, half: 6, width: 1 }, act, kind: 'prism' }));
    const evs = tick(r, Math.ceil(act / DT) - 1, true);
    expect(r.threats.zones).toHaveLength(1);
    tick(r, 2, true);
    expect(r.threats.zones).toHaveLength(0);
    expect(evs.filter((e) => e.type === 'zoneHit')).toHaveLength(1);
  });

  it('a victory clears every threat at once', () => {
    const s = open();
    const T = s.threats;
    T.zones.push(zone(0, 0));
    addHazard(s, { x: 0, z: 0, r: 1, t: 2, damage: 1, kind: 'fire' });
    T.waves.push({ x: 0, z: 0, r: 0, max: 5, speed: 5, damage: 1, floor: 0, width: 0.3, hit: false });
    T.shots.push({ x: 0, z: 0, px: 0, pz: 0, vx: 1, vz: 0, r: 0.2, damage: 1, life: 1, boss: false });
    clearThreats(s);
    expect([T.zones, T.shots, T.hazards, T.waves, T.spots, T.sweeps].every((l) => l.length === 0)).toBe(true);
  });
});

describe('shots', () => {
  const shot = (s: Sim, over: Partial<EnemyShot>): EnemyShot => {
    const q = { x: s.player.x, z: s.player.z + 6, px: 0, pz: 0, vx: 0, vz: 0, r: 0.3, damage: 8, life: 2, boss: false, ...over };
    s.threats.shots.push(q);
    return q;
  };

  it('fly `v` per second and are gone once their life is over', () => {
    const s = open();
    const q = shot(s, { vx: 3, life: 0.1 + DT / 2 });
    const x0 = q.x;
    tick(s, 6);
    expect(q.x - x0).toBeCloseTo(3 * 6 * DT);
    expect(q.px).toBeCloseTo(q.x - 3 * DT);
    expect(s.threats.shots).toHaveLength(1);
    tick(s);
    expect(s.threats.shots).toHaveLength(0);
  });

  it('a shot that reaches the hero hits once and is spent, also inside the hit grace', () => {
    const s = open();
    shot(s, { z: s.player.z + 0.3 + PLAYER.radius - 0.01 });
    expect(hits(tick(s, 1, true))).toBe(1);
    expect(s.threats.shots).toHaveLength(0);
    // Hit grace: spent, no damage.
    const g = open();
    g.player.hurtT = 0;
    shot(g, { z: g.player.z + 0.2 });
    expect(hits(tick(g))).toBe(0);
    expect(g.threats.shots).toHaveLength(0);
    // Just out of touch: it flies on.
    const o = open();
    shot(o, { z: o.player.z + 0.3 + PLAYER.radius + 0.01 });
    expect(hits(tick(o, 1, true))).toBe(0);
    expect(o.threats.shots).toHaveLength(1);
  });

  it('a rolling hero (i-frames) lets the shot pass through', () => {
    const s = open();
    s.player.invuln = 1;
    const q = shot(s, { z: s.player.z + 0.2, vz: -6 });
    expect(hits(tick(s, 10, true))).toBe(0);
    expect(s.threats.shots).toContain(q);
    expect(q.z).toBeLessThan(s.player.z);
  });

  it('a wall or a prop stops a shot', () => {
    const s = open();
    const c = s.colliders.find((k) => k.kind === 'circle' && Math.hypot(k.x - s.player.x, k.z - s.player.z) > 3)!;
    expect(c).toBeDefined();
    const q = shot(s, { x: c.x, z: c.z });
    expect(colliderDistance(c, q.x, q.z)).toBeLessThan(q.r);
    tick(s);
    expect(s.threats.shots).toHaveLength(0);
  });
});

describe('burning and acid ground', () => {
  it('hurts every `THREAT.hazard.tick` s while the hero stands in it, and goes out after `t` s', () => {
    const s = open();
    const t = 1.2 + DT / 2;
    addHazard(s, { x: s.player.x, z: s.player.z, r: 1, t, damage: 3, kind: 'fire' });
    const evs = tick(s, Math.ceil(t / DT) - 1, true);
    // Ticks at the start, then every `tick` s.
    expect(hits(evs)).toBe(Math.floor((t - DT) / THREAT.hazard.tick) + 1);
    expect(s.threats.hazards).toHaveLength(1);
    tick(s, 1, true);
    expect(s.threats.hazards).toHaveLength(0);
  });

  it('a tick blocked by the hit grace comes on the first step after it', () => {
    const s = open();
    addHazard(s, { x: s.player.x, z: s.player.z, r: 1, t: 5, damage: 3, kind: 'acid' });
    s.player.hurtT = 0;
    expect(hits(tick(s, 10))).toBe(0);
    expect(hits(tick(s, 1, true))).toBe(1);
  });

  it('touches by the pad (half the body) and no further', () => {
    for (const [off, n] of [[-0.01, 1], [0.01, 0]] as const) {
      const s = open();
      addHazard(s, { x: s.player.x + 1 + PAD + off, z: s.player.z, r: 1, t: 1, damage: 3, kind: 'fire' });
      expect(hits(tick(s, 1, true))).toBe(n);
    }
  });

  it('keeps at most 60 patches, dropping the oldest', () => {
    const s = open();
    for (let i = 0; i < 61; i++) addHazard(s, { x: 50 + i, z: 50, r: 0.5, t: 9, damage: 1, kind: 'fire' });
    expect(s.threats.hazards).toHaveLength(60);
    expect(s.threats.hazards[0]!.x).toBe(51);
  });
});

describe('rings', () => {
  const ring = (s: Sim, d: number, over: Partial<Wave> = {}): Wave => {
    const w = { x: s.player.x - d, z: s.player.z, r: 0, max: 8, speed: 10, damage: 6, floor: 0, width: 0.4, hit: false, ...over };
    s.threats.waves.push(w);
    return w;
  };

  it('hit when the ring band reaches the hero, once, and end at `max`', () => {
    const s = open();
    const d = 3;
    const w = ring(s, d);
    const first = Math.floor((d - w.width - PLAYER.radius) / (w.speed * DT)) + 1;
    expect(hits(tick(s, first - 1, true))).toBe(0);
    expect(hits(tick(s, 1, true))).toBe(1);
    expect(w.hit).toBe(true);
    expect(hits(tick(s, 10, true))).toBe(0);
    tick(s, Math.ceil(w.max / (w.speed * DT)));
    expect(s.threats.waves).toHaveLength(0);
  });

  it('rolling through costs nothing and keeps the ring armed for a later touch', () => {
    const s = open();
    const d = 3;
    const w = ring(s, d);
    const first = Math.floor((d - w.width - PLAYER.radius) / (w.speed * DT)) + 1;
    tick(s, first - 1, true);
    s.player.invuln = 1;
    expect(hits(tick(s, 1, true))).toBe(0);
    expect(w.hit).toBe(false);
    s.player.invuln = 0;
    expect(hits(tick(s, 1, true))).toBe(1);
  });

  it('a ring that has not started yet (r ≤ 0) does not hit the hero at its centre', () => {
    const s = open();
    const w = ring(s, 0, { r: -0.5, speed: 6 });
    const n = Math.floor(0.5 / (w.speed * DT)) - 1;
    expect(hits(tick(s, n, true))).toBe(0);
    expect(w.r).toBeLessThanOrEqual(0);
    expect(hits(tick(s, 2, true))).toBe(1);
  });
});

describe('the minute hand (sweep)', () => {
  const hand = (s: Sim, src: number, over: Partial<Sweep> = {}): Sweep => {
    const p = s.player;
    // Centred 3 m south of the hero, pointing at them: the line lies on the hero from the start.
    const w = { x: p.x, z: p.z - 3, r: 6, r0: 1, a: 0, t: 0, wind: 0.5, dur: 1, w0: 0.5, w1: 0.5, damage: 9, floor: 0, width: 0.3, hit: false, src, ...over };
    s.threats.sweeps.push(w);
    return w;
  };

  it('only shows during its wind-up, then hits a hero it lies on once', () => {
    const s = open();
    const e = busy(s, s.player.x, s.player.z - 3);
    const w = hand(s, e.id);
    expect(hits(tick(s, Math.floor(w.wind / DT) - 1, true))).toBe(0);
    expect(hits(tick(s, 3, true))).toBe(1);
    expect(hits(tick(s, 10, true))).toBe(0);
  });

  it('misses a hero inside its hub (r0) and stops with its source', () => {
    const s = open();
    const e = busy(s, s.player.x, s.player.z - 3);
    hand(s, e.id, { r0: 3.5 });
    expect(hits(tick(s, 60, true))).toBe(0);
    const r = open();
    const c = busy(r, r.player.x, r.player.z - 3);
    hand(r, c.id);
    tick(r, 5);
    c.state = 'chase';
    tick(r);
    expect(r.threats.sweeps).toHaveLength(0);
  });

  it('is gone at the end of its sweep', () => {
    const s = open();
    const e = busy(s, s.player.x, s.player.z + 9);
    const w = hand(s, e.id, { a: Math.PI });
    tick(s, Math.ceil((w.wind + w.dur) / DT) - 1);
    expect(s.threats.sweeps).toHaveLength(1);
    tick(s, 2);
    expect(s.threats.sweeps).toHaveLength(0);
  });
});

describe('searchlights', () => {
  it('go out with their source; a fired spot rests `spotCool` s before it can lock again', () => {
    const W = BOSS.wachdrohne;
    const s = open();
    const p = s.player;
    const e = busy(s, p.x, p.z + 8);
    e.state = 'chase';
    s.threats.spots.push({ x: p.x, z: p.z, px: p.x, pz: p.z, r: W.spotRadius, src: e.id, slot: 0, inT: 0, flash: 0, cool: 0 });
    const lock = tick(s, Math.ceil(W.lock / DT) + 1);
    expect(lock.filter((v) => v.type === 'spotLock')).toHaveLength(1);
    tick(s, Math.ceil(W.flash / DT) + 1);
    expect(s.threats.shots).toHaveLength(W.shots);
    // Cooling down: the hero stands in the light, nothing locks.
    expect(tick(s, Math.floor(W.spotCool / DT) - 2).some((v) => v.type === 'spotLock')).toBe(false);
    expect(tick(s, Math.ceil(W.lock / DT) + 4).some((v) => v.type === 'spotLock')).toBe(true);
    e.state = 'dead';
    tick(s);
    expect(s.threats.spots).toHaveLength(0);
  });
});

describe('pushPlayer', () => {
  it('starts a shove at `meters` × `pushDamp` m/s along the given direction', () => {
    const s = open();
    pushPlayer(s, 0.6, -0.8, 2);
    expect(s.player.kx).toBeCloseTo(0.6 * 2 * PLAYER.pushDamp);
    expect(s.player.kz).toBeCloseTo(-0.8 * 2 * PLAYER.pushDamp);
  });
});
