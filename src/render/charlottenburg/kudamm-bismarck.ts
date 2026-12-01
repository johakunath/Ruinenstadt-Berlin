// Ku'damm step 4 sights: Schiller-Theater, Charlottenburger Tor and Rathaus Charlottenburg.
import { CircleGeometry, CylinderGeometry, Matrix4, SphereGeometry, TorusGeometry } from 'three';
import { C, type Ctx, type RGB, cached, tarp } from '../charlottenburg-world';
import { ENDS, archHead, frameOf, frustum, sub } from '../landmarks';
import { R, plate } from './kudamm-atlas';
import { OPEN_PARTS_CHTOR, bills, bx, creeper, cy, pediment, row, rubble, scraps, win } from './kudamm-helpers';

// ---------------------------------------------------------------- Schiller-Theater (1907)

/**
 * Schiller-Theater (Heilmann & Littmann, 1907), corner Grolmannstraße / Bismarckstraße, from the postcard of about
 * 1910: a plain reform-classical front in pale plaster. Cues: the doors with lanterns and the name band over them*,
 * the upper loggia of six columns behind a balustrade (5 to 9 m), round oculi on either side, the hipped slate roof
 * with an eyebrow dormer, the taller hall block and the gabled stage house behind (reveal). Worn: a column broken off,
 * boarded doors, rubble.
 */
