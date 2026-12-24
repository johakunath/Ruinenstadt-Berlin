// What this page plays: the map chosen by the URL, its level and the flags derived from it. Computed once
// by main.ts at start-up (plain data, no DOM); every other game module reads it instead of `opts.map`.
import type { Options } from '../options';
import { koepenickMap } from '../data/koepenick';
import { tunnelMap } from '../data/tunnel';
import { campMap } from '../data/camp-map';
import { xhainMap } from '../data/xhain';
import { mitteMap } from '../data/mitte';
import { charlottenburgMap } from '../data/charlottenburg';
import { weddingMap } from '../data/wedding';
import { turmMap } from '../data/fernsehturm';
import { alexMap } from '../data/alexanderplatz';
import { generateLots, generateProps, mapLevel, type Lot, type MapDef } from '../data/map';
import type { Prop } from '../data/courtyard';
import { LINE_FREED, LINES, stopName } from '../data/lines';
import { ENEMIES, type EnemyKind } from '../data/enemies';
import { MAP_FREED, MAP_NAME, MAP_WON, type MapId } from '../ui/maps';
import type { Level } from '../sim/level';

/** Where the page's loop is: title screen, in the map, fallen, or the victory screen. */
export type Phase = 'title' | 'play' | 'dead' | 'won';

export interface GameMap { def: MapDef; lots: Lot[]; props: Prop[]; level: Level }

export interface Session {
  /** The expedition map, or null for the gate 1 courtyard (`?map=hof`). */
  map: GameMap | null;
  level: Level | undefined;
  mapId: MapId;
  /** The map's name in the save and the pause menu ('Hof' for the courtyard). */
  mapName: string;
  isTunnel: boolean;
  /** M20: the walkable camp at Warschauer Straße: no fights, rings open the stations, the train the network map. */
  isCamp: boolean;
  /** The tunnel's line (0 off the tunnel). */
  line: number;
  /** What a won run is called: the district freed or the line cleared. */
  winText: string;
  /** `camp.freed` id of this map's victory: districts by index, a cleared line as LINE_FREED + line. */
  freedId: number;
  /** M6: debug starts (?at, ?stress, ?autostart, ?mapscale, ?spawn, ?drops, ?gear) never read or write the save. */
  persist: boolean;
}

// Köpenick (M11), a tunnel (M19/M20, ?map=tunnel&line=k), Xhain (M15, ?map=xhain), Mitte (M15, ?map=mitte), Charlottenburg (M16, ?map=charlottenburg), Wedding (M18, ?map=wedding), the Fernsehturm finale (M17, ?map=turm), the walkable camp (M20, ?map=lager) or the gate 1 courtyard (?map=hof).
function buildMap(opts: Options): GameMap | null {
  return opts.map !== 'hof' ? (() => {
    const def = opts.map === 'lager' ? campMap() : opts.map === 'tunnel' ? tunnelMap(opts.line) : opts.map === 'xhain' ? xhainMap(opts.mapScale) : opts.map === 'alex' ? alexMap(opts.mapScale) : opts.map === 'mitte' ? mitteMap(opts.mapScale) : opts.map === 'charlottenburg' ? charlottenburgMap(opts.mapScale) : opts.map === 'wedding' ? weddingMap(opts.mapScale) : opts.map === 'turm' ? turmMap() : koepenickMap(opts.mapScale);
    const lots = generateLots(def);
    const props = generateProps(def, lots);
    // Dev showcase (`?props=crane,stall:1.5*4`, kind[:size][*count]): rows of six props near the start on the
    // nearest free ground (no building, car or container within the block) or at `?propsat=x,z`, all facing south (rot 0) so fronts compare.
    const show = new URLSearchParams(location.search).get('props');
    if (show) {
      const items = show.split(',').flatMap((k) => { const [head = '', n] = k.split('*'); const [kind, size] = head.split(':'); return Array.from({ length: Number(n) || 1 }, () => ({ kind: kind as Prop['kind'], size: Number(size) || 1 })); });
      const cols = Math.min(6, items.length), rows = Math.ceil(items.length / 6), span = (cols - 1) * 5 + 6, deep = (rows - 1) * 6 + 6;
      const busy = (x0: number, z0: number): boolean => lots.some((l) => Math.abs(l.x - x0 - span / 2) < span / 2 + Math.max(l.w, l.d) / 2 && Math.abs(l.z - z0 - deep / 2) < deep / 2 + Math.max(l.w, l.d) / 2)
        || props.some((p) => (p.kind === 'car' || p.kind === 'crane' || p.kind === 'container') && p.x > x0 - 3 && p.x < x0 + span && p.z > z0 - 3 && p.z < z0 + deep);
      let ox = def.start.x + 5, oz = def.start.z - 4;
      const spot = new URLSearchParams(location.search).get('propsat')?.split(',').map(Number);
      if (spot?.length === 2) [ox, oz] = spot as [number, number];
      else search: for (let r = 0; r < 30; r += 3) for (let a = 0; a < 16; a++) {
        const x = def.start.x + 3 + Math.cos(a * Math.PI / 8) * r, z = def.start.z - 3 + Math.sin(a * Math.PI / 8) * r;
        if (!busy(x, z)) { ox = x; oz = z; break search; }
      }
      items.forEach((it, i) => props.push({ kind: it.kind, x: ox + (i % 6) * 5, z: oz + Math.floor(i / 6) * 6, rot: 0, size: it.size }));
    }
    return { def, lots, props, level: mapLevel(def, lots, props) };
  })() : null;
}

