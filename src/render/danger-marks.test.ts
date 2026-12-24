import { Box3, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import type { ZoneKind } from '../sim/threats';
import { DangerMarks, MAX_MARKS, SHAPE, STYLE, styleOf } from './danger-marks';

const corners = (d: DangerMarks, i: number): Vector3[] => {
  const m = new Matrix4();
  d.mesh.getMatrixAt(i, m);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new Vector3(x!, 0, z!).applyMatrix4(m));
};

describe('danger marks', () => {
  it('all marks share one mesh, and an empty frame draws nothing', () => {
    const d = new DangerMarks();
    d.begin(0);
    d.circle(0, 0, 0, 2, 0.5, STYLE.blow, 0xff0000);
    d.pool(4, 0, 0, 1, 1, true);
    d.end();
    expect([d.mesh.count, d.mesh.visible]).toEqual([2, true]);
    d.begin(1);
    d.end();
    expect([d.mesh.count, d.mesh.visible]).toEqual([0, false]);
    for (let i = 0; i < 400; i++) d.circle(i, 0, 0, 1, 0.5, STYLE.fire, 0xff0000);
    expect(d.count).toBe(MAX_MARKS);
  });

  it('the quad covers the whole area that hits', () => {
    const d = new DangerMarks();
    d.begin(0);
    d.circle(3, 0, -2, 2.6, 0.5, STYLE.blow, 0xff0000);
    d.rush(1, 0, 1, Math.PI / 2, 0.8, 10, 0.5, 0xff0000);
    d.sector(0, 0, 0, 0, 3, 9, 0.5, 0xff0000);
    const [c, r, s] = [0, 1, 2].map((i) => corners(d, i));
    const span = (v: Vector3[], k: 'x' | 'z'): number[] => [Math.min(...v.map((p) => p[k])), Math.max(...v.map((p) => p[k]))];
    expect(span(c!, 'x')[0]).toBeLessThan(0.4);
    expect(span(c!, 'z')[1]).toBeGreaterThan(0.6);
    // A rush towards +x from (1, 1) reaches x = 11 and does not start far behind the body.
    expect(span(r!, 'x')[1]).toBeGreaterThan(11);
    expect(span(r!, 'x')[0]).toBeGreaterThan(0.5);
    expect(span(s!, 'z')[0]).toBeLessThan(3);
    expect(span(s!, 'z')[1]).toBeGreaterThan(9);
    expect(span(s!, 'x')[1]).toBeGreaterThan(9 * Math.sin(Math.PI / 24));
  });

  it('the quad of a blow covers its arc for every enemy, whichever way it faces', () => {
    for (const e of Object.values(ENEMIES)) for (const yaw of [0, 1, 2.5, -2]) {
      const d = new DangerMarks();
      d.begin(0);
      d.arc(5, 0, 5, yaw, e.reach, e.halfAngle, 0.5, false, 0xff0000);
      const inv = new Matrix4();
      d.mesh.getMatrixAt(0, inv);
      inv.invert();
      for (const a of [-1, -0.5, 0, 0.5, 1]) {
        const p = new Vector3(5 + Math.sin(yaw + a * e.halfAngle) * e.reach, 0, 5 + Math.cos(yaw + a * e.halfAngle) * e.reach).applyMatrix4(inv);
        expect(Math.max(Math.abs(p.x), Math.abs(p.z)), `${e.kind} ${a}`).toBeLessThan(1);
      }
    }
  });

  it('every kind of zone has a drawing, and the shapes differ', () => {
    const kinds: ZoneKind[] = ['slam', 'flame', 'bomb', 'tail', 'acid', 'shove', 'land', 'root', 'slab', 'hour', 'shard', 'faust', 'prism', 'applause', 'tea', 'carpet'];
    for (const k of kinds) expect(Object.values(STYLE)).toContain(styleOf(k));
    expect(new Set(Object.values(SHAPE)).size).toBe(9);
  });

  it('shine through giants with the same marks, and only while one lives (K17)', () => {
    const d = new DangerMarks();
    const step = (): void => { d.begin(0); d.circle(0, 0, 0, 2, 0.5, 0, 0xffffff); d.end(); };
    d.behind([]);
    step();
    expect(d.mesh.visible).toBe(true);
    expect(d.through.visible).toBe(false);
    d.behind([{ box: new Box3(new Vector3(-2, 0, -2), new Vector3(2, 5, 2)) }]);
    step();
    expect(d.through.visible).toBe(true);
    expect(d.through.count).toBe(d.mesh.count);
    expect(d.through.instanceMatrix).toBe(d.mesh.instanceMatrix);
    d.begin(1);
    d.end();
    expect(d.through.visible).toBe(false);
  });
});
