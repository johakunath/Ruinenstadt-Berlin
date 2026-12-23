// Seeded prop generator: street lamps, cover at fights, wrecks, street furniture, fences, string lights,
// the light coverage pass, supplies, and the tunnel dressing.
import { Rng } from '../shared/math';
import type { Prop } from './courtyard';
import { spatiProps } from './spati';
import type { Lot, MapDef, Pt } from './map-format';
import { areaAt, barrierDist, inRailYard, isWater, lineDist, onBridge, onStair, polyEdgeDist, streetDist, tunnelWalk, wobble } from './map-geom';
import { EDGE_CLEAR, edgeDist, edgeProps } from './map-edge';

/** Street lamp spacing along a street (Johannes 2026-11-16: evenly spaced at the curb, most broken). */
export const LAMP_SPACING = { main: 24, side: 20 } as const;
/** Distance of a lamp from the street edge. */
export const LAMP_CURB = 0.45;
/** Share of street lamps that still work. */
const LAMP_LIT = 0.3;
/** Two lamps of crossing streets never stand closer than this. */
const LAMP_MIN = 6;
/** Two light sources of the same kind keep this distance (barrels may stand together). */
export const SAME_KIND_GAP: Partial<Record<Prop['kind'], number>> = { campfire: 16, workLamp: 9, candles: 7, stormLantern: 7, beacon: 9, stringLights: 30 };

/** M11c lot types keep their street front free (gates, Durchfahrten): no wrecks or rubble in front. */
function lotFront(lots: Lot[], x: number, z: number, r: number): boolean {
  return lots.some((l) => {
    if (l.kind !== 'special') return false;
    const dx = x - l.x, dz = z - l.z, a = dx * Math.cos(l.rot) - dz * Math.sin(l.rot), b = dx * Math.sin(l.rot) + dz * Math.cos(l.rot);
    return Math.abs(a) < l.w / 2 + r + 1 && b > -l.d / 2 - r - 1 && b < l.d / 2 + r + 3.5;
  });
}

/**
 * Street lanterns, fire barrels and cover at every encounter, wrecks and rubble on the streets.
 * Deterministic per map seed; nothing lands on a building, in the water or in a fight's center.
 */
