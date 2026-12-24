import { describe, expect, it } from 'vitest';
import type { EnemyShot } from '../sim/threats';
import { EnemyShots, SHOT, SHOT_SPARK, shotLook } from './enemy-shots';

const shot = (boss = false): EnemyShot => ({ x: 0, z: 0, px: 0, pz: 0, vx: 3, vz: 1, r: 0.3, damage: 1, life: 1, boss, src: 1 });

describe('enemy shots', () => {
  it('look like what fired them; a shot whose shooter is gone falls back', () => {
    expect(shotLook('drone', false)).toBe(SHOT.laser);
    expect(shotLook('weltzeituhr', true)).toBe(SHOT.gear);
    expect(shotLook('diva', true)).toBe(SHOT.glass);
    expect(shotLook('spitter', false)).toBe(SHOT.acid);
    expect(shotLook(undefined, true)).toBe(SHOT.ember);
    expect(shotLook(undefined, false)).toBe(SHOT.acid);
    expect(SHOT_SPARK).toHaveLength(Object.keys(SHOT).length);
  });

  it('share one mesh, keep their look when the shooter dies, and stop at the limit', () => {
    const v = new EnemyShots(), q = shot();
    v.begin(0);
    expect(v.add(q, 0, 1, 0, 0, () => 'drone')).toBe(SHOT.laser);
    expect(v.add(q, 0, 1, 0, 0, () => undefined)).toBe(SHOT.laser);
    v.end();
    expect(v.mesh.count).toBe(2);
    v.begin(1);
    for (let i = 0; i < 400; i++) v.add(shot(), i, 1, 0, 1, () => 'spitter');
    v.end();
    expect(v.mesh.count).toBe(192);
    v.begin(2);
    v.end();
    expect(v.mesh.visible).toBe(false);
  });
});
