// City West step 4 sights: KaDeWe (1907) and U-Bahnhof Wittenbergplatz (1913).
import { ConeGeometry, Matrix4, TorusGeometry, Vector3 } from 'three';
import { OPEN_PARTS } from '../../data/map';
import { cached, frustum, pane, sub } from '../landmarks';
import { type RGB, tarp } from '../charlottenburg-world';
import { ROW, T, cell } from './citywest-atlas';
import { type K, archWin, beam, bills, blob, bx, cy, half, lantern, mannequin, opening, post, rubble, scraps, sign } from './citywest-helpers';

// ---------------------------------------------------------------- KaDeWe (1907)

/**
 * Kaufhaus des Westens (Emil Schaudt, 1907) on the Tauentzienstraße. Photos (1907 to 1930): a sober sandstone
 * front of tall piers with big shop windows between them, a cornice and a hipped roof with dormers, the
 * name in gilt capitals; inside, the Lichthof: galleries round a glass-roofed hall, cast-iron columns,
 * counters and display cases. Game (E2): a roofless ruin entered through two street doors; the north front
 * stands at 17 m with the name on its roof edge (both faces), the sides fall toward the camera, the camera-side
 * wall stays low and broken. Inside*: the gallery stubs with balustrades on the north and side walls, iron
 * columns, counters and mannequins along the walls, the skylight's iron frame hanging, glass shards on the floor.
 * The hall floor stays clear for the fight (`OPEN_PARTS.kadewe`).
 */