export function generateProps(m: MapDef, lots: Lot[]): Prop[] {
  if (m.tunnel) return tunnelProps(m);
  if (m.camp || m.decks) return [...m.fixedProps];
  const rng = new Rng(m.seed + 7);
  const props: Prop[] = [];
  // Späti sandbags and lantern first, so everything else keeps clear of them.
  for (const l of m.landmarks) if (l.kind === 'spati') props.push(...spatiProps(l));
  const hit = (x: number, z: number, r: number): boolean =>
    isWater(m, x, z) ||
    lots.some((l) => Math.abs(x - l.x) < l.w / 2 + r + 1 && Math.abs(z - l.z) < Math.max(l.w, l.d) / 2 + r + 1 && (l.kind !== 'tree' || Math.hypot(x - l.x, z - l.z) < r + 1)) ||
    (r > 0.6 && lotFront(lots, x, z, r)) ||
    props.some((p) => Math.hypot(x - p.x, z - p.z) < r + 1.2) ||
    m.terraces.some((t) => polyEdgeDist(t.poly, x, z) < r + 1 || onStair(t, x, z, r + 1) !== null) ||
    m.landmarks.some((l) => Math.abs(x - l.x) < l.hx + r && Math.abs(z - l.z) < l.hz + r) ||
    barrierDist(m, x, z) < r + 0.6 || inRailYard(m, x, z, r + 0.4) ||
    edgeDist(m, x, z) < EDGE_CLEAR + r;
  // Street lamps (Johannes 2026-11-16): evenly spaced along each street, right at the curb, one
  // side on side streets and staggered on both sides of main streets, plus corner lamps where streets
  // meet or bend. Only about a third still work; the rest are dark and bent.
  const lamps: Array<[number, number]> = [];
  for (const br of m.bridges) {
    if (br.kind === 'ferry' || br.len <= 15) continue;
    for (const [side, a] of [[-1, -br.len / 4], [1, br.len / 4]] as Array<[number, number]>) {
      const c = side * (br.width / 2 + 0.2);
      lamps.push([br.x + Math.cos(br.rot) * c + Math.sin(br.rot) * a, br.z - Math.sin(br.rot) * c + Math.cos(br.rot) * a]);
    }
  }
  const lampOk = (x: number, z: number): boolean =>
    !hit(x, z, 0.3) && !onBridge(m, x, z, 1) && streetDist(m, x, z).d > 0.2 &&
    !m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r * 0.6) &&
    !lamps.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < LAMP_MIN);
  const putLamp = (x: number, z: number): void => {
    lamps.push([x, z]);
    const lit = rng.next() < LAMP_LIT;
    props.push({ kind: lit ? 'lantern' : 'lampBroken', x, z, rot: lit ? 0 : rng.range(0, Math.PI * 2), size: lit ? rng.range(0.8, 1.25) : 1 });
  };
  const streets = m.streets.filter((s) => s.kind !== 'path');
  // Corner lamps first: at street ends that meet another street, and at sharp bends.
  for (const s of streets) {
    const n = s.pts.length;
    for (let i = 0; i < n; i++) {
      const [px, pz] = s.pts[i] as Pt;
      const [qx, qz] = s.pts[i === 0 ? 1 : i - 1] as Pt;
      // Direction along the street toward this point.
      let ux = px - qx;
      let uz = pz - qz;
      const ul = Math.hypot(ux, uz) || 1;
      ux /= ul;
      uz /= ul;
      let corner = false;
      if (i === 0 || i === n - 1) {
        corner = streets.some((o) => o !== s && lineDist(o.pts, px, pz) < o.width / 2 + 1.5);
      } else {
        const [rx, rz] = s.pts[i + 1] as Pt;
        const vl = Math.hypot(rx - px, rz - pz) || 1;
        corner = ux * ((rx - px) / vl) + uz * ((rz - pz) / vl) < Math.cos((35 * Math.PI) / 180);
      }
      if (!corner) continue;
      const side = rng.pick([-1, 1]);
      const off = s.width / 2 + LAMP_CURB + 0.3;
      for (const sd of [side, -side]) {
        const x = px - ux * (s.width / 2 + 1) - uz * sd * off;
        const z = pz - uz * (s.width / 2 + 1) + ux * sd * off;
        if (!lampOk(x, z)) continue;
        putLamp(x, z);
        break;
      }
    }
  }
  // Even rows along each street, measured continuously along the polyline.
  for (const s of streets) {
    const spacing = LAMP_SPACING[s.kind === 'main' ? 'main' : 'side'];
    const rows: Array<[number, number]> = s.kind === 'main' ? [[1, 0], [-1, spacing / 2]] : [[rng.pick([-1, 1]), 0]];
    const segLen = s.pts.slice(1).map((b, i) => Math.hypot(b[0] - (s.pts[i] as Pt)[0], b[1] - (s.pts[i] as Pt)[1]));
    const total = segLen.reduce((a, b) => a + b, 0);
    const at = (d: number): { x: number; z: number; ux: number; uz: number } => {
      let i = 0;
      while (i < segLen.length - 1 && d > segLen[i]!) d -= segLen[i++]!;
      const [ax, az] = s.pts[i] as Pt;
      const [bx, bz] = s.pts[i + 1] as Pt;
      const l = segLen[i]! || 1;
      return { x: ax + ((bx - ax) / l) * d, z: az + ((bz - az) / l) * d, ux: (bx - ax) / l, uz: (bz - az) / l };
    };
    for (const [side, shift] of rows) {
      for (let d = spacing / 2 + shift; d < total - 4; d += spacing) {
        // A blocked spot may move half a meter or a meter; otherwise the row keeps a gap there.
        for (const nudge of [0, 0.5, -0.5, 1, -1]) {
          const c = at(d + nudge);
          const off = side * (s.width / 2 + LAMP_CURB);
          const x = c.x - c.uz * off;
          const z = c.z + c.ux * off;
          if (!lampOk(x, z)) continue;
          putLamp(x, z);
          break;
        }
      }
    }
  }
  // Every fight gets fire light and some cover near its rim (a walk-in room brings its own furniture, M18).
  for (const e of m.encounters) {
    if (e.room) continue;
    let barrels = 0;
    for (let tries = 0; tries < 40 && barrels < 2; tries++) {
      const a = rng.range(0, Math.PI * 2);
      const x = e.x + Math.sin(a) * e.r * 0.72;
      const z = e.z + Math.cos(a) * e.r * 0.72;
      if (hit(x, z, 0.6) || streetDist(m, x, z).d < -1) continue;
      props.push({ kind: 'fireBarrel', x, z, rot: 0, size: 1 });
      barrels++;
    }
    for (let i = 0; i < 4; i++) {
      const a = rng.range(0, Math.PI * 2);
      const f = rng.range(0.45, 0.8);
      const x = e.x + Math.sin(a) * e.r * f;
      const z = e.z + Math.cos(a) * e.r * f;
      const kind = rng.pick(['sandbags', 'crates', 'rubble', 'sandbags'] as const);
      if (hit(x, z, 1.4)) continue;
      props.push({ kind, x, z, rot: a + Math.PI / 2, size: rng.range(0.8, 1.2) });
    }
  }
  // Wrecks and rubble along the main streets.
  for (const s of m.streets) {
    if (s.kind !== 'main') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      for (let t = rng.range(10, 30); t < len - 6; t += rng.range(30, 60)) {
        const x = ax + ((bx - ax) / len) * t + rng.range(-2, 2);
        const z = az + ((bz - az) / len) * t + rng.range(-2, 2);
        if (onBridge(m, x, z, 2) || m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 3) || m.zones.some((zn) => Math.hypot(x - zn.entry.x, z - zn.entry.z) < 6)) continue;
        const roll = rng.next();
        const van = roll < 0.35;
        const bus = roll > 0.8 && s.width >= 7;
        if (bus) {
          // A broken-down bus along the lane, 12 m long: needs room and no fight nearby.
          if (hit(x, z, 6) || m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 8)) continue;
          const off = (s.width / 2 - 1.5) * rng.pick([-1, 1]);
          props.push({ kind: 'bus', x: x - ((bz - az) / len) * off, z: z + ((bx - ax) / len) * off, rot: Math.atan2(bx - ax, bz - az) + rng.range(-0.08, 0.08), size: 1 });
          continue;
        }
        if (hit(x, z, van ? 4.2 : 1.2)) continue;
        props.push({ kind: van ? 'van' : 'rubble', x, z, rot: Math.atan2(bx - ax, bz - az) + rng.range(-0.5, 0.5), size: rng.range(0.8, 1.3) });
      }
    }
  }
  // v2 (M11b): every stretch has something. Parked and abandoned cars along the curbs, street
  // furniture on the sidewalks, garden fences in front of houses, bollards at the bridge heads.
  for (const s of m.streets) {
    if (s.kind === 'path') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      const along = Math.atan2(dx, dz);
      for (let t = rng.range(3, 8); t < len - 3; t += rng.range(7, 14)) {
        const side = rng.pick([-1, 1]);
        const stray = rng.next() < 0.2;
        // Parked: 1.1 m inside the curb. Abandoned: askew, partly on the lane.
        const off = side * (s.width / 2 - (stray ? rng.range(1.6, 2.4) : 1.1));
        const x = ax + dx * t - dz * off;
        const z = az + dz * t + dx * off;
        if (onBridge(m, x, z, 3) || m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 2.5)) continue;
        // On the street, so only props and other cars can be in the way (lots stand behind the curb).
        if (m.zones.some((zn) => Math.hypot(x - zn.entry.x, z - zn.entry.z) < 5) || m.terraces.some((tr) => polyEdgeDist(tr.poly, x, z) < 3 || onStair(tr, x, z, 3) !== null)) continue;
        if (isWater(m, x, z) || edgeDist(m, x, z) < EDGE_CLEAR + 2.2 || lotFront(lots, x, z, 2.2) || props.some((p) => Math.hypot(x - p.x, z - p.z) < 3.4) || m.landmarks.some((l) => Math.abs(x - l.x) < l.hx + 2 && Math.abs(z - l.z) < l.hz + 2)) continue;
        if (rng.next() < 0.75) props.push({ kind: 'car', x, z, rot: along + (rng.next() < 0.5 ? Math.PI : 0) + (stray ? rng.range(-0.6, 0.6) : rng.range(-0.05, 0.05)), size: 1 });
      }
      // Benches, bins and crates on the sidewalk where buildings front the street.
      for (let t = rng.range(6, 14); t < len - 3; t += rng.range(12, 24)) {
        const side = rng.pick([-1, 1]);
        const off = side * (s.width / 2 + 0.9);
        const x = ax + dx * t - dz * off;
        const z = az + dz * t + dx * off;
        if (!areaAt(m, x, z)?.frontage || onBridge(m, x, z, 2) || hit(x, z, 0.9)) continue;
        if (m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r * 0.7)) continue;
        const kind = rng.pick(['bench', 'bins', 'crates', 'bench', 'rubble'] as const);
        props.push({ kind, x, z, rot: along + (side > 0 ? Math.PI / 2 : -Math.PI / 2), size: kind === 'rubble' ? rng.range(0.5, 0.8) : 1 });
      }
    }
  }
  // Campfires of survivors beside the streets: light where lamps are broken.
  for (const s of m.streets) {
    if (s.kind === 'path') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      for (let t = rng.range(12, 30); t < len - 4; t += rng.range(35, 60)) {
        const side = rng.pick([-1, 1]);
        const off = side * (s.width / 2 + 2.2);
        const x = ax + ((bx - ax) / len) * t - ((bz - az) / len) * off;
        const z = az + ((bz - az) / len) * t + ((bx - ax) / len) * off;
        if (hit(x, z, 1.2) || onBridge(m, x, z, 2) || streetDist(m, x, z).d < 0.8) continue;
        if (m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 2) || lamps.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 8)) continue;
        const fire = rng.next() < 0.5 && !sameKindClash(props, 'campfire', x, z) ? 'campfire' : 'fireBarrel';
        props.push({ kind: fire, x, z, rot: rng.range(0, Math.PI * 2), size: rng.range(0.7, 1.35) });
      }
    }
  }
  // No invisible walls (Johannes, 2026-11-15) and closed fronts (M11d step 4, 2026-11-17): where land
  // meets the map edge, building rows, rubble walls, hedges or thickets close it; streets end in a
  // barricade; water edges stay open (`edgeProps`).
  props.push(...edgeProps(m));
  for (const p of m.fixedProps) if (!isWater(m, p.x, p.z) || onBridge(m, p.x, p.z)) props.push(p);
  // M11c lot type props (lights keep their same-kind spacing).
  for (const l of lots) for (const p of l.content?.props ?? []) if (!sameKindClash(props, p.kind, p.x, p.z)) props.push(p);
  for (const l of lots) {
    if (l.kind !== 'house' || rng.next() < 0.25) continue;
    // Front fence 1.4 m in front of the facade, with a gate gap; local +b is towards the street.
    const fx = Math.sin(l.rot);
    const fz = Math.cos(l.rot);
    const ux = Math.cos(l.rot);
    const uz = -Math.sin(l.rot);
    const half = l.w / 2 + 1;
    const gate = rng.range(-half + 1.5, half - 2.5);
    for (const [a0, a1] of [[-half, gate], [gate + 1.2, half]] as Array<[number, number]>) {
      const L = a1 - a0;
      if (L < 0.8) continue;
      const c = (a0 + a1) / 2;
      const x = l.x + fx * (l.d / 2 + 1.4) + ux * c;
      const z = l.z + fz * (l.d / 2 + 1.4) + uz * c;
      if (streetDist(m, x, z).d < 0.4 || isWater(m, x, z) || edgeDist(m, x, z) < EDGE_CLEAR + L / 2 || m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + L / 2)) continue;
      props.push({ kind: 'fence', x, z, rot: l.rot, size: L });
    }
  }
  for (const br of m.bridges) {
    if (br.kind === 'ferry') continue;
    const ux = Math.sin(br.rot);
    const uz = Math.cos(br.rot);
    for (const end of [-1, 1]) {
      for (const k of [-1.5, -0.5, 0.5, 1.5]) {
        const a = end * (br.len / 2 + 1.2);
        const c = k * (br.width / 4.5);
        const x = br.x + ux * a - uz * c;
        const z = br.z + uz * a + ux * c;
        if (Math.abs(k) < 1 || hit(x, z, 0.2)) continue;
        props.push({ kind: 'bollard', x, z, rot: 0, size: 1 });
      }
    }
  }
  stringLights(m, props, hit, rng);
  fillLight(m, lots, props, hit, rng);
  supplies(m, props, hit);
  props.push(...roadScenes(m, lots, props));
  return props;
}

