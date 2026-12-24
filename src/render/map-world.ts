// Builds an expedition map (M11) from `src/data/map.ts`: ground with water banks, street ribbons,
// bridges, generated Altbau blocks and houses, instanced trees, landmarks and props. Everything is
// grouped in 32 m chunks so the camera frustum culls what is off screen (the view reaches about 40 m).
// Lamps are light *spots*; a fixed pool of point lights follows the hero (constant light count, no
// shader recompiles).
import { BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, type Material, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, type Texture, Vector3 } from 'three';
import type { Prop } from '../data/courtyard';
import { type FerryLane, ferryPos } from '../sim/ferry';
import { buildLotGround } from './lot-ground';
import { buildCampWorld, makeCampMats } from './camp-world';
import { buildTurmView, buildTurmWorld, makeTurmMats } from './turm-world';
import { buildLandmark, landmarkCutCaps } from './landmarks';
import { makeLandmarkFinishes } from './landmark-finishes';
import { LandmarkWear, makeLandmarkWearMaterial, type WearOptions } from './landmark-wear';
import { areaAt, edgeBackdrop, edgeRuns, heightAt, inPoly, type Landmark, lineDist, type Lot, lotBoxesLocal, lotToWorld, type MapDef, type Pt } from '../data/map';
import { Rng } from '../sim/math';
import type { BreakableDef } from '../sim/breakables';
import { type RestArea, restAt } from '../sim/rest';
import { spatiRest } from '../data/spati';
import { type Batch, BatchSet } from './batch';
import { layTrack } from './rail-track';
import { cutRooms, type LidStyle, type RoomKind } from './cut-rooms';
import { Cutaway } from './cutaway';
import { type CutPart, cutPlan, lotBodies, railPieces, rectPoly } from '../data/cut';
import { buildXhainWorld, XHAIN_KINDS } from './xhain-world';
import { ALEX_KINDS, buildAlexLandmark, buildAlexPlatte, buildArches, buildStadtbahn, buildStrausberger, dressAlexEdge, dressAlexLots, type RailCut } from './alex-world';
import { ALEX_TEXTURES, loadPosters, paintAlexAtlas, paintPosterFallback } from './alex-paint';
import { ALEX_STONE_URL, type AlexStone, alexStoneBoxGeo, alexStoneGeo, paintAlexStoneAtlas } from './alex-stone';
import { buildMinistryLot } from './mitte-zones';
import { makeClockRig } from './clock';
import { buildGlassLot, buildMitteLandmark, buildMitteWorld, MITTE_KINDS, mitteMats } from './mitte-world';
import { buildRiddleView } from './charlottenburg-riddles';
import { buildSearchlights } from './searchlights';
import { buildCharlottenburgLandmark, buildCharlottenburgWorld, CHARLOTTENBURG_KINDS, CHARLOTTENBURG_WEAR } from './charlottenburg-world';
import { buildKneipe, buildWeddingLandmark, buildWeddingWorld, makeWeddingMats, WEDDING_KINDS } from './wedding-world';
import { inKneipe } from '../data/kneipe';
import { makeWearUniforms, setBanks, skyTint, wear } from './map/wear';
import { NIGHT_SKY, type Sky, type Wet } from './sky';
import { isOccluderProp } from './layers';
import { buildTunnelExtras, buildTunnelView } from './tunnel-view';
import { paintTunnelAtlas, TUNNEL_WALLS_URL, tunnelBoxGeo } from './tunnel-textures';
import { Materials } from './materials';
import { buildGlbProps } from './glb-props';
import { swapPaintedMap } from './surface-textures';
import { canvas, toTexture } from './paint';
import { Builder, buildProp, FX_LAYER, type LightShape, setPropEra, UNIT_BOX, type World } from './world';
import { drapeGlow, type Ground } from './map/glow-ground';
import { buildGround, CHUNK, surfaceAt } from './map/ground';
import { emissive, makeMapMats, type MapMats } from './map/mats';
import { buildBoats, buildBridges, buildQuays } from './map/water';
import { buildGrass } from './map/grass';
import { buildGreenery, buildScatter } from './map/greenery';
import { buildStreets } from './map/streets';
import { buildTerraces } from './map/terraces';
import { buildTunnel } from './map/tunnel';
import { buildRuin } from './map/ruin';
import { buildAltbauLot, buildHouse, loggias } from './map/buildings';
import { buildBackdropBlock, buildEdgeSkirt } from './map/edge';
import { buildPalm, buildTrees } from './map/trees';
import { buildSpati } from './map/landmark-frame';
import { buildBreakables } from './map/breakables';

export { emissive, makeMapMats } from './map/mats';
export type { MapMats } from './map/mats';
export { DECK_TOP } from './map/water';
export { blockFacades, buildAltbauLot, gableEnds, gableRoof, walls } from './map/buildings';
export type { Side } from './map/buildings';
export { lm, lp, steppedGable } from './map/landmark-frame';

export type RGB = readonly [number, number, number];

interface LightSpot {
  pos: Vector3;
  color: number;
  intensity: number;
  distance: number;
  flicker: number;
  phase: number;
}

/** A builder per chunk. Lamps become light spots plus a merged glow decal. */
/**
 * Materials whose parts lie flat on the ground or on a wall that casts itself, or glow: a shadow of their own is never
 * seen, but each would cost one draw call per chunk in the shadow pass (K4).
 */
export function flatMaterials(m: MapMats): ReadonlySet<Material> {
  return new Set<Material>([m.litter, m.windows, m.door, m.shop, m.coals, m.lampGlass, m.carGlass, m.dark, m.asphalt, m.path, m.marking]);
}

