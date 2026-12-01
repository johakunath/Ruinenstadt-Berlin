// Ku'damm step 4 sights invented from the board: the Revuepalast and the Gläsernes Varieté.
import { CircleGeometry, CylinderGeometry, Matrix4, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { C, type Ctx, type RGB, cached } from '../charlottenburg-world';
import { frameOf, frustum, sub } from '../landmarks';
import { R, arcPlate, atlas, bulbArc, bulbs, plate, remap } from './kudamm-atlas';
import { BERRY, SILVER, VIOLET, WHITE_IRON, WISTERIA, arch, archRib, bills, bx, creeper, cy, fr, halfDisc, rope, rubble, rustRun, scraps, win } from './kudamm-helpers';

// ---------------------------------------------------------------- Revuepalast (invented, from the board)

/**
 * Revuepalast (invented, board `docs/style/charlottenburg.png`): a worn grey-violet theatre front, three bays.
 * Cues: the half-round marquee canopy* with white and pink bulb rows* on two silver columns*, the lit glass doors*,
 * steps and velvet ropes*, the flapper poster* on the left bay, a torn berry curtain hanging from the right windows*,
 * the curved REVUE sign ringed with bulbs (5 m), the silver fan crown with glass rays above it (reveal), the stage
 * house behind. Worn: boarded ground-floor windows, broken panes, a fallen cornice piece, rubble and shards, wisteria.
 */
export function revuepalast(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), STONE: RGB = [0.74, 0.96, 2.3], DARK: RGB = [0.52, 0.66, 1.6], FZ = 1.4, H = 13;
  // Body: the front block (local z −2.2 … FZ), the taller stage house behind, a cornice with a broken run.
  bx(c, M.stucco, F, 0, 0, (FZ - 2.2) / 2, 16, H, FZ + 2.2, STONE);
  bx(c, M.stucco, F, 0, 0, -3.3, 13, 16.5, 2.4, DARK);
  c.b.geo(M.slate, frustum(13.4, 2.8, 2.2, 13.4, 0.3), F(0, 16.5, -3.3), C.slate);
  bx(c, M.stucco, F, -3, H - 0.6, FZ + 0.1, 10, 0.6, 0.5, DARK);
  bx(c, M.stucco, F, 6.3, H - 0.6, FZ + 0.1, 3.4, 0.6, 0.5, DARK);
  bx(c, M.stucco, F, 0, H, FZ - 0.2, 16, 0.9, 0.4, STONE);
  // Pilasters between the bays and at the corners; a plinth band.
  for (const x of [-7.7, -3.9, 3.9, 7.7]) bx(c, M.stucco, F, x, 0, FZ + 0.15, 0.7, H - 0.6, 0.3, DARK);
  bx(c, M.stucco, F, 0, 0, FZ + 0.12, 16, 0.6, 0.26, DARK);
  bx(c, M.stucco, F, 0, 4.9, FZ + 0.12, 16, 0.35, 0.3, DARK);
  // Rusticated ground floor: dark joints every 0.6 m on the side bays; a row of bulbs along the band over the doors.
  for (let y = 0.9; y < 4.8; y += 0.62) for (const s of [-1, 1]) bx(c, M.stucco, F, s * 5.8, y, FZ + 0.02, 3.4, 0.06, 0.04, [0.32, 0.4, 0.9]);
  bulbs(c, F(0, 5.95, FZ + 0.36), 7.6, R.bulbP, 0.16);
  // Side bays: ground floor boarded or broken, arched upper windows (some lit, some dark holes).
  for (const s of [-1, 1]) {
    const x = s * 5.8;
    if (s > 0) win(c, F(x, 2.4, FZ, 0), 2.0, 2.6, 0, 1);
    for (const [y, st] of [[7.2, s > 0 ? 2 : 0], [10.6, 0]] as const) arch(c, F(x, y, FZ), 1.5, 2.4, 0.45, st, { mat: M.stucco, color: DARK });
  }
  // The flapper poster on the left bay, in a silver frame, over the boarded window.
  bx(c, M.enamel, F, -5.8, 0.85, FZ + 0.06, 2.6, 4.3, 0.08, SILVER);
  plate(c, R.flapper, F(-5.8, 3.0, FZ + 0.12), 2.3, 4.0);
  // Torn curtain hanging out of the right upper windows.
  plate(c, R.curtain, F(5.3, 5.6, FZ + 0.28, 0, 0.1, 0.06), 1.7, 5.2);
  plate(c, R.curtain, F(6.6, 8.6, FZ + 0.2, 0, 0.05, -0.08), 1.1, 3.2);
  // Central bay: the lit foyer behind glass doors, steps, ropes.
  bx(c, M.dark, F, 0, 0.45, FZ + 0.02, 6.2, 2.9, 0.04);
  plate(c, R.foyer, F(0, 1.9, FZ + 0.06), 5.8, 2.85);
  for (const x of [-3.0, 3.0]) bx(c, M.enamel, F, x, 0.45, FZ + 0.12, 0.25, 2.9, 0.25, SILVER);
  for (let i = 0; i < 3; i++) bx(c, M.stucco, F, 0, 0, FZ + (1.5 - i * 0.5) / 2, 7.8 - i * 0.6, 0.15 * (i + 1), 1.5 - i * 0.5, [0.86, 0.84, 0.88]);
  rope(c, F, -6.8, -4.4, 4.2);
  rope(c, F, 4.4, 6.8, 4.2);
  rope(c, F, -4.4, -3.2, 4.2);
  // The half-round marquee canopy at 3.7 m: silver rim, white and pink bulb rows, a soffit of bulbs.
  const mq = F(0, 3.55, FZ), RQ = 3.9;
  c.b.geo(M.enamel, halfDisc(RQ, 0.55), sub(mq, 0, 0, 0), [0.72, 0.7, 0.78]);
  c.b.geo(M.enamel, halfDisc(RQ + 0.12, 0.1), sub(mq, 0, 0.3, 0), SILVER);
  c.b.geo(M.enamel, halfDisc(RQ + 0.12, 0.1), sub(mq, 0, -0.3, 0), SILVER);
  bulbArc(c, mq, RQ, -Math.PI / 2, Math.PI / 2, R.bulbW, 0.18);
  bulbArc(c, sub(mq, 0, -0.17, 0), RQ, -Math.PI / 2, Math.PI / 2, R.bulbP, 0.16);
  bulbArc(c, sub(mq, 0, 0.17, 0), RQ, -Math.PI / 2 + 0.25, Math.PI / 2 - 0.25, R.bulbW, 0.14);
  for (const rr of [1.6, 2.8]) for (let i = 0; i < Math.round(rr * 2.2); i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / Math.round(rr * 2.2)) * Math.PI;
    plate(c, R.bulbW, sub(mq, Math.sin(a) * rr, -0.29, Math.cos(a) * rr, a, Math.PI / 2), 0.4, 0.2);
  }
  // Two silver columns under the canopy edge (inside the footprint), with bulb collars.
  for (const s of [-1, 1]) {
    const x = s * 3.3, z = FZ + 2.0;
    cy(c, M.enamel, F(x, 1.65, z), 0.13, 0.16, 3.3, 8, SILVER);
    cy(c, M.enamel, F(x, 0.1, z), 0.3, 0.34, 0.2, 8, SILVER);
    for (const y of [1.2, 2.4]) bulbArc(c, F(x, y, z), 0.17, 0, Math.PI * 2, R.bulbW, 0.12);
  }
  // The curved REVUE sign on the canopy, ringed with bulbs.
  arcPlate(c, R.revue, sub(mq, 0, 1.15, -1.6), 2.8, 1.7, 1.75);
  c.b.geo(M.enamel, cached('kd-rv-signback', () => new CylinderGeometry(2.72, 2.72, 1.95, 12, 1, false, -0.86, 1.72)), sub(mq, 0, 1.15, -1.6), [0.4, 0.32, 0.4]);
  // The silver fan crown: stepped rays of silver with glass between them, bulbs round its edge; two panes broken.
  const fm = F(0, 5.95, FZ + 0.35), rays = 13;
  for (let i = 0; i < rays; i++) {
    const a0 = -Math.PI / 2 + (i / rays) * Math.PI, a1 = -Math.PI / 2 + ((i + 1) / rays) * Math.PI, am = (a0 + a1) / 2, len = i % 2 ? 3.7 : 4.5;
    if (i !== 3 && i !== 10) c.b.geo(atlas(c), cached(`kd-fan${len}`, () => remap(new CircleGeometry(len, 2, 0, Math.PI / rays), R.fan)), sub(fm, 0, 0, -0.02, 0, 0, Math.PI / 2 - a1));
    else c.b.geo(M.dark, cached(`kd-fanhole${len}`, () => new CircleGeometry(len * 0.8, 2, 0, Math.PI / rays)), sub(fm, 0, 0, -0.04, 0, 0, Math.PI / 2 - a1));
    c.b.box(M.enamel, sub(fm, (Math.sin(a0) * len) / 2, (Math.cos(a0) * len) / 2, 0.04, 0, 0, -a0), 0.16, len, 0.14, SILVER);
    plate(c, R.bulbW, sub(fm, Math.sin(am) * (len - 0.15), Math.cos(am) * (len - 0.15), 0.1, 0, 0, -am), ((len * Math.PI) / rays) * 0.9, 0.16);
  }
  c.b.box(M.enamel, sub(fm, 4.5 / 2, 0, 0.04, 0, 0, -Math.PI / 2), 0.16, 4.5, 0.14, SILVER);
  c.b.geo(M.enamel, cached('kd-fanhub', () => new CircleGeometry(1.1, 10, 0, Math.PI)), sub(fm, 0, 0, 0.12), SILVER);
  bx(c, M.stucco, F, 0, 4.3, FZ + 0.15, 7.8, 1.7, 0.4, DARK);
  // Wear: a fallen cornice block and stone lumps on the right, shards before the doors, wisteria on the left corner.
  bx(c, M.stucco, F, 6.2, 0, 3.4, 2.6, 0.5, 0.7, DARK, 0.35);
  rubble(c, F, 4.6, 7.6, 3.0, 1.2, 9, STONE, 8);
  rubble(c, F, -7.5, -6.2, 3.3, 0.8, 4, STONE, 3);
  // 2026-11-19: bills pasted over the boarded right window, torn scraps on the pilasters (the REVUE sign stays clean).
  bills(c, F(0, 0, FZ + 0.08), [['revue', 5.25, 2.35, 1.2], ['boxen', 5.95, 2.3, 1.15, 0.04], ['kino', 6.6, 2.4, 1.1, -0.03]]);
  scraps(c, F(0, 0, FZ + 0.3), [['variete', 3.9, 1.5, 0.45, 0.6, [0.1, 0.4, 0.9, 1]], ['revue', 7.7, 2.1, 0.45, 0.4, [0, 0, 1, 0.4]], ['kabarett', -3.9, 1.8, 0.4, 0.55, [0, 0.45, 0.9, 1]]]);
  creeper(c, F, -8, -6.6, 5, 13, FZ + 0.3, 18, WISTERIA);
  creeper(c, F, 6.8, 8, 8, 13, FZ + 0.3, 10);
  c.b.shadowBox(F(0, H / 2, -0.4), 16, H, 3.6);
  c.b.shadowBox(F(0, 8.2, -3.3), 13, 16.5, 2.4);
}