/** Part of a roadside scene: kind, metres along the street, metres in from the kerb, turn to the street, size. */
type ScenePart = readonly [kind: Prop['kind'], along: number, inward: number, turn: number, size: number];
const ACROSS = Math.PI / 2;
/**
 * Small stories at the kerb (streets with life, K1 step 3): each reaches at most `SCENE_DEPTH` into the road.
 * Nothing breakable (that would pay out more Schrott) and no light (the light gaps are already filled).
 */
export const ROAD_SCENES: ReadonlyArray<readonly ScenePart[]> = [
  // A given-up checkpoint: a sandbag wall, tank traps, a barrier pushed aside.
  [['sandbags', -1.1, 1.6, ACROSS, 1], ['sandbags', 1.0, 2.0, ACROSS + 0.12, 1.1], ['tankTrap', 3.1, 1.2, 0.6, 1], ['tankTrap', -3.4, 1.9, 1.4, 1], ['barrier', -5.6, 1.1, 0.5, 2], ['planks', 0.2, 0.4, 0.8, 1]],
  // A crash: two cars into each other, rubble round them.
  [['car', -1.9, 1.3, 0.22, 1], ['car', 2.7, 1.5, -0.5, 1], ['rubble', 5.6, 1.0, 0, 0.6], ['planks', 0.6, 2.6, 0.4, 1]],
  // A wreck that the plants have taken.
  [['car', 0, 1.2, 0.1, 1], ['bush', -2.9, 0.6, 0, 1], ['flowers', 2.9, 0.8, 0.3, 1], ['rubble', -4.4, 1.2, 0, 0.7], ['bush', 3.6, 0.3, 0, 0.8]],
  // A dump of building material nobody came back for.
  [['pallets', -1.4, 0.9, 0.2, 1], ['pallets', 0.2, 1.1, -0.3, 1], ['rubble', 2.0, 1.3, 0, 0.9], ['barrier', -3.6, 1.0, 0.25, 2], ['planks', 3.4, 0.8, 0.9, 1]],
];
/** Middle of the innermost part, from the kerb. A street keeps at least `SCENE_LANE` metres free beside a scene. */
export const SCENE_DEPTH = 2.6;
const SCENE_LANE = 2.4;

