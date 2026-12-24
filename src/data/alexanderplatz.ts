// Alexanderplatz, the third district (M15, layout C "Großer Ring um den Turm", Johannes 2026-11-18,
// `docs/mockups/alex-layouts.svg`, `docs/maps/alexanderplatz.md`, `docs/tasks/m15-alexanderplatz.md`).
// 1989, frozen in autumn: the GDR kept going and grew wild. Anchors checked against OpenStreetMap on
// 2026-11-18 (origin the Weltzeituhr), distances compressed to about 0.15 to 0.2.
// Route, one loop around the Fernsehturm without doubling back: S Hackescher Markt → over the
// Kupfergraben onto the Museumsinsel (Lustgarten, Schlossplatz, Palastgarten, boss at the Palast der
// Republik) → Rathausbrücke → Nikolaiviertel → along the Spree → through a Stadtbahn arch → Jannowitzbrücke
// (boss) → north up the Lichtenberger Straße → Karl-Marx-Allee (the Koloss) → Weltzeituhr (final boss).
// The Fernsehturm, Marienkirche and Neptunbrunnen stand inside the loop: visible from every fight, free
// for side branches. Meters, +X east, +Z south, origin the map centre. `scale` stretches distances only.
import { THREAT, type BossKind, type EnemyKind, lateTier } from './enemies';
import type { EncounterDef, WaveDef, ZoneDef } from '../sim/level';
import { DEG } from '../shared/math';
import { type Area, type Bridge, type Landmark, type MapDef, type Pt, type River, type Street, type Viaduct } from './map';
import type { Prop } from './courtyard';
import { lane } from './koepenick';

/** Normal waves in the district: 9 per zone. */
export const ALEX_WAVES = 27;
/** Alexanderplatz picks up where Xhain's middle was and climbs past its end (calibrate with the bot). */
export const ALEX_TIER = { from: 16, to: 38 } as const;

/** The district's bosses (step 7): Wurzel-Mutter, Großer Uhrwerkläufer, Volkseigener Koloss, the Weltzeituhr itself. */
export const ALEX_BOSSES: Record<'insel' | 'spree' | 'allee' | 'uhr', BossKind> = { insel: 'wurzelmutter', spree: 'uhrwerkgross', allee: 'volkskoloss', uhr: 'weltzeituhr' };

/**
 * Difficulty of wave `g` (16 … 38) in `zone`. 2D `MIX[2]` (uhr 0.1, wurz 0.08, kern 0.09, crow 0.05;
 * spit 0.08, brute 0.12) on the walker-6 scale: Uhrwerkläufer from the second wave of the district,
 * Wurzler from the third, the Kernspeier takes most of the spitters' place; fewer runners and brutes
 * than Xhain, crows over the Museumsinsel gardens. The walkers are the Brigadeghule (render only).
 */
export function alexWaveTier(g: number, bosses: BossKind[] = [], zone = 0): WaveDef {
  const t = g - ALEX_TIER.from;
  const mix: Partial<Record<EnemyKind, number>> = {
    walker: 6,
    runner: 1 + g * 0.15,
    spitter: 0.4,
    brute: 0.4 + g * 0.03,
    uhrwerk: t < 0.5 ? 0 : 0.8 + t * 0.03 + (zone === 1 ? 0.3 : 0),
    wurzler: t < 1.5 ? 0 : 0.7 + t * 0.03 + (zone === 0 ? 0.3 : 0),
    kernspeier: 0.9 + t * 0.03 + (zone === 0 ? 0.3 : 0),
    crow: zone === 0 ? 0.6 : 0,
    // WP5: 2D `MIX[2]` bomb 0.03, from the third wave of the district.
    zuender: t < 1.5 ? 0 : 0.35,
  };
  return {
    count: Math.round((5 + g * 0.45) * lateTier(g).count),
    maxAlive: Math.max(5, Math.round(Math.min(12, 6 + Math.floor(g / 3)) * lateTier(g).count)),
    mix,
    hpMul: (1 + g * 0.13) * lateTier(g).hp,
    dmgMul: 1 + g * 0.06,
    bosses,
    elite: THREAT.eliteChance(g),
  };
}

const NORMAL_HEAL = 0.3;