// ---------------------------------------------------------------- Gläsernes Varieté (invented, from the board)

/**
 * Gläsernes Varieté (invented, board): a cabaret conservatory of white iron and glass, shattered, and a small round kiosk.
 * Cues: arched iron bays* with glass panes (many broken)*, the lit violet hall with a berry stage and a chandelier seen
 * through the holes*, bar stools and little tables*, the VARIETÉ sign over the door (4.8 m), the tall fan window of
 * the middle bay, the glass barrel vault with missing panes (seen from above), the octagonal kiosk* with pink bulbs
 * and a lavender dome. Worn: shards and a fallen rib on the ground, ivy and wisteria on the iron.
 */
export function variete(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), rng = c.rng, X0 = -6.8, X1 = 3.4, Z0 = -3.6, Z1 = 2.2, EAVE = 4.6, CX = (X0 + X1) / 2, LEN = X1 - X0, RV = (Z1 - Z0) / 2, CZ = (Z0 + Z1) / 2;
  // Stone plinth, parquet floor, the back wall with the lit hall painting and the stage.
  bx(c, M.stucco, F, CX, 0, CZ, LEN + 0.3, 0.45, Z1 - Z0 + 0.3, [0.82, 0.8, 0.84]);
  bx(c, M.darkWood, F, CX, 0.45, CZ, LEN - 0.2, 0.04, Z1 - Z0 - 0.2, [0.6, 0.42, 0.36]);
  for (let x = X0 + 1.3; x < X1 - 1; x += 2.6) plate(c, R.hall, F(x, 2.6, Z0 + 0.12), 2.6, 4.2);
  bx(c, M.stucco, F, CX, 0.45, Z0 + 0.4, LEN - 0.4, 4.2, 0.2, [0.4, 0.3, 0.46]);
  bx(c, M.darkWood, F, CX + 1, 0.45, Z0 + 1.2, 4.6, 0.55, 1.6, [0.5, 0.32, 0.3]);
  for (const x of [CX - 1.2, CX + 3.2]) plate(c, R.curtain, F(x, 2.75, Z0 + 0.6), 1.5, 4.0);
  // Tables and bar stools on the floor (seen through the broken glass and the open vault).
  for (let i = 0; i < 6; i++) {
    const x = X0 + 1.2 + i * 1.6 + rng.range(-0.3, 0.3), z = rng.range(-1, 1.2);
    cy(c, M.darkWood, F(x, 1.2, z), 0.36, 0.36, 0.05, 10, [0.55, 0.3, 0.32]);
    cy(c, M.iron, F(x, 0.83, z), 0.04, 0.04, 0.75, 5, C.iron);
    c.b.geo(M.lampGlass, cached('kd-lamp', () => new SphereGeometry(0.1, 6, 4)), F(x, 1.33, z));
    for (const [dx, dz] of [[0.55, 0.2], [-0.5, -0.3]] as const) {
      cy(c, M.linen, F(x + dx, 1.25, z + dz), 0.2, 0.2, 0.1, 8, BERRY);
      cy(c, M.iron, F(x + dx, 0.85, z + dz), 0.03, 0.03, 0.75, 4, C.iron);
    }
  }
  // Chandelier hanging from the vault.
  const ch = F(CX - 0.4, 3.7, CZ);
  c.b.geo(M.enamel, cached('kd-chring', () => new TorusGeometry(0.55, 0.04, 4, 14).rotateX(Math.PI / 2)), ch, SILVER);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; c.b.geo(M.lampGlass, cached('kd-lamp', () => new SphereGeometry(0.1, 6, 4)), sub(ch, Math.sin(a) * 0.55, 0.08, Math.cos(a) * 0.55)); }
  cy(c, M.glass, sub(ch, 0, -0.35, 0), 0.05, 0.4, 0.7, 8);
  bx(c, M.enamel, F, CX - 0.4, 3.7, CZ, 0.03, EAVE + RV - 3.7, 0.03, C.iron);
  // Iron frame of the long front: columns, arched bays, glass in some, holes in many.
  const bays = 5, bw = LEN / bays;
  for (let i = 0; i <= bays; i++) {
    const x = X0 + i * bw;
    for (const z of [Z1, Z0]) bx(c, M.enamel, F, x, 0.45, z, 0.22, EAVE - 0.45, 0.22, WHITE_IRON);
  }
  for (const z of [Z1, Z0]) { bx(c, M.enamel, F, CX, EAVE - 0.25, z, LEN + 0.2, 0.3, 0.26, WHITE_IRON); bx(c, M.enamel, F, CX, 0.45, z, LEN, 0.6, 0.12, WHITE_IRON); }
  for (const x of [X0, X1]) bx(c, M.enamel, F, x, EAVE - 0.25, CZ, 0.26, 0.3, Z1 - Z0, WHITE_IRON);
  const gapX = CX; // the middle bay is the entrance under the fan window
  for (let i = 0; i < bays; i++) {
    const x = X0 + (i + 0.5) * bw, mid = Math.abs(x - gapX) < 0.1, top = EAVE - 0.4, ar = (bw - 0.3) / 2, sprY = top - ar;
    if (!mid) {
      archRib(c, M.enamel, F(x, sprY, Z1 + 0.02), ar, 0.08, 0.08, WHITE_IRON, 7);
      bx(c, M.enamel, F, x, 1.05, Z1 + 0.02, 0.06, sprY - 1.05, 0.06, WHITE_IRON);
      bx(c, M.enamel, F, x, 2.6, Z1 + 0.02, bw - 0.3, 0.06, 0.06, WHITE_IRON);
      // Glass in two of the four lights per bay, dark holes elsewhere (the hall painting shows through).
      for (const [dx, y0, y1] of [[-0.25, 1.05, 2.6], [0.25, 1.05, 2.6], [-0.25, 2.6, sprY], [0.25, 2.6, sprY]] as const) {
        if (rng.next() < 0.45) plate(c, R.pane, F(x + dx * (bw - 0.3), (y0 + y1) / 2, Z1 + 0.01), (bw - 0.4) / 2, y1 - y0 - 0.06);
      }
      if (rng.next() < 0.5) c.b.geo(atlas(c), cached(`kd-archglass${ar.toFixed(2)}`, () => remap(new CircleGeometry(ar, 8, 0, Math.PI), R.pane)), F(x, sprY, Z1 + 0.01));
      // Berry curtain caught in the frame of two bays.
      if (i % 2 === 0) plate(c, R.curtain, F(x + 0.5, 2.3, Z1 - 0.3, 0, 0, 0.05), 0.9, 3.4);
    }
  }
  // Front: the entrance bay with double doors, the VARIETÉ sign and the tall fan window above it.
  const em = F(gapX, 0, Z1 + 0.05);
  plate(c, R.hall, sub(em, 0, 2.3, -0.02), bw - 0.4, 3.6);
  for (const s of [-1, 1]) bx(c, M.enamel, fr(em), s * 0.6, 0.45, 0, 0.08, 3.2, 0.08, WHITE_IRON);
  plate(c, R.variete, sub(em, 0, EAVE + 0.15, 0.15), 3.0, 0.62);
  const fanR = (bw + 0.4) / 2;
  archRib(c, M.enamel, sub(em, 0, EAVE + 0.5, 0), fanR, 0.18, 0.18, WHITE_IRON, 10);
  bx(c, M.enamel, fr(em), 0, EAVE + 0.45, 0, bw + 0.6, 0.12, 0.16, WHITE_IRON);
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI / 2 + ((k + 0.5) / 7) * Math.PI;
    c.b.box(M.enamel, sub(em, (Math.sin(a) * fanR) / 2, EAVE + 0.5 + (Math.cos(a) * fanR) / 2, 0, 0, 0, -a), 0.05, fanR, 0.05, WHITE_IRON);
    if (k !== 2 && k !== 5) c.b.geo(atlas(c), cached(`kd-vfan${fanR.toFixed(2)}`, () => remap(new CircleGeometry(fanR, 2, 0, Math.PI / 7), R.vault)), sub(em, 0, EAVE + 0.5, -0.03, 0, 0, Math.PI / 2 - a - Math.PI / 14));
  }
  // Glass barrel vault: iron ribs every bay, purlins, glass lights with a broken patch over the hall.
  const vm = F(CX, EAVE, CZ);
  for (let i = 0; i <= bays * 2; i++) archRib(c, M.enamel, sub(vm, -LEN / 2 + (i * LEN) / (bays * 2), 0, 0, Math.PI / 2), RV, 0.1, 0.1, WHITE_IRON, 8);
  for (let k = 1; k < 8; k++) { const a = -Math.PI / 2 + (k / 8) * Math.PI; bx(c, M.enamel, fr(vm), 0, Math.cos(a) * RV - 0.04, Math.sin(a) * RV, LEN, 0.08, 0.08, WHITE_IRON); }
  const vg = cached('kd-vaultlight', () => remap(new PlaneGeometry(1, 1), R.vault));
  for (let i = 0; i < bays * 2; i++) for (let k = 0; k < 8; k++) {
    const broken = (i >= 3 && i <= 6 && k >= 3 && k <= 6) || rng.next() < 0.18;
    if (broken) continue;
    const a = -Math.PI / 2 + ((k + 0.5) / 8) * Math.PI, x = -LEN / 2 + ((i + 0.5) * LEN) / (bays * 2);
    c.b.geo(atlas(c), vg, sub(vm, x, Math.cos(a) * RV, Math.sin(a) * RV, 0, a - Math.PI / 2).multiply(new Matrix4().makeScale(LEN / (bays * 2) - 0.06, (RV * Math.PI) / 8 - 0.06, 1)));
  }
  // End walls under the vault: glass half discs with radial muntins.
  for (const s of [-1, 1]) {
    const em2 = F(s < 0 ? X0 : X1, EAVE, CZ, (s * Math.PI) / 2);
    c.b.geo(atlas(c), cached(`kd-vend${RV.toFixed(2)}`, () => remap(new CircleGeometry(RV, 8, 0, Math.PI), R.vault)), sub(em2, 0, 0, 0.02));
    for (const x of [-RV / 2, 0, RV / 2]) c.b.box(M.enamel, sub(em2, x, -EAVE / 2 + 0.2, 0.03), 0.08, EAVE - 0.4, 0.08, WHITE_IRON);
    for (let k = 0; k < 4; k++) plate(c, k % 2 ? R.pane : R.paneDark, sub(em2, -RV * 0.75 + k * RV * 0.5, 2.6 - EAVE, 0.02), RV * 0.48, 3.4);
  }
  // The kiosk: octagonal glass drum, lit pink frieze, lavender dome with a finial.
  const kx = 5.0, kz = 0.6, KR = 1.55, kf = F(kx, 0, kz);
  cy(c, M.stucco, sub(kf, 0, 0.2, 0), KR + 0.15, KR + 0.2, 0.4, 8, [0.8, 0.78, 0.82]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, a2 = a + Math.PI / 8, side = 2 * KR * Math.sin(Math.PI / 8);
    c.b.box(M.enamel, sub(kf, Math.sin(a) * KR, 1.75, Math.cos(a) * KR), 0.1, 2.7, 0.1, WHITE_IRON);
    plate(c, i % 3 === 1 ? R.paneDark : R.hall, sub(kf, Math.sin(a2) * KR * 0.92, 1.8, Math.cos(a2) * KR * 0.92, a2), side - 0.12, 2.4);
  }
  cy(c, M.enamel, sub(kf, 0, 3.2, 0), KR + 0.2, KR + 0.2, 0.25, 8, WHITE_IRON);
  bulbArc(c, sub(kf, 0, 3.0, 0), KR * 0.98, 0, Math.PI * 2, R.frieze, 0.24);
  c.b.geo(M.enamel, cached('kd-kdome', () => new SphereGeometry(KR + 0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2)), sub(kf, 0, 3.32, 0).multiply(new Matrix4().makeScale(1, 0.75, 1)), VIOLET);
  cy(c, M.enamel, sub(kf, 0, 4.55, 0), 0.04, 0.16, 0.5, 6, SILVER);
  c.b.geo(M.enamel, cached('kd-knob2', () => new SphereGeometry(0.14, 6, 4)), sub(kf, 0, 4.85, 0), SILVER);
  // Wear: shards and a fallen vault rib in front, ivy and wisteria up the iron.
  rubble(c, F, X0 + 0.5, X1, Z1 + 0.9, 0.7, 4, [0.85, 0.82, 0.86], 26);
  c.b.box(M.enamel, F(1.4, 0.12, 3.2, 0.3, 0, 0.12), 3.2, 0.1, 0.1, WHITE_IRON);
  // 2026-11-19: a few lights patched with paper, rust running down the white iron columns.
  for (const [x, y, w, h] of [[X0 + 0.5 * bw - 0.25 * (bw - 0.3), 1.85, (bw - 0.4) / 2, 1.5], [X0 + 4.5 * bw + 0.25 * (bw - 0.3), 1.85, (bw - 0.4) / 2, 1.5], [X0 + 1.5 * bw + 0.25 * (bw - 0.3), 3.2, (bw - 0.4) / 2, 1.0]] as const) {
    c.b.box(M.linen, F(x, y, Z1 + 0.025, 0, 0, 0.03), w * 0.96, h * 0.92, 0.01, [0.92, 0.88, 0.76]);
  }
  for (let i = 0; i <= bays; i++) if (i % 2 === 0 || i === 3) rustRun(c, F(X0 + i * bw, 0, Z1 + 0.11), 0.02 * (i - 2.5), EAVE - 0.5 - (i % 3) * 0.7, 1.2 + (i % 2) * 1.3);
  creeper(c, F, X0, X0 + 2.2, 1.5, EAVE + 0.5, Z1 + 0.18, 7);
  creeper(c, F, X1 - 1.6, X1 + 0.1, 1, EAVE, Z1 + 0.18, 6);
  creeper(c, F, kx - 1.2, kx + 0.2, 0.8, 3, kz + KR + 0.1, 3);
  c.b.shadowBox(F(CX, 3.6, CZ), LEN, 7.2, Z1 - Z0);
  c.b.shadowBox(F(kx, 2.2, kz), 3.2, 4.4, 3.2);
}
