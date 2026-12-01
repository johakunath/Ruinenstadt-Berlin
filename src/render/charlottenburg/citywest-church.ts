// City West step 4 sights: the Kaiser-Wilhelm-Gedächtniskirche (1895) and the Romanisches Café.
import { CircleGeometry, ConeGeometry, Matrix4, RingGeometry } from 'three';
import { Rng } from '../../sim/math';
import { ENDS, SLOPES, cached, frustum, sub } from '../landmarks';
import { battens, sandbags, scaffold, shutter, slope } from '../charlottenburg-world';
import { ROW, T, cell } from './citywest-atlas';
import { type K, archWin, ball, bills, bx, cy, opening, post, rubble, scraps, sign } from './citywest-helpers';

// ---------------------------------------------------------------- Kaiser-Wilhelm-Gedächtniskirche (1895)

/**
 * Kaiser-Wilhelm-Gedächtniskirche (Schwechten, 1891–1895), whole as in 1920. Photos (postcards 1900–1925):
 * light grey-ochre tuff, late Romanesque; the main tower in the west with a belfry of paired arches, four
 * corner gables and a tall slate spire; two smaller towers flanking it; a short nave, the transept with a big
 * rose window in its gable; the choir in the east with an apse between two more towers (five in all); round
 * arched windows in groups, dwarf galleries under the eaves; portals with columns* and a dark plinth*.
 * Built worn: soot, one flank spire broken, a hole in the nave roof, broken panes, rubble at the foot.
 */