export function schillertheater(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), PL: RGB = [1.3, 1.85, 2.75], PD: RGB = [1.02, 1.45, 2.15], hx = l.hx, hz = l.hz, FZ = hz - 0.6, H = 11, rim = { mat: M.stucco, color: PD };
  // Front block with the loggia recessed into its upper middle.
  bx(c, M.stucco, F, 0, 0, FZ - 2.4, hx * 2, 4.4, 4.8, PL);
  for (const s of [-1, 1]) bx(c, M.stucco, F, s * (hx + 3.9) / 2, 4.4, FZ - 2.4, hx - 3.9, H - 4.4, 4.8, PL);
  bx(c, M.stucco, F, 0, 4.4, FZ - 2.7, 7.8, H - 4.4, 4.2, PL);
  bx(c, M.stucco, F, 0, 8.6, FZ - 0.3, 7.8, H - 8.6, 0.6, PL);
  bx(c, M.stucco, F, 0, 0, FZ + 0.02, hx * 2, 0.7, 0.1, PD);
  bx(c, M.stucco, F, 0, H - 0.4, FZ - 2.4, hx * 2 + 0.4, 0.5, 5.2, PD);
  c.b.geo(M.slate, frustum(hx * 2, 5.0, 3.0, hx * 2 - 5, 0.4), F(0, H + 0.1, FZ - 2.4), C.slate);
  c.b.geo(M.slate, cached('kd-eyebrow', () => new CylinderGeometry(0.8, 0.8, 0.6, 8, 1, false, -Math.PI / 2, Math.PI)), F(0, H + 1.2, FZ - 1.2).multiply(new Matrix4().makeRotationX(Math.PI / 2)), C.slate);
  c.b.geo(M.dark, cached('kd-eyeglass', () => new CircleGeometry(0.55, 8, 0, Math.PI)), F(0, H + 1.0, FZ - 0.9));
  // Ground floor: three doors (lit, one boarded) under the name band, windows, lanterns.
  for (const x of [-1.8, 0, 1.8]) { bx(c, M.dark, F, x, 0.6, FZ + 0.01, 1.3, 2.5, 0.04); if (x === 1.8) c.b.wearWindow(F(x, 1.85, FZ + 0.02), 1.3, 2.5, true); else plate(c, R.foyer, F(x, 1.85, FZ + 0.05), 1.2, 2.4); }
  plate(c, R.schiller, F(0, 3.75, FZ + 0.06), 6.4, 0.6);
  row(c, F, -hx, -3.2, FZ, 2.2, 2, 1.1, 1.8, false, 0.2, rim);
  row(c, F, 3.2, hx, FZ, 2.2, 2, 1.1, 1.8, false, 0.2, rim);
  for (const x of [-3.0, 3.0]) { c.b.box(M.iron, F(x, 3.0, FZ + 0.35), 0.05, 0.05, 0.6, C.iron); c.b.geo(M.lampGlass, cached('kd-lantern', () => new CylinderGeometry(0.16, 0.12, 0.42, 6)), F(x, 2.75, FZ + 0.62)); }
  // Upper floor: the loggia of six columns behind a balustrade, oculi on either side.
  bx(c, M.dark, F, 0, 4.6, FZ - 0.6, 7.2, 4.0, 0.04);
  row(c, F, -3.4, 3.4, FZ - 0.58, 6.6, 5, 1.0, 2.4, false, 0.4);
  bx(c, M.stucco, F, 0, 4.4, FZ - 0.25, 7.8, 0.25, 0.8, PD);
  for (let i = 0; i < 6; i++) { const x = -3.4 + i * 1.36, br = i === 4; cy(c, M.stucco, F(x, 4.65 + (br ? 1.2 : 2.0), FZ - 0.05), 0.2, 0.24, br ? 2.4 : 4.0, 8, PL); }
  bx(c, M.stucco, F, 0, 8.65, FZ - 0.25, 7.8, 0.6, 0.8, PD);
  for (let x = -3.6; x <= 3.6; x += 0.3) cy(c, M.stucco, F(x, 5.0, FZ + 0.08), 0.05, 0.07, 0.7, 5, PL);
  bx(c, M.stucco, F, 0, 5.35, FZ + 0.08, 7.6, 0.12, 0.2, PD);
  for (const s of [-1, 1]) {
    c.b.geo(M.dark, cached('kd-oculus', () => new CircleGeometry(0.55, 10)), F(s * 5.2, 7.2, FZ + 0.02));
    c.b.geo(M.stucco, cached('kd-ocring', () => new TorusGeometry(0.6, 0.1, 4, 12)), F(s * 5.2, 7.2, FZ + 0.03), PD);
    row(c, F, s * 5.2 - 0.9, s * 5.2 + 0.9, FZ, 5.6, 1, 0.9, 1.4, false, 0.2);
  }
  // Hall block and the stage house with its gable to the front.
  bx(c, M.stucco, F, 0, 0, -1.2, hx * 2 - 1.4, 14.5, 3.6, PD);
  c.b.geo(M.slate, frustum(hx * 2 - 1.2, 4.0, 2.6, hx * 2 - 6, 0.3), F(0, 14.5, -1.2), C.slate);
  bx(c, M.stucco, F, 0, 0, -hz + 1.6, 10.5, 17, 3.2, PL);
  pediment(c, M.stucco, F(0, 17, -hz + 1.6), 10.5, 2.8, 3.2, PL);
  c.b.geo(M.slate, frustum(11.0, 3.5, 2.95, 0.02, 3.5, ENDS), F(0, 17.02, -hz + 1.6), C.slate);
  row(c, F, -4.5, 4.5, -hz + 3.21, 15, 4, 0.8, 1.2, false, 0.1);
  // Wear: the broken column's drum and rubble; ivy.
  cy(c, M.stucco, F(2.4, 0.25, FZ + 0.4).multiply(new Matrix4().makeRotationZ(Math.PI / 2)), 0.22, 0.22, 1.4, 8, PL);
  rubble(c, F, 1.2, 4, hz - 0.3, 0.3, 6, PL, 2);
  // 2026-11-19: bills between the doors and the windows, a tarp hung where the loggia column broke.
  bills(c, F(0, 0, FZ + 0.01), [['boxen', -2.75, 1.6, 1.15], ['sechstage', -3.45, 1.62, 1.15, 0.03], ['variete', 2.75, 1.6, 1.15, -0.03], ['kino', 3.45, 1.62, 1.15], ['revue', -7.65, 1.6, 1.0], ['zoo', 7.65, 1.62, 1.0]]);
  scraps(c, F(0, 0, FZ + 0.01), [['kabarett', -7.7, 2.45, 0.4, 0.35, [0, 0, 1, 0.35]], ['weissewoche', 7.7, 0.95, 0.4, 0.4, [0, 0.6, 1, 1]]]);
  tarp(c, F(4.08, 8.6, FZ + 0.1), 1.25, 2.7);
  creeper(c, F, hx - 1.6, hx - 0.2, 1, 8, FZ + 0.1, 8);
  c.b.shadowBox(F(0, H / 2, FZ - 2.4), hx * 2, H, 4.8);
  c.b.shadowBox(F(0, 8, -hz + 2.4), hx * 2 - 1.4, 17, 4.8);
}