/** Roadside scenes along the streets between the fights. Own random stream: the props above stay where they were. */
export function roadScenes(m: MapDef, lots: Lot[], props: readonly Prop[]): Prop[] {
  const rng = new Rng(m.seed + 173);
  const out: Prop[] = [];
  let last = -1;
  const free = (x: number, z: number, r: number): boolean =>
    !isWater(m, x, z) && !onBridge(m, x, z, 3) && edgeDist(m, x, z) > EDGE_CLEAR + r + 1 && Math.hypot(x - m.start.x, z - m.start.z) > 9 &&
    !m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + 2.5) && !m.zones.some((zn) => Math.hypot(x - zn.entry.x, z - zn.entry.z) < 6) &&
    !m.terraces.some((t) => polyEdgeDist(t.poly, x, z) < r + 2 || onStair(t, x, z, r + 2) !== null) && !lotFront(lots, x, z, r) &&
    !lots.some((l) => inLot(l, x, z, r + 0.6)) && !m.landmarks.some((l) => Math.hypot(x - l.x, z - l.z) < Math.hypot(l.hx, l.hz) + r + 1) &&
    barrierDist(m, x, z) > r + 1.5 && !inRailYard(m, x, z, r + 1) && !props.some((p) => Math.hypot(x - p.x, z - p.z) < r + (p.kind === 'bus' || p.kind === 'tram' || p.kind === 'van' ? 7 : 1.6));
  for (const s of m.streets) {
    if (s.kind === 'path' || s.width / 2 < SCENE_DEPTH || s.width - SCENE_DEPTH - 1 < SCENE_LANE) continue;
    const others = { ...m, streets: m.streets.filter((o) => o !== s) };
    // On a narrow street a parked car opposite would close the lane: only bare stretches there.
    const onRoad = s.width < 11 ? props.filter((p) => streetDist(m, p.x, p.z).street === s && lineDist(s.pts, p.x, p.z) < s.width / 2 + 0.3) : [];
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt, [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len, yaw = Math.atan2(dx, dz);
      for (let t = rng.range(7, 16); t < len - 7; t += 3) {
        if (onRoad.some((p) => Math.hypot(ax + dx * t - p.x, az + dz * t - p.z) < (p.kind === 'bus' || p.kind === 'tram' || p.kind === 'van' ? 13 : 9.5))) continue;
        const pick = (last + 1 + rng.int(ROAD_SCENES.length - 1)) % ROAD_SCENES.length, first = rng.pick([-1, 1]), flip = rng.pick([-1, 1]);
        for (const side of [first, -first]) {
          const parts = ROAD_SCENES[pick]!.map(([kind, along, inward, turn, size]): Prop => {
            const a = t + along * flip, off = side * (s.width / 2 - inward);
            return { kind, x: ax + dx * a - dz * off, z: az + dz * a + dx * off, rot: yaw + turn * flip * side, size };
          });
          // The whole scene or nothing: half a checkpoint tells no story. Tram tracks and crossings stay clear.
          if (!parts.every((p) => free(p.x, p.z, p.kind === 'car' ? 2 : 1) && streetDist(others, p.x, p.z).d > 1.5) || (s.tram && s.width < 11)) continue;
          out.push(...parts);
          last = pick;
          t += rng.range(22, 38);
          break;
        }
      }
    }
  }
  return out;
}

