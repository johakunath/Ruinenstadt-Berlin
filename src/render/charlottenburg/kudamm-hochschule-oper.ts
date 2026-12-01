// Ku'damm step 4 sights: the Technische Hochschule (1884) and the Deutsches Opernhaus (1912).
import { CylinderGeometry, Matrix4 } from 'three';
import { Rng } from '../../sim/math';
import { C, type Ctx, type RGB, cached, sandbags, scaffold } from '../charlottenburg-world';
import { archHead, frameOf, frustum } from '../landmarks';
import { R, plate } from './kudamm-atlas';
import { LIME, LIME_D, SAND, SAND_D, SAND_L, TIMBER_POST, arch, bills, bx, creeper, cy, figure, row, rubble, scraps } from './kudamm-helpers';

// ---------------------------------------------------------------- Technische Hochschule (1884)

/**
 * Technische Hochschule, main building (Lucae, Hitzig, Raschdorff, 1878–1884): the long neo-Renaissance front in pale
 * sandstone behind its iron fence, a backdrop on the Chaussee; from the postcard „Das Polytechnikum“ (about 1900).
 * Cues: the rusticated ground floor with round-arched windows*, the three-arched portal of the central projection*, lamp
 * posts and the front lawn*, rows of round-arched windows between pilasters on every floor, the taller central block
 * with its attic and flagpole, corner projections, the balustrade over the flat roof (reveal). Worn: boarded windows, a
 * fallen balustrade run, rubble.
 */
