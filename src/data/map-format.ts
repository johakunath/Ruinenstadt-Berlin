// Expedition map format (M10/M11): the authored data of a map (`MapDef`) and its parts, plus the
// fixed sizes that go with them. Queries live in `map-geom.ts`; `map.ts` re-exports everything.
import type { Bounds } from '../sim/flowfield';
import type { EncounterDef, Level, Point, ZoneDef } from '../sim/level';
import type { Prop } from './courtyard';
import type { LotContent, Pier, SpecialKind } from './lots';
import type { CampLayout } from './camp-map';
import type { DeckDef, TurmLayout } from './fernsehturm';

export type Pt = readonly [number, number];

export interface River {
  name: string;
  pts: Pt[];
  width: number;
}

export interface Bridge {
  name: string;
  /** A moored ferry deck instead of a fixed bridge (same walkable crossing). */
  kind?: 'ferry';
  x: number;
  z: number;
  /** Direction of travel across, as a facing angle (0 = along +Z). */
  rot: number;
  len: number;
  width: number;
}

export type StreetKind = 'main' | 'side' | 'path';

export interface Street {
  name: string;
  pts: Pt[];
  width: number;
  kind: StreetKind;
  /** Double tram track down the middle. */
  tram?: boolean;
  /**
   * M11d street profile (Johannes, 2026-11-17, `docs/mockups/m11d-street-profiles.svg`): `haupt` =
   * two lanes, tram in the middle, parking both sides; `allee` = grass track in the middle, one lane
   * each side. Both get paved sidewalks of `sidewalk` meters with trees in pits.
   */
  profile?: 'haupt' | 'allee';
  sidewalk?: number;
  /**
   * M15 Berliner Blockrand (Johannes 2026-11-18, variant A of `docs/mockups/m15-altbau-visibility.svg`):
   * closed rows of 5-storey Altbau wall to wall, but only where they do not stand between the camera and
   * the street (the north side of east–west streets, both sides of north–south ones). The camera side
   * gets shops and ruins. Tall rows open in Baulücken (a Trümmerfeld between two fire walls).
   */
  block?: boolean;
}
/** Tree pits on profile sidewalks: spacing and distance from the curb. */
export const TREE_PIT = { gap: 9, fromCurb: 1.4 } as const;

export type GroundKind = 'cobbles' | 'asphalt' | 'grass' | 'forest' | 'jungle';
export type LotKind = 'altbau' | 'house' | 'platte' | 'shop';

export interface Area {
  id: string;
  name: string;
  poly: Pt[];
  ground: GroundKind;
  /** Buildings along streets inside this area. */
  frontage: LotKind | null;
  /** Trees per 100 m² of free ground (0 = none). */
  trees: number;
  /** Jungle style trees (Urzeit) instead of Berlin forest. */
  jungle?: boolean;
  /** M11c: lot types that replace about two in five street lots here (`src/data/lots.ts`). */
  specials?: SpecialKind[];
}

export type LandmarkKind = 'sbahnhof' | 'forum' | 'rathaus' | 'schloss' | 'mueggelturm' | 'riesenrad' | 'dino' | 'kirche' | 'spati'
  // M15 Xhain (1981): stations, the Oberbaumbrücke towers, a GDR watchtower, squats and churches.
  | 'warschauer' | 'ostbahnhof' | 'oberbaum' | 'wachturm' | 'thomaskirche' | 'bethanien' | 'rauchhaus' | 'nkz' | 'u1station' | 'goerlitzer'
  // M15 Alexanderplatz (1989): Museumsinsel, forum, Nikolaiviertel, the Alex and the Karl-Marx-Allee.
  | 'altesmuseum' | 'dom' | 'palast' | 'fernsehturm' | 'marienkirche' | 'neptunbrunnen' | 'rotesrathaus' | 'nikolaikirche'
  | 'weltzeituhr' | 'brunnen' | 'hotelstadtberlin' | 'sbahnalex' | 'sbahnhackescher' | 'hausdeslehrers' | 'kongresshalle' | 'kino' | 'cafemoskau'
  // M15 Mitte (2089): Friedrichstadt, Regierungsviertel, Tiergarten, Kulturforum and the Potsdamer Platz.
  | 'ubahn' | 'tor' | 'mauerstuecke' | 'lafayette' | 'reichstag' | 'bundesbau' | 'kanzleramt' | 'siegessaeule' | 'sony' | 'stage' | 'bahntower' | 'kollhoff'
  | 'verkehrsturm' | 'klinik' | 'philharmonie' | 'matthaeus' | 'stabi' | 'nng' | 'checkpoint' | 'pariser' | 'glasbau'
  // M16 Charlottenburg (1920): City West around the Zoo and the Gedächtniskirche, the Ku'damm, the Schloss and its garden.
  | 'zoobahnhof' | 'loewentor' | 'elefantentor' | 'aquarium' | 'musikpavillon' | 'antilopenhaus' | 'ufapalast' | 'capitol' | 'gedaechtniskirche'
  | 'romanischescafe' | 'gloriapalast' | 'marmorhaus' | 'kadewe' | 'wittenbergplatz' | 'cafewestens' | 'revuepalast' | 'theaterwestens' | 'variete'
  | 'opernhaus' | 'schillertheater' | 'hochschule' | 'chtor' | 'stuelerbau' | 'ehrenhoftor' | 'schlossmitte' | 'schlossfluegel' | 'neuerfluegel'
  | 'orangerie' | 'gartentor' | 'mausoleum' | 'belvedere' | 'chrathaus'
  // M18 Wedding: the walk-in pub, the church backdrop, the invented Neubau, the court, the flak tower, the AEG gate and hall.
  | 'kneipe' | 'nazareth' | 'neubau' | 'amtsgericht' | 'flakturm' | 'beamtentor' | 'maschinenhalle';