export function gedaechtniskirche(k: K): void {
  const { b, M, l } = k, ST = T.tuff, DK = T.tuffDark, LT = T.tuffLight, SL = T.slate, CU = T.slate;
  const rimS = { mat: M.tuff, t: LT };
  /** A rose window on `m` (wall face): dark disc, stone ring, tracery spokes and hub. */
  const rose = (m: Matrix4, r: number): void => {
    b.geo(M.dark, cached(`cw-rose${r}`, () => new CircleGeometry(r, 16)), sub(m, 0, 0, 0.03));
    b.geo(M.tuff, cached(`cw-rose-rim${r}`, () => new RingGeometry(r, r + 0.35, 16)), sub(m, 0, 0, 0.05), LT);
    for (let i = 0; i < 8; i++) b.box(M.tuff, sub(m, 0, 0, 0.06, 0, 0, (i * Math.PI) / 8), 2 * r, 0.1, 0.05, LT);
    b.geo(M.tuff, cached(`cw-rose-hub${r}`, () => new CircleGeometry(r * 0.26, 10)), sub(m, 0, 0, 0.08), LT);
  };
  /** A portal on `m` (wall face): projecting frame, deep arch, columns, a small gable over it. */
  const portal = (m: Matrix4, w: number, h: number): void => {
    b.box(M.tuff, sub(m, 0, (h + 0.8) / 2, 0.2), w + 1.6, h + 0.8, 0.4, LT);
    opening(k, sub(m, 0, 0, 0.41), w, h, { mat: M.tuff, t: DK });
    for (const x of [-(w / 2 + 0.55), -(w / 2 + 0.2), w / 2 + 0.2, w / 2 + 0.55]) b.geo(M.tuff, cy(0.12, 0.12, h - w / 2, 6), sub(m, x, (h - w / 2) / 2, 0.55), DK);
    b.geo(M.tuff, frustum(w + 2, 0.5, 1.0, 0.1, 0.5), sub(m, 0, h + 0.8, 0.2), ST);
  };
  /** A square tower with a pyramid helm (copper), an arcade storey and a cornice. */
  const tower = (x: number, z: number, w: number, h: number, helm: number, broken = false): void => {
    bx(k, M.tuff, x, 0, z, w, h, w, ST);
    for (const y of [h * 0.45, h - 0.4]) bx(k, M.tuff, x, y, z, w + 0.2, 0.3, w + 0.2, LT);
    for (const [ry, ox, oz] of [[0, 0, 1], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0], [Math.PI / 2, 1, 0]] as const) {
      const m = k.F(x + ox * (w / 2 + 0.01), 0, z + oz * (w / 2 + 0.01), ry);
      for (const dx of [-w * 0.2, w * 0.2]) archWin(k, sub(m, dx, h - 3.4, 0), w * 0.26, 2.2, 0.12);
    }
    if (broken) {
      b.geo(M.slate, frustum(w + 0.1, w + 0.1, helm * 0.35, w * 0.45, w * 0.45), k.F(x, h, z), CU);
      for (let i = 0; i < 3; i++) b.box(M.darkWood, k.F(x + (i - 1) * 0.3, h + helm * 0.35 + 0.5, z, i, 0.3 * (i - 1)), 0.1, 1.1, 0.1, T.wood);
      return;
    }
    b.geo(M.slate, frustum(w + 0.1, w + 0.1, helm, 0.06, 0.06), k.F(x, h, z), CU);
    bx(k, M.enamel, x, h + helm, z, 0.08, 0.7, 0.08, T.gold);
  };
  // Plinth along the whole church.
  bx(k, M.tuff, 0.5, 0, 0, 2 * l.hx - 1.2, 1.0, 2 * l.hz - 0.4, DK);
  // Nave (x −4.4 … 2.2), 7 m wide, gable roof, a dwarf gallery under the eaves, round-arched windows.
  const NX0 = -4.4, NX1 = 2.2, NW = 7, NH = 12.5;
  bx(k, M.tuff, (NX0 + NX1) / 2, 0, 0, NX1 - NX0, NH, NW, ST);
  b.geo(M.slate, frustum(NX1 - NX0, NW + 0.4, 4.2, NX1 - NX0, 0.2, SLOPES), k.F((NX0 + NX1) / 2, NH, 0), SL);
  // The hole in the roof: dark patch and bare rafters.
  b.box(M.dark, k.F(-0.6, NH + 1.7, NW / 4 + 0.05, 0, -0.69), 2.2, 0.04, 2.2);
  for (const x of [-1.4, -0.6, 0.2]) b.box(M.darkWood, k.F(x, NH + 1.75, NW / 4 + 0.12, 0, -0.69), 0.12, 0.12, 2.6, T.wood);
  for (const s of [-1, 1]) {
    bx(k, M.tuff, (NX0 + NX1) / 2, NH - 0.9, s * (NW / 2 + 0.05), NX1 - NX0, 0.9, 0.12, LT);
    for (let x = NX0 + 0.4; x < NX1 - 0.2; x += 0.55) post(k, M.tuff, x, NH - 0.9, s * (NW / 2 + 0.16), 0.07, 0.8, LT, 5);
    for (const x of [-2.8, -0.6, 1.4]) archWin(k, k.F(x, 4.0, s * (NW / 2 + 0.01), s < 0 ? Math.PI : 0), 1.2, 4.6, 0.45, rimS);
  }
  // Transept (x 2.2 … 8.4) to the full depth, gables north and south with the rose window and a portal.
  const TX = 5.3, TW = 6.2, TH = 13.5, TD = 2 * l.hz - 1.4;
  bx(k, M.tuff, TX, 0, 0, TW, TH, TD, ST);
  const tr = k.F(TX, TH, 0, Math.PI / 2);
  b.geo(M.slate, frustum(TD, TW + 0.3, 4.4, TD, 0.2, SLOPES), tr, SL);
  b.geo(M.tuff, frustum(TD - 0.02, TW - 0.02, 4.3, TD - 0.02, 0.1, ENDS), tr, ST);
  b.shadowBox(k.F(2, NH / 2, 0), 13, NH, TD);
  for (const s of [-1, 1]) {
    const fz = s * (TD / 2 + 0.01), ry = s < 0 ? Math.PI : 0;
    rose(k.F(TX, 9.4, fz, ry), 1.75);
    for (const x of [-1.6, 1.6]) archWin(k, k.F(TX + x, 4.8, fz, ry), 0.9, 2.6, 0.45, rimS);
    // Gable arcade in steps and a cross on top.
    for (let i = 0; i < 5; i++) post(k, M.tuff, TX - 1.6 + i * 0.8, TH + 0.3, fz + s * 0.12, 0.08, 1.4 - Math.abs(i - 2) * 0.3, LT, 5);
    bx(k, M.tuff, TX, TH + 4.3, s * (TD / 2 - 0.3), 0.18, 1.0, 0.18, LT);
    bx(k, M.tuff, TX, TH + 4.9, s * (TD / 2 - 0.3), 0.6, 0.18, 0.18, LT);
    // The south portal is what the game camera sees.
    if (s > 0) portal(k.F(TX, 0, TD / 2), 1.8, 3.4);
  }
  // The crossing: an octagonal drum with a ring of gablets and arcade windows under an octagonal pyramid roof.
  b.geo(M.tuff, cy(3.0, 3.0, 3.2, 8), k.F(TX, TH + 1.6, 0), ST);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, gm = k.F(TX + Math.sin(a) * 2.78, TH + 3.2, Math.cos(a) * 2.78, a);
    b.geo(M.tuff, frustum(2.3, 0.3, 1.2, 0.1, 0.3), gm, ST);
    for (const x of [-0.45, 0.45]) archWin(k, sub(gm, x, -1.6, 0.16), 0.36, 1.3, 0.2);
  }
  b.geo(M.slate, cached('cw-crossing', () => new ConeGeometry(3.2, 8.5, 8)), k.F(TX, TH + 3.2 + 4.25, 0, Math.PI / 8), SL);
  bx(k, M.enamel, TX, TH + 11.6, 0, 0.1, 1.2, 0.1, T.gold);
  bx(k, M.enamel, TX, TH + 12.3, 0, 0.55, 0.1, 0.1, T.gold);
  // Choir (x 8.4 … 10.6) and the polygonal apse with its ring of small arched windows.
  const CX0 = 8.4, CX1 = 10.6, CW = 6, CH = 11.5;
  bx(k, M.tuff, (CX0 + CX1) / 2, 0, 0, CX1 - CX0, CH, CW, ST);
  b.geo(M.slate, frustum(CX1 - CX0, CW + 0.3, 3.4, CX1 - CX0, 0.2, SLOPES), k.F((CX0 + CX1) / 2, CH, 0), SL);
  b.geo(M.tuff, cy(2.4, 2.4, CH - 2, 7, false, 0, Math.PI), k.F(CX1, (CH - 2) / 2, 0), ST);
  b.geo(M.slate, cached('cw-apse-roof', () => new ConeGeometry(2.6, 2.4, 7, 1, false, 0, Math.PI)), k.F(CX1, CH - 2 + 1.2, 0), SL);
  for (let i = 0; i < 5; i++) { const a = 0.3 + i * 0.64; archWin(k, k.F(CX1 + Math.sin(a) * 2.32, 5.6, Math.cos(a) * 2.32, a), 0.6, 2.0, 0.4); }
  b.geo(M.tuff, cy(2.5, 2.5, 0.3, 7, false, 0, Math.PI), k.F(CX1, 4.2, 0), LT);
  // The two choir towers (four small towers in all with the west pair).
  for (const s of [-1, 1]) tower(CX0 + 0.9, s * (l.hz - 1.1), 1.9, 19, 9);
  // West front (x −13 … −10.6): a gabled porch front with three portals, the rose window, a gable arcade.
  const WX0 = -l.hx, WX1 = -10.6, WW = 8.4, WH = 12;
  bx(k, M.tuff, (WX0 + WX1) / 2, 0, 0, WX1 - WX0, WH, WW, ST);
  const wg = k.F((WX0 + WX1) / 2, WH, 0);
  b.geo(M.tuff, frustum(WX1 - WX0, WW, 4.4, WX1 - WX0, 0.2, ENDS), wg, ST);
  b.geo(M.slate, frustum(WX1 - WX0 + 0.1, WW + 0.3, 4.45, WX1 - WX0 + 0.1, 0.2, SLOPES), wg, SL);
  const wf = k.F(WX0 - 0.01, 0, 0, -Math.PI / 2);
  for (const z of [-2.4, 0, 2.4]) {
    const m = sub(wf, z, 0, 0);
    opening(k, sub(m, 0, 0, 0.4), z === 0 ? 1.8 : 1.4, z === 0 ? 3.8 : 3.2, { mat: M.tuff, t: DK });
    b.box(M.tuff, sub(m, 0, 2.2, 0.2), 2.3, 4.4, 0.4, LT);
  }
  rose(sub(wf, 0, 8.2, 0), 1.8);
  for (const z of [-1.2, 0, 1.2]) archWin(k, sub(wf, z, 12.6, 0), 0.6, 1.6, 0.2);
  // South face of the front block (camera side): a portal and a window over it.
  portal(k.F((WX0 + WX1) / 2, 0, WW / 2), 1.2, 2.8);
  archWin(k, k.F((WX0 + WX1) / 2, 6.2, WW / 2 + 0.01), 0.9, 3.0, 0.4, rimS);
  // Flank towers at the west corners: slim, a pointed copper helm each (the south one lost its tip).
  for (const s of [-1, 1]) tower(-l.hx + 0.95, s * (l.hz - 0.95), 1.8, 18.5, 7, s > 0);
  // Main tower rising behind the west front: shaft, clock, belfry, four corner gables, pinnacles, spire.
  const MX = -7.5, MW = 6.2, MH = 30;
  bx(k, M.tuff, MX, 0, 0, MW, MH, MW, ST);
  for (const y of [WH + 0.6, 22.5]) bx(k, M.tuff, MX, y, 0, MW + 0.3, 0.35, MW + 0.3, LT);
  b.shadowBox(k.F(MX, MH / 2, 0), MW, MH, MW);
  for (const [ry, ox, oz] of [[0, 0, MW / 2 + 0.01], [Math.PI, 0, -MW / 2 - 0.01], [-Math.PI / 2, -MW / 2 - 0.01, 0]] as const) {
    const m = k.F(MX + ox, 0, oz, ry);
    for (const x of [-1.0, 1.0]) archWin(k, sub(m, x, 15.0, 0), 0.8, 3.4, 0.3, rimS);
    b.geo(M.clock, cached('cw-kwg-clock', () => new CircleGeometry(0.95, 18)), sub(m, 0, 20.6, 0.06));
    b.geo(M.tuff, cached('cw-kwg-clockrim', () => new RingGeometry(0.95, 1.2, 18)), sub(m, 0, 20.6, 0.05), LT);
    for (const x of [-1.9, -0.65, 0.65, 1.9]) archWin(k, sub(m, x, 23.6, 0), 0.75, 4.6, 0.12, rimS);
  }
  const GY = MH;
  bx(k, M.tuff, MX, MH - 0.4, 0, MW + 0.4, 0.4, MW + 0.4, LT);
  for (const [ry, ox, oz] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]] as const) {
    const g = k.F(MX + ox * (MW / 2), GY, oz * (MW / 2), ry);
    b.geo(M.tuff, frustum(MW - 1.2, 0.4, 3.0, 0.2, 0.4), sub(g, 0, 0, -0.2), ST);
    for (const x of [-0.7, 0.7]) archWin(k, sub(g, x, 0.4, 0.01), 0.55, 1.7, 0.1);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    post(k, M.tuff, MX + sx * (MW / 2 - 0.35), GY, sz * (MW / 2 - 0.35), 0.38, 2.2, ST, 6);
    b.geo(M.slate, cached('cw-pin', () => new ConeGeometry(0.45, 3.2, 6)), k.F(MX + sx * (MW / 2 - 0.35), GY + 3.8, sz * (MW / 2 - 0.35)), CU);
  }
  b.geo(M.slate, cy(0.08, MW / 2 - 0.5, 26, 8), k.F(MX, GY + 13, 0), CU);
  b.geo(M.enamel, ball(6, 4), k.F(MX, GY + 26.2, 0).multiply(new Matrix4().makeScale(0.3, 0.4, 0.3)), T.gold);
  bx(k, M.enamel, MX, GY + 26.4, 0, 0.12, 1.6, 0.12, T.gold);
  bx(k, M.enamel, MX, GY + 27.3, 0, 0.7, 0.12, 0.12, T.gold);
  // Steps before the south portals, rubble at the foot of the south side.
  for (let i = 0; i < 3; i++) bx(k, M.tuff, TX, 0, l.hz - 0.35 - i * 0.12, 4.6 - i * 0.5, 0.1 * (i + 1), 0.6 - i * 0.24, DK);
  // 2026-11-19: sandbags half up the south portal, a scaffold with a tarp on the nave's south wall, a step slab
  // broken out and tipped, a slipped patch on the nave roof showing the battens.
  sandbags(k, k.F(TX, 0, TD / 2 + 0.2), 1.7, 3, new Rng(1895));
  scaffold(k, k.F(-2.0, 1.0, NW / 2 + 0.02), 3.4, 7.2, 0.7);
  b.box(M.tuff, k.F(TX + 1.6, 0.12, l.hz - 0.45, 0.25, 0.2), 0.9, 0.18, 0.5, DK);
  battens(k, slope(k, -3.2, NH, NW / 2 + 0.2, NW / 2 + 0.1, 4.2, 0.42), 1.6, 1.3, M.slate, SL);
  rubble(k, -12.5, 12, l.hz - 0.6, l.hz - 0.05, 12, ST);
  rubble(k, -2, 1.5, NW / 2 + 0.2, NW / 2 + 1.2, 5, T.slate);
}