/**
 * M4: extra crates and bins along the streets, so there is always something to break between fights.
 * Own random stream, so the props above stay where they were.
 */
function supplies(m: MapDef, props: Prop[], hit: (x: number, z: number, r: number) => boolean): void {
  const rng = new Rng(m.seed + 91);
  for (const s of m.streets) {
    if (s.kind === 'path') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 8) continue;
      const dx = (bx - ax) / len;
      const dz = (bz - az) / len;
      const along = Math.atan2(dx, dz);
      for (let t = rng.range(8, 20); t < len - 4; t += rng.range(26, 44)) {
        const side = rng.pick([-1, 1]);
        const off = side * (s.width / 2 + 0.9);
        const x = ax + dx * t - dz * off;
        const z = az + dz * t + dx * off;
        const kind = rng.next() < 0.5 ? 'crates' : 'bins';
        if (onBridge(m, x, z, 2) || hit(x, z, 0.9) || m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r * 0.7)) continue;
        props.push({ kind, x, z, rot: along + (side > 0 ? Math.PI / 2 : -Math.PI / 2), size: 1 });
      }
    }
  }
}

/** Is (x, z) on a lot's footprint (main body or wing), with `pad` meters of margin? */
function inLot(l: Lot, x: number, z: number, pad: number): boolean {
  const c = Math.cos(l.rot);
  const s = Math.sin(l.rot);
  const inside = (cx: number, cz: number, w: number, d: number): boolean => {
    const dx = x - cx;
    const dz = z - cz;
    return Math.abs(dx * c - dz * s) <= w / 2 + pad && Math.abs(dx * s + dz * c) <= d / 2 + pad;
  };
  return inside(l.x, l.z, l.w, l.d) || (l.wing !== undefined && inside(l.wing.x, l.wing.z, l.wing.w, l.wing.d));
}