/** A glow material that takes its colour from the vertices (`glowTint`), so all colours of a chunk share a draw call. */
function vertexGlow(map: Texture | null, opacity: number): Material {
  const mat = Materials.glow(map, 0xffffff, opacity);
  mat.vertexColors = true;
  return mat;
}

/** A light colour as vertex colour (linear, as the shader wants it). */
export function glowTint(color: number): RGB {
  const c = new Color(color);
  return [c.r, c.g, c.b];
}

export class ChunkBuilder extends Builder {
  readonly spots: LightSpot[] = [];
  readonly glows = new BatchSet();
  private glowMat?: Material;
  private streakMat?: Material;
  /** The batch of all round glows of this chunk, one draw call whatever their colours: give each card its `glowTint`. */
  get glowCards(): Batch { return this.glows.of(this.glowMat ??= vertexGlow(this.glowTex, 0.22 * glowScale)); }
  private weathering?: LandmarkWear;

  constructor(readonly mm: MapMats) {
    super(mm);
  }

  override box(mat: Material, transform: Matrix4, sx: number, sy: number, sz: number, color?: RGB, uvScale = 0.5, stone?: AlexStone): void {
    this.weathering?.wall(mat, transform, sx, sy, sz);
    const finishes = this.mm.landmarkFinishes;
    if (finishes && (mat === finishes.brick || mat === finishes.plaster || mat === finishes.granite)) uvScale = 1 / 3;
    if (this.mm.tunnelConcrete && mat === this.mm.concrete) {
      this.geo(mat, tunnelBoxGeo(sx, sy, sz), transform, color);
    } else if (this.mm.alexStoneAtlas && mat === this.mm.stucco) {
      super.geo(mat, alexStoneBoxGeo(sx, sy, sz, stone), transform, color);
    } else {
      super.box(mat, transform, sx, sy, sz, color, uvScale);
    }
  }

  override geo(mat: Material, geometry: BufferGeometry, transform: Matrix4, color?: RGB, stone?: AlexStone): void {
    super.geo(mat, this.mm.alexStoneAtlas && mat === this.mm.stucco ? alexStoneGeo(geometry, stone) : geometry, transform, color);
  }

  wearLandmark(landmark: Landmark, build: () => void, opts?: WearOptions): void {
    if (!this.mm.landmarkWear) { build(); return; }
    const previous = this.weathering;
    const wear = new LandmarkWear(this, landmark, opts);
    this.weathering = wear;
    try { build(); wear.finish(); } finally { this.weathering = previous; }
  }

  wearWindow(m: Matrix4, w: number, h: number, board = false): boolean {
    return this.weathering?.window(m, w, h, board) ?? false;
  }

  private lift = 0;

  /** Builds `fn` standing on ground height `y`: geometry, lights, fires and shadow casters move up. */
  on(y: number, fn: () => void): void {
    const fires = this.fires.length;
    this.lift = y;
    this.solid.lift = this.cards.lift = this.glows.lift = y;
    fn();
    for (let i = fires; i < this.fires.length; i++) (this.fires[i] as Vector3).y += y;
    this.lift = 0;
    this.solid.lift = this.cards.lift = this.glows.lift = 0;
  }

  override shadowBox(m: Matrix4, sx: number, sy: number, sz: number): void {
    super.shadowBox(new Matrix4().makeTranslation(0, this.lift, 0).multiply(m), sx, sy, sz);
  }

  /**
   * V1 B cutaway: builds `fn` as part `part`, clipped at world height `y` in the solid, card and glow
   * batches and the shadow casters; `caps` (convex ground polygons) become open rooms below `y`
   * (`cut-rooms.ts`), shown only while the part is cut. Call inside `solid.captureOccluder`.
   */
  cut(part: number, y: number, fn: () => void, caps: readonly (readonly Pt[])[] = [], rooms: RoomKind = 'home'): void {
    const boxes = this.shadowBoxes.length, lids = this.lids.length;
    const lid = (): void => {
      for (const p of [...caps, ...this.lids.splice(lids)]) {
        const sheets = cutRooms(p, y + 0.01, Math.round(p[0]![0] * 31 + p[0]![1] * 17) >>> 0, this.lidStyle, rooms);
        if (sheets) for (const [mat, g] of sheets) this.solid.of(mat === 'stucco' && this.lidPlaster ? this.mm.plaster['cream']! : this.mm[mat]).add(g, IDENTITY);
        else this.solid.of(this.mm.tar).add(cutCapGeo(p, y + 0.01), IDENTITY, CAP_TINT);
      }
    };
    this.cutAt = y;
    try { this.solid.cut(part, y, () => this.cards.cut(part, y, () => this.glows.cut(part, y, fn)), lid); } finally { this.cutAt = null; }
    for (let i = boxes; i < this.shadowBoxes.length; i++) this.shadowBoxes[i]!.cut = { part, y };
  }

  /** `?lid=`: what a cut building shows (`cut-rooms.ts`). */
  lidStyle: LidStyle = 'rooms';
  /** Alexanderplatz: its stucco is a panel with a stripe, the rooms take plain plaster. */
  lidPlaster = false;

  /** While a cut part is built: its world cut height; builders of open shells add their own lids (`lids`). */
  cutAt: number | null = null;
  readonly lids: Pt[][] = [];
  /** Ground height `on` currently builds on. */
  get base(): number {
    return this.lift;
  }

  /** The map's drawn ground, so glows follow a slope (K18). */
  ground?: Ground;