// ---------------------------------------------------------------- Charlottenburger Tor (1908)

/**
 * Charlottenburger Tor (Bernhard Schaede, 1907–1909), from the postcard of about 1910, the 1945 photo and later ones: two
 * open sandstone colonnade halves either side of the Chaussee, each on a high plinth, closed toward the road by a pylon
 * with the bronze statue (Friedrich I and Sophie Charlotte) on a pedestal before it, crowned by an aedicula with an
 * urn finial; a tall candelabrum on each plinth. Cues: plinth, columns and the bronze figures (to 6 m)*, the lanterns*;
 * the crowns (reveal). Worn: shell holes, a fallen column drum, rubble against the plinth.
 */
export function chtor(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), SS: RGB = [1.3, 1.75, 2.4], SD: RGB = [1.02, 1.38, 1.9], BR: RGB = [0.34, 0.5, 0.42];
  OPEN_PARTS_CHTOR.forEach((p, k) => {
    const s = Math.sign(p.x), inner = p.x - s * p.hx, W = p.hx * 2, Dz = p.hz * 2;
    // Plinth with a cornice.
    bx(c, M.stone, F, p.x, 0, p.z, W, 1.6, Dz, SD);
    bx(c, M.stone, F, p.x, 1.6, p.z, W + 0.1, 0.25, Dz + 0.1, SS);
    // The pylon on the road side (inner) and the open colonnade on the outer side.
    const px = inner + s * 1.75;
    bx(c, M.stone, F, px, 1.85, p.z, 1.4, 7.6, Dz - 0.4, SS);
    bx(c, M.dark, F, px - s * 0.71, 3.2, p.z, 0.04, 3.6, 1.4);
    archHead(c.b, M.dark, F(px - s * 0.72, 6.8, p.z, -s * Math.PI / 2), 1.4, false, 0.0);
    const cols = [-p.hz + 0.45, 0, p.hz - 0.45];
    for (const x of [inner + s * 3.2, inner + s * (W - 0.45)]) for (const z of cols) {
      const fallen = k === 1 && z > 0 && x === inner + s * (W - 0.45);
      cy(c, M.stone, F(p.x + (x - p.x), 1.85 + (fallen ? 1.6 : 3.4), p.z + z), 0.3, 0.34, fallen ? 3.2 : 6.8, 10, SS);
      if (!fallen) bx(c, M.stone, F, x, 8.6, p.z + z, 0.8, 0.45, 0.8, SD);
    }
    // Entablature, attic, the crown over the pylon.
    const ex0 = inner + s * 1.05, ex1 = inner + s * W, em = (ex0 + ex1) / 2, ew = Math.abs(ex1 - ex0);
    bx(c, M.stone, F, em, 9.05, p.z, ew, 0.9, Dz, SS);
    bx(c, M.stone, F, em, 9.95, p.z, ew + 0.2, 0.3, Dz + 0.2, SD);
    bx(c, M.stone, F, px, 10.25, p.z, 1.4, 1.8, Dz - 1.2, SS);
    pediment(c, M.stone, F(px, 12.05, p.z, Math.PI / 2), Dz - 1.2, 0.9, 1.4, SS);
    cy(c, M.stone, F(px, 13.3, p.z), 0.35, 0.5, 0.6, 8, SD);
    c.b.geo(M.enamel, cached('kd-urn', () => new SphereGeometry(0.45, 8, 5)), F(px, 13.9, p.z).multiply(new Matrix4().makeScale(1, 1.3, 1)), BR);
    cy(c, M.enamel, F(px, 14.7, p.z), 0.02, 0.18, 0.8, 6, BR);
    // The bronze statue on its pedestal before the pylon, facing the road.
    const sx = inner + s * 0.55, rot = -s * Math.PI / 2;
    bx(c, M.stone, F, sx, 1.85, p.z, 0.9, 1.2, 1.4, SD);
    const f = F(sx, 3.05, p.z, rot);
    cy(c, M.enamel, sub(f, 0, 0.75, 0), 0.24, 0.42, 1.5, 8, BR);
    cy(c, M.enamel, sub(f, 0, 1.85, 0), 0.26, 0.22, 0.7, 8, BR);
    c.b.geo(M.enamel, cached('kd-head', () => new SphereGeometry(1, 7, 5)), sub(f, 0, 2.4, 0).multiply(new Matrix4().makeScale(0.17, 0.2, 0.17)), BR);
    c.b.box(M.enamel, sub(f, 0, 1.6, -0.2, 0, -0.1), 0.95, 1.8, 0.12, BR);
    c.b.box(M.enamel, sub(f, 0.35, 2.0, 0.25, 0, -0.9), 0.1, 0.65, 0.1, BR);
    // Candelabrum on the plinth corner toward the camera.
    const cx = p.x + s * (p.hx - 0.4), czz = p.z + p.hz - 0.4;
    cy(c, M.enamel, F(cx, 4.0, czz), 0.1, 0.16, 4.4, 8, BR);
    c.b.box(M.enamel, F(cx, 6.1, czz), 0.9, 0.08, 0.08, BR);
    for (const d of [-0.42, 0.42]) c.b.geo(M.lampGlass, cached('kd-globe', () => new SphereGeometry(0.15, 6, 4)), F(cx + d, 6.0, czz));
    // Wear: shell holes in the pylon, rubble at the plinth.
    for (let i = 0; i < 4; i++) c.b.box(M.dark, F(px - s * 0.71, c.rng.range(7.2, 9), p.z + c.rng.range(-p.hz + 0.6, p.hz - 0.6)), 0.05, 0.25, 0.25);
    rubble(c, F, p.x - p.hx + 0.3, p.x + p.hx - 0.3, p.z - p.hz + 0.3, 0.2, 4, SS);
  });
  // 2026-11-19: race and boxing bills pasted low on the plinths (the faces toward the Chaussee's south side).
  for (const [k, p] of OPEN_PARTS_CHTOR.entries()) {
    const pm = F(p.x, 0, p.z - p.hz - 0.01, Math.PI);
    bills(c, pm, k ? [['sechstage', -0.8, 0.82, 1.0], ['boxen', 0.0, 0.8, 0.95, 0.04]] : [['zoo', 0.6, 0.82, 1.0], ['sechstage', 1.3, 0.8, 0.95, -0.03]]);
    scraps(c, pm, [['kino', k ? 1.1 : -0.9, 0.75, 0.45, 0.6, [0, 0.4, 0.9, 1]]]);
  }
  c.b.shadowBox(F(-13, 5, 0), 5, 10, 6);
  c.b.shadowBox(F(13, 5, 0), 5, 10, 6);
}

