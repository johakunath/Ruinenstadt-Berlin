// City West step 4 sights: the Ufa-Palast and the Capitol cinemas with their shop fronts.
import { CircleGeometry, Matrix4, RingGeometry, Vector3 } from 'three';
import { OPEN_PARTS } from '../../data/map';
import { ENDS, SLOPES, cached, frustum, pane, sub } from '../landmarks';
import { type RGB, wallFace, wornFace, wornSpot } from '../charlottenburg-world';
import { ROW, T, cell } from './citywest-atlas';
import { type K, archWin, beam, bills, blob, bx, post, rubble, scraps, sign } from './citywest-helpers';

// ---------------------------------------------------------------- cinemas and shops

/** A marquee canopy at height y on the wall plane z = `fz` (local), centred at x, `d` deep: iron box, a bulb row. */
function canopy(k: K, x: number, fz: number, w: number, d: number, y: number): void {
  const b = k.b, M = k.M;
  bx(k, M.iron, x, y - 0.17, fz + d / 2, w, 0.35, d, T.ironDark);
  bx(k, M.enamel, x, y + 0.18, fz + d / 2, w + 0.1, 0.08, d + 0.1, T.pearl);
  const n = Math.round(w / 0.45);
  b.solid.excludeOccluder(() => {
    for (let i = 0; i < n; i++) if (k.rng.next() > 0.12) bx(k, M.lampGlass, x - w / 2 + (i + 0.5) * (w / n), y - 0.3, fz + d + 0.02, 0.09, 0.09, 0.09);
  });
  // Hanger rods to the wall.
  for (const s of [-1, 1]) beam(k, M.iron, new Vector3(x + s * (w / 2 - 0.4), y + 2.0, fz), new Vector3(x + s * (w / 2 - 0.4), y + 0.2, fz + d - 0.2), 0.04, 0.04, T.ironDark);
}

/** A shop front on frame `m` (bottom centre, z out): shop window atlas, a door, the fascia from the atlas. */
function shopFront(k: K, m: Matrix4, w: number, fascia: number, awning = true): void {
  const b = k.b, M = k.M;
  b.box(M.darkWood, sub(m, 0, 1.65, 0.04), w, 3.3, 0.08, [0.35, 0.28, 0.24]);
  const broken = k.rng.next() < 0.35;
  b.box(broken ? M.dark : M.shop, sub(m, -0.55, 1.55, 0.1), w - 1.8, 2.2, 0.04);
  if (broken) for (let i = 0; i < 3; i++) b.box(M.darkWood, sub(m, -0.55, 0.9 + i * 0.6, 0.14, 0, 0, k.rng.range(-0.2, 0.2)), w - 1.6, 0.18, 0.04, T.wood);
  b.box(M.door, sub(m, w / 2 - 0.65, 1.15, 0.1), 0.9, 2.3, 0.04);
  sign(k, sub(m, 0, 3.0, 0.1), w - 0.3, 0.5, cell(ROW.shops, fascia % 4, 6));
  if (awning) b.box(M.awning, sub(m, 0, 2.6, 0.7, 0, 0.55), w - 0.4, 0.04, 1.4);
}

/**
 * Ufa-Palast am Zoo (since 1919 in the Ausstellungshallen am Zoo). Photos (1920s): the exhibition hall's
 * neo-Romanesque gable front in rough brown sandstone, a huge round arch in it filled by a round film portrait,
 * the Ufa rhombus and „PALAST AM ZOO“ under the gable, a deep canopy over the doors*, billboards on the canopy*,
 * a lower wing with round-arched windows and a square tower with a pyramid roof beside it. Built worn: dead bulbs,
 * a torn billboard, soot over the arch, rubble, velvet ropes down.
 */