// ---------------------------------------------------------------- Romanisches Haus II with the café

/**
 * Romanisches Haus II (Schwechten, 1901) east of the church, home of the Romanisches Café. Photos: rough
 * light sandstone in the church's neo-Romanesque style, a corner tower with a pointed helm, round-arched
 * window groups on short columns, a stepped gable with a dwarf gallery; on the ground floor the café behind an
 * arcade of round arches* with its name over it*, tables and chairs inside the arcade*. Built worn: soot,
 * boarded windows, one arch filled with sandbags, rubble.
 */
export function romanischescafe(k: K): void {
  const { b, M, l } = k, ST = T.sand, LT = T.stone, DK = T.sandDark, H = 14, FZ = l.hz - 2.2;
  const rim = { mat: M.stucco, t: LT };
  bx(k, M.stucco, 0, 0, (FZ - l.hz) / 2, 2 * l.hx, H, FZ + l.hz, ST);
  // The arcade storey in front: piers with arches, the café sign over them, the loggia ceiling.
  bx(k, M.stucco, 0, 3.8, (FZ + l.hz) / 2, 2 * l.hx, H - 3.8, l.hz - FZ, ST);
  for (const x of [-4.5, -1.5, 1.5, 4.5]) bx(k, M.stucco, x, 0, l.hz - 0.4, x === -4.5 || x === 4.5 ? 1.0 : 0.7, 3.8, 0.8, DK);
  for (const x of [-3, 0, 3]) {
    b.geo(M.stucco, cached('cw-rc-arch', () => new RingGeometry(1.15, 1.5, 10, 1, 0, Math.PI)), k.F(x, 2.6, l.hz + 0.01), LT);
    b.geo(M.stucco, cached('cw-rc-spandrel', () => new RingGeometry(1.5, 2.2, 10, 1, 0, Math.PI)), k.F(x, 2.6, l.hz - 0.01), ST);
    post(k, M.stucco, x - 1.05, 0, l.hz - 0.4, 0.12, 2.6, LT, 6);
    post(k, M.stucco, x + 1.05, 0, l.hz - 0.4, 0.12, 2.6, LT, 6);
  }
  bx(k, M.stucco, 0, 3.6, l.hz - 0.4, 2 * l.hx, 0.25, 0.9, LT);
  sign(k, k.F(0, 4.35, l.hz + 0.02), 6.4, 0.75, cell(ROW.cafe));
  // Café front inside the loggia: big windows and the door; tables and chairs, one arch sandbagged.
  for (const x of [-3, 0, 3]) {
    if (x === 3) { for (let i = 0; i < 4; i++) bx(k, M.burlap, 3 + (i % 2 ? 0.3 : -0.3), i * 0.3, FZ + 1.2, 1.2, 0.3, 0.6, [0.85, 0.75, 0.6]); continue; }
    b.box(x === 0 ? M.door : M.shop, k.F(x, 1.5, FZ + 0.03), 2.0, 2.8, 0.04);
  }
  for (const x of [-3.2, -0.6, 1.6]) {
    post(k, M.iron, x, 0, FZ + 1.0, 0.04, 0.72, T.ironDark, 5);
    b.geo(M.enamel, cy(0.35, 0.35, 0.04, 10), k.F(x, 0.74, FZ + 1.0), T.pearl);
    for (const s of [-1, 1]) {
      const fallen = x === 1.6 && s > 0;
      bx(k, M.darkWood, x + s * 0.55, fallen ? 0 : 0.42, FZ + 1.0, 0.36, fallen ? 0.36 : 0.05, 0.36, T.wood, fallen ? 1.2 : 0);
      if (!fallen) bx(k, M.darkWood, x + s * 0.72, 0.45, FZ + 1.0, 0.04, 0.45, 0.36, T.wood);
    }
  }
  // Upper floors: paired round-arched windows on short columns.
  for (const y of [5.4, 8.6]) for (const x of [-3.4, -1.1, 1.1, 3.4]) {
    archWin(k, k.F(x - 0.38, y, l.hz + 0.01), 0.6, 2.2, 0.35, rim);
    archWin(k, k.F(x + 0.38, y, l.hz + 0.01), 0.6, 2.2, 0.35, rim);
    post(k, M.stucco, x, y, l.hz + 0.08, 0.06, 1.7, LT, 5);
  }
  for (const y of [4.9, 8.1, 11.3]) bx(k, M.stucco, 0, y, l.hz + 0.05, 2 * l.hx, 0.2, 0.12, LT);
  for (const s of [-1, 1]) for (const y of [5.4, 8.6]) for (const z of [-2.2, 0.6]) archWin(k, k.F(s * (l.hx + 0.01), y, z, s * Math.PI / 2), 0.7, 2.2, 0.3, rim);
  // Stepped gable with a dwarf arcade, roof behind, corner tower at the south-west (toward the church).
  b.geo(M.slate, frustum(2 * l.hx, 2 * l.hz, 3.6, 2 * l.hx, 0.2, SLOPES), k.F(0, H, 0, Math.PI / 2 * 0), T.slate);
  for (let i = 0; i < 4; i++) bx(k, M.stucco, 0.8, H + i * 1.0, l.hz - 0.2, 7.0 - i * 1.6, 1.0, 0.5, ST);
  for (let i = 0; i < 6; i++) post(k, M.stucco, -1.2 + i * 0.8, H + 0.1, l.hz + 0.08, 0.07, 0.8, LT, 5);
  archWin(k, k.F(0.8, H + 1.2, l.hz + 0.06), 0.6, 1.5, 0.2);
  b.shadowBox(k.F(0, H / 2, 0), 2 * l.hx, H, 2 * l.hz);
  // The square corner tower toward the church: arcaded top storey, corner pinnacles, a slate helm.
  const tx = -l.hx + 1.4, tz = l.hz - 1.4, TW = 2.8, TH = H + 4.5;
  bx(k, M.stucco, tx, 0, tz, TW, TH, TW, ST);
  for (const y of [H - 0.3, TH - 0.3]) bx(k, M.stucco, tx, y, tz, TW + 0.2, 0.3, TW + 0.2, LT);
  for (const [ry, ox, oz] of [[0, 0, 1], [-Math.PI / 2, -1, 0]] as const) {
    const m = k.F(tx + ox * (TW / 2 + 0.01), 0, tz + oz * (TW / 2 + 0.01), ry);
    for (const y of [5.4, 8.6]) archWin(k, sub(m, 0, y, 0), 0.8, 2.2, 0.3, rim);
    for (const x of [-0.85, 0, 0.85]) archWin(k, sub(m, x, H + 1.2, 0), 0.6, 2.4, 0.15);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.geo(M.slate, cached('cw-rc-pin', () => new ConeGeometry(0.22, 1.2, 6)), k.F(tx + sx * (TW / 2 - 0.15), TH + 0.6, tz + sz * (TW / 2 - 0.15)), T.slate);
  b.geo(M.slate, frustum(TW, TW, 4.2, 0.1, 0.1), k.F(tx, TH, tz), T.slate);
  // 2026-11-19: a shutter hanging from one hinge, bills on the outer arcade piers.
  shutter(k, k.F(3.78, 9.45, l.hz + 0.02), 0.6, 1.7, 1);
  for (const s of [-1, 1]) {
    const pm = k.F(s * 4.5, 0, l.hz + 0.01);
    bills(k, pm, [[s > 0 ? 'kabarett' : 'kino', 0, 1.6, 1.15]]);
    scraps(k, pm, [['revue', s * 0.25, 2.45, 0.4, 0.35, [0, 0, 1, 0.35]]]);
  }
  rubble(k, -l.hx + 0.3, l.hx - 0.3, l.hz - 0.25, l.hz - 0.05, 5, ST);
}