/** Light sources: working lamps, fires, construction lamps, storm lanterns, beacons, grave candles, string lights. */
export const LIGHT_PROPS: ReadonlySet<Prop['kind']> = new Set<Prop['kind']>(['lantern', 'fireBarrel', 'campfire', 'workLamp', 'stormLantern', 'beacon', 'candles', 'stringLights', 'lampions']);
/**
 * Light gap rule (Johannes 2026-11-16): where one light pool ends the next begins, but organic, not
 * on a grid. The allowed distance to the nearest light varies with a slow noise between
 * LIGHT_COVER_MIN (bright pockets) and LIGHT_COVER (dim stretches).
 */
export const LIGHT_COVER_MIN = 6;
export const LIGHT_COVER = 13;

/** Would a light of `kind` at (x, z) stand too close to another of the same kind? */
export function sameKindClash(props: readonly Prop[], kind: Prop['kind'], x: number, z: number): boolean {
  const gap = SAME_KIND_GAP[kind];
  return gap !== undefined && props.some((p) => p.kind === kind && Math.hypot(p.x - x, p.z - z) < gap);
}

/** Allowed distance to the nearest light at (x, z). */
export function lightCover(x: number, z: number): number {
  return LIGHT_COVER_MIN + (LIGHT_COVER - LIGHT_COVER_MIN) * (0.5 + 0.5 * wobble(x * 0.9 + 13, z * 0.9 - 7, 0.6));
}

/** String lights across some side streets: two poles at the curbs, a sagging line of bulbs. */
function stringLights(m: MapDef, props: Prop[], hit: (x: number, z: number, r: number) => boolean, rng: Rng): void {
  for (const s of m.streets) {
    if (s.kind !== 'side') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      for (let t = rng.range(10, 40); t < len - 6; t += rng.range(45, 90)) {
        const x = ax + ux * t;
        const z = az + uz * t;
        const half = s.width / 2 + 0.5;
        const poles: Array<[number, number]> = [[x - uz * half, z + ux * half], [x + uz * half, z - ux * half]];
        if (poles.some(([px, pz]) => hit(px, pz, 0.3) || onBridge(m, px, pz, 1))) continue;
        if (m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r) || m.zones.some((zn) => Math.hypot(x - zn.entry.x, z - zn.entry.z) < 6)) continue;
        if (sameKindClash(props, 'stringLights', x, z)) continue;
        // rot: the line runs across the street (facing along it).
        props.push({ kind: 'stringLights', x, z, rot: Math.atan2(ux, uz), size: half * 2 });
      }
    }
  }
}