export function ufapalast(k: K): void {
  const { b, M, l } = k, H = 9.5, FZ = l.hz - 0.6, D = FZ + l.hz, cz = (FZ - l.hz) / 2, W = 2 * l.hx - 1.6, ST: RGB = [0.86, 0.76, 0.64], LT: RGB = [0.98, 0.9, 0.78], DK: RGB = [0.62, 0.55, 0.48];
  bx(k, M.stucco, -0.8, 0, cz, W, H, D, ST);
  bx(k, M.stucco, -0.8, 0, cz, W + 0.1, 0.8, D + 0.1, DK);
  // The gable: stone triangle on the front, slate slopes, a stepped arcade in it, the Ufa rhombus on top.
  const g = k.F(-0.8, H, cz);
  b.geo(M.stucco, frustum(W, D, 4.6, 0.3, D, SLOPES), g, ST);
  b.geo(M.slate, frustum(W + 0.3, D + 0.2, 4.7, 0.3, D + 0.2, ENDS), g, T.slate);
  for (let i = 0; i < 5; i++) post(k, M.stucco, -2.4 + i * 0.8, H + 0.3, FZ + 0.08, 0.08, 1.6 - Math.abs(i - 2) * 0.4, LT, 5);
  sign(k, k.F(-0.8, H + 2.6, FZ + 0.05), 1.6, 0.8, cell(ROW.emblems, 0, 4));
  b.shadowBox(k.F(-0.8, H / 2, cz), W, H, D);
  // The big round arch: rim of voussoirs, the dark recess and the round film portrait in it.
  const ay = 5.6, ar = 2.8;
  bx(k, M.dark, -0.8, ay, FZ + 0.02, 2 * ar, 0.9, 0.04);
  b.geo(M.dark, cached('cw-ufa-arch', () => new CircleGeometry(ar, 16, 0, Math.PI)), k.F(-0.8, ay + 0.9, FZ + 0.03));
  b.geo(M.stucco, cached('cw-ufa-rim', () => new RingGeometry(ar, ar + 0.45, 16, 1, 0, Math.PI)), k.F(-0.8, ay + 0.9, FZ + 0.06), LT);
  for (const s of [-1, 1]) bx(k, M.stucco, -0.8 + s * (ar + 0.22), ay - 0.2, FZ + 0.06, 0.45, 1.1, 0.12, LT);
  sign(k, k.F(-0.8, ay + 1.2, FZ + 0.12), 4.2, 2.1, cell(ROW.emblems, 1, 4));
  // Lettering band, canopy with bulbs, billboards on it.
  bx(k, M.iron, -0.8, 4.4, FZ + 0.2, W - 0.6, 1.0, 0.12, T.ironDark);
  sign(k, k.F(-0.8, 4.9, FZ + 0.27), W - 0.8, 0.9, cell(ROW.ufa));
  canopy(k, -0.8, FZ, W - 0.2, 0.6, 3.5);
  for (const [i, x] of [[0, -3.0], [2, 1.4]] as const) {
    bx(k, M.iron, x, 3.8, FZ + 0.62, 2.8, 0.55, 0.06, T.ironDark);
    sign(k, k.F(x, 4.08, FZ + 0.66), 2.7, 0.5, cell(ROW.posters, i, 4));
  }
  // Doors and poster cases.
  for (const x of [-2.6, -0.8, 1.0]) {
    b.box(M.door, k.F(x, 1.3, FZ + 0.03), 1.4, 2.6, 0.04);
    b.box(M.stucco, k.F(x, 2.75, FZ + 0.05), 1.6, 0.3, 0.1, LT);
  }
  bx(k, M.darkWood, -l.hx + 0.6, 0.6, FZ + 0.33, 0.9, 1.4, 0.1, [0.4, 0.3, 0.25]);
  sign(k, k.F(-l.hx + 0.6, 1.3, FZ + 0.39), 0.8, 1.2, cell(ROW.posters, 1, 4));
  // The square tower beside the front (east): arcaded top, pyramid roof.
  const tx = l.hx - 0.8, tz = -0.6, TW = 1.6, TH = 12.5;
  bx(k, M.stucco, tx, 0, tz, TW, TH, 2 * l.hz - 1.2, ST);
  for (const x of [-0.38, 0.38]) archWin(k, k.F(tx + x, TH - 2.4, FZ - 0.59), 0.45, 1.6, 0.2);
  for (const y of [3.2, 6.4]) archWin(k, k.F(tx, y, FZ - 0.59), 0.7, 2.0, 0.3, { mat: M.stucco, t: LT });
  bx(k, M.stucco, tx, TH, tz, TW + 0.2, 0.25, 2 * l.hz - 1.0, LT);
  b.geo(M.slate, frustum(TW + 0.2, 2 * l.hz - 1.0, 3.2, 0.1, 0.1), k.F(tx, TH + 0.25, tz), T.slate);
  // Velvet ropes on the pavement (inside the footprint), one rope down.
  for (const x of [-3.6, -1.8, 0.2, 2.0]) {
    post(k, M.enamel, x, 0, l.hz - 0.25, 0.04, 0.95, T.gold, 6);
    blob(k, M.enamel, k.F(x, 1.0, l.hz - 0.25), 0.07, 0.07, 0.07, T.gold, 5);
  }
  for (const [a, c] of [[-3.6, -1.8], [0.2, 2.0]] as const) bx(k, M.linen, (a + c) / 2, 0.75, l.hz - 0.25, c - a, 0.07, 0.07, T.berry);
  b.box(M.linen, k.F(-0.8, 0.04, l.hz - 0.25), 2, 0.07, 0.07, T.berry);
  // 2026-11-19: bills on the tower foot and beside the doors, rust run from the canopy hangers.
  bills(k, k.F(tx, 0, tz + (2 * l.hz - 1.2) / 2 + 0.01), [['kino', -0.3, 1.75, 1.25], ['boxen', 0.35, 1.65, 1.15, -0.04]]);
  bills(k, k.F(2.55, 0, FZ + 0.01), [['revue', 0, 1.7, 1.25]]);
  scraps(k, k.F(2.55, 0, FZ + 0.01), [['kabarett', 0.55, 2.3, 0.35, 0.4, [0, 0, 1, 0.45]]]);
  wornFace(k, wallFace(k, k.F(-0.8, 0, FZ), W, H, ST), (w) => { for (const x of [-0.9, 0.9, 3.2]) wornSpot(w, 'rust', x, 3.3, 0.22, 1.6); }, 3);
  rubble(k, -l.hx + 0.4, -l.hx + 2, FZ + 0.6, l.hz - 0.3, 4, ST);
}