  private glowOnGround(batch: Batch, x: number, z: number, yaw: number, w: number, d: number, up: number, tint: RGB): void {
    const hill = this.ground ? drapeGlow(this.ground, x, z, yaw, w, d, this.lift, up) : null;
    if (hill) batch.add(hill, IDENTITY, tint);
    else batch.add(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), new Matrix4().makeRotationY(yaw).setPosition(x, up, z), tint);
  }

  override light(pos: Vector3, color: number, intensity: number, distance: number, flicker: number, pool = 4, shape: LightShape = {}): void {
    const yaw = shape.yaw ?? 0;
    const reach = shape.reach ?? 0;
    const ux = Math.sin(yaw);
    const uz = Math.cos(yaw);
    // Directional lights sit a little toward what they light, so the moving pool light agrees with the decal.
    const lp = pos.clone().setY(pos.y + this.lift);
    lp.x += ux * reach * 0.5;
    lp.z += uz * reach * 0.5;
    // M15 Mitte: lanterns take one of the night's lamp colours (`Wet.lamp`, fixed per position).
    if (wet && color === 0xffb060) color = wet.lamp[Math.abs(Math.round(pos.x * 7.3 + pos.z * 13.1)) % wet.lamp.length]!;
    const tint = glowTint(color);
    this.spots.push({ pos: lp, color, intensity, distance, flicker, phase: Math.random() * 6 });
    if (wet && wet.streak > 0) {
      // Wet street: the light's reflection runs from its foot toward the camera (south), as long as the
      // light is high (the mirror image sits about one height in front of the foot), broken by ripples.
      const len = Math.min(9, (1.5 + pos.y * 1.4) * wet.streak), w = Math.max(0.7, Math.min(2.2, pool * 0.3));
      this.streakMat ??= vertexGlow(streakTex(), wet.streakAlpha * glowScale);
      this.glowOnGround(this.glows.of(this.streakMat), pos.x, pos.z + len * 0.45, 0, w, len, 0.04, tint);
    }
    this.glowOnGround(this.glowCards, pos.x + ux * reach, pos.z + uz * reach, yaw, pool * 2, pool * 2 * (shape.stretch ?? 1), 0.035, tint);
    if (shape.halo) {
      // Halo around the lamp head: three crossed cards with the same additive glow.
      const h = shape.halo;
      for (const [rx, ry] of [[0, 0], [0, Math.PI / 2], [-Math.PI / 2, 0]] as const) {
        const card = new PlaneGeometry(h * 2, h * 2);
        this.glowCards.add(card, new Matrix4().makeRotationY(ry).multiply(new Matrix4().makeRotationX(rx)).setPosition(pos.x, pos.y, pos.z), tint);
      }
    }
  }
}