/**
 * Light coverage pass: walks every street (not paths, not bridges) and, where no light source,
 * Späti or landmark is within the local `lightCover`, adds one beside the street at a random offset,
 * with a random strength, and sometimes a small cluster around it (a campfire with storm lanterns, a work
 * lamp by a barrel). Mostly no-flame kinds, so flames stay special; same kinds keep SAME_KIND_GAP.
 */
function fillLight(m: MapDef, lots: Lot[], props: Prop[], hit: (x: number, z: number, r: number) => boolean, rng: Rng): void {
  const lit: Array<[number, number]> = props.filter((p) => LIGHT_PROPS.has(p.kind)).map((p) => [p.x, p.z]);
  for (const l of m.landmarks) if (l.hx > 0) lit.push([l.x, l.z]);
  const dark = (x: number, z: number): boolean => !lit.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < lightCover(x, z));
  // Playtest 2026-11-18: no grave candles on the streets (they read as pickups); storm lanterns and beacons instead.
  const kinds: Array<Prop['kind']> = ['workLamp', 'workLamp', 'stormLantern', 'beacon', 'fireBarrel', 'fireBarrel', 'campfire'];
  const inFight = (x: number, z: number): boolean => m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r * 0.6);
  const shuffled = <T>(xs: T[]): T[] => {
    for (let i = xs.length - 1; i > 0; i--) {
      const j = rng.int(i + 1);
      [xs[i], xs[j]] = [xs[j] as T, xs[i] as T];
    }
    return xs;
  };
  const add = (kind: Prop['kind'], x: number, z: number, size: number): void => {
    props.push({ kind, x, z, rot: rng.range(0, Math.PI * 2), size });
    lit.push([x, z]);
  };
  for (const s of m.streets) {
    if (s.kind === 'path') continue;
    for (let i = 1; i < s.pts.length; i++) {
      const [ax, az] = s.pts[i - 1] as Pt;
      const [bx, bz] = s.pts[i] as Pt;
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len;
      const uz = (bz - az) / len;
      for (let t = rng.range(0.5, 3); t < len; t += rng.range(2, 4.5)) {
        const cx = ax + ux * t;
        const cz = az + uz * t;
        if (!dark(cx, cz) || onBridge(m, cx, cz, 1) || isWater(m, cx, cz)) continue;
        const order = shuffled([...kinds]);
        const spot = (dt: number, side: number, extra: number): [number, number] => {
          const off = side * (s.width / 2 + extra);
          return [ax + ux * (t + dt) - uz * off, az + uz * (t + dt) + ux * off];
        };
        const tries: Array<[number, number, number]> = [];
        for (let k = 0; k < 24; k++) tries.push([rng.range(-6, 6), rng.pick([-1, 1]), rng.range(0.9, 4.2)]);
        let placed: [number, number] | null = null;
        let kind: Prop['kind'] = 'stormLantern';
        for (const [dt, side, extra] of tries) {
          const [x, z] = spot(dt, side, extra);
          if (onBridge(m, x, z, 1) || streetDist(m, x, z).d < 0.3 || inFight(x, z)) continue;
          // The first kind that fits here and has no twin nearby.
          const k = order.find((c) => !hit(x, z, c === 'campfire' ? 1 : 0.6) && !sameKindClash(props, c, x, z));
          if (!k) continue;
          kind = k;
          add(kind, x, z, rng.range(0.6, 1.4));
          placed = [x, z];
          break;
        }
        if (placed) {
          // Sometimes a small cluster: people gather where there is light.
          if (rng.next() < 0.4) {
            const extraKinds: Array<Prop['kind']> = kind === 'workLamp' ? ['fireBarrel', 'beacon'] : ['stormLantern', 'stormLantern', 'fireBarrel'];
            for (let n = 1 + rng.int(2); n > 0; n--) {
              const a = rng.range(0, Math.PI * 2);
              const d = rng.range(1.6, 3.6);
              const x = placed[0] + Math.sin(a) * d;
              const z = placed[1] + Math.cos(a) * d;
              const k = rng.pick(extraKinds);
              if (sameKindClash(props, k, x, z)) continue;
              if (streetDist(m, x, z).d < 0.3 || isWater(m, x, z) || inFight(x, z) || edgeDist(m, x, z) < EDGE_CLEAR || (k !== 'stormLantern' && hit(x, z, 0.5))) continue;
              if (lots.some((l) => l.kind !== 'tree' && l.kind !== 'special' && inLot(l, x, z, 0.3)) || props.some((p) => Math.hypot(x - p.x, z - p.z) < 0.9)) continue;
              add(k, x, z, rng.range(0.5, 0.9));
            }
          }
          continue;
        }
        // Built-up stretch: a storm lantern on its stake at the curb. The thin stake does not block, so it
        // only needs to stay off building footprints, water and other props.
        for (const dt of shuffled([0, 1.5, -1.5, 3, -3, 4.5, -4.5])) {
          const [x, z] = spot(dt, rng.pick([-1, 1]), rng.range(0.5, 0.8));
          if (isWater(m, x, z) || onBridge(m, x, z, 1) || streetDist(m, x, z).d < 0.2 || inFight(x, z) || edgeDist(m, x, z) < EDGE_CLEAR) continue;
          if (lots.some((l) => l.kind !== 'tree' && l.kind !== 'special' && inLot(l, x, z, 0.3)) || props.some((p) => Math.hypot(x - p.x, z - p.z) < 0.9)) continue;
          // Lanterns keep their gap; a barrel can stand anywhere.
          add(sameKindClash(props, 'stormLantern', x, z) ? 'fireBarrel' : 'stormLantern', x, z, rng.range(0.6, 1.1));
          break;
        }
      }
    }
  }
}