export function hochschule(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), ST: RGB = SAND, RU: RGB = SAND_D, FZ = 2.6, H = 17, rim = { mat: M.stone, color: SAND_L };
  const dep = FZ + l.hz - 0.5, cz = FZ - dep / 2;
  // Body: rusticated ground floor, upper floors, cornice, balustrade (one run fallen), slate hip roof.
  bx(c, M.stone, F, 0, 0, cz, 28, 5, dep, RU);
  bx(c, M.stone, F, 0, 5, cz, 27.6, H - 5, dep - 0.3, ST);
  for (let y = 0.8; y < 4.8; y += 0.6) bx(c, M.stone, F, 0, y, FZ + 0.01, 28, 0.06, 0.04, [0.55, 0.48, 0.42]);
  bx(c, M.stone, F, 0, 4.8, FZ + 0.08, 28.2, 0.4, 0.4, ST);
  bx(c, M.stone, F, 0, H - 0.5, cz, 28.4, 0.6, dep + 0.5, ST);
  for (const [x0, x1] of [[-13.8, -6], [-3, 3], [6, 9.5], [11.8, 13.8]] as const) {
    bx(c, M.stone, F, (x0 + x1) / 2, H + 0.1, FZ - 0.05, x1 - x0, 0.15, 0.4, ST);
    for (let x = x0 + 0.3; x < x1; x += 0.55) cy(c, M.stone, F(x, H + 0.6, FZ - 0.05), 0.1, 0.12, 0.9, 6, ST);
    bx(c, M.stone, F, (x0 + x1) / 2, H + 1.05, FZ - 0.05, x1 - x0, 0.18, 0.45, ST);
  }
  c.b.geo(M.slate, frustum(27.6, dep - 0.8, 1.4, 25, dep - 3.2), F(0, H + 0.1, cz - 0.3), C.slate);
  // Windows: arched in the rustica, pedimented on the piano nobile, plain above, a small attic row.
  row(c, F, -14, 14, FZ, 2.6, 10, 1.3, 2.2, true, 0.15, undefined, 0, (i) => i === 4 || i === 5);
  // Arcaded windows on every floor (the postcard: rows of round arches, pilasters between them).
  for (const [y, h] of [[7.0, 2.6], [11.0, 2.4], [14.6, 1.6]] as const) row(c, F, -14, 14, FZ, y, 10, 1.3, h, true, 0.2, rim, 0, (i) => i === 4 || i === 5);
  for (let i = 0; i <= 10; i++) if (i < 4 || i > 6) bx(c, M.stone, F, -14 + i * 2.8, 5.2, FZ + 0.08, 0.4, H - 5.7, 0.16, SAND_L);
  for (const y of [9.0, 12.9]) bx(c, M.stone, F, 0, y, FZ + 0.08, 28, 0.25, 0.2, SAND_L);
  // Corner projections.
  for (const s of [-1, 1]) {
    bx(c, M.stone, F, s * 12.3, 0, FZ + 0.35, 3.4, H + 0.8, 0.7, ST);
    bx(c, M.stone, F, s * 12.3, H + 0.8, FZ + 0.3, 3.6, 0.5, 0.8, ST);
  }
  // Central projection: three-arched portal, giant columns, tall arched windows, attic with statues.
  const cx = 0, cw = 8.4, pz = FZ + 1.2;
  bx(c, M.stone, F, cx, 0, FZ + 0.6, cw, 5, 1.2, RU);
  bx(c, M.stone, F, cx, 5, FZ + 0.6, cw, H + 1.6 - 5, 1.2, ST);
  for (const x of [-2.5, 0, 2.5]) {
    bx(c, M.dark, F, x, 0.2, pz + 0.01, 1.9, 3.3, 0.04);
    archHead(c.b, c.M.dark, F(x, 3.5, pz + 0.01), 1.9, false, 0.01);
    archHead(c.b, c.M.stone, F(x, 3.5, pz + 0.02), 2.4, false, 0.0, RU);
    bx(c, M.stone, F, x, 0, pz - 0.1, 2.3, 0.2, 0.6, RU);
  }
  for (const x of [-3.9, -1.25, 1.25, 3.9]) bx(c, M.stone, F, x, 5.0, pz + 0.1, 0.6, H + 1.6 - 5, 0.2, SAND_L);
  for (const x of [-2.55, 0, 2.55]) for (const [y, h] of [[7.6, 3.4], [12.4, 3.0]] as const) arch(c, F(x, y, pz), 1.6, h, 0.25, 0, rim);
  bx(c, M.stone, F, cx, H + 0.2, FZ + 0.65, cw + 0.6, 0.9, 1.5, ST);
  bx(c, M.stone, F, cx, H + 1.1, FZ + 0.5, cw - 0.4, 2.4, 1.0, ST);
  bx(c, M.stone, F, cx, H + 3.5, FZ + 0.5, cw, 0.4, 1.2, ST);
  cy(c, M.iron, F(0, H + 6.2, FZ - 0.2), 0.05, 0.05, 4.6, 4, C.iron);
  // Front lawn with a low stone kerb, two lamp posts, the path to the portal.
  bx(c, M.mossy, F, -8.5, 0, (FZ + l.hz) / 2 + 0.5, 10, 0.08, l.hz - FZ - 1.2, [0.42, 0.52, 0.34]);
  bx(c, M.mossy, F, 8.5, 0, (FZ + l.hz) / 2 + 0.5, 10, 0.08, l.hz - FZ - 1.2, [0.42, 0.52, 0.34]);
  for (const s of [-1, 1]) {
    cy(c, M.iron, F(s * 3.5, 1.6, l.hz - 1), 0.06, 0.1, 3.2, 6, C.iron);
    c.b.geo(M.lampGlass, cached('kd-lantern', () => new CylinderGeometry(0.16, 0.12, 0.42, 6)), F(s * 3.5, 3.4, l.hz - 1));
  }
  // Wear: the fallen balustrade run lies on the lawn; boarded portal leaf; rubble.
  for (let i = 0; i < 6; i++) bx(c, M.stone, F, 4.6 + i * 0.55 + c.rng.range(-0.1, 0.1), 0, FZ + 1.6 + c.rng.range(0, 1.2), 0.25, 0.25, 0.9, ST, c.rng.range(0, 3), Math.PI / 2);
  rubble(c, F, 3.5, 9, FZ + 1.4, 0.8, 8, ST);
  rubble(c, F, -12, -9, FZ + 1.2, 0.6, 4, ST);
  // 2026-11-19: sandbags in the left portal arch, a scaffold with a tarp on the west corner projection.
  sandbags(c, F(-2.5, 0, pz + 0.02), 1.8, 3, new Rng(1884));
  scaffold(c, F(-12.3, 0, FZ + 0.72), 3.0, 7.6, 0.7);
  c.b.wearWindow(F(2.5, 1.9, pz + 0.03), 1.9, 3.3, true);
  c.b.shadowBox(F(0, H / 2, cz), 28, H, dep);
}

// ---------------------------------------------------------------- Deutsches Opernhaus (1912)

/**
 * Deutsches Opernhaus (Heinrich Seeling, 1912), from the 1916 postcard: pale limestone, the long front on the
 * Bismarckstraße with paired giant columns before tall arched windows. Cues: the stepped plinth with the doors between
 * the column pairs (lit foyer)*, the name band over the middle door*, tall iron lamp posts and poster cases*, the
 * broad steps of the forecourt (boss fight)*, the column bases*; above: statues on the attic over each pair, the hipped
 * slate roof of the hall, the lower side wings with the balustraded terrace, the square stage tower with its flat top.
 * Worn: one column broken off with its drums on the steps, boarded windows, a missing statue, holes in the roof, rubble.
 */
