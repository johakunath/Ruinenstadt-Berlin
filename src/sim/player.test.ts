// Direct tests of the hero's state machine (`player.ts`) for the rules `sim.test.ts` (movement, chain, dodge
// basics) and `ai.test.ts` (Auto-Angriff with sleeping, far and waking enemies) do not assert yet.
import { describe, expect, it } from 'vitest';
import { PLAYER, weaponAttack } from '../data/combat';
import { BOSS } from '../data/enemies';
import { spawnEnemy } from './enemies';
import { dodgeCooldown } from './loadout';
import { autoAttackTarget } from './player';
import { pushPlayer } from './threats';
import { createSim, stepSim } from './sim';
import { DT, NO_INPUT, type Sim, type SimEvent, type SimInput } from './types';

const input = (over: Partial<SimInput> = {}): SimInput => ({ ...NO_INPUT, ...over });

/** Steps the sim (no hitstop) and collects all events. */
function run(sim: Sim, steps: number, inp: SimInput = NO_INPUT): SimEvent[] {
  const log: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    sim.hitstop = 0;
    stepSim(sim, inp);
    log.push(...sim.events);
    sim.events.length = 0;
  }
  return log;
}

/** Hero in the open courtyard at (3, 0) facing +Z, no enemies, no spawner. */
function arena(): Sim {
  const sim = createSim({ empty: true });
  const p = sim.player;
  p.x = p.px = 3;
  p.z = p.pz = 0;
  p.facing = p.pfacing = 0;
  return sim;
}

const secs = (s: number): number => Math.round(s / DT);
const speed = (sim: Sim): number => Math.hypot(sim.player.vx, sim.player.vz);
const swings = (log: SimEvent[]): string[] => log.flatMap((e) => (e.type === 'swing' ? [e.attack] : []));
/** Full running speed of this hero. */
const full = (sim: Sim): number => PLAYER.speed * sim.stats.moveSpeed;

describe('walking', () => {
  it('a diagonal stick runs at full speed, not √2 of it; half a stick runs at half', () => {
    const d = arena();
    run(d, 6, input({ moveX: 1, moveZ: 1 }));
    expect(speed(d)).toBeCloseTo(full(d), 5);
    const h = arena();
    run(h, 6, input({ moveX: 0.5 }));
    expect(speed(h)).toBeCloseTo(full(h) * 0.5, 5);
  });

  it('turns at most `turnRate` per second while running', () => {
    const sim = arena();
    run(sim, 1, input({ moveX: -1 }));
    expect(sim.player.facing).toBeCloseTo(-PLAYER.turnRate * DT, 5);
  });

  it('walks slower right after a hit (no stun), and at full speed once `hitStun` is over', () => {
    const sim = arena();
    sim.player.hurtT = 0;
    run(sim, 6, input({ moveX: 1 }));
    // player.ts: the flinch slow is 0.45 of the running speed.
    expect(speed(sim)).toBeCloseTo(full(sim) * 0.45, 5);
    run(sim, secs(PLAYER.hitStun), input({ moveX: 1 }));
    expect(speed(sim)).toBeCloseTo(full(sim), 5);
  });

  it('cannot walk while held (roots, grab); the hold runs out on its own', () => {
    const sim = arena();
    sim.player.root = 0.5;
    run(sim, secs(0.3), input({ moveX: 1 }));
    expect(sim.player.x).toBeCloseTo(3, 5);
    expect(sim.player.root).toBeCloseTo(0.5 - secs(0.3) * DT, 5);
    run(sim, secs(0.3), input({ moveX: 1 }));
    expect(sim.player.root).toBe(0);
    expect(sim.player.x).toBeGreaterThan(3.1);
  });

  it('walks at `stillSlow` of its speed in the Weltzeituhr\'s Stillstand', () => {
    const sim = arena();
    sim.player.slowT = 1;
    run(sim, 6, input({ moveX: 1 }));
    expect(speed(sim)).toBeCloseTo(full(sim) * BOSS.weltzeituhr.stillSlow, 5);
  });

  it('a shove carries the hero about its meters, then dies away', () => {
    const sim = arena();
    pushPlayer(sim, 1, 0, 2);
    run(sim, secs(2));
    expect(sim.player.x - 3).toBeGreaterThan(2 * 0.95);
    expect(sim.player.x - 3).toBeLessThan(2 * 1.1);
    expect(sim.player.kx).toBe(0);
  });

  it('no step of a shove moves the hero more than `maxStep`', () => {
    const sim = arena();
    pushPlayer(sim, 0, 1, 100);
    let z = sim.player.z;
    for (let i = 0; i < 5; i++) {
      run(sim, 1);
      expect(sim.player.z - z).toBeLessThanOrEqual(PLAYER.maxStep + 1e-9);
      z = sim.player.z;
    }
  });
});

