// The sim side of a map: colliders, walk grid and the `Level` with everything it carries. The only part
// of the map code that builds sim runtime objects (`Level`, `WalkGrid`) and calls sim rules.
import type { Collider } from '../sim/collide';
import { Level, WalkGrid } from '../sim/level';
import type { BreakableDef } from '../sim/breakables';
import { restAt, type RestArea } from '../sim/rest';
import { snapReachable } from '../sim/reach';
import { propCollider, type Prop } from './courtyard';
import { spatiColliders, spatiRest } from './spati';
import { kneipeColliders } from './kneipe';
import { onCampFloor } from './camp-map';
import { deckWalk } from './fernsehturm';
import { GENERATOR, MIRROR, PLINTH, PLINTH_GATE_DEPTH, type Lot, type MapDef } from './map-format';
import { barrierColliders, inPoly, inRailYard, isWater, onBridge, onStair, terraceWall, tunnelWalk } from './map-geom';
import { landmarkColliders, torBarriers } from './map-landmarks';
import { lotColliders } from './map-lots';
import { generateProps } from './map-props';

/** The sim side of a map. */
export function mapLevel(m: MapDef, lots: Lot[], props: Prop[] = generateProps(m, lots)): Level {
  const colliders: Collider[] = [];
  const propColliders = new Map<Prop, Collider>();
  for (const p of props) {
    const c = propCollider(p);
    if (c) {
      colliders.push(c);
      propColliders.set(p, c);
    }
  }
  for (const l of m.landmarks) {
    if (l.kind === 'spati') colliders.push(...spatiColliders(l));
    else if (l.kind === 'kneipe') colliders.push(...kneipeColliders(l));
    else if (l.hx > 0 && !l.walkUnder) colliders.push(...landmarkColliders(l));
  }
  for (const l of lots) colliders.push(...lotColliders(l));
  for (const t of m.terraces) for (const q of t.solid ?? []) colliders.push({ kind: 'box', ...q });
  for (const w of m.camp?.walls ?? []) colliders.push({ kind: 'box', x: w.x, z: w.z, hx: w.hx, hz: w.hz, rot: 0 });
  // M20 camp stations: furniture boxes per level, the whole footprint while a build site (switched by the sim, `syncCampSolids`).
  const campSolids: Level['campSolids'] = [];
  for (const t of m.camp?.stations ?? []) {
    const site: Collider = { kind: 'box', x: t.x, z: t.z, hx: t.w / 2, hz: t.d / 2, rot: t.rot };
    if (!t.solid) { colliders.push(site); continue; }
    campSolids.push({ station: t.id, lo: 0, hi: 0, collider: site });
    const c = Math.cos(t.rot), sn = Math.sin(t.rot);
    for (const [lx, lz, hx, hz, lo = 1, hi = 3] of t.solid) campSolids.push({ station: t.id, lo, hi, collider: { kind: 'box', x: t.x + lx * c + lz * sn, z: t.z - lx * sn + lz * c, hx, hz, rot: t.rot } });
  }
  for (const f of m.camp?.decor ?? []) colliders.push({ kind: 'box', x: f.x, z: f.z, hx: f.w / 2, hz: f.d / 2, rot: 0 });
  // M17: solid and low cores push bodies out round (the walk grid blocks them too), then the tower furniture.
  for (const d of m.decks ?? []) if (d.core.kind !== 'well') colliders.push({ kind: 'circle', x: d.x, z: d.z, r: d.core.r });
  for (const q of m.turm?.solids ?? []) colliders.push(q.round ? { kind: 'circle', x: q.x, z: q.z, r: q.hx } : { kind: 'box', x: q.x, z: q.z, hx: q.hx, hz: q.hz, rot: q.rot });
  colliders.push(...barrierColliders(m));
  if (m.rail) {
    const r = m.rail;
    const left = (r.gapX - r.gapW / 2 + r.minX) / 2;
    const right = (r.gapX + r.gapW / 2 + r.maxX) / 2;
    colliders.push({ kind: 'box', x: left, z: r.z, hx: (r.gapX - r.gapW / 2 - r.minX) / 2, hz: 4, rot: 0 });
    colliders.push({ kind: 'box', x: right, z: r.z, hx: (r.maxX - r.gapX - r.gapW / 2) / 2, hz: 4, rot: 0 });
  }
  const rests = [...m.landmarks.filter((l) => l.kind === 'spati').map(spatiRest), ...(m.turm?.rests ?? [])];
  const breakables = m.camp ? [] : breakableDefs(m, props, propColliders, rests);
  const onPier = (x: number, z: number): boolean => (m.piers ?? []).some((p) => { const dx = x - p.x, dz = z - p.z; return Math.abs(dx * Math.sin(p.rot) + dz * Math.cos(p.rot)) <= p.len / 2 && Math.abs(-dx * Math.cos(p.rot) + dz * Math.sin(p.rot)) <= p.width / 2; });
  const T = m.tunnel;
  const gates = (T?.gates ?? []).map((g) => ({ ...g, collider: { kind: 'box' as const, x: g.x, z: g.z, hx: g.half, hz: 0.3, rot: g.rot } }));
  const P = m.plinths;
  const plinthGate = P ? { ...P.gate, collider: { kind: 'box' as const, x: P.gate.x, z: P.gate.z, hx: P.gate.half, hz: PLINTH_GATE_DEPTH / 2, rot: P.gate.rot } } : null;
  if (plinthGate) colliders.push(plinthGate.collider, ...P!.pts.map((q) => ({ kind: 'circle' as const, x: q.x, z: q.z - PLINTH.post, r: PLINTH.postR })));
  for (const r of m.mirrors ?? []) colliders.push({ kind: 'box', x: r.x, z: r.z, hx: MIRROR.w / 2, hz: MIRROR.thick / 2, rot: r.rot });
  if (T) colliders.push({ kind: 'box', x: T.generator.x, z: T.generator.z, hx: GENERATOR.hx, hz: GENERATOR.hz, rot: T.generator.rot }, ...gates.map((g) => g.collider));
  if (T?.wreck) colliders.push({ kind: 'box', ...T.wreck });
  const ground = new WalkGrid(m.bounds, 0.5, (x, z) => (isWater(m, x, z) && !onBridge(m, x, z) && !onPier(x, z)) || terraceWall(m, x, z) || !tunnelWalk(m, x, z, 0.3)
    || (!!m.camp && !onCampFloor(m.camp, x, z))
    || (!!m.decks && !deckWalk(m.decks, x, z, 0.3))
    || (inRailYard(m, x, z) && !m.terraces.some((t) => inPoly(t.poly, x, z) || onStair(t, x, z) !== null)));
  const level = new Level(m.id, m.bounds, m.start, colliders, ground, [], m.bounds, m.encounters, m.zones, m.bridges.filter((b) => b.kind === 'ferry'), rests, breakables);
  level.district = m.district ?? 0;
  level.mapId = m.id;
  level.strength = m.strength ?? m.district ?? 0;
  level.camp = !!m.camp;
  level.campSolids = campSolids;
  if (m.turm) {
    level.lifts = m.turm.lifts.map((l) => ({ ...l, from: { ...l.from }, to: { ...l.to } }));
    level.hands = m.turm.hands.map((h) => ({ ...h }));
    level.band = m.turm.band ? { ...m.turm.band } : null;
    level.seats = m.turm.seats.map((q) => ({ ...q }));
    level.ending = m.turm.ending.map((q) => ({ ...q }));
  }
  if (m.flavor) level.flavor = m.flavor;
  if (m.tunnel) level.tunnel = true;
  if (m.wet) level.wet = true;
  if (m.shards) level.shards = true;
  level.honey = (m.honey ?? []).map(([x, z, r]) => ({ x, z, r }));
  level.hiddenSpots = m.hiddenSpots ?? [];
  if (P && plinthGate) level.plinths = { pts: P.pts, r: P.r, need: P.need, gate: plinthGate };
  level.noSpawn = (m.noSpawn ?? []).map((p) => p.map(([x, z]) => ({ x, z })));
  level.barriers = m.landmarks.filter((l) => l.kind === 'tor').flatMap(torBarriers);
  if (T) {
    level.gates = gates;
    level.traderSpot = { ...T.trader };
    if (T.flood) level.wade = { pts: T.flood.pts.map(([x, z]) => ({ x, z })), half: T.flood.width / 2, factor: T.flood.slow };
  }
  // Lot guards and event spots are sampled before or between props; move the ones a prop covers to the
  // nearest free ground (P21, P23). No random draws, so lots and props stay as they are.
  // A spot inside a closed cluster of sheds and fences (Kleingarten) may lie further off free ground: try 10 m then.
  const snap = <T extends { x: number; z: number }>(p: T): T => { const q = snapReachable(level, p.x, p.z) ?? snapReachable(level, p.x, p.z, 10); return q ? { ...p, x: q.x, z: q.z } : p; };
  level.guards = [...(m.guards ?? []), ...lots.flatMap((l) => (l.content?.guards ?? []).map(snap))];
  level.spots = { rescue: [], trader: [], cache: [] };
  for (const l of lots) for (const k of ['rescue', 'trader', 'cache'] as const) { const p = l.content?.spots[k]; if (p) level.spots[k].push(snap({ x: p[0], z: p[1] })); }
  return level;
}

/**
 * Every crate and bin is breakable (playtest 2026-11-17: two crates that look the same must behave
 * the same). Colliders are shared with the level's own list.
 */
function breakableDefs(m: MapDef, props: Prop[], propColliders: Map<Prop, Collider>, rests: RestArea[]): BreakableDef[] {
  const defs: BreakableDef[] = [];
  if (m.encounters.length === 0) return defs;
  props.forEach((p, prop) => {
    if (p.kind !== 'crates' && p.kind !== 'crate' && p.kind !== 'bins') return;
    const collider = propColliders.get(p);
    if (collider) defs.push({ kind: p.kind === 'bins' ? 'bin' : 'crate', x: p.x, z: p.z, prop, inside: restAt(rests, p.x, p.z) >= 0, collider });
  });
  return defs;
}