export function opernhaus(c: Ctx): void {
  const { M, l } = c, F = frameOf(l), FZ = 4.8, H = 13.5, rim = { mat: M.stone, color: LIME };
  // Plinth, front block, entablature with the name, attic with statues.
  bx(c, M.stone, F, 0, 0, FZ - 3.4, 22, 1.3, 6.8, LIME_D);
  bx(c, M.stone, F, 0, 1.3, FZ - 3.5, 21.6, H - 1.3, 6.6, LIME);
  bx(c, M.stone, F, 0, H, FZ - 2.95, 22.4, 1.4, 7.2, LIME);
  bx(c, M.stone, F, 0, H + 1.4, FZ - 3.2, 22.8, 0.35, 7.4, LIME_D);
  bx(c, M.stone, F, 0, H + 1.75, FZ - 3.6, 21.4, 1.6, 6.2, LIME);
  plate(c, R.oper, F(0, H + 0.7, FZ + 0.67), 11, 1.0);
  // Paired giant columns on pedestals, tall arched windows between the pairs, doors at their foot.
  const pairs = [-9.2, -5.5, -1.85, 1.85, 5.5, 9.2];
  pairs.forEach((x, i) => {
    for (const d of [-0.55, 0.55]) {
      const broken = i === 4 && d > 0;
      bx(c, M.stone, F, x + d, 1.3, FZ + 0.1, 0.95, 1.0, 0.95, LIME_D);
      cy(c, M.stone, F(x + d, broken ? 2.3 + 2.6 : 2.3 + (H - 3.1) / 2, FZ + 0.1), 0.38, 0.42, broken ? 5.2 : H - 3.1, 10, LIME);
      if (!broken) bx(c, M.stone, F, x + d, H - 0.8, FZ + 0.1, 1.0, 0.8, 1.0, LIME_D);
    }
    if (i !== 2) { bx(c, M.stone, F, x, H + 3.35, FZ - 0.4, 1.0, 0.45, 0.9, LIME_D); figure(c, x, H + 3.8, FZ - 0.4, 2.3, LIME_D); }
  });
  for (let i = 0; i < 5; i++) {
    const x = (pairs[i]! + pairs[i + 1]!) / 2;
    arch(c, F(x, 7.4, FZ - 0.18), 2.0, 5.4, 0.3, i === 3 ? 2 : 0, rim);
    bx(c, M.dark, F, x, 1.3, FZ - 0.18, 1.8, 2.7, 0.04);
    plate(c, R.foyer, F(x, 2.6, FZ - 0.14), 1.7, 2.5);
    bx(c, M.stone, F, x, 4.0, FZ - 0.05, 2.4, 0.3, 0.3, LIME_D);
  }
  plate(c, R.oper, F(0, 4.55, FZ + 0.12), 3.2, 0.34);
  // The broken column's drums on the steps.
  for (let k = 0; k < 3; k++) cy(c, M.stone, F(6.6 + k * 0.9, 0.4, FZ + 1.6 + (k % 2) * 0.5).multiply(new Matrix4().makeRotationZ(Math.PI / 2 + k * 0.2)), 0.4, 0.4, 0.9, 10, LIME);
  // Broad steps before the front.
  for (let i = 0; i < 4; i++) bx(c, M.stone, F, 0, 0, FZ + (2.6 - i * 0.6) / 2, 20.5 - i * 0.4, 0.15 * (i + 1) + 0.2, 2.6 - i * 0.6, LIME_D);
  // Side wings: lower, an arcade of square piers below, the balustraded terrace above.
  for (const s of [-1, 1]) {
    const wx = s * 12.4;
    bx(c, M.stone, F, wx, 0, FZ - 3.8, 3.2, 9, 6.0, LIME);
    bx(c, M.stone, F, wx, 9, FZ - 3.8, 3.4, 0.5, 6.2, LIME_D);
    for (const z of [FZ - 1.2, FZ - 3.8, FZ - 6.2]) for (const x of [wx - s * 1.4]) bx(c, M.dark, F, x + s * 0.02, 0.5, z, 0.4, 2.6, 1.6, undefined, 0);
    row(c, F, wx - 1.4, wx + 1.4, FZ - 0.8, 5.5, 1, 1.2, 2.2, false, 0.2, rim);
    bx(c, M.stone, F, wx, 0.3, FZ - 0.75, 1.6, 2.8, 0.05, LIME_D);
    plate(c, R.poster, F(wx, 2.0, FZ - 0.7), 1.2, 2.3);
    bx(c, M.stone, F, wx, 9.5, FZ - 0.9, 3.2, 0.12, 0.25, LIME_D);
    for (let x = wx - 1.4; x <= wx + 1.4; x += 0.4) cy(c, M.stone, F(x, 9.9, FZ - 0.9), 0.08, 0.1, 0.7, 5, LIME);
    bx(c, M.stone, F, wx, 10.25, FZ - 0.9, 3.2, 0.14, 0.3, LIME_D);
  }
  // The hall behind (hipped slate roof with two holes) and the square stage tower with its flat, railed top.
  bx(c, M.stone, F, 0, 0, -3.6, 21, 16, 5.6, LIME_D);
  c.b.geo(M.slate, frustum(22.4, 9.2, 4.6, 14, 1.6), F(0, 16.8, -2.4), C.slate);
  for (const [x, z] of [[-4, -1.2], [5.5, -3]] as const) c.b.box(M.dark, F(x, 19.0, z, 0, -0.5), 1.6, 0.05, 1.3);
  bx(c, M.stone, F, 0, 0, -6.6, 13, 21, 2.8, LIME);
  bx(c, M.stone, F, 0, 16, -6.0, 13.4, 5, 4.2, LIME);
  row(c, F, -6, 6, -3.9, 18.4, 5, 0.9, 1.6, false, 0.1);
  c.b.geo(M.slate, frustum(13.6, 4.6, 3.6, 7, 1.4), F(0, 21, -6.0), C.slate);
  cy(c, M.stone, F(0, 25, -6.0), 1.6, 1.6, 0.8, 12, LIME_D);
  cy(c, M.iron, F(0, 27, -6.0), 0.05, 0.05, 3.2, 4, C.iron);
  // Iron lamp posts and poster cases on the forecourt (inside the footprint).
  for (const x of [-10.5, 10.5]) {
    cy(c, M.iron, F(x, 2.4, l.hz - 0.6), 0.08, 0.14, 4.8, 6, C.iron);
    c.b.box(M.iron, F(x, 4.7, l.hz - 0.6), 1.2, 0.08, 0.08, C.iron);
    for (const d of [-0.55, 0.55]) c.b.geo(M.lampGlass, cached('kd-lantern', () => new CylinderGeometry(0.16, 0.12, 0.42, 6)), F(x + d, 4.45, l.hz - 0.6));
  }
  // Wear: rubble from the attic, the missing statue's plinth, shards.
  rubble(c, F, -3, 0.8, FZ + 2.2, 0.5, 6, LIME, 4);
  rubble(c, F, 8, 11, FZ + 2.2, 0.5, 7, LIME);
  // 2026-11-19: a timber post shores the entablature over the broken column, with braces; two step slabs broken out
  // and tipped; bills beside the poster cases of the side wings.
  bx(c, M.darkWood, F, 6.05, 7.5, FZ + 0.1, 0.28, H - 0.8 - 7.5, 0.28, TIMBER_POST);
  for (const s of [-1, 1]) c.b.box(M.darkWood, F(6.05 + s * 0.55, H - 2.2, FZ + 0.1, 0, 0, s * 0.62), 0.12, 2.4, 0.12, TIMBER_POST);
  bx(c, M.stone, F, -6.4, 0.12, FZ + 1.9, 1.1, 0.22, 0.55, LIME_D, 0.3, 0.12);
  bx(c, M.dark, F, -6.4, 0.2, FZ + 2.31, 0.9, 0.14, 0.02);
  bx(c, M.stone, F, 2.8, 0.42, FZ + 1.1, 0.8, 0.18, 0.5, LIME_D, -0.4, -0.15);
  for (const s of [-1, 1]) {
    const wm = F(s * 12.4, 0, FZ - 0.8 + 0.01);
    bills(c, wm, [[s > 0 ? 'variete' : 'kino', -1.2, 1.6, 1.05], [s > 0 ? 'sechstage' : 'revue', 1.2, 1.65, 1.05, 0.03]]);
    scraps(c, wm, [['boxen', 1.25, 2.55, 0.4, 0.32, [0, 0, 1, 0.35]]]);
  }
  creeper(c, F, -11, -9.6, 1.5, 7, FZ + 0.65, 8);
  c.b.shadowBox(F(0, H / 2 + 1, FZ - 3.4), 22, H + 3, 6.8);
  c.b.shadowBox(F(0, 10, -4.8), 21, 20, 6.4);
}