/** The Stadtbahn polyline (unscaled); the viaduct is cut into pieces with open arches where streets pass. */
const STADTBAHN: Array<[number, number]> = [[-205, -132], [-112, -128], [-40, -108], [20, -78], [55, -25], [95, 40], [125, 100], [137, 160]];
/** Arches the hero walks through: distance along the line (unscaled) and opening width. */
const ARCHES: Array<{ name: string; w: number }> = [
  { name: 'Karl-Liebknecht-Straße', w: 16 },
  { name: 'Rathausstraße', w: 16 },
  { name: 'Spreeufer', w: 16 },
];

export function alexMap(scale = 1): MapDef {
  const s = scale;
  const P = (x: number, z: number): Pt => [x * s, z * s];
  const line = (pts: Array<[number, number]>): Pt[] => pts.map(([x, z]) => P(x, z));
  const rw = (w: number): number => w * Math.sqrt(s);

  let g = 0;
  const tier = (n: number): number => ALEX_TIER.from + (n * (ALEX_TIER.to - ALEX_TIER.from)) / (ALEX_WAVES - 1);
  const enc = (id: string, name: string, zone: number, x: number, z: number, r: number, waves: number): EncounterDef => {
    const list: WaveDef[] = [];
    for (let i = 0; i < waves; i++) list.push(alexWaveTier(tier(g++), [], Math.min(zone, 2)));
    return { id, name, zone, x: x * s, z: z * s, r, waves: list, heal: NORMAL_HEAL };
  };
  const boss = (id: string, name: string, zone: number, x: number, z: number, r: number, kind: BossKind, adds: number): EncounterDef => (
    { id, name, zone, x: x * s, z: z * s, r, waves: [{ ...alexWaveTier(tier(Math.max(0, g - 1)), [kind], Math.min(zone, 2)), count: adds, maxAlive: 4, elite: 0 }], heal: 1 }
  );

  const encounters: EncounterDef[] = [
    // Zone 0: Museumsinsel (9 waves), the Wurzel-Mutter grown out of the Palast glass house.
    enc('lustgarten', 'Lustgarten', 0, -150, -62, 14, 3),
    enc('schlossplatz', 'Schlossplatz', 0, -165, -2, 13, 3),
    enc('palastgarten', 'Palastgarten', 0, -164, 42, 13, 3),
    boss('palast', 'Palast der Republik', 0, -125, 78, 15, ALEX_BOSSES.insel, 3),
    // Zone 1: Nikolaiviertel and the Spree bank (9 waves), the Großer Uhrwerkläufer at the Jannowitzbrücke.
    enc('nikolaiviertel', 'Nikolaiviertel', 1, -40, 88, 13, 3),
    enc('molkenmarkt', 'Molkenmarkt', 1, 22, 98, 13, 3),
    enc('rolandufer', 'Rolandufer', 1, 68, 96, 13, 3),
    boss('jannowitz', 'Jannowitzbrücke', 1, 150, 90, 15, ALEX_BOSSES.spree, 4),
    // Zone 2: Karl-Marx-Allee (9 waves), the Volkseigener Koloss on the Allee.
    enc('holzmarkt', 'Holzmarktstraße', 2, 176, 50, 13, 3),
    enc('moskau', 'Café Moskau', 2, 178, -2, 13, 3),
    enc('kino', 'Kino International', 2, 168, -64, 13, 3),
    boss('allee', 'Karl-Marx-Allee', 2, 130, -34, 15, ALEX_BOSSES.allee, 4),
    // Zone 3: the Weltzeituhr wakes up. The circle sits just south of the clock (its centre stays free).
    { ...boss('weltzeituhr', 'Weltzeituhr', 3, 72, -50, 16, ALEX_BOSSES.uhr, 6), bossAt: { x: 72 * s, z: -62 * s } },
  ];

  const zones: ZoneDef[] = [
    // Start below S Hackescher Markt, north of the Kupfergraben.
    { id: 'insel', name: 'Museumsinsel', entry: { x: -150 * s, z: -117 * s } },
    { id: 'spree', name: 'Nikolaiviertel', entry: { x: -66 * s, z: 62 * s } },
    { id: 'allee', name: 'Karl-Marx-Allee', entry: { x: 185.4 * s, z: 78 * s } },
    { id: 'alex', name: 'Alexanderplatz', entry: { x: 104 * s, z: -60 * s } },
  ];

  // The Spree from the Jannowitzbrücke (south-east) west along the Märkisches Ufer, north past the
  // Nikolaiviertel and the Spreeinsel, out at the north edge. The Kupfergraben closes the island to the west.
  const rivers: River[] = [
    { name: 'Spree', width: rw(22), pts: line([[205, 128], [130, 124], [60, 128], [0, 132], [-45, 120], [-80, 88], [-100, 40], [-108, -20], [-112, -80], [-114, -155]]) },
    { name: 'Kupfergraben', width: rw(11), pts: line([[-111, -100], [-150, -102], [-182, -85], [-190, -30], [-188, 40], [-172, 85], [-135, 104], [-72, 104]]) },
  ];

  // Bridges cross square to the river.
  const across = (ax: number, az: number, bx: number, bz: number): number => {
    const dx = bx - ax, dz = bz - az;
    return Math.atan2(dz, -dx); // facing perpendicular to the river direction (dx, dz)
  };
  const bridges: Bridge[] = [
    { name: 'Monbijoubrücke', x: -150 * s, z: -101 * s, rot: 0, len: rw(11) + 12, width: 8 },
    { name: 'Liebknechtbrücke', x: -110 * s, z: -50 * s, rot: across(-108, -20, -112, -80), len: rw(22) + 12, width: 12 },
    { name: 'Rathausbrücke', x: -90 * s, z: 64 * s, rot: across(-80, 88, -100, 40), len: rw(22) + 12, width: 10 },
  ];

  const streets: Street[] = [
    // Zone 0: the start strip under the Stadtbahn and the island.
    { name: 'Burgstraße', kind: 'side', width: 6.5, sidewalk: 2.5, block: true, pts: line([[-198, -117], [-150, -117], [-127, -117]]) },
    { name: 'Am Lustgarten', kind: 'side', width: 7, pts: line([[-150, -112], [-150, -86], [-152, -45], [-162, -20], [-165, 18], [-164, 60], [-148, 76], [-125, 82], [-106, 70]]) },
    // Unter den Linden ends at the Lustgarten; across the Liebknechtbrücke it runs on through the forum to the Alex.
    { name: 'Karl-Liebknecht-Straße', kind: 'main', width: 14, profile: 'haupt', sidewalk: 3, block: true, pts: line([[-152, -45], [-110, -50], [-60, -68], [-2, -74], [40, -66], [60, -62]]) },
    // Zone 1: Nikolaiviertel and the Spree bank.
    { name: 'Spandauer Straße', kind: 'side', width: 8, pts: line([[-74, 58], [-70, 30], [-66, 16]]) },
    { name: 'Poststraße', kind: 'side', width: 6, pts: line([[-72, 60], [-50, 74], [-40, 88], [-30, 104]]) },
    { name: 'Spreeufer', kind: 'side', width: 8, sidewalk: 3, block: true, pts: line([[-30, 110], [22, 112], [68, 110], [100, 104], [124, 96], [150, 92], [195.5, 96]]) },
    { name: 'Jüdenstraße', kind: 'side', width: 6, pts: line([[0, 18], [2, 60], [10, 98], [22, 112]]) },
    // Around the forum: the Rathausstraße south of it, through an arch to the Alexanderstraße.
    { name: 'Rathausstraße', kind: 'main', width: 10, sidewalk: 2.5, block: true, pts: line([[-66, 16], [-20, 18], [20, 16], [70, 2], [108, -12]]) },
    // Zone 2: east of the Stadtbahn.
    { name: 'Alexanderstraße', kind: 'main', width: 12, sidewalk: 2.5, block: true, pts: line([[104, -40], [108, -12], [118, 30], [134, 70], [150, 92]]) },
    { name: 'Lichtenberger Straße', kind: 'side', width: 8, sidewalk: 2.5, block: true, pts: line([[186, 96], [184, 40], [184, -30]]) },
    // The Allee: a wide boulevard with a green middle strip (real 90 m, here 22 m), no tram.
    { name: 'Karl-Marx-Allee', kind: 'main', width: 22, profile: 'allee', sidewalk: 3, block: true, pts: line([[104, -38], [150, -34], [195.5, -30]]) },
    { name: 'Schillingstraße', kind: 'side', width: 7, pts: line([[150, -45], [150, -110]]) },
    { name: 'Otto-Braun-Straße', kind: 'side', width: 9, pts: line([[100, -46], [98, -100], [96, -153]]) },
    // North of the viaduct: the old Spandauer Vorstadt behind the station (not on the route).
    { name: 'Neue Promenade', kind: 'side', width: 7, sidewalk: 2.5, block: true, pts: line([[-100, -143], [-40, -134], [24, -120], [60, -112]]) },
    { name: 'Mollstraße', kind: 'side', width: 8, sidewalk: 2.5, block: true, pts: line([[98, -112], [150, -112], [195.5, -114]]) },
    // M16b side passages: the hidden blessing in the churchyard of the Marienkirche, a cache in a
    // Nikolaiviertel yard, a sleeping elite in a Plattenbau courtyard.
    { name: 'Kirchhof', kind: 'path', width: 4, pts: line([[-49, -66], [-52, -55], [-53, -46]]) },
    { name: 'Hofgasse', kind: 'path', width: 4, pts: line([[2, 60], [-14, 54], [-20, 44]]) },
    // Between the two slabs north of the Mollstraße (the first try ran into the Kino International).
    { name: 'Plattenhof', kind: 'path', width: 4.5, pts: line([[147, -116], [147.5, -128], [148, -139]]) },
  ];

  // The Stadtbahn on its brick viaduct, cut at the arches the streets pass through.
  const rail = line(STADTBAHN);
  const lenOf = (pts: readonly Pt[]): number[] => {
    const out = [0];
    for (let i = 1; i < pts.length; i++) out.push(out[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    return out;
  };
  const acc = lenOf(rail);
  /** Distance along the rail of its point nearest to (x, z). */
  const project = (x: number, z: number): number => {
    let best = Infinity, at = 0;
    for (let i = 1; i < rail.length; i++) {
      const [ax, az] = rail[i - 1]!, [bx, bz] = rail[i]!, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < best) { best = d; at = acc[i - 1]! + Math.sqrt(l2) * t; }
    }
    return at;
  };
  /** The rail between two distances along it. */
  const cut = (a: number, b: number): Pt[] => {
    const at = (d: number): Pt => {
      for (let i = 1; i < rail.length; i++) if (d <= acc[i]! || i === rail.length - 1) {
        const t = (d - acc[i - 1]!) / (acc[i]! - acc[i - 1]!), [ax, az] = rail[i - 1]!, [bx, bz] = rail[i]!;
        return [ax + (bx - ax) * t, az + (bz - az) * t];
      }
      return rail[rail.length - 1]!;
    };
    return [at(a), ...rail.filter((_, i) => acc[i]! > a && acc[i]! < b), at(b)];
  };
  const crossing = (name: string): number => {
    const st = streets.find((q) => q.name === name)!;
    // The street point closest to the rail.
    let best = Infinity, at = 0;
    for (let i = 1; i < st.pts.length; i++) {
      const [ax, az] = st.pts[i - 1]!, [bx, bz] = st.pts[i]!;
      for (let t = 0; t <= 1; t += 0.02) {
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t, d = project(x, z), [rx, rz] = cut(d, d)[0]!;
        const dd = Math.hypot(x - rx, z - rz);
        if (dd < best) { best = dd; at = d; }
      }
    }
    return at;
  };
  const arches = ARCHES.map((a) => ({ ...a, at: crossing(a.name) })).sort((p, q) => p.at - q.at);
  const viaducts: Viaduct[] = [];
  let from = 0;
  for (const a of arches) {
    viaducts.push({ name: 'Stadtbahn', kind: 'stadtbahn', width: 10, h: 6.5, pts: cut(from, a.at - a.w / 2) });
    from = a.at + a.w / 2;
  }
  viaducts.push({ name: 'Stadtbahn', kind: 'stadtbahn', width: 10, h: 6.5, pts: cut(from, acc[acc.length - 1]!) });

  // First area that contains a point wins.
  const areas: Area[] = [
    { id: 'hackescher', name: 'Hackescher Markt', ground: 'asphalt', frontage: 'altbau', trees: 0.3, specials: ['hinterhof'], poly: line([[-210, -160], [-100, -160], [-100, -106], [-210, -106]]) },
    { id: 'museumsinsel', name: 'Museumsinsel', ground: 'cobbles', frontage: null, trees: 0.7, specials: ['glashaus', 'kleingarten'], poly: line([[-200, -106], [-112, -106], [-104, 40], [-78, 92], [-70, 112], [-140, 112], [-200, 96]]) },
    { id: 'spandauer', name: 'Spandauer Vorstadt', ground: 'cobbles', frontage: 'altbau', trees: 0.4, specials: ['hinterhof'], poly: line([[-100, -160], [96, -160], [32, -88], [-2, -82], [-60, -78], [-100, -62]]) },
    { id: 'forum', name: 'Rathausforum', ground: 'grass', frontage: null, trees: 1, specials: ['kirchhof'], poly: line([[-100, -62], [-60, -78], [-2, -82], [32, -88], [62, -22], [70, 6], [20, 10], [-66, 10], [-100, 30]]) },
    { id: 'alexanderplatz', name: 'Alexanderplatz', ground: 'cobbles', frontage: null, trees: 0.2, specials: ['markt'], poly: line([[96, -160], [96, -46], [108, -20], [70, 6], [62, -22], [32, -88]]) },
    { id: 'nikolaiviertel', name: 'Nikolaiviertel', ground: 'cobbles', frontage: 'altbau', trees: 0.3, specials: ['hinterhof', 'markt'], poly: line([[-100, 30], [-66, 10], [40, 10], [50, 160], [-100, 160]]) },
    { id: 'rolandufer', name: 'Rolandufer', ground: 'asphalt', frontage: 'platte', trees: 0.5, specials: ['hinterhof', 'markt'], poly: line([[40, 10], [70, 6], [108, -20], [118, 40], [150, 160], [50, 160]]) },
    { id: 'holzmarkt', name: 'Holzmarkt', ground: 'asphalt', frontage: 'platte', trees: 0.6, specials: ['plattenhof', 'baustelle'], poly: line([[118, 40], [108, -20], [210, -20], [210, 160], [150, 160]]) },
    { id: 'allee', name: 'Karl-Marx-Allee', ground: 'asphalt', frontage: 'platte', trees: 0.8, specials: ['plattenhof', 'baustelle'], poly: line([[96, -46], [96, -160], [210, -160], [210, -20], [108, -20]]) },
  ];

  /** V1 B cut for landmarks with walkable ground right behind them: at 2 m the wall hides about 2 m of it, at 4.3 m twice that. */
  const LOW = { h: 2 };
  const L = (kind: Landmark['kind'], x: number, z: number, rot: number, hx: number, hz: number, clear = 3, extra: Partial<Landmark> = {}): Landmark => ({ kind, x: x * s, z: z * s, rot, hx, hz, clear, ...extra });
  const landmarks: Landmark[] = [
    // Museumsinsel.
    // Playtest 2026-11-20 (hard to see behind them): the bot's route spends 5 to 25 s behind these three.
    // East of Am Lustgarten, not across it (2026-12-02: the street and the Monbijoubrücke ran into its wall).
    L('altesmuseum', -133.5, -88, 0, 10.5, 4.5, 1, { cut: {} }),
    // Main fronts in their real directions: the Dom to the west (Lustgarten), the Palast to the west
    // (Schlossplatz), the Marienkirche and Nikolaikirche towers to the west, the Rathaus tower to the north.
    L('dom', -135, -28, 270 * DEG, 13, 12, 2, { cut: {} }),
    L('palast', -138, 38, 270 * DEG, 18, 9, 2, { cut: LOW }),
    // The forum inside the loop.
    L('fernsehturm', -25, -28, 0, 15, 15, 4),
    L('marienkirche', -70, -38, 270 * DEG, 5, 11, 2, { cut: LOW }),
    L('neptunbrunnen', -42, -2, 0, 5, 5, 2),
    // Nikolaiviertel and the Rathaus.
    L('rotesrathaus', -40, 40, 180 * DEG, 20, 12, 2, { cut: LOW }),
    L('nikolaikirche', -12, 80, 270 * DEG, 5.5, 10, 2, { cut: LOW }),
    // Alexanderplatz: the clock (it wakes up as the final boss), the fountain, the hotel tower, the station on the viaduct.
    L('weltzeituhr', 72, -62, 0, 2.5, 2.5, 4),
    L('brunnen', 70, -100, 0, 7, 7, 2),
    L('hotelstadtberlin', 66, -142, 0, 14, 7, 2),
    L('sbahnalex', 28, -64, Math.atan2(35, 53), 6, 20, 0, { walkUnder: true, name: 'Alexanderplatz', cut: LOW }),
    L('sbahnhackescher', -150, -130, 90 * DEG, 5, 16, 0, { walkUnder: true, name: 'Marx-Engels-Platz', cut: LOW }),
    // Karl-Marx-Allee: tall on the north side, low on the camera side.
    L('hausdeslehrers', 124, -68, 0, 11, 11, 2, { cut: LOW }),
    L('kongresshalle', 126, -6, 0, 10, 7, 2, { cut: {} }),
    L('kino', 168, -92, 0, 15, 7, 2, { cut: LOW }),
    L('cafemoskau', 148, 4, 180 * DEG, 11, 7, 2, { cut: LOW }),
    // Späti rest stops, one per zone beside the route (front to the street).
    { ...L('spati', -128, -74, 270 * DEG, 5.5, 4, 2), name: 'Späti am Lustgarten' },
    { ...L('spati', -9, 40, 90 * DEG, 5.5, 4, 2), name: 'Späti an der Jüdenstraße' },
    { ...L('spati', 162, 30, 90 * DEG, 5.5, 4, 2), name: 'Späti an der Holzmarktstraße' },
    { ...L('spati', 40, -126, 0, 5.5, 4, 2), name: 'Späti am Alex' },
  ];

  const endOf = (name: string, back: number, side: number): { x: number; z: number } => {
    const pts = streets.find((st) => st.name === name)!.pts, [ex, ez] = pts[pts.length - 1]!, [px, pz] = pts[pts.length - 2]!, l = Math.hypot(ex - px, ez - pz);
    const ux = (ex - px) / l, uz = (ez - pz) / l;
    return { x: ex - ux * back + uz * side, z: ez - uz * back - ux * side };
  };
  // Light under the viaduct arches and along the Allee middle strip: fires where people gather.
  const lights: Prop[] = [];
  for (const a of arches) {
    const [x, z] = cut(a.at, a.at)[0]!;
    lights.push({ kind: 'fireBarrel', x: x + 3, z: z - 3, rot: 0, size: 1 });
  }
  // Down the middle of the wide streets (Allee green strip, Liebknechtstraße), where curb lamps do not reach.
  const middle = (name: string, step: number, first: number, off: number): void => {
    const pts = streets.find((q) => q.name === name)!.pts;
    let at = first, i = 0;
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1]!, [bx, bz] = pts[k]!, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (; at < len; at += step, i++) {
        const o = (i % 2 ? 1 : -1) * off;
        let x = ax + ux * at - uz * o, z = az + uz * at + ux * o;
        // A light inside a fight circle moves out to its rim (the fight stays open, its edge stays lit).
        const e = encounters.find((q) => Math.hypot(x - q.x, z - q.z) < q.r + 1);
        if (e) {
          const d = Math.hypot(x - e.x, z - e.z) || 1;
          x = e.x + ((x - e.x) / d) * (e.r + 1.5);
          z = e.z + ((z - e.z) / d) * (e.r + 1.5);
          if (lights.some((l) => Math.hypot(l.x - x, l.z - z) < 6)) continue;
        }
        if (zones.some((q) => Math.hypot(x - q.entry.x, z - q.entry.z) < 4)) continue;
        lights.push({ kind: 'fireBarrel', x, z, rot: i * 1.7, size: 0.7 + ((i * 37) % 7) / 10 });
      }
      at -= len;
    }
  };
  middle('Karl-Marx-Allee', 11 * Math.sqrt(s), 6, 2.5);
  middle('Karl-Liebknecht-Straße', 16 * Math.sqrt(s), 8, 3);
  middle('Alexanderstraße', 18 * Math.sqrt(s), 9, 2);
  // Streets that run out of the map get fires before their barricade; the corner of the Rathaus gets one too.
  for (const st of streets) {
    if (st.kind === 'path') continue;
    for (const [e, f] of [[st.pts[0]!, st.pts[1]!], [st.pts[st.pts.length - 1]!, st.pts[st.pts.length - 2]!]] as Array<[Pt, Pt]>) {
      const B = { minX: -195 * s, maxX: 195 * s, minZ: -150 * s, maxZ: 145 * s };
      if (Math.min(e[0] - B.minX, B.maxX - e[0], e[1] - B.minZ, B.maxZ - e[1]) > 12) continue;
      const l = Math.hypot(f[0] - e[0], f[1] - e[1]), ux = (f[0] - e[0]) / l, uz = (f[1] - e[1]) / l, side = st.width / 2 - 1.2;
      // The barricade at the end brings its own work lamp (`edgeProps`); fires stand a little further in.
      for (const k of [0, 1]) { const t = 5 + k * 12; lights.push({ kind: 'fireBarrel', x: e[0] + ux * t - uz * side, z: e[1] + uz * t + ux * side, rot: 0.6, size: k ? 0.8 : 1 }); }
    }
  }
  // Fire barrels inside the two widest arenas (guideline: two per encounter), on the Allee's green strip.
  for (const id of ['allee', 'jannowitz']) {
    const e = encounters.find((q) => q.id === id)!;
    for (const k of [-1, 1]) lights.push({ kind: 'fireBarrel', x: e.x + k * e.r * 0.55, z: e.z + (id === 'allee' ? 1 : k * 3) * s, rot: k, size: 1.2 });
  }
  // Corners the fill pass cannot reach (junctions beside landmarks and bridge heads).
  for (const [kind, x, z] of [['workLamp', 113, -2], ['stormLantern', 123, 24], ['beacon', -160, 22], ['fireBarrel', -140, -42]] as Array<[Prop['kind'], number, number]>) lights.push({ kind, x: x * s, z: z * s, rot: 0.4, size: 0.9 });
  lights.push({ kind: 'fireBarrel', x: -48 * s, z: 11 * s, rot: 0, size: 1.1 }, { kind: 'stormLantern', x: -150 * s, z: -40 * s, rot: 0, size: 0.8 });
  // Flag poles with red banners down the middle of the Allee (2D `aBanners`), off the fights.
  const flags: Prop[] = [];
  {
    const pts = streets.find((q) => q.name === 'Karl-Marx-Allee')!.pts;
    let at = 15, k = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (; at < len; at += 18, k++) {
        const x = ax + ux * at, z = az + uz * at;
        if (encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 1.5)) continue;
        flags.push({ kind: 'flagpole', x, z, rot: Math.atan2(uz, -ux) + (k % 2 ? Math.PI : 0), size: 1 });
      }
      at -= len;
    }
  }
  const lineDistOf = (pts: readonly Pt[], x: number, z: number): number => { let d = Infinity; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
  // More flags (Johannes 2026-11-18: a propaganda state, flags in a lot of places): a ring round the
  // Weltzeituhr outside its fight, rows on both sidewalks of the Liebknecht- and Rathausstraße between the
  // tree pits, a row along the Lustgarten.
  {
    const fin = encounters.find((e) => e.id === 'weltzeituhr')!;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, r = fin.r + 3.5;
      flags.push({ kind: 'flagpole', x: fin.x + Math.sin(a) * r, z: fin.z + Math.cos(a) * r, rot: a + Math.PI / 2, size: 1 });
    }
    const curb = (name: string, step: number): void => {
      const st = streets.find((q) => q.name === name)!;
      let at = step / 2, k = 0;
      for (let i = 1; i < st.pts.length; i++) {
        const [ax, az] = st.pts[i - 1]!, [bx, bz] = st.pts[i]!, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
        for (; at < len; at += step, k++) for (const sd of [-1, 1]) {
          const off = st.width / 2 + 0.9, x = ax + ux * at - uz * off * sd, z = az + uz * at + ux * off * sd;
          if (encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 1.5) || zones.some((q) => Math.hypot(x - q.entry.x, z - q.entry.z) < 4)) continue;
          if (bridges.some((bq) => Math.hypot(x - bq.x, z - bq.z) < bq.len / 2 + 3)) continue;
          if (streets.some((o) => o !== st && o.kind !== 'path' && lineDistOf(o.pts, x, z) < o.width / 2 + 2)) continue;
          if (arches.some((a) => { const [rx, rz] = cut(a.at, a.at)[0]!; return Math.hypot(x - rx, z - rz) < 12; })) continue;
          flags.push({ kind: 'flagpole', x, z, rot: Math.atan2(-uz * sd, ux * sd) + Math.PI / 2, size: 1 });
        }
        at -= len;
      }
    };
    curb('Karl-Liebknecht-Straße', 18);
    curb('Rathausstraße', 18);
    curb('Am Lustgarten', 16);
  }
  const yards: Prop[] = [
    { kind: 'crates', ...endOf('Hofgasse', 1.2, 0), rot: 0.4, size: 1.2 }, { kind: 'crate', ...endOf('Hofgasse', 3, -1.2), rot: 1, size: 1 }, { kind: 'crate', ...endOf('Hofgasse', 3, 1.2), rot: -0.3, size: 1 },
    { kind: 'workLamp', ...endOf('Hofgasse', 5, 1.4), rot: -0.8, size: 1 }, { kind: 'candles', ...endOf('Kirchhof', 3.5, 1.2), rot: 0, size: 1 }, { kind: 'fireBarrel', ...endOf('Plattenhof', 5, -1.3), rot: 0, size: 1 },
    ...lane(streets.find((st) => st.name === 'Hofgasse')!, 'fence'),
    ...lane(streets.find((st) => st.name === 'Kirchhof')!, 'fence'),
    ...lane(streets.find((st) => st.name === 'Plattenhof')!, 'bauzaun'),
  ];

  return {
    id: 'alex',
    name: 'Alexanderplatz',
    bounds: { minX: -195 * s, maxX: 195 * s, minZ: -150 * s, maxZ: 145 * s },
    start: zones[0]!.entry,
    rivers,
    lakes: [],
    islands: [],
    bridges,
    streets,
    areas,
    defaultGround: 'cobbles',
    landmarks,
    encounters,
    zones,
    cutStreets: true,
    rail: null,
    hills: [],
    terraces: [],
    district: 2,
    flavor: 'gdr',
    // Lot types per zone (M11c): Museumsinsel glass houses and allotments, Nikolaiviertel and Spree bank back
    // yards and markets, Karl-Marx-Allee Plattenbau courtyards and building sites.
    specialMax: { glashaus: 3, plattenhof: 4 },
    viaducts,
    // Plattenbau slabs in the open blocks east of the Stadtbahn and on the Rolandufer (the street rows leave
    // them empty: fights, landmarks and lot types take the street slots). Fronts to their street.
    handLots: [
      { kind: 'platte', x: 124 * s, z: -132 * s, rot: 0, w: 30, d: 12, floors: 6 },
      { kind: 'platte', x: 170 * s, z: -133 * s, rot: 0, w: 28, d: 12, floors: 6, ruin: true },
      { kind: 'platte', x: 124 * s, z: -97 * s, rot: 0, w: 24, d: 11, floors: 5 },
      { kind: 'platte', x: 146 * s, z: 56 * s, rot: -90 * DEG, w: 22, d: 11, floors: 5 },
      { kind: 'platte', x: 40 * s, z: 50 * s, rot: 0, w: 28, d: 11, floors: 5, ruin: true },
      { kind: 'platte', x: 62 * s, z: 68 * s, rot: 0, w: 24, d: 11, floors: 5 },
    ],
    hiddenSpots: [endOf('Kirchhof', 1.2, 0)],
    guards: [{ ...endOf('Plattenhof', 2, 0), kind: 'brute', elite: true, wake: 8, hp: 2.6 }],
    fixedProps: [...yards, ...lights, ...flags],
    seed: 1989,
  };
}