export interface Landmark {
  kind: LandmarkKind;
  x: number;
  z: number;
  /** Facing angle of the main front. */
  rot: number;
  /** Half extents of the footprint (blocking). */
  hx: number;
  hz: number;
  /** Extra free space kept around it (no generated lots). */
  clear: number;
  /** Elevated (a station on the viaduct): keeps lots away but has no collider at street level. */
  walkUnder?: boolean;
  /** Shown when the hero enters (Späti rest stops). */
  name?: string;
  /** V1 B cutaway (`src/data/cut.ts`): cut off above `h` while the hero is behind it (north, within `reach`). `room`: a hall one walks into; its walls stay up while she is in this box or circle (local frame). */
  cut?: { h?: number; reach?: number; room?: { hx: number; hz: number } | { r: number } };
  /** Which figure of a kind (the three Spreepark dinosaurs). */
  variant?: number;
}

export interface Lot {
  /** `special`: an M11c lot type, a walkable place whose buildings, props and guards are in `content`. */
  kind: LotKind | 'tree' | 'special';
  x: number;
  z: number;
  /** Facing angle of the street front. */
  rot: number;
  /** Width along the street, depth away from it. Trees: w = crown size. */
  w: number;
  d: number;
  floors: number;
  seed: number;
  jungle?: boolean;
  /** Burnt-out shell: no roof, broken wall tops, empty windows (about half of all buildings). */
  ruin?: boolean;
  /** Back wing (Seitenflügel, annex): same facing, centered at (x, z), so the footprint is an L. */
  wing?: { x: number; z: number; w: number; d: number };
  /** M15: part of a closed Blockrand row (side walls are windowless fire walls). */
  block?: boolean;
  /** M11d: non-rectangular footprint (chamfer, bays, setbacks, open courtyard); always inside w × d. */
  shape?: LotShape;
  special?: SpecialKind;
  content?: LotContent;
}

/**
 * M11d footprint of a street lot in its own frame (a along the front from left to right, b toward
 * the street). Everything is cut out of the w × d rectangle, so occupancy and spacing stay as they were.
 */
export interface LotShape {
  /** Front pieces from left to right: up to local a = `to` the front stands `back` meters behind the lot front. The last piece ends at w / 2. */
  front: Array<{ to: number; back: number }>;
  /** Chamfered street corner at the left (-1) or right (+1) end of the front, legs `c` meters long. */
  chamfer?: { side: -1 | 1; c: number };
}

/** Round hill: flat top of radius `r`, smooth slope `slope` meters wide down to the plain. */
export interface Hill {
  name: string;
  x: number;
  z: number;
  r: number;
  slope: number;
  h: number;
}

/** A stair or ramp: centered on (x, z), rising along facing `rot` from 0 to the terrace height. */
export interface Stair {
  x: number;
  z: number;
  rot: number;
  width: number;
  len: number;
}

export interface Terrace {
  name: string;
  poly: Pt[];
  h: number;
  stairs: Stair[];
  /** Ground height its stairs start from (a terrace on a terrace, M20 camp); 0 when left out. */
  base?: number;
  /** M15: a street bridge over a track field (render: deck on piers with railings, the ground stays below). */
  bridge?: boolean;
  /** M16: a station platform on the brick Stadtbahn (Bahnhof Zoo); drawn by `charlottenburg-world.ts`, not as a concrete bridge. */
  platform?: boolean;
  /** M16: what stands on the deck and blocks (the arrived train): boxes in world space, collider frame as `Collider`. */
  solid?: Array<{ x: number; z: number; hx: number; hz: number; rot: number }>;
}

