// Terrace retaining walls with parapets and stone steps.

import { Matrix4 } from 'three';
import { type MapDef, onStair, type Pt } from '../../data/map';
import type { ChunkBuilder } from '../map-world';

// ---------------------------------------------------------------- terraces

/** Retaining walls with a low parapet along the outline (open at the stairs), stone steps. */
export function buildTerraces(m: MapDef, chunkOf: (x: number, z: number) => ChunkBuilder): void {
  for (const t of m.terraces) {
    if (t.bridge) continue;
    const n = t.poly.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = t.poly[i] as Pt;
      const [bx, bz] = t.poly[(i + 1) % n] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      const yaw = Math.atan2(dx, dz);
      // Wall pieces of 1 m; leave out what a stair crosses.
      let run0 = -1;
      const flush = (t0: number, t1: number): void => {
        if (t1 - t0 < 0.05) return;
        const mid = (t0 + t1) / 2;
        const x = ax + dx * mid;
        const z = az + dz * mid;
        const b = chunkOf(x, z);
        const mm = new Matrix4().makeRotationY(yaw).setPosition(x, (t.h - 0.4) / 2, z);
        b.box(b.mm.stucco, mm, 0.6, t.h + 0.4, t1 - t0, [0.5, 0.5, 0.47]);
        b.box(b.mm.stucco, new Matrix4().makeRotationY(yaw).setPosition(x, t.h + 0.3, z), 0.7, 0.6, t1 - t0, [0.62, 0.6, 0.56]);
        b.shadowBox(mm, 0.6, t.h + 0.4, t1 - t0);
      };
      for (let k = 0; k <= Math.ceil(len); k++) {
        const tt = Math.min(len, k);
        const open = onStair(t, ax + dx * tt, az + dz * tt, 0.4) !== null;
        if (!open && run0 < 0) run0 = tt;
        if ((open || k === Math.ceil(len)) && run0 >= 0) {
          flush(run0, open ? Math.max(run0, tt - 0.5) : tt);
          run0 = -1;
        }
      }
    }
    for (const st of t.stairs) {
      const b = chunkOf(st.x, st.z);
      const base = t.base ?? 0;
      const steps = Math.max(3, Math.round((t.h - base) / 0.3));
      const ux = Math.sin(st.rot);
      const uz = Math.cos(st.rot);
      for (let k = 0; k < steps; k++) {
        const f = (k + 0.5) / steps;
        const top = base + ((t.h - base) * (k + 1)) / steps;
        const cx = st.x + ux * (f - 0.5) * st.len;
        const cz = st.z + uz * (f - 0.5) * st.len;
        b.box(b.mm.stucco, new Matrix4().makeRotationY(st.rot).setPosition(cx, top / 2, cz), st.width, top, st.len / steps + 0.02, [0.6, 0.58, 0.54]);
      }
      // Side cheeks.
      for (const side of [-1, 1]) {
        const cx = st.x + uz * side * (st.width / 2 + 0.2);
        const cz = st.z - ux * side * (st.width / 2 + 0.2);
        b.box(b.mm.stucco, new Matrix4().makeRotationY(st.rot).setPosition(cx, t.h / 2, cz), 0.4, t.h + 0.2, st.len, [0.5, 0.5, 0.47]);
      }
    }
  }
}
