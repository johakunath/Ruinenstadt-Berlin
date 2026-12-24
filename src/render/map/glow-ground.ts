// Glows on sloped ground (K18). A lamp's glow was one flat card, so a hill cut it off in a hard arc (Müggelberge).
// On a slope it is now made of the ground mesh's own triangles, so it lies on the hill exactly; flat ground keeps the card.
import { BufferAttribute, BufferGeometry } from 'three';
import { GROUND_STEP } from '../ground';

export interface Ground { minX: number; minZ: number; at: (x: number, z: number) => number }
/** Less relief than this under a glow (m) and the flat card does. */
const FLAT = 0.02;
/** A light that far above or below the ground stands on something else: a deck, a roof, a floor. */
const OFF = 0.35;
/** A cell steeper than this (m within one step) is a wall: no glow. */
const CLIFF = 1.4;

/** A glow of `w` × `d` m round (cx, cz), turned by `yaw`, `up` m above the ground; heights relative to `base`. Null: use a flat card. */
export function drapeGlow(g: Ground, cx: number, cz: number, yaw: number, w: number, d: number, base: number, up: number): BufferGeometry | null {
  if (Math.abs(g.at(cx, cz) - base) > OFF) return null;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const hx = (Math.abs(c) * w + Math.abs(s) * d) / 2, hz = (Math.abs(s) * w + Math.abs(c) * d) / 2;
  const i0 = Math.floor((cx - hx - g.minX) / GROUND_STEP), i1 = Math.ceil((cx + hx - g.minX) / GROUND_STEP);
  const j0 = Math.floor((cz - hz - g.minZ) / GROUND_STEP), j1 = Math.ceil((cz + hz - g.minZ) / GROUND_STEP);
  const n = i1 - i0 + 1, pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  let relief = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = g.minX + i * GROUND_STEP, z = g.minZ + j * GROUND_STEP, y = g.at(x, z) - base, dx = x - cx, dz = z - cz;
    relief = Math.max(relief, Math.abs(y));
    pos.push(x, y + up, z);
    nor.push(0, 1, 0);
    uv.push((dx * c - dz * s) / w + 0.5, 0.5 - (dx * s + dz * c) / d);
  }
  if (relief < FLAT) return null;
  const out = (k: number, q: readonly number[]): boolean => q.every((v) => uv[v * 2 + k]! <= 0) || q.every((v) => uv[v * 2 + k]! >= 1);
  for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, q = [a, a + 1, a + n, a + n + 1] as const, ys = q.map((v) => pos[v * 3 + 1]!);
    if (out(0, q) || out(1, q) || Math.max(...ys) - Math.min(...ys) > CLIFF) continue;
    // The same diagonal as the ground mesh.
    idx.push(q[0], q[2], q[1], q[1], q[2], q[3]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  return geo;
}