export interface MapDef {
  id: string;
  name: string;
  bounds: Bounds;
  start: Point;
  rivers: River[];
  lakes: Pt[][];
  /** Land inside water (islands). */
  islands: Pt[][];
  bridges: Bridge[];
  streets: Street[];
  areas: Area[];
  /** Ground where no area applies. */
  defaultGround: GroundKind;
  landmarks: Landmark[];
  encounters: EncounterDef[];
  zones: ZoneDef[];
  /** A railway embankment: blocks except at the station passage. */
  rail: { z: number; minX: number; maxX: number; gapX: number; gapW: number } | null;
  /** Soft ground heights (walkable everywhere). */
  hills: Hill[];
  /** Raised platforms with retaining walls, reachable by stairs only. */
  terraces: Terrace[];
  /** Hand-placed props (wrecks on a bridge, the tram). */
  fixedProps: Prop[];
  seed: number;
  /** L2: district index (Köpenick 0) and item name flavor for the loot of this map. */
  district?: number;
  /** Enemy strength step (`districtScale`) when it differs from `district`: a tunnel takes its line (S3 0, U8 1, U2 2). */
  strength?: number;
  /** M16 `revue` (Charlottenburg): render only for now, the Zeitlose wear 1920s dress; no loot table yet.
   * M18 `fest` (Wedding): the Zeitlose are Zecher (pub guests); the Wedding set and legendary drop here. */
  flavor?: 'neon' | 'gdr' | 'revue' | 'fest';
  /** M18 „Honig klebt“: honey puddles `[x, z, r]` that slow walking to `THREAT.honey` (`Level.speedAt`). */
  honey?: ReadonlyArray<readonly [number, number, number]>;
  /** M12c rain rule (2D `D.wet`): fire burns shorter, shock chains reach further and jump once more. */
  wet?: boolean;
  /** P42 cutaway (`src/data/cut.ts`): also cut street-front buildings whose upper part hides streets or fights behind them. */
  cutStreets?: boolean;
  /** M16 district rule „Glas splittert“: glass bodies burst when they die (`THREAT.shards`). */
  shards?: boolean;
  /** M19 U-Bahn tunnel: only these tubes are walkable, everything else is rock (no lots, no streets). M20: line, gratings, collapse, flood, trader, generator, signs. */
  tunnel?: TunnelDef;
  /** M20 walkable camp: floor polygons, walls, stations and rings (`src/data/camp-map.ts`). */
  camp?: CampLayout;
  /** M17 Fernsehturm (`src/data/fernsehturm.ts`): only the decks are walkable (outline minus core and bar; no lots, no streets). */
  decks?: DeckDef[];
  /** M17: lifts, clock hands, the revolving band, furniture, rest stops and lamps of the tower. */
  turm?: TurmLayout;
  /** M16b/M19 side passage surprises: fixed hidden blessings and sleeping guards (a mini-boss). */
  hiddenSpots?: Point[];
  guards?: Level['guards'];
  /** M16 step 6c Kristallsockel: plinth spots, ring radius, seconds to light one, the hedge gate they open (`Level.plinths`). */
  plinths?: { pts: Point[]; r: number; need: number; gate: { x: number; z: number; rot: number; half: number } };
  /** M16 step 6c Spiegelpfad: mirror panels at maze forks, facing the fork; only `shows` ones show the hero (render only, a thin collider). */
  mirrors?: Mirror[];
  /** M11c pond jetties: walkable over water. */
  piers?: Pier[];
  /** M11c lot types placed by hand where the generator finds no room (Altstadt market, churchyard). */
  specialLots?: Array<{ special: SpecialKind; x: number; z: number; rot: number; w: number; d: number }>;
  /** M15: per-map caps for lot types (Kreuzberg is a district of back yards). */
  specialMax?: Partial<Record<SpecialKind, number>>;
  /** M15: the Berlin Wall (1981) as polylines; each piece blocks. Gaps are separate polylines. */
  walls?: Wall[];
  /** M15: ground-level track fields (fenced, blocked; terraces may bridge them). */
  railYards?: RailYard[];
  /** M15: elevated railways. The brick Stadtbahn blocks along its length; the U1 Hochbahn only at its pillars. */
  viaducts?: Viaduct[];
  /**
   * M15 Mitte: stricter lot placement. Lots keep out of the turned footprint of a landmark too (not only
   * its axis-aligned box) and off the whole width of side paths (not only at their corners). Off for
   * Köpenick and Xhain until their playtests are done: switching it on regenerates all their lots.
   */
  strictLots?: boolean;
  /** M16: ground where no enemy, event or drop is ever placed (the platform start of Charlottenburg). */
  noSpawn?: Pt[][];
  /** M11d step 5: hand-placed buildings on the route; they take their space before the generator fills the rest. */
  handLots?: Array<Omit<Lot, 'seed' | 'kind'> & { kind: LotKind; seed?: number }>;
}