// ---------------------------------------------------------------- Rathaus Charlottenburg (1905)

/**
 * Rathaus Charlottenburg (Reinhardt & Süßenguth, 1899–1905), from the postcard of about 1910 and a 2015 photo of the
 * same front: yellow-brown sandstone, a backdrop on the Otto-Suhr-Allee. Cues: the arched ground floor with the portal
 * and steps*, lamp posts*, the long front with steep red tiles, the gabled wing with the round-arched portal and its
 * bay window; the tall tower (88 m, about 0.45 here) with clock faces, corner turrets, the arcaded belfry and the stepped
 * lantern spire (reveal). Worn: soot, boarded windows, a broken gable, rubble.
 */
export function chrathaus(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), SS: RGB = [1.15, 1.25, 1.2], SD: RGB = [0.9, 0.98, 0.95], TILE: RGB = [1.15, 0.82, 0.7], hx = l.hx, hz = l.hz, FZ = hz - 1.2, H = 13, rim = { mat: M.stucco, color: SD };
  const cz = (FZ - hz) / 2, D = FZ + hz;
  bx(c, M.stucco, F, 0, 0, cz, hx * 2, 4.4, D, SD);
  bx(c, M.stucco, F, 0, 4.4, cz, hx * 2 - 0.2, H - 4.4, D - 0.2, SS);
  bx(c, M.stucco, F, 0, H - 0.3, cz, hx * 2 + 0.3, 0.5, D + 0.3, SD);
  c.b.geo(M.roof, frustum(hx * 2, D, 6.5, hx * 2, 0.3), F(0, H + 0.2, cz), TILE);
  for (const x of [-1, 2.4, 5.6]) { bx(c, M.stucco, F, x, H + 0.2, FZ - 1.3, 1.2, 1.6, 1.2, SS); c.b.geo(M.roof, frustum(1.4, 1.3, 1.0, 1.4, 0.05), F(x, H + 1.8, FZ - 1.3), TILE); win(c, F(x, H + 1.0, FZ - 0.69), 0.7, 0.9, 0.2); }
  // Ground floor arcade and the upper rows.
  row(c, F, -hx + 4.6, hx - 4.6, FZ, 2.4, 3, 1.2, 2.2, true, 0.3, rim);
  for (const y of [6.2, 9.2, 11.6]) row(c, F, -hx + 4.6, hx - 4.6, FZ, y, 3, 1.1, y > 11 ? 1.3 : 2.0, y < 7, 0.3, rim);
  // The gabled wing (right): round-arched portal with steps, the bay window, the tall stepped gable (its top broken).
  const wx = hx - 2.3;
  bx(c, M.stucco, F, wx, 0, FZ + 0.3, 4.6, H, 0.6, SS);
  bx(c, M.dark, F, wx, 0.3, FZ + 0.61, 1.8, 2.4, 0.04);
  archHead(c.b, M.dark, F(wx, 2.7, FZ + 0.61), 1.8, false, 0.0);
  archHead(c.b, M.stucco, F(wx, 2.7, FZ + 0.62), 2.6, false, 0, SD);
  plate(c, R.foyer, F(wx, 1.5, FZ + 0.64), 1.7, 2.3);
  for (let i = 0; i < 3; i++) bx(c, M.stucco, F, wx, 0, FZ + 0.6 + (0.55 - i * 0.15) / 2, 3.2 - i * 0.4, 0.15 * (i + 1), 0.55 - i * 0.15, SD);
  bx(c, M.stucco, F, wx, 5.0, FZ + 1.0, 3.0, 4.6, 0.8, SS);
  row(c, F, wx - 1.5, wx + 1.5, FZ + 1.4, 6.2, 3, 0.75, 1.6, false, 0.35);
  row(c, F, wx - 1.5, wx + 1.5, FZ + 1.4, 8.6, 3, 0.75, 1.1, false, 0.35);
  bx(c, M.stucco, F, wx, 9.6, FZ + 1.0, 3.3, 0.3, 1.0, SD);
  row(c, F, wx - 2.2, wx + 2.2, FZ + 0.61, 11.3, 3, 0.9, 1.8, false, 0.2);
  const gm = F(wx, H, FZ + 0.3);
  for (let k = 0; k < 4; k++) if (k < 3) c.b.box(M.stucco, sub(gm, 0, 0.6 + k * 1.2, 0), 4.6 - k * 1.3, 1.2, 0.6, SS);
  c.b.box(M.stucco, sub(gm, 0.7, 3.9, 0, 0, 0, 0.3), 0.8, 0.9, 0.6, SS);
  c.b.geo(M.roof, frustum(4.6, D * 0.6, 4.2, 0.4, D * 0.6), F(wx, H, FZ - D * 0.3), TILE);
  // The tower on the left end of the front: shaft, clocks, corner turrets, belfry, stepped spire with lantern.
  const tx = -hx + 2.8, tz = FZ - 2.1, TW = 5.0, TH = 27;
  bx(c, M.stucco, F, tx, 0, tz, TW, TH, TW, SS);
  bx(c, M.stucco, F, tx, 0, tz + TW / 2 + 0.2, 2.8, 3.6, 0.4, SD);
  bx(c, M.dark, F, tx, 0.3, tz + TW / 2 + 0.41, 1.6, 2.6, 0.04);
  archHead(c.b, M.dark, F(tx, 2.9, tz + TW / 2 + 0.41), 1.6, false, 0.0);
  for (const y of [6.5, 10.5, 14.5]) win(c, F(tx, y, tz + TW / 2 + 0.01), 0.7, 2.0, 0.2);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2, m = F(tx, 0, tz, a);
    c.b.geo(M.clock, cached('kd-clock', () => new CircleGeometry(1.05, 16)), sub(m, 0, 20.5, TW / 2 + 0.03));
    c.b.geo(M.stucco, cached('kd-clockring', () => new TorusGeometry(1.1, 0.12, 4, 16)), sub(m, 0, 20.5, TW / 2 + 0.04), SD);
    for (const x of [-1.2, 0, 1.2]) { bx(c, M.dark, (x2, y, z, ry, rx, rz) => sub(m, x2, y, z, ry, rx, rz), x, 23.6, TW / 2 + 0.02, 0.7, 2.4, 0.04); archHead(c.b, M.dark, sub(m, x, 26, TW / 2 + 0.02), 0.7, false, 0.0); }
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const ex = tx + dx * (TW / 2 - 0.3), ez = tz + dz * (TW / 2 - 0.3);
    cy(c, M.stucco, F(ex, TH + 1.0, ez), 0.45, 0.45, 3.2, 8, SS);
    cy(c, M.enamel, F(ex, TH + 3.6, ez), 0.02, 0.5, 2.0, 8, C.copper);
  }
  bx(c, M.stucco, F, tx, TH, tz, TW + 0.3, 0.5, TW + 0.3, SD);
  cy(c, M.stucco, F(tx, TH + 2.0, tz), 1.7, 1.9, 3.6, 8, SS);
  c.b.geo(M.enamel, frustum(3.6, 3.6, 3.0, 1.4, 1.4), F(tx, TH + 3.8, tz), C.copper);
  cy(c, M.stucco, F(tx, TH + 7.6, tz), 0.65, 0.65, 1.6, 8, SS);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; bx(c, M.dark, F, tx + Math.sin(a) * 0.66, TH + 7.1, tz + Math.cos(a) * 0.66, 0.3, 0.9, 0.3, undefined, a); }
  cy(c, M.enamel, F(tx, TH + 10.6, tz), 0.03, 0.75, 4.4, 8, C.copper);
  // Lamp posts before the portal; wear.
  for (const x of [wx - 2.6, tx + 3.2]) { cy(c, M.iron, F(x, 1.8, hz - 0.5), 0.07, 0.12, 3.6, 6, C.iron); c.b.geo(M.lampGlass, cached('kd-lantern', () => new CylinderGeometry(0.16, 0.12, 0.42, 6)), F(x, 3.8, hz - 0.5)); }
  // 2026-11-19: the blank end wall toward the camera (local +x faces south) is papered with bills and torn scraps.
  const ew = F(hx + 0.01, 0, -0.6, Math.PI / 2);
  bills(c, ew, [['weissewoche', -2.6, 1.7, 1.2], ['boxen', -1.9, 1.65, 1.15, 0.03], ['sechstage', -1.2, 1.7, 1.2], ['kino', 1.0, 1.68, 1.2, -0.03], ['zoo', 1.7, 1.7, 1.15], ['revue', 2.4, 1.65, 1.2, 0.02]]);
  scraps(c, ew, [['variete', -0.4, 1.4, 0.45, 0.65, [0.1, 0.35, 1, 1]], ['kabarett', 0.3, 2.0, 0.4, 0.4, [0, 0, 1, 0.4]], ['boxen', 3.2, 1.2, 0.35, 0.5, [0.2, 0.5, 1, 1]]]);
  rubble(c, F, wx - 2, wx + 2, FZ + 0.75, 0.3, 7, SS, 2);
  rubble(c, F, -hx + 0.6, -hx + 3, FZ + 0.8, 0.4, 4, SS);
  c.b.shadowBox(F(0, H / 2, cz), hx * 2, H, D);
  c.b.shadowBox(F(tx, TH / 2 + 4, tz), TW, TH + 8, TW);
}