/** Ground glow strength of lamps for the map being built (daylight maps dim them, `Sky.lamps`). */
let glowScale = 1;
/** Share of long Altbau fronts with a shop (main street, other streets). M16 step 7 facade F-A: Charlottenburg 1920 is a street of shops with awnings. */
export let shopShare: readonly [number, number] = [0.4, 0.22];
/** M15 Mitte: wet streets of the map being built (`Sky.wet`), else undefined. */
let wet: Wet | undefined;
let streakCache: Texture | undefined;
/** Soft vertical reflection streak: bright in the middle, faded at both ends, broken by ripple bands. */
function streakTex(): Texture {
  if (streakCache) return streakCache;
  const [c, g] = canvas(32, 128);
  const img = g.createImageData(32, 128), rng = new Rng(77);
  const bands = Array.from({ length: 128 }, () => 0.55 + 0.45 * rng.next());
  for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
    const u = (x + 0.5) / 32 - 0.5, v = (y + 0.5) / 128;
    const a = Math.exp(-((u / 0.2) ** 2)) * Math.pow(Math.sin(Math.PI * v), 0.9) * bands[y]!;
    img.data.set([255, 255, 255, Math.round(255 * a)], (y * 32 + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return (streakCache = toTexture(c, false));
}
const IDENTITY = new Matrix4();
/** Cap colour: dark, so the cut reads as a section, not as a roof. */
const CAP_TINT: RGB = [0.2, 0.22, 0.23];

/** V1 B cut cap: a flat, upward facing convex polygon in world coordinates at height y (fan). */
function cutCapGeo(poly: readonly Pt[], y: number): BufferGeometry {
  // Counter-clockwise seen from above, whatever order the polygon comes in.
  let area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j]![0] * poly[i]![1] - poly[i]![0] * poly[j]![1];
  const pts = area < 0 ? poly : [...poly].reverse();
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const [x, z] of pts) { pos.push(x, y, z); uv.push(x / 4, z / 4); nor.push(0, 1, 0); }
  for (let i = 1; i + 1 < pts.length; i++) idx.push(0, i, i + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

/** Cap polygons of a lot (its footprint boxes and the wing). Ruins are open shells: `buildRuin` lids its own wall tops. */
function lotCaps(l: Lot): Pt[][] {
  if (l.ruin) return [];
  const main = lotBoxesLocal(l).map((q) => { const [x, z] = lotToWorld(l, q.a, q.b); return rectPoly({ x, z, rot: l.rot + q.turn, hw: q.ha, hd: q.hb }); });
  return [...main, ...lotBodies(l).slice(1).map(({ rect }) => rectPoly(rect))];
}

// ---------------------------------------------------------------- assembly

export function buildMapWorld(materials: Materials, m: MapDef, lots: Lot[], props: Prop[], breakables: BreakableDef[] = [], opts: { boxShadows?: boolean; cut?: 'off' | number; lid?: LidStyle; sky?: Sky } = {}): World {
  const sky = opts.sky ?? NIGHT_SKY;
  glowScale = sky.lamps;
  setPropEra(m.id === 'charlottenburg' ? 1920 : null);
  // M18 Wedding: a street of shops under the lampions (awnings come from `wedding-world.ts`).
  shopShare = m.id === 'charlottenburg' ? [0.8, 0.55] : m.id === 'wedding' ? [0.7, 0.45] : [0.4, 0.22];
  wet = sky.wet;
  const district = m.tunnel ? 'tunnel' : (m.id === 'alex' || m.id === 'mitte' || m.id === 'charlottenburg' || m.id === 'xhain' ? m.id : undefined);
  const mats = makeMapMats(materials, district);
  // T14 first step (local FLUX.2 klein): Wedding's cloth (awnings, curtains, carpets, table linen, all tinted in code) gets
  // a worn woven map with creases and stains; same material, 0 draw calls. The ruby/emerald atlas stays open.
  // P47: tiling surfaces opt into the profile's cap (512 px on Leistung); atlases of 2 × 2 tiling cells take twice that.
  const tile = materials.profile.tileEdge;
  if (m.id === 'wedding') swapPaintedMap([mats.linen], new URL('../../assets/textures/wedding/cloth.webp', import.meta.url).href, materials.profile.anisotropy, true, tile);
  // Worn, wet ground and moving water. The tower decks and the camp keep their own dry floors.
  const worn = !m.decks && !m.camp ? makeWearUniforms(materials.profile, sky.puddles ?? 0.4, mats.cobbles.map) : undefined;
  if (worn) {
    skyTint(sky, worn.uSkyTint.value);
    setBanks(worn, m);
    wear(mats.asphalt, 'tar', worn, materials.profile);
    wear(mats.cobbles, 'stone', worn, materials.profile);
    wear(mats.ground, 'splat', worn, materials.profile);
    wear(mats.water, 'water', worn, materials.profile);
  }
  // Wet streets mirror the sky environment and the lamps.
  if (wet) for (const k of [mats.ground, mats.asphalt, mats.path, mats.tar, mats.litter]) k.roughness *= wet.gloss;
  let railMats: MapMats | undefined;
  if (m.id === 'koepenick') mats.landmarkFinishes = makeLandmarkFinishes(materials, mats.slate);
  if (!m.tunnel && !m.camp) mats.landmarkWear = makeLandmarkWearMaterial(materials);
  if (m.id === 'alex') {
    const anisotropy = materials.profile.anisotropy;
    mats.alex = emissive(materials, paintAlexAtlas(), 0xffe0a0, 0.8);
    swapPaintedMap([mats.alex], ALEX_TEXTURES.signs, anisotropy, false);
    swapPaintedMap([mats.concrete], ALEX_TEXTURES.wbs70, anisotropy, true, tile);
    const stucco = mats.stucco.map!;
    mats.stucco.map = paintAlexStoneAtlas(stucco, anisotropy);
    mats.alexStoneAtlas = true;
    stucco.dispose();
    swapPaintedMap([mats.stucco], ALEX_STONE_URL, anisotropy, false, tile * 2);
    // Railway chunks reuse their one brick batch, with a different base map from the Rathaus.
    const railBrick = mats.brick.clone();
    railBrick.map = railBrick.map?.clone() ?? null;
    railMats = { ...mats, brick: railBrick };
    swapPaintedMap([mats.brick], ALEX_TEXTURES.rathausBrick, anisotropy, true, tile);
    swapPaintedMap([railBrick], ALEX_TEXTURES.stadtbahnBrick, anisotropy, true, tile);
    const posters = materials.surface({ map: paintPosterFallback(), alphaTest: 0.5, doubleSided: true, roughness: 0.85 });
    mats.posters = posters;
    railMats.posters = posters;
    loadPosters(materials.profile.anisotropy, (t) => { posters.map = t; posters.needsUpdate = true; });
  }
  if (m.tunnel) {
    mats.tunnelConcrete = true;
    mats.concrete.map?.dispose();
    mats.concrete.map = paintTunnelAtlas({ flatten: materials.look.flatten, normalMaps: false, anisotropy: materials.profile.anisotropy });
    swapPaintedMap([mats.concrete], TUNNEL_WALLS_URL, materials.profile.anisotropy, false, tile * 2);
  }
  if (m.id === 'mitte') mats.mitte = mitteMats(materials);
  if (m.id === 'wedding') mats.wedding = makeWeddingMats(materials);
  // V1 B cutaway: flagged lots and landmarks, cut while the hero is in one of their zones (`follow`).
  const plan = cutPlan(m, lots, { off: opts.cut === 'off', yard: typeof opts.cut === 'number' ? opts.cut : undefined });
  const cutaway = new Cutaway(plan.zones);
  /** Cut lots with their world cut height: later facade dressing (Xhain graffiti, banners) joins the same part. */
  const lotCutAt = new Map<Lot, { id: number; y: number }>();
  const lotCut = new Map<number, CutPart>(), landmarkCut = new Map<Landmark, CutPart>();
  for (const p of plan.parts) {
    if (p.kind === 'lot') lotCut.set(p.index, p);
    else if (p.kind === 'landmark') landmarkCut.set(m.landmarks[p.index]!, p);
  }
  // The viaduct piece at a point of the line; under a station it opens together with the hall.
  const pieces = railPieces(m), railCuts = plan.parts.filter((p) => p.kind === 'rail');
  const railCut: RailCut = (x, z) => {
    const station = m.landmarks.find((l) => l.walkUnder && l.cut && Math.hypot(l.x - x, l.z - z) < (l.kind === 'u1station' ? l.hx : l.hz));
    if (station) return landmarkCut.get(station);
    const dist = (p: CutPart): number => lineDist([pieces[p.index]!.a, pieces[p.index]!.b], x, z);
    return railCuts.reduce<CutPart | undefined>((best, p) => (!best || dist(p) < dist(best) ? p : best), undefined);
  };
  const group = new Group();
  group.name = m.id;
  const chunks = new Map<string, ChunkBuilder>();
  const chunkKey = (x: number, z: number): string => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
  const railRuns = m.viaducts?.filter(v => v.kind === 'stadtbahn') ?? [];
  const ground: Ground = { minX: m.bounds.minX, minZ: m.bounds.minZ, at: (x, z) => surfaceAt(m, x, z) };
  const chunkOf = (x: number, z: number): ChunkBuilder => {
    const k = chunkKey(x, z);
    let b = chunks.get(k);
    if (!b) {
      const cx = (Math.floor(x / CHUNK) + 0.5) * CHUNK, cz = (Math.floor(z / CHUNK) + 0.5) * CHUNK;
      const chosen = railMats && railRuns.some(v => lineDist(v.pts, cx, cz) <= CHUNK * Math.SQRT1_2 + v.width / 2)
        ? railMats : mats;
      chunks.set(k, (b = new ChunkBuilder(chosen)));
      b.ground = ground;
      if (opts.lid) b.lidStyle = opts.lid;
      b.lidPlaster = m.id === 'alex';
    }
    return b;
  };

  // M17: the tower decks draw their own floors; below them is the sky (step 2: the city image).
  const grass = m.decks ? null : buildGround(m, mats, group);
  buildStreets(m, mats, chunkOf);
  buildQuays(m, mats, chunkOf);
  buildBoats(m, mats, chunkOf);
  if (!m.decks) buildScatter(m, lots, mats, chunkOf);
  const growsAt = buildGreenery(m, lots, props, chunkOf);
  if (grass && growsAt) buildGrass(m, grass, growsAt, materials.profile, group);
  const boats: Array<{ lane: FerryLane; group: Group }> = [];
  buildBridges(m, chunkOf, boats);
  for (const bt of boats) group.add(bt.group);
  // Buildings stand on the lowest corner of their footprint; the rest sinks into the slope.
  const base = (x: number, z: number, r: number): number =>
    Math.min(surfaceAt(m, x, z), surfaceAt(m, x - r, z - r), surfaceAt(m, x + r, z - r), surfaceAt(m, x - r, z + r), surfaceAt(m, x + r, z + r));
  lots.forEach((l, li) => {
    const b = chunkOf(l.x, l.z);
    // M11c lot types: only their ground cover; their buildings, trees and props come as ordinary lots and props.
    if (l.kind === 'special') { buildLotGround(l, b.solid, { ...mats, cobbles: b.mats.cobbles }, (x, z) => surfaceAt(m, x, z)); return; }
    const y0 = base(l.x, l.z, Math.max(l.w, l.d) / 2);
    const build = (): void => {
      if (l.ruin && l.kind !== 'tree') b.on(y0, () => buildRuin(b, l));
      // M15 Alexanderplatz: intact Plattenbau gets its panel facade; ruins keep the shared burnt-out shell.
      else if (l.kind === 'platte' && m.id === 'alex' && !l.ruin) b.on(y0, () => buildAlexPlatte(b, l, (f, seed) => loggias(b, f, seed)));
      // M15 Mitte step 7: the Potsdamer Platz builds in glass (same footprint and height as the Altbau).
      else if (mats.mitte && !l.shape && (l.kind === 'altbau' || l.kind === 'shop') && areaAt(m, l.x, l.z)?.id === 'potsdamer') b.on(y0, () => buildGlassLot(b, l));
      // M15 Mitte step 7 (facade F-A): the Regierungsviertel builds worn sandstone ministries.
      else if (mats.mitte && !l.shape && (l.kind === 'altbau' || l.kind === 'shop') && areaAt(m, l.x, l.z)?.id === 'regierung') b.on(y0, () => buildMinistryLot(b, l));
      else if (l.kind === 'altbau' || l.kind === 'platte' || l.kind === 'shop') b.on(y0, () => buildAltbauLot(b, l, m));
      else if (l.kind === 'house') b.on(y0, () => buildHouse(b, l));
      else if (l.kind === 'tree' && l.jungle) b.solid.captureOccluder(() => b.on(surfaceAt(m, l.x, l.z), () => buildPalm(b, l)));
      if (l.wing) {
        // Back wing of the L: one floor lower (Seitenflügel) or a single-storey annex.
        const wing = { ...l, ...l.wing, wing: undefined, shape: undefined, floors: Math.max(0, l.floors - 1), seed: l.seed + 1, inner: true };
        if (l.ruin) b.on(y0, () => buildRuin(b, wing));
        else if (l.kind === 'house') b.on(y0, () => buildHouse(b, wing));
        else b.on(y0, () => buildAltbauLot(b, wing, m));
      }
    };
    const cut = lotCut.get(li);
    if (l.kind === 'tree') build();
    else if (cut) {
      lotCutAt.set(l, { id: cut.id, y: y0 + cut.h });
      b.solid.captureOccluder(() => b.cut(cut.id, y0 + cut.h, build, lotCaps(l)));
    }
    else b.solid.captureOccluder(build);
  });
  // Späti: roof and upper walls in their own group, hidden while the hero is inside (`follow`).
  const spatis: Array<{ rest: RestArea; upper: Group }> = [];
  // M18: the walk-in pub hides its roof and upper walls the same way.
  const kneipen: Array<{ l: Landmark; upper: Group }> = [];
  // M15: the Weltzeituhr stands as its own object (`clock.ts`): the final boss wakes up out of it.
  let clock: Group | undefined;
  for (const l of m.landmarks) {
    const b = chunkOf(l.x, l.z);
    // M16: the Bahnhof Zoo hall stands over its platform deck; it is built from street level.
    const y0 = l.walkUnder && CHARLOTTENBURG_KINDS.has(l.kind) ? 0 : base(l.x, l.z, Math.max(l.hx, l.hz));
    if (l.kind === 'weltzeituhr') {
      const rig = makeClockRig(mats);
      rig.group.position.set(l.x, y0, l.z);
      rig.group.rotation.y = l.rot;
      group.add(rig.group);
      clock = rig.group;
    }
    if (l.kind === 'spati' || l.kind === 'kneipe') {
      const up = new ChunkBuilder(mats);
      up.solid.captureOccluder(() => b.on(y0, () => (l.kind === 'kneipe' ? buildKneipe(b, up, l) : buildSpati(b, up, l))));
      const g = new Group();
      for (const mesh of up.solid.meshes()) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        g.add(mesh);
      }
      g.position.y = y0;
      const occluder = up.solid.occluderMesh();
      if (occluder) g.add(occluder);
      group.add(g);
      if (l.kind === 'kneipe') kneipen.push({ l, upper: g });
      else spatis.push({ rest: spatiRest(l), upper: g });
      continue;
    }
    // Xhain landmarks are built and cut in `buildXhainWorld`.
    const cut = XHAIN_KINDS.has(l.kind) ? undefined : landmarkCut.get(l);
    // M15 Alexanderplatz and Mitte landmarks live in `alex-world.ts` and `mitte-world.ts`.
    const build = (): void => b.on(y0, () => {
      if (XHAIN_KINDS.has(l.kind)) return;
      b.wearLandmark(l, () => {
        if (m.id === 'wedding' && WEDDING_KINDS.has(l.kind)) buildWeddingLandmark(b, l);
        else if (ALEX_KINDS.has(l.kind)) buildAlexLandmark(b, l);
        else if (MITTE_KINDS.has(l.kind)) buildMitteLandmark(b, l);
        else if (CHARLOTTENBURG_KINDS.has(l.kind)) buildCharlottenburgLandmark(b, l);
        else buildLandmark(b, l);
      }, m.id === 'charlottenburg' ? CHARLOTTENBURG_WEAR : undefined);
    });
    b.solid.captureOccluder(cut ? () => b.cut(cut.id, y0 + cut.h, build, landmarkCutCaps(l) ?? [rectPoly({ x: l.x, z: l.z, rot: l.rot, hw: l.hx, hd: l.hz })], l.kind === 'schloss' || l.kind === 'mueggelturm' ? 'plain' : 'hall') : build);
  }
  const rng = new Rng(m.seed);
  const instanced = new Set(breakables.map((d) => d.prop));
  props.forEach((p, i) => {
    // Breakable props are drawn instanced (below), so they can vanish when broken.
    const b = chunkOf(p.x, p.z);
    if (instanced.has(i)) {
      rng.next();
      return;
    }
    // Props on an M15 bridge deck stand on the deck itself (the terrain grid blends near its edges).
    const onDeck = m.terraces.some((t) => t.bridge && inPoly(t.poly, p.x, p.z));
    const build = (): void => b.on(onDeck ? heightAt(m, p.x, p.z) : surfaceAt(m, p.x, p.z), () => buildProp(b, p, rng));
    if (isOccluderProp(p.kind)) b.solid.captureOccluder(build);
    else build();
  });
  const breakableView = breakables.length > 0 ? buildBreakables(mats, m, props, breakables, group) : undefined;
  buildTerraces(m, chunkOf);
  // M15 Xhain: the Wall, the viaducts and the Xhain landmarks (`xhain-world.ts`).
  buildXhainWorld(materials, m, lots, mats, chunkOf, (x, z) => surfaceAt(m, x, z), (l) => landmarkCut.get(l), (l) => lotCutAt.get(l), railCut);
  // M15 Alexanderplatz: the brick Stadtbahn with open arches (Xhain draws only its U1 Hochbahn).
  if (m.id === 'alex') {
    for (const v of railRuns) buildStadtbahn(chunkOf, v, false, railCut);
    buildArches(chunkOf, m, undefined, undefined, railCut);
    dressAlexLots(chunkOf, lots, (x, z) => surfaceAt(m, x, z), (l) => lotCutAt.get(l));
    dressAlexEdge(chunkOf, props, (x, z) => surfaceAt(m, x, z));
    buildStrausberger(chunkOf, m);
  }
  // M16 Charlottenburg: the brick Stadtbahn, the Bahnhof Zoo platform, hedges and fences (`charlottenburg-world.ts`).
  if (m.id === 'charlottenburg') buildCharlottenburgWorld(m, chunkOf, (x, z) => surfaceAt(m, x, z), (l) => landmarkCut.get(l), railCut);
  // M18 Wedding: the plain brick Ringbahn, fences and brick walls, look A dressing (`wedding-world.ts`).
  if (m.id === 'wedding') buildWeddingWorld(m, lots, props, chunkOf, (x, z) => surfaceAt(m, x, z), (l) => landmarkCut.get(l), railCut);
  // M15 Mitte: neon street dressing (`mitte-world.ts`).
  if (mats.mitte) buildMitteWorld(m, lots, props, mats.mitte, mats, wet, chunkOf, (x, z) => surfaceAt(m, x, z), (l) => lotCutAt.get(l));
  if (m.tunnel) {
    buildTunnel(m, mats, chunkOf);
    buildTunnelExtras(m, mats, materials, chunkOf);
  }
  // M17 Fernsehturm: the decks (`turm-world.ts`).
  const turmMats = m.decks ? makeTurmMats(materials, m.decks) : null;
  if (turmMats) buildTurmWorld(m, mats, turmMats, chunkOf);
  if (m.camp) buildCampWorld(m, mats, makeCampMats(materials, { flatten: materials.look.flatten, normalMaps: materials.profile.normalMaps, anisotropy: materials.profile.anisotropy }), chunkOf);
  if (m.rail) {
    const r = m.rail;
    // The embankment runs on out of the map (closed edge, M11d step 4).
    for (let x = r.minX - 40; x < r.maxX + 40; x += 40) {
      const cb = chunkOf(x + 20, r.z);
      cb.box(mats.stucco, new Matrix4().setPosition(x + 20, 0.9, r.z), 40, 1.8, 8, [0.45, 0.42, 0.4]);
      // Four pieces per side and track, so each lands in its own chunk.
      for (const z of [-1.85, 1.85]) for (let k = 0; k < 4; k++) {
        const px = x + 5 + k * 10;
        layTrack(chunkOf(px, r.z + z), new Matrix4().makeRotationY((Math.sign(z) * -Math.PI) / 2).setPosition(px, 1.8, r.z + z), 10, new Rng(Math.round(px * 7 + z * 13) >>> 0));
      }
      // Edge of the retaining wall: a brick coping towards the street, piers below it.
      for (const s of [-1, 1]) {
        cb.box(mats.brick, new Matrix4().setPosition(x + 20, 1.88, r.z + s * 3.85), 40, 0.22, 0.42, [0.8, 0.62, 0.55]);
        for (let k = 0; k < 8; k++) cb.box(mats.brick, new Matrix4().setPosition(x + 2.5 + k * 5, 0.9, r.z + s * 4), 0.7, 1.8, 0.24, [0.7, 0.54, 0.48]);
      }
    }
  }
  // M11d step 4: beyond the closed edge, building masses and tree rows (render only) on a ground skirt.
  const edge = m.tunnel || m.camp || m.decks ? null : edgeRuns(m);
  const backdrop = edge ? edgeBackdrop(m, edge) : { blocks: [], trees: [] };
  if (edge) buildEdgeSkirt(m, mats, edge, group);
  for (const k of backdrop.blocks) {
    const b = chunkOf(k.x, k.z);
    if (k.kind === 'house') b.on(0, () => buildHouse(b, { kind: 'house', x: k.x, z: k.z, rot: k.rot, w: k.w, d: k.d, floors: k.floors, seed: k.seed }));
    else buildBackdropBlock(b, k);
  }
  for (const l of backdrop.trees) if (l.jungle) {
    const b = chunkOf(l.x, l.z);
    b.solid.captureOccluder(() => b.on(surfaceAt(m, l.x, l.z), () => buildPalm(b, l)));
  }
  buildTrees(m, [...lots, ...backdrop.trees], mats, chunkKey, chunkOf, group);

  const spots: LightSpot[] = [];
  const caster = new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), noShadow = flatMaterials(mats);
  const fires: Vector3[] = [];
  for (const b of chunks.values()) {
    const occluder = b.solid.occluderMesh();
    if (occluder) { group.add(occluder); cutaway.add(occluder); }
    for (const mesh of b.solid.meshes()) {
      // `?shadows=boxes` (A/B test): only caster boxes, instanced things and characters cast.
      mesh.castShadow = !opts.boxShadows && !noShadow.has(mesh.material as Material);
      mesh.receiveShadow = true;
      group.add(mesh);
      cutaway.add(mesh);
    }
    for (const mesh of b.cards.meshes()) {
      mesh.layers.set(FX_LAYER);
      mesh.receiveShadow = true;
      group.add(mesh);
      cutaway.add(mesh);
    }
    for (const mesh of b.glows.meshes()) {
      mesh.layers.set(FX_LAYER);
      mesh.renderOrder = 1;
      group.add(mesh);
      cutaway.add(mesh);
    }
    // Shadow casters merged per chunk; those of a cut part are clipped with it (one range per part).
    if (b.shadowBoxes.length) {
      const set = new BatchSet();
      const cut = new Map<number, { y: number; boxes: Matrix4[] }>();
      for (const s of b.shadowBoxes) {
        if (!s.cut) { set.of(caster).add(UNIT_BOX, s.m); continue; }
        const g = cut.get(s.cut.part) ?? { y: s.cut.y, boxes: [] };
        g.boxes.push(s.m);
        cut.set(s.cut.part, g);
      }
      for (const [part, g] of cut) set.cut(part, g.y, () => { for (const bm of g.boxes) set.of(caster).add(UNIT_BOX, bm); });
      for (const mesh of set.meshes()) {
        mesh.castShadow = true;
        mesh.layers.set(FX_LAYER);
        group.add(mesh);
        cutaway.add(mesh);
      }
    }
    for (const o of b.extras) group.add(o);
    spots.push(...b.spots);
    fires.push(...b.fires);
  }
  if (mats.glbProps.length) buildGlbProps(materials, mats.glbProps, group, mats.stucco.map);

  // --- light: moon follows the hero; a fixed pool of point lights takes the nearest lamps.
  // Daylight maps: the same light is the sun (`Sky.sun`), from another direction.
  const hemi = new HemisphereLight(sky.hemi.sky, sky.hemi.ground, sky.hemi.intensity);
  group.add(hemi);
  // M16 sky per zone: lamps scale relative to the build sky (pooled lights and every glow decal).
  let lampK = 1;
  let glows: MeshBasicMaterial[] | null = null;
  const moon = new DirectionalLight(sky.sun.color, sky.sun.intensity);
  const MOON = new Vector3(...sky.sun.from);
  moon.castShadow = true;
  const size = materials.profile.shadowMap;
  moon.shadow.mapSize.set(size, size);
  const cam = moon.shadow.camera;
  cam.left = -30;
  cam.right = 30;
  cam.top = 28;
  cam.bottom = -28;
  cam.near = 4;
  cam.far = 80;
  moon.shadow.bias = -0.0006;
  moon.shadow.normalBias = 0.04;
  group.add(moon, moon.target);

  // M20: gratings, hold ring and the end platform's lamps; its ceiling spots join the pool dark.
  const tunnel = m.tunnel ? buildTunnelView(m, mats, materials) : undefined;
  if (tunnel) {
    group.add(tunnel.group);
    spots.push(...tunnel.spots);
  }

  // M17: clock hands, lift rings, the crank hold ring and the revolving band.
  const turm = turmMats ? buildTurmView(m, turmMats) : undefined;
  if (turm) group.add(turm.group);

  // M16 step 6c: the live maze riddle parts (crystals, ring, gate leaves, mirror silhouettes).
  const riddles = m.plinths || m.mirrors ? buildRiddleView(m, mats, (x, z) => surfaceAt(m, x, z)) : undefined;
  if (riddles) group.add(riddles.group);
  // M16 step 3b: searchlight beams over the cinemas (one instanced additive draw).
  const beams = m.id === 'charlottenburg' ? buildSearchlights(m) : null;
  if (beams) { group.add(beams.mesh); beams.setLamps(sky.lamps); }

  const poolSize = Math.max(1, materials.profile.maxPointLights - 1);
  const pool = Array.from({ length: poolSize }, () => {
    const light = new PointLight(0xffffff, 0, 10, 1.6);
    group.add(light);
    return { light, spot: null as LightSpot | null, weight: 0 };
  });
  let hx = m.start.x;
  let hz = m.start.z;
  let pickT = 0;
  const texel = (cam.right - cam.left) / size;

  const pick = (): void => {
    const near = spots
      .map((s) => ({ s, d: (s.pos.x - hx) ** 2 + (s.pos.z - hz) ** 2 }))
      .filter((e) => e.d < 45 * 45 && e.s.intensity > 0)
      .sort((a, c) => a.d - c.d)
      .slice(0, poolSize)
      .map((e) => e.s);
    // Keep slots that still hold a wanted spot, hand the rest to new spots (they fade in).
    for (const slot of pool) if (slot.spot && !near.includes(slot.spot)) slot.spot = null;
    for (const s of near) {
      if (pool.some((slot) => slot.spot === s)) continue;
      const free = pool.find((slot) => !slot.spot);
      if (!free) break;
      free.spot = s;
      free.weight = 0;
      free.light.position.copy(s.pos);
      free.light.color.set(s.color);
      free.light.distance = s.distance;
    }
  };
  pick();

  return {
    group,
    moon,
    ...(clock ? { clock, clockRig: () => makeClockRig(mats) } : {}),
    breakables: breakableView,
    ...(tunnel ? { tunnel } : {}),
    ...(turm ? { turm } : {}),
    ...(riddles ? { riddles } : {}),
    hemi,
    pool: pool.map((p) => p.light),
    snapLamps(x: number, z: number): void {
      hx = x;
      hz = z;
      for (const slot of pool) slot.spot = null;
      pick();
      for (const slot of pool) slot.weight = slot.spot ? 1 : 0;
    },
    setLamps(k: number): void {
      lampK = k / (sky.lamps || 1);
      if (!glows) {
        const found = new Set<MeshBasicMaterial>();
        group.traverse((o) => { const mt = (o as Mesh).material; for (const q of Array.isArray(mt) ? mt : mt ? [mt] : []) if (q.userData.glowBase !== undefined) found.add(q as MeshBasicMaterial); });
        glows = [...found];
      }
      for (const q of glows) q.opacity = (q.userData.glowBase as number) * lampK;
      beams?.setLamps(k);
    },
    lights: [],
    fires,
    ...(worn ? { wear: worn } : {}),
    update(time: number): void {
      if (worn) {
        worn.uWearTime.value = time;
        // The painted cobbles are swapped for the file once it is decoded.
        worn.uStones.value = mats.cobbles.map;
      }
      mats.water.normalMap?.offset.set(time * 0.012, time * 0.007);
      beams?.update(time, hx, hz);
      for (const slot of pool) {
        const s = slot.spot;
        slot.weight = Math.min(1, slot.weight + (s ? 0.05 : -0.08));
        if (!s) {
          slot.light.intensity = 0;
          continue;
        }
        const f = s.flicker > 0 ? 0.5 * Math.sin(time * 11 + s.phase) + 0.3 * Math.sin(time * 23.7 + s.phase * 2) + 0.2 * Math.sin(time * 47.3 + s.phase * 3) : 0;
        slot.light.intensity = s.intensity * sky.lamps * lampK * slot.weight * (1 + f * 0.22 * s.flicker);
      }
      pickT += 1 / 60;
      if (pickT > 0.25) {
        pickT = 0;
        pick();
      }
    },
    sync(simTime: number): void {
      for (const bt of boats) {
        const c = ferryPos(bt.lane, simTime);
        bt.group.position.set(c.x, 0, c.z);
        bt.group.rotation.y = bt.lane.rot;
        // A slow bob on the water.
        bt.group.position.y = 0.04 * Math.sin(simTime * 1.3);
      }
    },
    follow(x: number, z: number, shadow: boolean, uncut = false): void {
      hx = x;
      hz = z;
      breakableView?.near(x, z);
      for (const s of spatis) s.upper.visible = restAt([s.rest], x, z) < 0;
      // M18 step 3: a reveal looks at the pub's middle; it shows the whole front with its signs, roof on.
      for (const k of kneipen) k.upper.visible = uncut || !inKneipe(k.l, x, z, 0.3);
      // A reveal looks at the landmark itself, whose cut zone holds its footprint: keep it whole then.
      if (uncut) cutaway.update(1e6, 1e6);
      else cutaway.update(x, z);
      // The light moves only with a fresh shadow map, or static shadows would swim between renders.
      if (!shadow) return;
      // Snap the shadow frustum to whole texels so shadows do not shimmer while walking.
      const sx = Math.round(x / texel) * texel;
      const sz = Math.round(z / texel) * texel;
      moon.target.position.set(sx, 0, sz);
      moon.position.set(sx + MOON.x, MOON.y, sz + MOON.z);
    },
  };
}

