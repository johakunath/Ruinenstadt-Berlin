import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import type { Pt } from '../data/map';
import { cutRooms, type RoomKind } from './cut-rooms';

const Y = 4.3;
const rect = (w: number, d: number, rot = 0): Pt[] => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, z]): Pt => [x! * Math.cos(rot) + z! * Math.sin(rot), -x! * Math.sin(rot) + z! * Math.cos(rot)]);
const octagon: Pt[] = Array.from({ length: 8 }, (_, i): Pt => [Math.cos((i / 8) * 2 * Math.PI) * 4, Math.sin((i / 8) * 2 * Math.PI) * 4]);

/** Every triangle's winding must agree with its stored normal, else the room is seen from behind (black). */
function flipped(g: BufferGeometry): number {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index!;
  let bad = 0;
  for (let i = 0; i < ix.count; i += 3) {
    const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)];
    const u = [p.getX(b) - p.getX(a), p.getY(b) - p.getY(a), p.getZ(b) - p.getZ(a)], v = [p.getX(c) - p.getX(a), p.getY(c) - p.getY(a), p.getZ(c) - p.getZ(a)];
    const k = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    if (k[0]! * n.getX(a) + k[1]! * n.getY(a) + k[2]! * n.getZ(a) < -1e-6) bad++;
  }
  return bad;
}

describe('rooms of a cut building', () => {
  it('stays below the cut and inside the footprint, faces outward, for every kind and winding', () => {
    for (const kind of ['home', 'hall', 'plain', 'vault'] as RoomKind[]) for (const rot of [0, 0.7, 2.4]) for (const turn of [false, true]) {
      const poly = rect(14, 9, rot), sheets = cutRooms(turn ? [...poly].reverse() : poly, Y, 7, 'rooms', kind)!;
      expect(sheets).not.toBeNull();
      for (const g of sheets.values()) {
        const p = g.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          expect(p.getY(i)).toBeLessThan(Y + 0.08);
          const x = p.getX(i) * Math.cos(rot) - p.getZ(i) * Math.sin(rot), z = p.getX(i) * Math.sin(rot) + p.getZ(i) * Math.cos(rot);
          expect(Math.abs(x)).toBeLessThan(7.01);
          expect(Math.abs(z)).toBeLessThan(4.51);
        }
        expect(flipped(g)).toBe(0);
      }
    }
  });

  it('gives a round choir a wall and a floor, and falls back to the dark lid on request', () => {
    for (const poly of [octagon, [...octagon].reverse()]) for (const g of cutRooms(poly, Y, 1)!.values()) expect(flipped(g)).toBe(0);
    expect(cutRooms(rect(14, 9), Y, 1, 'black')).toBeNull();
    expect(cutRooms([[0, 0], [1, 0]], Y, 1)).toBeNull();
  });
});
