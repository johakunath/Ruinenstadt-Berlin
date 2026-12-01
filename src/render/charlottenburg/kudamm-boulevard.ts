// Ku'damm step 4 sights: Theater des Westens, Gloria-Palast, Marmorhaus and Café des Westens.
import { CircleGeometry, Matrix4, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { C, type Ctx, type RGB, battens, cached, shutter, slope } from '../charlottenburg-world';
import { archHead, frameOf, frustum, sub } from '../landmarks';
import { R, atlas, bulbs, plate, regionGeo, remap } from './kudamm-atlas';
import { TIMBER_POST, arch, archRib, bills, bx, creeper, cy, figure, pediment, row, rubble, scraps, win } from './kudamm-helpers';

// ---------------------------------------------------------------- Theater des Westens (1896)

/** Half-timbered gable (dark beams on a brick-red infill) filling a triangle w × h, base centre at `m` (facing +z). */
function timberGable(c: Ctx, m: Matrix4, w: number, h: number): void {
  const M = c.M, BEAM: RGB = [0.36, 0.26, 0.2];
  c.b.geo(M.brick, cached(`kd-tg${w},${h}`, () => new CircleGeometry(1, 1, 0, Math.PI).scale(w / 2, h, 1)), sub(m, 0, 0, 0.01), [0.95, 0.7, 0.6]);
  for (let k = 0; k <= 4; k++) { const x = -w / 2 + (k * w) / 4, top = h * (1 - Math.abs(x) / (w / 2)); if (top > 0.3) c.b.box(M.darkWood, sub(m, x, top / 2, 0.06), 0.18, top, 0.1, BEAM); }
  for (const f of [0.33, 0.66]) c.b.box(M.darkWood, sub(m, 0, h * f, 0.06), w * (1 - f) - 0.1, 0.18, 0.1, BEAM);
  for (const s of [-1, 1]) c.b.box(M.darkWood, sub(m, (s * w) / 4, h / 2, 0.08, 0, 0, s * -Math.atan2(h, w / 2)), Math.hypot(w / 2, h), 0.2, 0.1, BEAM);
}

/**
 * Theater des Westens (Bernhard Sehring, 1896), Kantstraße, from the 1901 postcard and later night photos (the front
 * survives as built): cream sandstone, eclectic. Cues: the rusticated ground-floor arcade with lit doors and poster
 * cases*, iron candelabra at the entrance*, the balcony balustrade over it (5 m), the tall arched windows between paired
 * columns, the name on the frieze, the attic with statues and the crowned centre group, the corner pavilions with the
 * slim lantern spire (left) and the tall lantern tower (right), the stage house with its half-timbered gables behind.
 * Worn: boarded arches, a broken balustrade, a fallen statue and rubble.
 */
export function theaterwestens(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), CR: RGB = [1.6, 2.1, 2.55], CRD: RGB = [1.2, 1.55, 1.9], FZ = 2.6, rim = { mat: M.stone, color: [1.75, 2.3, 2.8] as RGB };
  // Front block and pavilions.
  bx(c, M.stone, F, -0.4, 0, FZ - 2.6, 9.6, 5, 5.2, CRD);
  bx(c, M.stone, F, -0.4, 5, FZ - 2.7, 9.4, 7, 5.0, CR);
  for (let y = 0.7; y < 4.8; y += 0.55) bx(c, M.stone, F, -0.4, y, FZ + 0.01, 9.6, 0.06, 0.04, [0.8, 1.0, 1.2]);
  bx(c, M.stone, F, -0.4, 11.9, FZ - 2.5, 9.8, 0.4, 5.6, CRD);
  plate(c, R.tdw, F(-0.4, 11.35, FZ + 0.08), 8.6, 0.85);
  bx(c, M.stone, F, -0.4, 12.3, FZ - 2.7, 9.4, 1.4, 5.0, CR);
  // Ground-floor arcade: five arched doors (lit foyer), poster cases on the piers, steps.
  for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 1.95;
    bx(c, M.dark, F, x, 0.3, FZ + 0.01, 1.3, 2.6, 0.04);
    archHead(c.b, M.dark, F(x, 2.9, FZ + 0.01), 1.3, false, 0.01);
    if (i === 1) c.b.wearWindow(F(x, 1.75, FZ + 0.02), 1.3, 2.9, true); else plate(c, R.foyer, F(x, 1.6, FZ + 0.05), 1.2, 2.5);
    archHead(c.b, M.stone, F(x, 2.9, FZ + 0.02), 1.8, false, 0, CRD);
    if (i < 4) { bx(c, M.darkWood, F, x + 0.98, 0.8, FZ + 0.06, 0.5, 1.6, 0.08, [0.4, 0.3, 0.26]); plate(c, i % 2 ? R.posterB : R.poster, F(x + 0.98, 1.6, FZ + 0.11), 0.42, 1.45); }
  }
  for (let i = 0; i < 2; i++) bx(c, M.stone, F, -0.4, 0, FZ + 0.4 - i * 0.2, 10 - i * 0.5, 0.15 * (i + 1), 0.8 + i * 0.4, CRD);
  for (const x of [-5.4, 4.6]) {
    cy(c, M.iron, F(x, 1.5, FZ + 1.1), 0.07, 0.12, 3.0, 6, C.iron);
    for (const d of [-0.4, 0, 0.4]) c.b.geo(M.lampGlass, cached('kd-globe', () => new SphereGeometry(0.15, 6, 4)), F(x + d, 3.1 + (d ? 0 : 0.3), FZ + 1.1));
    c.b.box(M.iron, F(x, 3.0, FZ + 1.1), 0.9, 0.06, 0.06, C.iron);
  }
  // Balcony on consoles over the arcade (one run broken off).
  bx(c, M.stone, F, -0.4, 5.0, FZ + 0.45, 9.4, 0.25, 0.9, CRD);
  for (let x = -4.9; x < 4.2; x += 0.32) if (x < 0.8 || x > 2.2) cy(c, M.stone, F(x, 5.6, FZ + 0.82), 0.06, 0.08, 0.7, 5, CR);
  bx(c, M.stone, F, -2.05, 5.95, FZ + 0.82, 5.8, 0.14, 0.24, CRD);
  bx(c, M.stone, F, 3.3, 5.95, FZ + 0.82, 1.9, 0.14, 0.24, CRD);
  // Piano nobile: five tall arched windows between paired columns, oculi above.
  for (let i = 0; i < 5; i++) arch(c, F(-4.4 + i * 1.95, 8.2, FZ), 1.1, 3.4, 0.35, i === 3 ? 2 : 0, rim);
  for (let i = 0; i < 6; i++) for (const d of [-0.18, 0.18]) cy(c, M.stone, F(-5.38 + i * 1.95 + d, 7.95, FZ + 0.18), 0.13, 0.15, 5.6, 8, CR);
  // Attic: balustrade, statues over the pairs, the crowned centre group.
  for (let i = 0; i < 6; i++) if (i !== 4) figure(c, -5.38 + i * 1.95, 13.7, FZ - 0.3, 1.6, CRD);
  bx(c, M.stone, F, -0.4, 13.7, FZ - 0.6, 2.6, 2.2, 1.2, CR);
  c.b.geo(M.stone, cached('kd-tdw-crown', () => new CircleGeometry(1.3, 10, 0, Math.PI)), F(-0.4, 15.9, FZ - 0.0), CR);
  figure(c, -0.4, 15.9, FZ - 0.6, 2.4, [0.6, 0.85, 0.75], M.enamel);
  // Left pavilion: narrow, a slim turret with a lantern spire.
  bx(c, M.stone, F, -5.4, 0, FZ - 2.4, 1.2, 14, 5.4, CR);
  bx(c, M.stone, F, -5.4, 14, FZ - 0.6, 1.4, 1.6, 1.4, CRD);
  cy(c, M.slate, F(-5.4, 16.3, FZ - 0.6), 0.25, 0.8, 1.4, 8, C.slate);
  cy(c, M.stone, F(-5.4, 17.4, FZ - 0.6), 0.35, 0.35, 0.8, 8, CRD);
  cy(c, M.slate, F(-5.4, 18.9, FZ - 0.6), 0.02, 0.42, 2.2, 8, C.slate);
  // Right pavilion: wider, its side gable, the tall lantern tower over the corner.
  bx(c, M.stone, F, 4.9, 0, FZ - 2.6, 2.2, 5, 5.6, CRD);
  bx(c, M.stone, F, 4.9, 5, FZ - 2.6, 2.2, 9.5, 5.4, CR);
  arch(c, F(4.9, 2.6, FZ + 0.2), 1.1, 2.2, 0.3, 0, rim);
  arch(c, F(4.9, 8.2, FZ + 0.2), 1.1, 3.4, 0.3, 1, rim);
  for (const [y, h] of [[2.6, 2.2], [8.2, 2.6]] as const) row(c, F, -2.4, 2.4, 6.01, y, 2, 0.9, h, true, 0.3, rim, Math.PI / 2);
  pediment(c, M.stone, F(6.0, 14.5, FZ - 2.6, Math.PI / 2), 5.4, 2.2, 0.4, CR);
  c.b.geo(M.slate, frustum(2.2, 5.4, 2.2, 0.3, 5.4), F(4.9, 14.5, FZ - 2.6), C.slate);
  bx(c, M.stone, F, 4.9, 14.5, FZ - 0.4, 1.8, 2.0, 1.8, CR);
  c.b.geo(M.slate, frustum(2.0, 2.0, 1.6, 0.9, 0.9), F(4.9, 16.5, FZ - 0.4), C.slate);
  cy(c, M.stone, F(4.9, 18.5, FZ - 0.4), 0.5, 0.5, 1.2, 8, CRD);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; bx(c, M.dark, F, 4.9 + Math.sin(a) * 0.51, 18.1, FZ - 0.4 + Math.cos(a) * 0.51, 0.3, 0.7, 0.3, undefined, a); }
  cy(c, M.slate, F(4.9, 20.4, FZ - 0.4), 0.02, 0.6, 2.6, 8, C.slate);
  // The stage house behind: brick and half-timbered gables (east and west), slate roof.
  bx(c, M.stone, F, 0, 0, -l.hz + 1.7, 11, 15, 3.4, CRD);
  c.b.geo(M.slate, frustum(11, 3.6, 3.2, 11, 0.2), F(0, 15, -l.hz + 1.7), C.slate);
  for (const s of [-1, 1]) timberGable(c, F(s * 5.52, 15, -l.hz + 1.7, (s * Math.PI) / 2), 3.4, 3.1);
  c.b.geo(M.slate, frustum(9.4, 5.0, 2.4, 8, 1.2), F(-0.4, 13.7, FZ - 2.7), C.slate);
  // Wear: the fallen statue and balustrade on the pavement, rubble, ivy on the left pavilion.
  figure(c, 1.6, 0.25, FZ + 1.2, 1.4, CRD);
  rubble(c, F, 0.6, 2.8, FZ + 1.1, 0.5, 6, CR, 3);
  rubble(c, F, 4, 5.8, FZ + 1.0, 0.6, 4, CR);
  // 2026-11-19: small bills beside the right pavilion's door, a slipped patch on the stage-house roof (reveal).
  bills(c, F(4.9, 0, FZ + 0.21), [['variete', -0.82, 1.6, 0.9], ['kabarett', 0.82, 1.62, 0.9, 0.04]]);
  scraps(c, F(0, 0, FZ + 0.01), [['revue', -3.42, 0.95, 0.35, 0.4, [0, 0.55, 1, 1]], ['boxen', 0.48, 0.9, 0.3, 0.35, [0.1, 0.6, 1, 1]]]);
  battens(c, slope(c, -3, 15, -l.hz + 1.7 + 1.8, 1.7, 3.2, 0.45), 1.8, 1.2, M.slate, C.slate);
  creeper(c, F, -6, -4.8, 1, 9, FZ + 0.35, 8);
  c.b.shadowBox(F(-0.4, 7, FZ - 2.6), 12, 14, 5.6);
  c.b.shadowBox(F(0, 8.5, -l.hz + 1.7), 11, 17, 3.4);
}

