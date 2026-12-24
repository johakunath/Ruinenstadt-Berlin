import { describe, expect, it } from 'vitest';
import { GroundMarks, MARK_LIFE, markOf } from './ground-marks';

describe('ground marks', () => {
  it('slams and shock rings crack the ground, fire leaves soot, small hits nothing', () => {
    expect(markOf({ type: 'shock', x: 1, z: 2, radius: 3, kind: 'earth' })?.kind).toBe('crack');
    expect(markOf({ type: 'shock', x: 1, z: 2, radius: 3, kind: 'small' })).toBeNull();
    expect(markOf({ type: 'impact', x: 0, z: 0, radius: 2, kind: 'molotov' })?.kind).toBe('soot');
    expect(markOf({ type: 'dodge' })).toBeNull();
  });

  it('draws nothing once every mark has faded, and reuses its slots', () => {
    const g = new GroundMarks();
    g.update(0.1);
    expect(g.mesh.visible).toBe(false);
    for (let i = 0; i < 50; i++) g.onEvent({ type: 'shock', x: i, z: 0, radius: 2, kind: 'earth' });
    g.update(0.1);
    expect(g.mesh.visible).toBe(true);
    expect(g.mesh.count).toBeLessThanOrEqual(20);
    g.update(MARK_LIFE);
    expect(g.mesh.visible).toBe(false);
  });
});