describe('dodge', () => {
  it('without a stick rolls along the facing', () => {
    const sim = arena();
    sim.player.facing = Math.PI / 2;
    run(sim, 1, input({ dodge: true }));
    expect(sim.player.dodgeX).toBeCloseTo(1, 5);
    expect(sim.player.dodgeZ).toBeCloseTo(0, 5);
  });

  it('cannot roll again until the dodge cooldown is over', () => {
    const sim = arena();
    run(sim, 1, input({ dodge: true }));
    run(sim, secs(PLAYER.dodge.duration) + 1);
    expect(sim.player.state).toBe('move');
    expect(sim.player.dodgeCd).toBeGreaterThan(dodgeCooldown(sim) - 2 * DT);
    expect(sim.player.dodgeCd).toBeLessThanOrEqual(dodgeCooldown(sim));
    run(sim, 1, input({ dodge: true }));
    expect(sim.player.state).toBe('move');
    expect(sim.consumed.dodge).toBe(false);
    run(sim, secs(dodgeCooldown(sim)));
    run(sim, 1, input({ dodge: true }));
    expect(sim.player.state).toBe('dodge');
  });

  it('breaks a hold and keeps a longer invulnerability it already had', () => {
    const sim = arena();
    const p = sim.player;
    p.root = 1;
    p.rootBy = 7;
    p.invuln = 1;
    run(sim, 1, input({ dodge: true, moveX: 1 }));
    expect(p.state).toBe('dodge');
    expect(p.root).toBe(0);
    expect(p.rootBy).toBe(0);
    expect(p.invuln).toBeCloseTo(1 - DT, 5);
  });

  it('wins over an attack pressed on the same step', () => {
    const sim = arena();
    const log = run(sim, 1, input({ dodge: true, attack: true }));
    expect(sim.player.state).toBe('dodge');
    expect(swings(log)).toEqual([]);
  });

  it('an attack early in the roll waits for `strikeFrom`; then the dash strike starts the dodge cooldown', () => {
    const sim = arena();
    run(sim, 1, input({ dodge: true }));
    const early = Math.floor((PLAYER.dodge.duration * PLAYER.dodge.strikeFrom) / DT) - 2;
    expect(swings(run(sim, early, input({ attack: true })))).toEqual([]);
    expect(sim.player.state).toBe('dodge');
    const log = run(sim, 3, input({ attack: true }));
    expect(swings(log)).toEqual(['dash']);
    expect(sim.player.dodgeCd).toBeGreaterThan(dodgeCooldown(sim) - 3 * DT);
  });

  it('after `strikeGrace` an attack is a plain first swing again', () => {
    const sim = arena();
    run(sim, 1, input({ dodge: true }));
    run(sim, secs(PLAYER.dodge.duration + PLAYER.dodge.strikeGrace) + 2);
    expect(swings(run(sim, 1, input({ attack: true })))).toEqual(['light1']);
  });
});

describe('attacking', () => {
  it('swings toward the aim first, else the stick, else where the hero faces', () => {
    const at = (over: Partial<SimInput>): number => {
      const sim = arena();
      run(sim, 1, input({ attack: true, ...over }));
      return sim.player.facing;
    };
    expect(at({ aimX: 1, moveX: -1 })).toBeCloseTo(Math.PI / 2, 5);
    expect(at({ moveX: -1 })).toBeCloseTo(-Math.PI / 2, 5);
    expect(at({})).toBeCloseTo(0, 5);
  });

  it('a swing carries the hero its lunge forward during wind-up and active frames, not while held', () => {
    const sim = arena();
    run(sim, 1, input({ attack: true }));
    const a = sim.player.attack!;
    run(sim, secs(a.windup + a.active + a.recovery));
    expect(sim.player.z).toBeCloseTo(a.lunge, 1);
    expect(sim.player.x).toBeCloseTo(3, 5);
    const held = arena();
    held.player.root = 9;
    run(held, 1, input({ attack: true }));
    run(held, secs(0.5));
    expect(held.player.z).toBeCloseTo(0, 5);
  });

  it('starts no swing while a spin power runs', () => {
    const sim = arena();
    sim.abilities.spin = 1;
    expect(swings(run(sim, 1, input({ attack: true })))).toEqual([]);
    expect(sim.player.state).toBe('move');
  });
});

describe('a dead hero', () => {
  it('slides to a stop (×0.8 a step), drops any hold and ignores input', () => {
    const sim = arena();
    const p = sim.player;
    p.state = 'dead';
    p.vx = 3;
    p.root = 1;
    p.rootBy = 4;
    run(sim, 1, input({ moveX: -1, attack: true, dodge: true }));
    expect(p.vx).toBeCloseTo(3 * 0.8, 5);
    expect(p.root).toBe(0);
    expect(p.rootBy).toBe(0);
    expect(p.state).toBe('dead');
    expect(p.x).toBeCloseTo(3 + 3 * 0.8 * DT, 5);
  });
});

describe('Auto-Angriff target', () => {
  it('reaches exactly the first swing\'s reach plus `autoMargin`, measured to the body\'s edge', () => {
    for (const [off, hit] of [[-0.01, true], [0.01, false]] as const) {
      const sim = arena();
      const range = weaponAttack(sim.stats.kind, 'light1').reach + PLAYER.autoMargin;
      const e = spawnEnemy(sim, 3, 0, 'brute');
      e.z = range + e.def.radius + off;
      expect(autoAttackTarget(sim)).toBe(hit ? e : null);
    }
  });

  it('picks the nearest edge, so a big body a little farther off can win', () => {
    const sim = arena();
    const small = spawnEnemy(sim, 3, 1.2, 'runner');
    const big = spawnEnemy(sim, 3, -1.35, 'brute');
    expect(big.def.radius - small.def.radius).toBeGreaterThan(0.15);
    expect(autoAttackTarget(sim)).toBe(big);
  });

  it('skips dead bodies and reflections, and picks nothing while the hero rolls, casts or is dead', () => {
    const sim = arena();
    const e = spawnEnemy(sim, 3, 1.2, 'walker');
    expect(autoAttackTarget(sim)).toBe(e);
    e.mirrorOf = 99;
    expect(autoAttackTarget(sim)).toBeNull();
    e.mirrorOf = undefined;
    e.state = 'dead';
    expect(autoAttackTarget(sim)).toBeNull();
    e.state = 'chase';
    for (const state of ['dodge', 'cast', 'dead'] as const) {
      sim.player.state = state;
      expect(autoAttackTarget(sim)).toBeNull();
    }
  });
});