// ---------------------------------------------------------------- Gloria-Palast (Romanisches Haus I, cinema 1926)

/**
 * Gloria-Palast in the first Romanisches Haus (Franz Schwechten, 1896; cinema from 1926), from the photo of about 1925:
 * rough grey stone, neo-Romanesque. Cues: the balustraded café terrace* with the CAFÉ · CONDITOREI · DIELE band*, the
 * cinema door with its canopy, posters and the PREMIERE band*, one letter of GLORIA in each first-floor arch and of
 * PALAST in the second (5 to 9 m), the dwarf gallery under the eaves, the round corner towers with pointed slate spires,
 * the middle gable with the rose window, the steep slate roof with GLORIA-PALAST on its ridge (reveal). Worn: a letter
 * fallen out, a broken terrace run, a tower spire lost its tip, rubble.
 */
export function gloriapalast(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), GR: RGB = [0.82, 1.18, 1.95], GRD: RGB = [0.62, 0.9, 1.5], hx = l.hx, FZ = l.hz - 1.3, D = FZ + l.hz, cz = FZ - D / 2, H = 12;
  bx(c, M.stucco, F, 0, 0, cz, hx * 2 - 0.4, H, D, GR);
  for (let y = 0.8; y < 4; y += 0.5) bx(c, M.stucco, F, 0, y, FZ + 0.01, hx * 2 - 0.4, 0.05, 0.04, [0.4, 0.55, 0.9]);
  bx(c, M.stucco, F, 0, 4.0, FZ + 0.1, hx * 2 - 0.2, 0.4, 0.3, GRD);
  bx(c, M.stucco, F, 0, H - 0.2, cz, hx * 2, 0.5, D + 0.3, GRD);
  c.b.geo(M.slate, frustum(hx * 2 - 0.4, D, 4.6, hx * 2 - 4, 0.3), F(0, H + 0.3, cz), C.slate);
  plate(c, R.gloria, F(0, H + 4.6, cz + 0.12), 6.6, 0.9);
  plate(c, R.gloria, F(0, H + 4.6, cz - 0.12, Math.PI), 6.6, 0.9);
  c.b.box(M.iron, F(0, H + 4.1, cz), 6.4, 0.1, 0.1, C.iron);
  // Ground floor: café windows (lit), the cinema door with a canopy in the middle, the café band.
  const xs = [-3.4, -1.7, 1.7, 3.4].map((x) => (x * (hx - 1.4)) / 4.1);
  for (const x of xs) { bx(c, M.dark, F, x, 0.5, FZ + 0.01, 1.2, 2.2, 0.04); plate(c, R.cafeLit, F(x, 1.6, FZ + 0.04), 1.1, 2.0); archHead(c.b, M.stucco, F(x, 2.7, FZ + 0.03), 1.4, false, 0, GRD); }
  bx(c, M.dark, F, 0, 0, FZ + 0.01, 1.8, 2.9, 0.04);
  plate(c, R.foyer, F(0, 1.45, FZ + 0.05), 1.7, 2.8);
  bx(c, M.iron, F, 0, 3.0, FZ + 0.7, 3.0, 0.25, 1.4, [0.3, 0.3, 0.34]);
  plate(c, R.kino, F(0, 3.12, FZ + 1.41), 3.0, 0.24);
  bulbs(c, F(0, 2.96, FZ + 1.41), 3.0, R.bulbW, 0.12);
  plate(c, R.cafe, F(0, 3.62, FZ + 0.14), hx * 2 - 2.2, 0.42);
  for (const s of [-1, 1]) { bx(c, M.darkWood, F, s * 1.35, 0.6, FZ + 0.08, 0.5, 1.6, 0.08, [0.4, 0.3, 0.26]); plate(c, s < 0 ? R.poster : R.posterB, F(s * 1.35, 1.4, FZ + 0.13), 0.42, 1.45); }
  // The café terrace: a low balustrade on the pavement edge (one run broken), tables.
  bx(c, M.stucco, F, 0, 0, FZ + 0.65, hx * 2 - 0.6, 0.15, 1.3, GRD);
  for (let x = -hx + 0.5; x < hx - 0.4; x += 0.3) if (Math.abs(x) > 1.6 && !(x > 2.4 && x < 3.4)) cy(c, M.stucco, F(x, 0.55, l.hz - 0.25), 0.06, 0.08, 0.8, 5, GR);
  for (const [x0, x1] of [[-hx + 0.4, -1.6], [1.6, 2.4]] as const) bx(c, M.stucco, F, (x0 + x1) / 2, 0.95, l.hz - 0.25, x1 - x0, 0.12, 0.22, GRD);
  for (const x of [-hx + 1.6, hx - 1.4]) { cy(c, M.darkWood, F(x, 0.85, FZ + 0.7), 0.3, 0.3, 0.05, 8, [0.5, 0.34, 0.28]); cy(c, M.iron, F(x, 0.55, FZ + 0.7), 0.03, 0.03, 0.6, 4, C.iron); }
  // First and second floor: arcades with the letters, a dwarf gallery under the eaves.
  for (let i = 0; i < 6; i++) {
    const x = -hx + 1.7 + (i * (hx * 2 - 3.4)) / 5;
    for (const [y, r] of [[5.6, R.lPalast], [8.3, R.lGloria]] as const) {
      bx(c, M.dark, F, x, y - 1.0, FZ + 0.01, 0.95, 1.6, 0.04);
      archHead(c.b, M.dark, F(x, y + 0.6, FZ + 0.01), 0.95, false, 0.01);
      archHead(c.b, M.stucco, F(x, y + 0.6, FZ + 0.02), 1.25, false, 0, GRD);
      const lost = y > 8 && i === 4;
      if (!lost) c.b.geo(atlas(c), cached(`kd-letter${r[0]},${i}`, () => remap(new PlaneGeometry(1, 1), [r[0] + (i * r[2]) / 6, r[1], r[2] / 6, r[3]])), F(x, y - 0.1, FZ + 0.05).multiply(new Matrix4().makeScale(0.85, 1.0, 1)));
      cy(c, M.stucco, F(x - 0.6, y - 0.2, FZ + 0.12), 0.08, 0.08, 1.6, 6, GRD);
    }
  }
  for (let i = 0; i < 12; i++) { const x = -hx + 1.3 + (i * (hx * 2 - 2.6)) / 11; bx(c, M.dark, F, x, 10.3, FZ + 0.01, 0.4, 0.9, 0.04); archHead(c.b, M.dark, F(x, 11.2, FZ + 0.01), 0.4, false, 0.01); }
  // Middle gable with the rose window, two dormers.
  const gm = F(0, H + 0.3, FZ - 0.2);
  c.b.geo(M.stucco, frustum(4.6, 0.8, 4.2, 0.02, 0.8), gm, GR);
  c.b.geo(M.dark, cached('kd-rose', () => new CircleGeometry(0.75, 12)), sub(gm, 0, 1.7, 0.42));
  c.b.geo(M.stucco, cached('kd-rosering', () => new TorusGeometry(0.8, 0.1, 4, 14)), sub(gm, 0, 1.7, 0.42), GRD);
  for (const s of [-1, 1]) { bx(c, M.stucco, F, s * (hx - 3.2), H + 0.3, FZ - 0.8, 1.0, 1.2, 0.8, GR); c.b.geo(M.slate, frustum(1.2, 1.0, 0.7, 1.2, 0.05), F(s * (hx - 3.2), H + 1.5, FZ - 0.8), C.slate); }
  // Round corner towers on the front with pointed slate spires (the right one lost its tip).
  for (const s of [-1, 1]) {
    const tx = s * (hx - 0.95), tz = FZ - 0.6, TR = 0.95;
    cy(c, M.stucco, F(tx, 7.5, tz), TR, TR, 15, 12, GR);
    for (const y of [5.6, 8.3, 11.2]) arch(c, F(tx + s * 0.0, y, tz + TR + 0.01), 0.55, 1.1, 0.2, 2);
    cy(c, M.stucco, F(tx, 15.15, tz), TR + 0.15, TR + 0.15, 0.3, 12, GRD);
    if (s < 0) cy(c, M.slate, F(tx, 15.3 + 2.3, tz), 0.03, TR + 0.1, 4.6, 12, C.slate);
    else { cy(c, M.slate, F(tx, 15.3 + 1.4, tz), 0.45, TR + 0.1, 2.8, 12, C.slate); bx(c, M.iron, F, tx + 0.2, 18, tz, 0.06, 1.0, 0.06, C.iron, 0, 0, 0.4); }
  }
  // 2026-11-19: film posters on both side walls, a slipped patch of the steep slate roof beside the gable.
  for (const s of [-1, 1]) {
    const sm = F(s * (hx - 0.2 + 0.01), 0, -1.0, (s * Math.PI) / 2), z = (zz: number): number => -s * zz;
    bills(c, sm, [['kino', z(-0.9), 1.65, 1.2], [s > 0 ? 'revue' : 'boxen', z(-0.25), 1.6, 1.15, 0.03], ['sechstage', z(0.45), 1.65, 1.2]]);
    scraps(c, sm, [['kabarett', z(1.2), 1.4, 0.45, 0.6, [0, 0.4, 0.9, 1]]]);
  }
  battens(c, slope(c, 3.5, H + 0.3, FZ, 2.7, 4.6, 0.3), 1.1, 1.0, M.slate, C.slate);
  // Wear: rubble from the broken terrace and the spire, the lost letter on the pavement.
  rubble(c, F, 2.2, 3.8, l.hz - 0.6, 0.3, 6, GR, 2);
  rubble(c, F, -hx + 0.4, -hx + 1.8, FZ + 0.8, 0.4, 3, GR);
  c.b.shadowBox(F(0, H / 2, cz), hx * 2, H + 4, D);
}