export function kadewe(k: K): void {
  const { b, M, l } = k, parts = OPEN_PARTS.kadewe!, hz = l.hz, TALL = 17, LOW = 3.6, ST: RGB = [1.04, 0.98, 0.86], DK = T.sandDark;
  const hAt = (z: number): number => LOW + (TALL - LOW) * Math.max(0, Math.min(1, (hz - 1 - z) / (2 * hz - 2)));
  const north = parts.filter((p) => p.hz < 1 && p.z < 0), south = parts.filter((p) => p.hz < 1 && p.z > 0), sides = parts.filter((p) => p.hz >= 1);
  const NZ = north[0]!.z, nf = NZ - 0.5, ni = NZ + 0.5;
  // North front: wall pieces between the doors, full height; lintels over the doors.
  for (const p of north) bx(k, M.stucco, p.x, 0, p.z, p.hx * 2, TALL, p.hz * 2, ST);
  const xs = [...north].sort((a, c) => a.x - c.x), doors: Array<[number, number]> = [];
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1]!, q = xs[i]!, x0 = a.x + a.hx, x1 = q.x - q.hx;
    doors.push([x0, x1]);
    bx(k, M.stucco, (x0 + x1) / 2, 4.4, NZ, x1 - x0 + 0.1, TALL - 4.4, 1, ST);
  }
  b.shadowBox(k.F(0, TALL / 2, NZ), 2 * l.hx, TALL, 1);
  // Street face (outside, north): tall piers, shop windows between them, a cornice, the dormer roof edge.
  const bays = 15, bw = (2 * l.hx) / bays;
  for (let i = 0; i <= bays; i++) {
    const x = -l.hx + i * bw;
    bx(k, M.stucco, x, 0.8, nf - 0.2, 0.7, TALL - 2.6, 0.4, ST);
  }
  for (let i = 0; i < bays; i++) {
    const x = -l.hx + (i + 0.5) * bw;
    if (doors.some(([a, c]) => x > a - 0.5 && x < c + 0.5)) continue;
    archWin(k, k.F(x, 0.9, nf - 0.01, Math.PI), bw - 0.9, 3.4, 0.4);
    for (const y of [6.6, 10.2, 13.4]) pane(b, k.F(x, y, nf - 0.01, Math.PI), bw - 1.0, y > 13 ? 1.8 : 2.6, k.rng, 0.3);
  }
  // Door arches to the street.
  for (const [a, c] of doors) opening(k, k.F((a + c) / 2, 0, nf - 0.02, Math.PI), c - a, 4.2, { mat: M.stucco, t: DK });
  // Two oriel turrets either side of the middle, corbelled out over the street, with domed caps.
  for (const x of [-4.2, 4.2]) {
    b.geo(M.stucco, cy(1.2, 0.3, 1.2, 10), k.F(x, 4.4, nf - 0.9), ST);
    b.geo(M.stucco, cy(1.2, 1.2, TALL - 5.0, 10), k.F(x, 5.0 + (TALL - 5.0) / 2, nf - 0.9), ST);
    for (const y of [6.6, 10.2, 13.4]) for (const a of [-0.6, 0, 0.6]) pane(b, k.F(x + Math.sin(Math.PI + a) * 1.21, y, nf - 0.9 + Math.cos(Math.PI + a) * 1.21, Math.PI + a), 0.6, 2.0, k.rng, 0.3);
    b.geo(M.slate, half(12), k.F(x, TALL + 0.2, nf - 0.9).multiply(new Matrix4().makeScale(1.3, 1.6, 1.3)), T.slate);
    post(k, M.enamel, x, TALL + 1.7, nf - 0.9, 0.08, 0.9, T.copper, 6, 0.03);
  }
  bx(k, M.stucco, 0, TALL - 1.8, nf - 0.3, 2 * l.hx, 0.5, 0.6, DK);
  bx(k, M.stucco, 0, 0, nf - 0.15, 2 * l.hx, 0.8, 0.3, DK);
  // The mansard of the front survives as a strip with broken dormers; the name board stands on it, readable
  // from both sides (street and hall).
  bx(k, M.stucco, 0, TALL, NZ, 2 * l.hx, 0.7, 1.1, DK);
  b.box(M.slate, k.F(0, TALL + 1.2, nf - 0.2, 0, 0.5), 2 * l.hx, 0.12, 2.0, T.slate);
  for (let x = -l.hx + 2.5; x < l.hx - 2; x += 4.5) if (Math.abs(x) > 6) {
    bx(k, M.stucco, x, TALL + 0.6, nf - 0.05, 1.0, 1.2, 0.5, ST);
    pane(b, k.F(x, TALL + 1.15, nf - 0.31, Math.PI), 0.6, 0.7, k.rng, 0.2);
  }
  bx(k, M.iron, 0, TALL + 0.7, NZ, 28.4, 2.0, 0.12, T.ironDark);
  for (const x of [-13, -4.5, 4.5, 13]) beam(k, M.iron, new Vector3(x, TALL + 0.7, NZ + 0.5), new Vector3(x, TALL + 2.5, NZ + 0.06), 0.06, 0.06, T.ironDark);
  sign(k, k.F(0, TALL + 1.7, NZ + 0.07), 28, 1.8, cell(ROW.kadewe), false);
  sign(k, k.F(0, TALL + 1.7, NZ - 0.07, Math.PI), 28, 1.8, cell(ROW.kadewe), false);
  // Hall face of the north wall: floor slabs broken off as galleries with balustrades, door frames.
  const floors = [4.4, 8.2, 12.0];
  for (const y of floors) {
    bx(k, M.concrete, 0, y - 0.35, ni + 0.9, 2 * l.hx - 1.2, 0.35, 1.8, [0.9, 0.86, 0.8]);
    bx(k, M.stucco, 0, y - 0.65, ni + 1.75, 2 * l.hx - 1.2, 0.3, 0.12, ST);
    for (let x = -l.hx + 1.2; x < l.hx - 1; x += 0.9) if (k.rng.next() > 0.12) bx(k, M.iron, x, y, ni + 1.72, 0.05, 0.95, 0.05, T.iron);
    bx(k, M.enamel, 0, y + 0.95, ni + 1.72, 2 * l.hx - 1.4, 0.07, 0.1, T.gold);
  }
  // Hall face windows above the galleries (the light court storeys) and pilasters.
  for (let i = 0; i < 8; i++) {
    const x = -l.hx + 3 + i * ((2 * l.hx - 6) / 7);
    for (const y of [6.0, 9.8, 13.8]) pane(b, k.F(x, y, ni + 0.01), 1.6, 2.2, k.rng, 0.25);
  }
  // Cast-iron columns under the galleries (along the north wall, at the gallery edge).
  for (let i = 0; i < 10; i++) {
    const x = -l.hx + 2.5 + i * ((2 * l.hx - 5) / 9);
    if (doors.some(([a, c]) => x > a - 1 && x < c + 1)) continue;
    post(k, M.iron, x, 0, ni + 1.6, 0.14, 4.05, T.iron, 8);
    bx(k, M.iron, x, 3.8, ni + 1.6, 0.5, 0.25, 0.5, T.gold);
  }
  // Side walls in pieces falling toward the camera; galleries on them where they are tall enough.
  for (const p of sides) {
    const n = Math.ceil((p.hz * 2) / 2);
    for (let i = 0; i < n; i++) {
      const z0 = p.z - p.hz + (i * p.hz * 2) / n, z1 = p.z - p.hz + ((i + 1) * p.hz * 2) / n, zc = (z0 + z1) / 2;
      const h = Math.max(0.8, hAt(zc) * k.rng.range(0.82, 1.04));
      bx(k, M.stucco, p.x, 0, zc, p.hx * 2, h, z1 - z0 + 0.02, ST);
      const inner = p.x - Math.sign(p.x) * (p.hx + 0.01);
      if (h > 6) pane(b, k.F(inner, 5.6, zc, -Math.sign(p.x) * Math.PI / 2), 1.2, 2.0, k.rng, 0.2);
      // Outer face toward the side streets: tall shop windows below, windows above where the wall still stands.
      const outer = p.x + Math.sign(p.x) * (p.hx + 0.01), ry = Math.sign(p.x) * Math.PI / 2;
      if (h > 3.4) pane(b, k.F(outer, 1.9, zc, ry), 1.3, 2.6, k.rng, 0.3);
      for (const y of [6.6, 10.2, 13.4]) if (h > y + 1.4) pane(b, k.F(outer, y, zc, ry), 1.1, 2.2, k.rng, 0.25);
      for (const y of floors) if (h > y + 0.5) {
        bx(k, M.concrete, inner - Math.sign(p.x) * 0.7, y - 0.35, zc, 1.4, 0.35, z1 - z0 + 0.02, [0.9, 0.86, 0.8]);
        bx(k, M.enamel, inner - Math.sign(p.x) * 1.35, y + 0.95, zc, 0.08, 0.07, z1 - z0, T.gold);
        for (let zz = z0 + 0.45; zz < z1; zz += 0.9) bx(k, M.iron, inner - Math.sign(p.x) * 1.35, y, zz, 0.05, 0.95, 0.05, T.iron);
      }
    }
  }
  // Camera-side wall: low and broken (the collider stays whole), the old shop window sills.
  for (const p of south) {
    const n = Math.ceil((p.hx * 2) / 1.6);
    for (let i = 0; i < n; i++) {
      const x0 = p.x - p.hx + (i * p.hx * 2) / n, x1 = p.x - p.hx + ((i + 1) * p.hx * 2) / n;
      bx(k, M.stucco, (x0 + x1) / 2, 0, p.z, x1 - x0 + 0.02, k.rng.range(0.5, 2.0), p.hz * 2, ST);
    }
    bx(k, M.stucco, p.x, 0, p.z + p.hz + 0.1, p.hx * 2, 0.5, 0.2, DK);
  }
  // Counters and glass display cases along the walls (inside the 2 m edge), mannequins, a fallen chandelier.
  for (let x = -l.hx + 3; x < l.hx - 3; x += 4.4) {
    if (doors.some(([a, c]) => x > a - 2.2 && x < c + 2.2)) continue;
    bx(k, M.darkWood, x, 0, ni + 0.9, 3.4, 0.95, 0.8, [0.6, 0.45, 0.36]);
    b.box(M.glass, k.F(x, 1.2, ni + 0.9), 3.2, 0.5, 0.7);
    bx(k, M.enamel, x, 0.95, ni + 0.9, 3.5, 0.05, 0.85, T.gold);
  }
  for (const s of [-1, 1]) for (const z of [-9, -3, 3]) {
    const x = s * (l.hx - 1.9);
    bx(k, M.darkWood, x, 0, z, 0.8, 0.95, 3.0, [0.6, 0.45, 0.36]);
    if (k.rng.next() < 0.7) b.box(M.glass, k.F(x, 1.2, z), 0.7, 0.5, 2.8);
  }
  const dress: RGB[] = [T.violet, T.berry, T.pearl, T.teal, T.violet];
  [[-16, -12.5], [-12, -12.8], [2.5, -12.6], [14, -12.4], [17.5, -12.8]].forEach(([x, z], i) => mannequin(k, k.F(x!, 0, z!, k.rng.range(-0.5, 0.5)), dress[i]!, i === 3));
  const ch = k.F(-4, 0, 2.5);
  b.geo(M.enamel, cached('cw-chandelier', () => new TorusGeometry(1.1, 0.08, 4, 14)), sub(ch, 0, 0.12, 0, 0, Math.PI / 2 - 0.15), T.gold);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; b.geo(M.glass, cached('cw-prism', () => new ConeGeometry(0.08, 0.35, 4)), sub(ch, Math.sin(a) * 1.1, 0.2, Math.cos(a) * 1.1, 0, Math.PI / 2 + 0.4)); }
  // The skylight: iron ribs hanging from the north wall top and from the sides, the frame ring partly left.
  for (let x = -l.hx + 4; x < l.hx - 3; x += 5.5) {
    const len = k.rng.range(6, 11);
    beam(k, M.iron, new Vector3(x, TALL, ni), new Vector3(x + k.rng.range(-1, 1), TALL - len * 0.75, ni + len * 0.6), 0.18, 0.22, T.iron);
  }
  for (const s of [-1, 1]) beam(k, M.iron, new Vector3(s * (l.hx - 1), 12, -8), new Vector3(s * (l.hx - 4), 6.5, -2), 0.16, 0.2, T.iron);
  bx(k, M.iron, 0, TALL - 0.2, ni + 0.3, 2 * l.hx - 2, 0.2, 0.25, T.iron);
  for (let i = 0; i < 40; i++) b.box(M.glass, k.F(k.rng.range(-l.hx + 2, l.hx - 2), 0.02, k.rng.range(-hz + 2, hz - 2), k.rng.range(0, 3)), k.rng.range(0.12, 0.45), 0.02, k.rng.range(0.12, 0.45));
  // Rubble from the fallen roof along the inner walls, a heap in the south-west corner.
  // 2026-11-19: the white-week posters still on the side walls toward the side streets, older bills torn under them,
  // a tarp hung over the east wall top into the hall.
  for (const s of [-1, 1]) {
    const om = k.F(s * (l.hx + 0.01), 0, 0, (s * Math.PI) / 2);
    const z = (zz: number): number => -s * zz;
    // Between the shop-window panes (one every 2 m, 1.3 wide): one poster per pier.
    bills(k, om, [['weissewoche', z(6.0), 1.7, 1.2], ['weissewoche', z(8.0), 1.72, 1.2, 0.03], ['revue', z(10.0), 1.6, 1.2], ['boxen', z(12.0), 1.55, 1.2, -0.04]]);
    scraps(k, om, [['weissewoche', z(14.0), 1.3, 0.45, 0.7, [0, 0.3, 0.9, 1]], ['sechstage', z(8.0), 2.55, 0.4, 0.32, [0.1, 0, 1, 0.4]]]);
  }
  tarp(k, k.F(l.hx - 1.01, 7.8, -6, -Math.PI / 2), 3.2, 3.0, [0.62, 0.6, 0.5]);
  rubble(k, -l.hx + 1.5, l.hx - 1.5, -hz + 2.2, -hz + 3.4, 12, ST);
  rubble(k, -l.hx + 1.2, -l.hx + 5, hz - 4, hz - 1.2, 10, ST);
  rubble(k, l.hx - 4, l.hx - 1.2, hz - 3, hz - 1.2, 6, ST);
}