/** A fenced track field at ground level: `tracks` parallel tracks across `width`. */
export interface RailYard { name: string; pts: Pt[]; width: number; tracks: number }

/**
 * A run of Berlin Wall elements (3.6 m concrete with the pipe on top), 0.6 m thick. M16 Charlottenburg:
 * `kind` makes it a garden hedge (the maze) or an iron fence (Zoo, garden gate) with its own height and
 * thickness; without `kind` it is the Wall, so the older maps stay as they are.
 */
export interface Mirror { x: number; z: number; rot: number; shows: boolean }
/** Spiegelpfad panel: width, height, thickness (m). */
export const MIRROR = { w: 1.1, h: 2.1, thick: 0.2 } as const;
/** Kristallsockel: hedge gate depth across the corridor (as a hedge); the crystal post stands this far north of each plinth, radius. */
export const PLINTH_GATE_DEPTH = 1;
export const PLINTH = { post: 1.7, postR: 0.3 } as const;
export interface Wall { name: string; pts: Pt[]; kind?: 'hedge' | 'fence' | 'brick' }
export const WALL = { height: 3.6, thick: 0.6 } as const;
/** M16: hedges 2.2 m (the camera sees over them), iron fences 2 m. */
export const WALL_KIND = { hedge: { height: 2.2, thick: 1 }, fence: { height: 2, thick: 0.4 }, brick: { height: 3.2, thick: 0.6 } } as const;
/** Half thickness of a wall run (its collider half width). */
export const wallHalf = (w: Wall): number => (w.kind ? WALL_KIND[w.kind].thick : WALL.thick) / 2;

export interface Viaduct {
  name: string;
  kind: 'stadtbahn' | 'hochbahn';
  pts: Pt[];
  /** Deck width. */
  width: number;
  /** Deck height above the street. */
  h: number;
}
/** U1 pillar spacing along the deck (pairs, one each side of the median). */
export const HOCHBAHN_PILLAR = { step: 15, r: 0.35, across: 1.6 } as const;

/** A walkable tunnel piece along a polyline: track bed, station hall, side passage or the M20 maintenance bypass. */
export interface Tube { pts: Pt[]; width: number; kind: 'track' | 'station' | 'branch' | 'bypass' }

/** M20 tunnel grating across the track bed (2D `addGate`): closed until encounter `after` is won. */
export interface TunnelGate { x: number; z: number; rot: number; half: number; after: number }

/** M20 U-Bahn tunnel of one line (`src/data/tunnel.ts`). */
export interface TunnelDef {
  tubes: Tube[];
  /** Index into `LINES` (0 = S3). */
  line: number;
  /** Line color (stripe in the station tiles). */
  color: string;
  gates: TunnelGate[];
  /** Collapse (2D RUBX): rubble closes the track bed within `width / 2` of this line; a 'bypass' tube leads around. */
  rubble: { pts: Pt[]; width: number } | null;
  /** Flooded stretch (2D FLOOD): shallow water over the track bed, speed factor `slow` (flat ends). */
  flood: { pts: Pt[]; width: number; slow: number } | null;
  /** The trader on the start platform (2D `TUN.npc`). */
  trader: Point;
  /** The generator on the end platform (collider, render); the hold ring is the last encounter's `hold`. */
  generator: { x: number; z: number; rot: number };
  /**
   * B2 step 2: sim-only box from the stopped train's inner side to past the tube wall. The curve left a crevice
   * behind the train where a spitter hid out of the hero's reach and the fight never ended.
   */
  wreck?: { x: number; z: number; rot: number; hx: number; hz: number };
  /** Blue name plates on the station walls that face the camera. */
  signs: Array<{ x: number; z: number; rot: number; text: string }>;
}
/** Generator body (half sizes). */
export const GENERATOR = { hx: 1.3, hz: 0.8 } as const;