// ---------------------------------------------------------------- Marmorhaus (1913)

/**
 * Marmorhaus (Hans Toebelmann, 1913), Kurfürstendamm, from a later photo of the surviving front (no usable pre-1930
 * photo fetched): the flat front of white Silesian marble, a projecting plain middle bay, side bays with window strips
 * through two floors between fluted pilasters, MARMORHAUS across the top; the cinema entrance with a flat canopy and bulbs below. It stands on the
 * south side of the Ku'damm, so the game camera sees its back: the plain rear wall of the cinema hall with poster cases
 * (Caligari opened here on 26 February 1920)*, its roof, and the name on a double-sided roof sign (the camera cue). Worn: broken marble panels, boarded windows, rubble.
 */
export function marmorhaus(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), WH: RGB = [1.25, 1.85, 3.4], WHD: RGB = [0.95, 1.4, 2.6], BK: RGB = [0.78, 1.0, 1.5], hx = l.hx, hz = l.hz, H = 13, FZ = hz - 0.3;
  // Street block (front, north) and the low cinema hall behind it (toward the camera).
  bx(c, M.stucco, F, 0, 0, FZ - 2.6, hx * 2 - 0.2, H, 5.2, WH);
  bx(c, M.stucco, F, 0, 0, -hz + 1.4, hx * 2 - 1.4, 7.5, 2.8, BK);
  c.b.geo(M.slate, frustum(hx * 2 - 1.4, 2.9, 1.4, hx * 2 - 1.4, 0.2), F(0, 7.5, -hz + 1.4), C.slate);
  c.b.geo(M.slate, frustum(hx * 2 - 0.2, 5.2, 1.8, hx * 2 - 2.4, 2.6), F(0, H, FZ - 2.6), C.slate);
  // Marble front: panels with veins, the middle bay projecting with pilaster strips, MARMORHAUS at the top.
  for (let x = -hx + 1.2; x < hx - 0.6; x += 2.4) for (let y = 4.6; y < H - 0.6; y += 2.1) if (c.rng.next() > 0.08) plate(c, R.marble, F(x, y + 1.0, FZ + 0.02), 2.36, 2.06);
  bx(c, M.stucco, F, 0, 4.4, FZ + 0.25, 4.6, H + 0.6 - 4.4, 0.5, WH);
  bx(c, M.stucco, F, 0, H - 0.3, FZ + 0.1, hx * 2, 0.6, 0.6, WH);
  plate(c, R.marmor, F(0, H - 1.25, FZ + 0.56), 4.4, 0.75);
  // Side bays: tall window strips through two floors between fluted pilasters with capitals, a row of small top windows.
  for (const s of [-1, 1]) {
    for (const x of [s * 3.6, s * 5.6]) {
      bx(c, M.dark, F, x, 4.9, FZ + 0.03, 1.1, 6.0, 0.04);
      for (let k = 0; k < 4; k++) plate(c, k === 1 && s > 0 ? R.pane : R.paneDark, F(x, 5.65 + k * 1.5, FZ + 0.06), 1.0, 1.44);
    }
    for (const x of [s * 2.6, s * 4.6, s * 6.6]) {
      for (const d of [-0.12, 0, 0.12]) bx(c, M.stucco, F, x + d, 4.6, FZ + 0.1, 0.08, 6.6, 0.12, WHD);
      bx(c, M.stucco, F, x, 11.2, FZ + 0.12, 0.6, 0.35, 0.25, WH);
    }
    row(c, F, s * 2.8, s * (hx - 0.3), FZ, 12.0, 2, 1.1, 0.9, false, 0.2);
  }
  // Middle bay: plain marble field, one window over the canopy.
  for (let y = 5.2; y < H - 2; y += 1.4) plate(c, R.marble, F(0, y + 0.7, FZ + 0.51), 4.4, 1.38);
  win(c, F(0, 6.0, FZ + 0.52), 2.0, 1.4, 0.3);
  // Ground floor: the cinema entrance with a flat canopy and bulbs, display windows, posters.
  bx(c, M.stucco, F, 0, 0, FZ + 0.02, hx * 2, 4.4, 0.2, WHD);
  bx(c, M.dark, F, 0, 0, FZ + 0.13, 4.2, 3.1, 0.04);
  plate(c, R.foyer, F(0, 1.55, FZ + 0.17), 4.0, 3.0);
  bx(c, M.iron, F, 0, 3.3, FZ + 1.2, 6, 0.35, 2.0, [0.3, 0.3, 0.34]);
  bulbs(c, F(0, 3.36, FZ + 2.21), 6, R.bulbW, 0.16);
  plate(c, R.kino, F(0, 3.78, FZ + 2.2), 5.2, 0.42);
  for (const s of [-1, 1]) { bx(c, M.dark, F, s * 4.6, 0.6, FZ + 0.13, 2.4, 2.4, 0.04); plate(c, s < 0 ? R.caligari : R.posterB, F(s * 4.6 - s * 0.6, 1.8, FZ + 0.17), 0.9, s < 0 ? 1.1 : 1.9); win(c, F(s * 4.6 + s * 0.5, 1.8, FZ + 0.15), 1.1, 2.2, 0.6, 1); }
  // The camera side: plain rear wall, the cinema's back with an exit, the name on a double-sided roof sign.
  row(c, F, -hx + 0.8, hx - 0.8, FZ - 5.2, 10.4, 4, 1.0, 1.4, false, 0.1, undefined, Math.PI);
  for (let x = -hx + 2; x < hx - 1; x += 3) win(c, F(x, 4.8, -hz + 2.81 - 2.8 - 0.02, Math.PI), 1.2, 1.4, 0.15, c.rng.next() < 0.3 ? 1 : 0);
  bx(c, M.dark, F, 2.8, 0, -hz - 0.02, 1.4, 2.4, 0.04);
  for (const x of [-4.5, 0.2]) { bx(c, M.darkWood, F, x, 0.6, -hz - 0.03, 1.1, 1.6, 0.06, [0.3, 0.24, 0.2]); plate(c, x < 0 ? R.caligari : R.poster, F(x, 1.4, -hz - 0.07, Math.PI), 0.9, 1.3); }
  const sm = F(0, H + 1.9, FZ - 2.6);
  for (const x of [-2.6, 2.6]) c.b.box(M.iron, sub(sm, x, -0.9, 0), 0.1, 1.9, 0.1, C.iron);
  plate(c, R.marmor, sub(sm, 0, 0.3, 0.06), 6.4, 1.1);
  plate(c, R.marmor, sub(sm, 0, 0.3, -0.06, Math.PI), 6.4, 1.1);
  bulbs(c, sub(sm, 0, -0.32, -0.08, Math.PI), 6.4, R.bulbW, 0.14);
  // 2026-11-19: the back wall of the cinema hall is a bill board (the camera side); a shutter hangs off its back window.
  const back = F(0, 0, -hz - 0.03, Math.PI);
  bills(c, back, [['kino', 2.3, 1.6, 1.2], ['revue', 1.6, 1.58, 1.15, -0.03], ['boxen', -1.4, 1.62, 1.2], ['variete', -4.4, 1.6, 1.15, 0.04], ['sechstage', -5.1, 1.62, 1.2]]);
  scraps(c, back, [['kabarett', 3.0, 1.3, 0.45, 0.6, [0, 0.4, 0.9, 1]], ['kino', -2.1, 2.1, 0.4, 0.35, [0, 0, 1, 0.4]]]);
  shutter(c, F(1, 4.8, -hz - 0.04, Math.PI), 1.2, 1.4, 1);
  // Wear: fallen marble panels and rubble at both feet.
  rubble(c, F, -hx + 1, -1.5, FZ + 0.12, 0.08, 5, WH, 3);
  for (let i = 0; i < 3; i++) c.b.geo(atlas(c), regionGeo(R.marble), F(c.rng.range(2, hx - 1), 0.05, FZ + c.rng.range(0.8, 1.6), c.rng.range(0, 3), -Math.PI / 2).multiply(new Matrix4().makeScale(1.0, 0.8, 1)));
  rubble(c, F, -hx + 1, hx - 1, -hz + 0.4, 0.3, 6, BK);
  c.b.shadowBox(F(0, H / 2, FZ - 2.6), hx * 2, H, 5.2);
  c.b.shadowBox(F(0, 4, -hz + 1.4), hx * 2 - 1.4, 8, 2.8);
}