// ---------------------------------------------------------------- U-Bahnhof Wittenbergplatz (1913)

/**
 * U-Bahnhof Wittenbergplatz entrance hall (Alfred Grenander, 1913), in the middle of the square. Photo (1920s,
 * from the Tauentzien with the church behind): a cross-shaped pavilion in light render, the square middle hall
 * raised with a ring of clerestory windows between piers under a hipped roof, lower arms with hipped roofs and a
 * glazed ridge, a row of windows under their eaves on a plain plinth, and at the arm end a pediment with a crest
 * over three doors between square pillars*, lettered panels over the doors*, lanterns*. Built worn: soot, a
 * boarded door, broken panes, a hole in an arm roof, rubble. Local z runs along the square; the arms reach north
 * and south (the footprint has no room for the east and west ones).
 */
export function wittenbergplatz(k: K): void {
  const { b, M, l } = k, ST: RGB = [1.1, 1.07, 0.98], DK = T.sandDark, LT = T.stone, H = 5.4, W = 2 * l.hx - 0.4, D = 2 * l.hz - 0.4;
  // The arms (one long body along z) with their hipped roof, the glazed ridge strip and the window row.
  bx(k, M.stucco, 0, 0, 0, W, H, D, ST);
  bx(k, M.stucco, 0, 0, 0, W + 0.12, 1.1, D + 0.12, DK);
  bx(k, M.stucco, 0, H - 0.1, 0, W + 0.5, 0.4, D + 0.5, LT);
  b.geo(M.slate, frustum(W + 0.5, D + 0.5, 2.0, 1.2, D - 3.5), k.F(0, H + 0.3, 0), T.slate);
  for (const s of [-1, 1]) b.box(M.glass, k.F(0, H + 2.32, s * 4.6), 1.0, 0.06, 4.2);
  b.box(M.dark, k.F(0.9, H + 1.2, 5.5, 0, 0, -0.75), 1.2, 0.04, 1.6);
  b.shadowBox(k.F(0, H / 2, 0), W, H, D);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = -D / 2 + 1.4 + i * ((D - 2.8) / 6);
    if (Math.abs(z) < 2.6) continue;
    pane(b, k.F(s * (W / 2 + 0.02), 3.6, z, s * Math.PI / 2), 1.3, 1.5, k.rng, 0.4);
    bx(k, M.stucco, s * (W / 2 + 0.06), 2.7, z, 0.1, 0.12, 1.6, LT);
  }
  // The raised middle hall: piers and clerestory windows, a cornice, the hipped roof with a finial.
  const CW = W, CH = 8.8;
  bx(k, M.stucco, 0, H, 0, CW - 0.8, CH - H, CW - 0.8, ST);
  for (let i = 0; i < 4; i++) for (const [ry, ox, oz] of [[0, 0, 1], [Math.PI, 0, -1], [Math.PI / 2, 1, 0], [-Math.PI / 2, -1, 0]] as const) {
    const t = -CW / 2 + 0.4 + (i + 0.5) * ((CW - 0.8) / 4), x = ox ? ox * (CW / 2 - 0.39) : t, z = oz ? oz * (CW / 2 - 0.39) : t;
    pane(b, k.F(x, H + 1.85, z, ry), 1.1, 1.6, k.rng, 0.45);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(k, M.stucco, sx * (CW / 2 - 0.45), H, sz * (CW / 2 - 0.45), 0.5, CH - H, 0.5, LT);
  bx(k, M.stucco, 0, CH, 0, CW + 0.2, 0.45, CW + 0.2, LT);
  b.geo(M.slate, frustum(CW + 0.2, CW + 0.2, 2.6, 0.6, 0.6), k.F(0, CH + 0.45, 0), T.slate);
  post(k, M.enamel, 0, CH + 3.05, 0, 0.1, 0.8, T.copper, 6, 0.04);
  // The south end (camera side): pediment with a crest, three doors between square pillars, panels over them.
  const fz = D / 2;
  for (const x of [-2.7, -0.9, 0.9, 2.7]) bx(k, M.stucco, x, 0, fz + 0.15, 0.6, H - 0.1, 0.3, LT);
  for (const [i, x] of [-1.8, 0, 1.8].entries()) {
    const m = k.F(x, 0, fz + 0.02);
    if (i === 2) {
      b.box(M.dark, sub(m, 0, 1.35, 0.03), 1.2, 2.7, 0.04);
      for (let j = 0; j < 4; j++) b.box(M.darkWood, sub(m, 0, 0.5 + j * 0.62, 0.08, 0, 0, k.rng.range(-0.15, 0.15)), 1.3, 0.2, 0.04, T.wood);
    } else b.box(M.door, sub(m, 0, 1.35, 0.03), 1.2, 2.7, 0.04);
    bx(k, M.darkWood, x, 3.0, fz + 0.04, 1.3, 0.55, 0.06, [0.3, 0.25, 0.22]);
    sign(k, k.F(x, 3.27, fz + 0.08), 1.2, 0.45, i === 1 ? cell(ROW.ubahn, 0, 2) : cell(ROW.shops, 5, 6));
  }
  bx(k, M.stucco, 0, H - 0.1, fz + 0.2, W + 0.6, 0.45, 0.4, LT);
  b.geo(M.stucco, frustum(W + 0.6, 0.4, 1.5, 0.2, 0.4), k.F(0, H + 0.35, fz + 0.2), LT);
  blob(k, M.stucco, k.F(0, H + 0.95, fz + 0.42), 0.38, 0.45, 0.08, DK, 8);
  for (const s of [-1, 1]) lantern(k, s * 3.5, l.hz - 0.15, 2.8);
  // The north end: the same pediment, one door.
  b.geo(M.stucco, frustum(W + 0.6, 0.4, 1.5, 0.2, 0.4), k.F(0, H + 0.35, -fz - 0.2), LT);
  b.box(M.door, k.F(0, 1.35, -fz - 0.02, Math.PI), 1.4, 2.7, 0.04);
  // 2026-11-19: the station walls are a bill board: posters and torn scraps under the windows on both arms.
  for (const s of [-1, 1]) {
    const am = k.F(s * (W / 2 + 0.08), 0, 0, (s * Math.PI) / 2), z = (zz: number): number => -s * zz;
    bills(k, am, [['sechstage', z(-5.6), 1.65, 1.2], ['boxen', z(-4.95), 1.6, 1.15, 0.03], ['kino', z(3.3), 1.65, 1.2], ['weissewoche', z(3.95), 1.62, 1.15, -0.03], ['variete', z(5.7), 1.65, 1.2]]);
    scraps(k, am, [['revue', z(-1.8), 1.4, 0.45, 0.7, [0, 0.35, 0.9, 1]], ['zoo', z(-0.9), 1.9, 0.4, 0.4, [0, 0, 1, 0.4]], ['kabarett', z(1.8), 1.5, 0.4, 0.55, [0.1, 0.45, 1, 1]]]);
  }
  rubble(k, -l.hx + 0.2, -1.5, l.hz - 0.5, l.hz - 0.05, 5, ST);
}