/**
 * Capitol am Zoo (Poelzig, 1925) in a two-storey shop row (the 1920 stand-in for the Bikini-Haus). Photos of the
 * Capitol: a smooth rendered front with horizontal bands, a raised middle with vertical fins and the bulb name
 * "CAPITOL", deep curved canopies. Game: shops on both sides of the passage* (fascias, awnings, shop windows),
 * the passage under the cinema front with its bulb frame*, film billboards*. Built worn: broken shop windows
 * boarded, a fallen awning, dead bulbs. `OPEN_PARTS.capitol`: front blocks at z 1 … 5, the yard behind.
 */
export function capitol(k: K): void {
  const { b, M } = k, H = 7.4, R: RGB = [1.08, 1.04, 0.96], BAND: RGB = [0.88, 0.84, 0.76];
  const parts = OPEN_PARTS.capitol!;
  let f = 0;
  for (const p of parts) {
    if (p.hz > 2.5) {
      // End walls down to the Zoo fence: low brick, a pier at the end.
      bx(k, M.brick, p.x, 0, p.z, p.hx * 2, 2.6, p.hz * 2, T.brickDark);
      bx(k, M.stucco, p.x, 2.6, p.z, p.hx * 2 + 0.1, 0.15, p.hz * 2 + 0.1, BAND);
      continue;
    }
    const w = p.hx * 2, d = p.hz * 2, fz = p.z + p.hz;
    bx(k, M.stucco, p.x, 0, p.z, w, H, d, R);
    // Horizontal bands (Poelzig's smooth render) and the cornice.
    for (const yy of [3.6, 6.4]) bx(k, M.stucco, p.x, yy, p.z, w + 0.06, 0.28, d + 0.06, BAND);
    bx(k, M.stucco, p.x, H, p.z, w + 0.3, 0.3, d + 0.3, BAND);
    b.geo(M.slate, frustum(w, d, 0.6, w - 0.8, d - 1.2), k.F(p.x, H + 0.3, p.z), T.slate);
    b.shadowBox(k.F(p.x, H / 2, p.z), w, H, d);
    // A bulb row along the cornice (the night photos show the front drawn in light), about one in ten dead.
    b.solid.excludeOccluder(() => {
      for (let x = p.x - w / 2 + 0.25; x < p.x + w / 2; x += 0.5) if (k.rng.next() > 0.1) bx(k, M.lampGlass, x, H - 0.12, fz + 0.2, 0.08, 0.08, 0.08);
    });
    // Ribbon windows on the upper floor, three shops below.
    for (let i = 0; i < 5; i++) pane(b, k.F(p.x - w / 2 + 1.2 + i * ((w - 2.4) / 4), 5.0, fz + 0.01), 1.6, 1.4, k.rng, 0.4);
    for (let i = 0; i < 3; i++) shopFront(k, k.F(p.x - w / 2 + 2 + i * ((w - 4) / 2), 0, fz), 3.6, f++, !(p.x > 0 && i === 2));
    // The fallen awning lies on the pavement (inside the footprint).
    if (p.x > 0) b.box(M.awning, k.F(p.x + w / 2 - 2, 0.05, fz - 0.4 + 0.5, 0.2, 0), 3, 0.04, 1.0);
    // Side walls of the passage get two poster cases.
    const side = p.x < 0 ? p.x + p.hx : p.x - p.hx, out = p.x < 0 ? 1 : -1;
    bx(k, M.darkWood, side + out * 0.05, 0.6, p.z + 0.3, 0.08, 1.4, 0.9, [0.4, 0.3, 0.25]);
    sign(k, k.F(side + out * 0.1, 1.3, p.z + 0.3, out * Math.PI / 2), 0.8, 1.2, cell(ROW.posters, p.x < 0 ? 0 : 2, 4));
  }
  // The cinema front over the passage (bridging it above 4.2 m): raised block with vertical fins and the name.
  const PZ = 3, PD = 4;
  bx(k, M.stucco, 0, 4.4, PZ, 4.4, 6.2, PD, R);
  for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) bx(k, M.stucco, x, 4.6, PZ + PD / 2 + 0.12, 0.28, 5.4, 0.24, BAND);
  bx(k, M.stucco, 0, 10.6, PZ, 4.8, 0.3, PD + 0.3, BAND);
  bx(k, M.iron, 0, 7.4, PZ + PD / 2 + 0.3, 4.2, 1.2, 0.1, T.ironDark);
  sign(k, k.F(0, 8.0, PZ + PD / 2 + 0.36), 4.0, 1.1, cell(ROW.pair, 0, 2));
  // The passage mouth: a bulb frame and a curved canopy, a billboard over it.
  canopy(k, 0, PZ + PD / 2, 5.4, 1.2, 4.1);
  for (const s of [-1, 1]) for (let y = 0.4; y < 4; y += 0.45) b.solid.excludeOccluder(() => b.box(M.lampGlass, k.F(s * 2.05, y, PZ + PD / 2 + 0.05), 0.08, 0.08, 0.08));
  bx(k, M.iron, 0, 5.3, PZ + PD / 2 + 0.2, 3.8, 1.3, 0.06, T.ironDark);
  sign(k, k.F(0, 5.95, PZ + PD / 2 + 0.24), 3.6, 1.2, cell(ROW.posters, 1, 4));
  // Passage ceiling and floor tiles, a ticket booth at its back.
  bx(k, M.stucco, 0, 4.2, PZ, 4.0, 0.2, PD, BAND);
  bx(k, M.concrete, 0, 0, PZ, 4.0, 0.03, PD, [0.9, 0.86, 0.8]);
  // The ticket window in the passage wall (east side), a poster case opposite.
  bx(k, M.darkWood, 1.97, 0.9, 2.2, 0.06, 1.6, 1.3, [0.45, 0.3, 0.3]);
  b.box(M.shop, k.F(1.93, 1.6, 2.2, -Math.PI / 2), 1.0, 0.7, 0.02);
  // 2026-11-19: bills on the outer faces of the brick end walls.
  for (const s of [-1, 1]) {
    const em = k.F(s * 14.01, 0, -2.2, (s * Math.PI) / 2);
    bills(k, em, s > 0 ? [['weissewoche', -1.2, 1.35, 1.15], ['boxen', -0.55, 1.3, 1.1, 0.04], ['sechstage', 0.15, 1.35, 1.15]] : [['revue', 0.9, 1.35, 1.15], ['kino', 1.55, 1.3, 1.1, -0.03]]);
    scraps(k, em, [['variete', s * 0.9, 1.1, 0.4, 0.6, [0.1, 0.4, 1, 1]], ['zoo', s * -2.0, 1.6, 0.45, 0.35, [0, 0, 1, 0.35]]]);
  }
  rubble(k, -13, -9, 4.4, 4.8, 5);
}