export function selectSession(opts: Options): Session {
  const map = buildMap(opts);
  const isTunnel = map?.def.tunnel !== undefined;
  const isCamp = map?.def.camp !== undefined;
  const line = isTunnel ? opts.line : 0;
  const mapId: MapId = opts.map;
  return {
    map,
    level: map?.level,
    mapId,
    mapName: map ? map.def.name : 'Hof',
    isTunnel,
    isCamp,
    line,
    winText: isTunnel && line > 0 ? `${LINES[line]?.id ?? 'S3'} frei` : MAP_WON[mapId],
    freedId: isTunnel ? LINE_FREED + line : MAP_FREED[mapId],
    persist: !opts.autostart && !opts.stress && !opts.startAt && opts.mapScale === 1 && opts.spawn.length === 0 && !opts.drops && opts.gear.length === 0,
  };
}

/** The sub line of the first banner of a fresh run. */
export function firstBannerSub(s: Session): string {
  const { mapId } = s;
  return s.isTunnel ? `Richtung ${stopName(s.line + 1)}` : mapId === 'xhain' ? 'Xhain · 1981' : mapId === 'alex' ? 'Alexanderplatz · 1989' : mapId === 'mitte' ? 'Mitte · 2089' : mapId === 'charlottenburg' ? 'Charlottenburg · 1920' : mapId === 'wedding' ? 'Wedding · kommt bald' : mapId === 'turm' ? 'Fernsehturm · Stillstand' : MAP_NAME[mapId];
}

// ---------------------------------------------------------------- bodies the renderer must load

type BodyOf = Record<string, { body: string } | undefined>;

/**
 * Which Quaternius mechs this run can meet: `?spawn=` kinds and the map's bosses (H3: the Turmwächter walks on
 * Leela). A map without own bosses brings the default endless bosses, the Turmwächter among them.
 */
export function mechsFor(s: Session, spawn: readonly string[]): boolean | 'small' {
  const { level, isCamp } = s;
  const own = level?.encounters.flatMap((e) => e.waves.flatMap((w) => w.bosses)) ?? [];
  // M15 step 8: wave kinds too (the U2 tunnel brings Uhrwerkläufer under a Schaffner).
  const waves = level?.encounters.flatMap((e) => e.waves.flatMap((w) => Object.keys(w.mix).filter((k) => (w.mix[k as keyof typeof w.mix] ?? 0) > 0))) ?? [];
  const kinds: string[] = [...spawn.map((k) => k.split('+')[0]!), ...own, ...waves, ...(own.length === 0 && !isCamp ? ['waechter'] : [])];
  const body = (k: string): string | undefined => (ENEMIES as BodyOf)[k]?.body;
  if (kinds.some((k) => body(k) === 'mechBig' || /^(volkskoloss|weltzeituhr)/.test(k))) return true;
  return kinds.some((k) => body(k) === 'mech') ? 'small' : false;
}
/** H3: the human boss base, where a male humanoid boss can appear (own bosses, `?spawn=`, maps without own bosses). */
export function humansFor(s: Session, spawn: readonly string[]): boolean {
  const { level, isCamp } = s;
  if (isCamp) return false;
  const own = level?.encounters.flatMap((e) => e.waves.flatMap((w) => w.bosses)) ?? [];
  const kinds: string[] = [...spawn.map((k) => k.split('+')[0]!), ...own];
  return own.length === 0 || kinds.some((k) => (ENEMIES as BodyOf)[k]?.body === 'human');
}
/** H4: boss kinds that can appear here (own bodies load only for these); undefined where any may (maps without own bosses). */
export function bossesFor(s: Session, spawn: readonly string[]): string[] | undefined {
  const { level, isCamp } = s;
  const own = level?.encounters.flatMap((e) => e.waves.flatMap((w) => w.bosses)) ?? [];
  if (isCamp) return [];
  const kinds = [...spawn.map((k) => k.split('+')[0]!), ...own];
  // Bosses that bring another: the Spiegelpaar her reflection.
  if (kinds.includes('spiegelpaar')) kinds.push('spiegelbild');
  return own.length === 0 ? undefined : kinds;
}
/** The kinds this run's waves, events, bosses and `?spawn=` can bring; their clothes are sewn while loading. */
export function mobsFor(s: Session, spawn: readonly string[]): EnemyKind[] {
  if (s.isCamp) return [];
  const waves = s.level?.encounters.flatMap((e) => e.waves.flatMap((w) => [...w.bosses, ...(Object.keys(w.mix) as EnemyKind[]).filter((k) => (w.mix[k] ?? 0) > 0)])) ?? [];
  // Without waves (the courtyard) the spawner draws by weight.
  const any = waves.length ? [] : Object.values(ENEMIES).filter((k) => k.weight > 0).map((k) => k.kind);
  const asked = spawn.map((k) => k.split('+')[0]!).filter((k): k is EnemyKind => k in ENEMIES);
  return [...new Set<EnemyKind>([...asked, 'walker', 'runner', ...waves, ...any])];
}
/** H3: the female boss base (Spreehexe, Wurzel-Mutter), where one of them can appear. */
export function femalesFor(s: Session, spawn: readonly string[]): boolean {
  const { level, isCamp } = s;
  if (isCamp) return false;
  const own = level?.encounters.flatMap((e) => e.waves.flatMap((w) => w.bosses)) ?? [];
  // M16 step 8: wave kinds too (the U2 west brings Scherbentänzerinnen, a female body, without a female boss).
  const waves = level?.encounters.flatMap((e) => e.waves.flatMap((w) => Object.keys(w.mix).filter((k) => (w.mix[k as keyof typeof w.mix] ?? 0) > 0))) ?? [];
  return [...spawn.map((k) => k.split('+')[0]!), ...own, ...waves].some((k) => (ENEMIES as BodyOf)[k]?.body === 'female');
}