/**
 * M19 tunnel dressing: work lamps on alternating walls every 13 to 17 m, a fire barrel in stations and
 * at side passage ends, crates and rubble along the bed. Fixed props (the wreck, the generator) on top.
 */
function tunnelProps(m: MapDef): Prop[] {
  const rng = new Rng(m.seed + 7);
  const props: Prop[] = [...m.fixedProps];
  const T = m.tunnel!;
  // M20: nothing in the collapse, on a grating line, at the trader or the generator.
  const keep = [T.trader, T.generator];
  const free = (x: number, z: number, r: number): boolean => tunnelWalk(m, x, z, r) && !props.some((p) => Math.hypot(p.x - x, p.z - z) < r + 1.5)
    && !m.encounters.some((e) => Math.hypot(x - e.x, z - e.z) < e.r * 0.5)
    && !T.gates.some((g) => Math.abs((x - g.x) * Math.sin(g.rot) + (z - g.z) * Math.cos(g.rot)) < r + 1.2 && Math.hypot(x - g.x, z - g.z) < g.half + 2)
    && !keep.some((k) => Math.hypot(x - k.x, z - k.z) < r + 2.2);
  for (const t of m.tunnel!.tubes) {
    let side = 1, acc = 0;
    for (let i = 1; i < t.pts.length; i++) {
      const [ax, az] = t.pts[i - 1]!, [bx, bz] = t.pts[i]!, len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let d = 0; d < len; d += 1) {
        acc += 1;
        const gap = t.kind === 'branch' || t.kind === 'bypass' ? 9 : 15;
        if (acc < gap) continue;
        acc = rng.range(-2, 2);
        const off = t.width / 2 - 0.8, x = ax + ux * d - uz * off * side, z = az + uz * d + ux * off * side;
        side = -side;
        // Playtest 2026-11-18: the track and the bypass get lamps on their walls (render); here only storm lanterns there.
        const roll = rng.next(), walled = t.kind === 'track' || t.kind === 'bypass';
        if ((!walled || roll >= 0.75) && free(x, z, 0.3)) props.push({ kind: roll < 0.75 ? 'workLamp' : 'stormLantern', x, z, rot: Math.atan2(uz * side, -ux * side), size: 1 });
        const cx = ax + ux * (d + 5) + uz * off * 0.6 * side, cz = az + uz * (d + 5) - ux * off * 0.6 * side;
        // The 4 m bypass stays clear of crates.
        if (rng.next() < 0.55 && t.kind !== 'bypass' && free(cx, cz, 0.8)) props.push({ kind: rng.pick(['crates', 'crate', 'rubble', 'planks', 'bins'] as const), x: cx, z: cz, rot: rng.range(0, Math.PI * 2), size: rng.range(0.8, 1.3) });
      }
    }
    // A metre in from the flat end wall.
    const end = t.pts[t.pts.length - 1]!, prev = t.pts[t.pts.length - 2]!, el = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1;
    const bx = end[0] - ((end[0] - prev[0]) / el) * 1.2, bz = end[1] - ((end[1] - prev[1]) / el) * 1.2;
    if (t.kind !== 'track' && free(bx, bz, 0.6)) props.push({ kind: 'fireBarrel', x: bx, z: bz, rot: 0, size: 1 });
  }
  return props;
}