// ---------------------------------------------------------------- Café des Westens (house of 1890s)

/**
 * The house of the Café des Westens („Café Größenwahn“), Kurfürstendamm 18/19, corner Joachimsthaler Straße, from the
 * photo of the entrance (about 1910): a Wilhelminian stucco corner house. Cues: the wrought-iron front garden with its
 * ornate CAFÉ gate arch and the pitched glass canopy on iron posts*, the round-arched door between columns with a globe
 * lamp*, the oval CAFÉ DES WESTENS sign*, the box sign at the corner*, BILLARDSÄLE and SPIELSÄLE over the first floor,
 * the menu board*; above: bay windows and balconies, the corner bay with its dome (reveal). Worn: the café closed in
 * 1915, its signs faded and hanging; boarded windows, a fallen balcony, rubble.
 */
export function cafewestens(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), ST: RGB = [1.25, 1.7, 2.45], SD: RGB = [0.98, 1.32, 1.9], hx = l.hx, hz = l.hz, FZ = hz - 2.4, H = 15, rim = { mat: M.stucco, color: [1.4, 1.9, 2.7] as RGB };
  const cz = (FZ - hz) / 2;
  bx(c, M.stucco, F, 0, 0, cz, hx * 2, 4.6, FZ + hz, SD);
  bx(c, M.stucco, F, 0, 4.6, cz, hx * 2 - 0.2, H - 4.6, FZ + hz - 0.2, ST);
  for (let y = 0.8; y < 4.4; y += 0.55) bx(c, M.stucco, F, -0.5, y, FZ + 0.01, hx * 2 - 1, 0.05, 0.04, [0.7, 0.85, 1.1]);
  bx(c, M.stucco, F, 0, 4.4, FZ + 0.12, hx * 2 + 0.1, 0.45, 0.35, ST);
  bx(c, M.stucco, F, 0, H - 0.4, cz, hx * 2 + 0.4, 0.6, FZ + hz + 0.4, ST);
  c.b.geo(M.slate, frustum(hx * 2, FZ + hz, 3.2, hx * 2 - 4.5, Math.max(0.5, FZ + hz - 4.5)), F(0, H + 0.2, cz), C.slate);
  // Upper floors: windows with stucco hoods, two bay windows (Erker) with balconies on top; one balcony fallen.
  for (const y of [6.3, 9.2, 12.1]) row(c, F, -hx, hx - 2.6, FZ, y, 4, 1.1, 1.9, false, 0.25, rim);
  for (const ex of [-3.2, 1.0]) {
    bx(c, M.stucco, F, ex, 4.85, FZ + 0.6, 2.2, 7.4, 1.2, ST);
    for (const y of [6.3, 9.2]) win(c, F(ex, y, FZ + 1.21), 1.3, 1.9, 0.3, 0);
    if (ex < 0) { bx(c, M.stucco, F, ex, 12.25, FZ + 0.7, 2.6, 0.2, 1.5, SD); for (let x = ex - 1.1; x <= ex + 1.1; x += 0.3) cy(c, M.iron, F(x, 12.7, FZ + 1.35), 0.025, 0.025, 0.8, 4, C.iron); }
  }
  // The corner bay on the Joachimsthaler Straße corner with its dome and lantern.
  const kx = hx - 1.2, kz = FZ - 0.2;
  cy(c, M.stucco, F(kx, (H + 4.6) / 2 + 0.6, kz), 1.5, 1.5, H - 3.4, 10, ST);
  for (const y of [6.3, 9.2, 12.1]) for (const a of [0.2, 1.0]) win(c, F(kx + Math.sin(a) * 1.51, y, kz + Math.cos(a) * 1.51, a), 0.8, 1.7, 0.25);
  cy(c, M.stucco, F(kx, H + 0.6, kz), 1.6, 1.6, 0.6, 10, SD);
  c.b.geo(M.enamel, cached('kd-cw-dome', () => new SphereGeometry(1.55, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)), F(kx, H + 0.9, kz).multiply(new Matrix4().makeScale(1, 1.5, 1)), C.copper);
  cy(c, M.enamel, F(kx, H + 3.5, kz), 0.25, 0.3, 0.7, 6, C.copper);
  cy(c, M.enamel, F(kx, H + 4.3, kz), 0.02, 0.2, 0.9, 6, C.copper);
  // Ground floor: café windows, the arched door between columns with the globe lamp, menu board.
  for (const x of [-hx + 1.2, -hx + 3.0]) { bx(c, M.dark, F, x, 0.6, FZ + 0.01, 1.5, 2.8, 0.04); plate(c, R.cafeLit, F(x, 2.0, FZ + 0.04), 1.4, 2.6); }
  const dx = 1.6;
  bx(c, M.darkWood, F, dx, 0, FZ + 0.01, 1.4, 2.9, 0.06, [0.34, 0.24, 0.2]);
  archHead(c.b, M.darkWood, F(dx, 2.9, FZ + 0.01), 1.4, false, 0.03, [0.34, 0.24, 0.2]);
  archHead(c.b, M.stucco, F(dx, 2.9, FZ + 0.02), 2.0, false, 0, SD);
  for (const s of [-1, 1]) cy(c, M.stucco, F(dx + s * 0.95, 1.8, FZ + 0.25), 0.18, 0.2, 3.6, 8, ST);
  c.b.geo(M.lampGlass, cached('kd-globe2', () => new SphereGeometry(0.22, 8, 5)), F(dx, 3.75, FZ + 0.7));
  c.b.box(M.iron, F(dx, 3.95, FZ + 0.4), 0.05, 0.05, 0.7, C.iron);
  bx(c, M.darkWood, F, dx + 1.6, 0.6, FZ + 0.06, 0.9, 1.7, 0.06, [0.3, 0.24, 0.2]);
  plate(c, R.cafe, F(dx + 1.6, 1.45, FZ + 0.1, 0, 0, Math.PI / 2), 1.5, 0.3);
  // Signs: the oval sign over the canopy, the box sign at the corner (hanging askew), the hall signs.
  plate(c, R.westens, F(-1.6, 4.15, FZ + 1.1, 0, -0.15), 3.6, 0.95);
  bx(c, M.iron, F, -1.6, 4.6, FZ + 0.6, 3.0, 0.06, 1.0, C.iron);
  const bs = F(hx - 0.2, 5.4, FZ + 0.9, 0, 0, 0.08);
  c.b.box(M.darkWood, bs, 0.15, 1.25, 1.25, [0.25, 0.2, 0.18]);
  for (const s of [-1, 1]) plate(c, R.vcafe, sub(bs, s * 0.08, 0, 0, (s * Math.PI) / 2), 1.15, 1.15);
  c.b.box(M.iron, F(hx - 0.55, 6.35, FZ + 0.9), 0.8, 0.06, 0.06, C.iron);
  plate(c, R.billard, F(-3.2, 5.35, FZ + 1.23), 2.1, 0.42);
  plate(c, R.spiel, F(1.0, 5.35, FZ + 1.23), 2.0, 0.42);
  // The front garden: wrought-iron fence on a low wall, the gate arch with CAFÉ, the pitched glass canopy on posts.
  const gz = hz - 0.25, gx0 = -hx + 0.3, gx1 = dx - 0.9;
  bx(c, M.stucco, F, (gx0 + gx1) / 2, 0, gz, gx1 - gx0, 0.45, 0.3, SD);
  for (let x = gx0 + 0.1; x < gx1; x += 0.14) if (Math.abs(x + 1.6) > 0.7) c.b.box(M.iron, F(x, 1.25, gz), 0.03, 1.6, 0.03, C.iron);
  for (const y of [0.6, 1.95]) bx(c, M.iron, F, (gx0 + gx1) / 2, y, gz, gx1 - gx0, 0.05, 0.05, C.iron);
  for (const x of [gx0, gx1]) bx(c, M.stucco, F, x, 0, gz, 0.4, 2.2, 0.4, SD);
  for (const s of [-1, 1]) bx(c, M.iron, F, -1.6 + s * 0.7, 0, gz, 0.12, 2.6, 0.12, C.iron);
  archRib(c, M.iron, F(-1.6, 2.4, gz), 0.7, 0.08, 0.08, C.iron, 6);
  plate(c, R.cafe, F(-1.6, 2.65, gz + 0.06), 1.1, 0.24);
  for (const x of [gx0 + 0.2, gx1 - 0.2, -1.6]) cy(c, M.iron, F(x, 1.5, gz - 0.2), 0.05, 0.05, 3.0, 5, C.iron);
  const cm = F((gx0 + gx1) / 2, 3.0, (FZ + gz) / 2 - 0.1);
  // The canopy: iron rafters and ridge, its glass all gone.
  const cd = gz - FZ + 0.2, ang = Math.atan2(0.9, cd / 2), sl = Math.hypot(0.9, cd / 2);
  c.b.box(M.iron, sub(cm, 0, 0.9, 0), gx1 - gx0, 0.08, 0.08, C.iron);
  for (const e of [-1, 1]) c.b.box(M.iron, sub(cm, 0, 0.02, (e * cd) / 2), gx1 - gx0, 0.08, 0.08, C.iron);
  for (let x = gx0; x <= gx1 + 0.01; x += (gx1 - gx0) / 6) for (const e of [-1, 1]) c.b.box(M.iron, sub(cm, x - (gx0 + gx1) / 2, 0.45, (e * cd) / 4, 0, e * ang), 0.05, 0.05, sl, C.iron);
  // Café tables in the garden, toppled chairs; rubble and the fallen balcony at the corner.
  for (const x of [-4.4, -3.0]) { cy(c, M.stucco, F(x, 0.78, (FZ + gz) / 2), 0.32, 0.32, 0.05, 8, [1.4, 1.6, 1.9]); cy(c, M.iron, F(x, 0.4, (FZ + gz) / 2), 0.03, 0.03, 0.76, 4, C.iron); }
  bx(c, M.darkWood, F, -2.4, 0, (FZ + gz) / 2 + 0.4, 0.45, 0.45, 0.45, [0.4, 0.28, 0.22], 0.6, 0, 1.4);
  bx(c, M.stucco, F, 4.2, 0, FZ + 1.2, 2.4, 0.3, 1.1, SD, 0.3);
  rubble(c, F, 3.2, hx - 0.4, FZ + 1.1, 0.6, 8, ST, 3);
  // 2026-11-19: cabaret bills by the door and the corner, timber props under the left bay window (its balcony fell).
  bills(c, F(0, 0, FZ + 0.01), [['kabarett', -1.0, 1.7, 1.2], ['variete', 4.4, 1.7, 1.2, 0.03], ['revue', 5.1, 1.65, 1.15, -0.03]]);
  scraps(c, F(0, 0, FZ + 0.01), [['kabarett', -0.3, 1.25, 0.4, 0.55, [0.1, 0.45, 1, 1]], ['boxen', -0.35, 2.35, 0.4, 0.3, [0, 0, 1, 0.3]]]);
  for (const dx of [-0.95, -0.35]) c.b.box(M.darkWood, F(-3.2 + dx, 2.4, FZ + 0.8, 0, 0.18), 0.16, 4.9, 0.16, TIMBER_POST);
  creeper(c, F, -hx + 0.2, -hx + 1.4, 1.5, 6, FZ + 0.3, 7);
  c.b.shadowBox(F(0, H / 2, cz), hx * 2, H, FZ + hz);
}
