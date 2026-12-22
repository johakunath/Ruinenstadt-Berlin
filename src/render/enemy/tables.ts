// Enemy look tables per kind: own-body moves, skin and cloth tints, bone proportions, stretch, eye glow (`EnemyView.assign`).

import type { EnemyKind } from '../../data/enemies';

/** H4: an own body's melee is an upright overhead sabre cut (Sword_Attack, measured with tools/clip-swing.mjs: the
 * sabre rises behind the head until 0.333 s, comes down in front until 0.466 s, the stance is back at 1.27 s). */
const SLASH = { clip: 'Sword_Attack', start: 0.1, swing: 0.333, hit: 0.466, end: 1.27 } as const;
/** A one-shot melee clip: the pose at the start of the wind-up, the first and last frame of the blow, the end of the recovery (clip seconds). */
interface Blow { clip: string; start: number; swing: number; hit: number; end: number }
/**
 * H4: how a boss with an own body (`OWN_BODIES`) stands, walks and strikes, instead of the ghoul clips.
 * `keep`: bones whose code gear stays on top of the body (a glowing tell, a held prop, parts that break off; fitted
 * coats never stay; `tier` keeps the parts that break off at 66 % and 33 %; `#0` the first gear group only, e.g. the
 * Brandmeister's flickering flames without his helmet); the rest is in the mesh. `tint`: colour over the whole body
 * (the Spiegelbild is the Spiegelpaar's body in frost glass). `shape`: also the code bodies' bone proportions (`SHAPE`, not
 * the head), kept for the bosses approved with them; the others are proportioned in their mesh. Walks need the zombie walk's stride and
 * cycle (0.69 m per 1.33 s; Walk_Formal_Loop and Walk_Loop measured), so `WALK_CLIP_SPEED` keeps the feet planted.
 */
export const OWN_MOVES: Partial<Record<EnemyKind, { idle: string; walk: string; blow: Blow; keep?: readonly string[]; tint?: number; shape?: true }>> = {
  // Johannes 2026-11-25: stands at sabre guard, marches, cuts overhead (also the charge's wind-up).
  feldwebel: { idle: 'Sword_Idle', walk: 'Walk_Formal_Loop', blow: SLASH , shape: true },
  // The punk witch stands and walks upright, rakes overhead with the free hand; the acid orb stays a glowing tell.
  spreehexe: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH, keep: ['hand_l'] , shape: true },
  // The captain like his sergeant (sabre from the rack); the border guard marches with his rifle (code, right hand);
  // the newcomer strolls with his oat-milk coffee (code, left hand; the e-scooter is its own group).
  hauptmann: { idle: 'Sword_Idle', walk: 'Walk_Formal_Loop', blow: SLASH , shape: true },
  grenzer: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH, keep: ['hand_r'] , shape: true },
  zugezogene: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH, keep: ['hand_l'] , shape: true },
  // The clock robot marches; the glowing Unruh and watch chains (chest), the pendulum (back) and the clock-hand
  // blades (hands) stay code. The Diva keeps her breakable gown tiers and the halo with its mask (head).
  zeitwart: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH, keep: ['spine_03', 'spine_02', 'hand_r', 'hand_l'] , shape: true },
  diva: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH, keep: ['tier', 'Head'] , shape: true },
  // Round 3 (Johannes 2026-11-25: all ten, faces visible, hats in the mesh). Held props stay code: the Kelle, the
  // clipboard, the baton, the cane, the spoon sceptre.
  spiegelpaar: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH },
  spiegelbild: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH, tint: 0xa8d4ff },
  // The Sultan's model has its own platter shoulders and belly: the code trays and urn clipped through them
  // (Johannes), so only the spoon sceptre stays (the trays no longer drop at 66 % and 33 %).
  sultan: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH, keep: ['hand_r'] },
  conferencier: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH, keep: ['hand_r'] },
  dirigent: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH, keep: ['hand_r'] },
  tuersteher: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH, keep: ['hand_l'] },
  schaffner: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH, keep: ['hand_r'] },
  brandmeister: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH, keep: ['#0'] },
  bassprediger: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH },
  wurzelmutter: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH },
  ringvater: { idle: 'Idle_Loop', walk: 'Walk_Formal_Loop', blow: SLASH },
  // LA4d: the dancer stands and walks upright; plume, tiara, mask, pearls, bodice and shard tutu are in the mesh.
  scherbe: { idle: 'Idle_Loop', walk: 'Walk_Loop', blow: SLASH },
};

/** Skin tints per kind (one is picked per body). */
export const TINTS: Record<EnemyKind, number[]> = {
  walker: [0xb9c7ae, 0xa9b9b0, 0xc4bd9c],
  runner: [0xcfc9a4, 0xb6c9b8],
  brute: [0x93a58f, 0xa08f86],
  spitter: [0xa9c77c, 0x9cbf86],
  // P17: grey-brown rot (the hide is repainted in `dino-extras.ts`); the Kompso rust-ochre.
  raptor: [0xffffff, 0xf0e4dc, 0xe4dcd4], kompso: [0xf2c48c, 0xe8cc98],
  crow: [0xffffff],
  // WP5 step 3 (Johannes): skin per district. Köpenick 1906 garrison: pale parchment (board, busts X04, X01, X03).
  feldwebel: [0xc2b296],
  // H3: the Turmwächter is a mech (Leela); this tints her paint towards weathered rust-brown steel (bust X03).
  waechter: [0xc8946c],
  rex: [0xffffff],
  hauptmann: [0xc9b9a0],
  // Tunnel: grey-yellow under the work lamps. Xhain 1981: pale grey (Grenzer), soot (Brandmeister), sewer grey-pink.
  schaffner: [0xb8b29c],
  rat: [0xffffff],
  grenzer: [0xbab8a8],
  brandmeister: [0xb89480],
  rattenmutter: [0xb0a094],
  spreehexe: [0xc8ccb8],
  // M12c Mitte (board: pale violet-grey skin under neon).
  kabel: [0xc4b8c0, 0xb8aeb8],
  bass: [0xa89ca4],
  drone: [0xffffff],
  tuersteher: [0x9c8e8c],
  wachdrohne: [0xffffff],
  dirigent: [0xb8b0a8],
  bassprediger: [0xa8989c],
  uhrwerk: [0xffffff], wurzler: [0x9aa878, 0xa8a070], kernspeier: [0xffffff],
  wurzelmutter: [0x8e9a6a], uhrwerkgross: [0xffffff], volkskoloss: [0xffffff], weltzeituhr: [0xffffff],
  // WP5 (busts E07, E06, E08): grey-brown ghouls.
  zuender: [0xb8b098, 0xaaa88e], schild: [0xa4aaa0], heuler: [0xbca6a0, 0xb4a0a6],
  // M16 Charlottenburg 1920 (board: porcelain pale skin under violet light; the glass parts are gear).
  scherbe: [0xe6dce4, 0xdcd4e0], loge: [0x8c8494], souffleur: [0xd8d0dc],
  conferencier: [0xd8cec4], ringvater: [0xb8a494], spiegelpaar: [0xecdcdc], spiegelbild: [0xc8d8ec], diva: [0xf0e4e4],
  // M18 Wedding (board: warm gold under lampions): an amber tea spirit, golden pastry, a ruddy regular, the Sultan.
  teeifrit: [0xffa048, 0xff9040], baklava: [0xd8a050, 0xe0b060], teppich: [0xffffff],
  zugezogene: [0xe8d0c0], hauptgericht: [0xd8a050], bauherr: [0xffffff], sultan: [0xdcb490],
  // M17: weathered blue-grey steel on the exposed head, neck and hands (board 2: a humanoid robot).
  zeitwart: [0x7c8a98],
};
/** Skin tints of a normal kind's own body, instead of `TINTS` (which also colours the shared body it keeps under
 * district dress): bone, sallow and clay, lighter, so the thin body reads from the game camera. */
export const OWN_TINTS: Partial<Record<EnemyKind, number[]>> = { walker: [0xf0e4cc, 0xdedcc0, 0xecd2b8] };
/** Gear and cloth keys: the kinds, plus the Brigadeghul (the walker on Alexanderplatz). */
export type GearKey = EnemyKind | 'brigade';
/** M16: the 1920s dress of the plain Zeitlose on `revue` maps (render only, as the neon cables). */
export type RevueKey = 'revueTails' | 'revueUsher' | 'revuePage' | 'revueHand' | 'revueTray';
export const REVUE: Partial<Record<EnemyKind, readonly RevueKey[]>> = { walker: ['revueTails', 'revueUsher'], runner: ['revuePage'], brute: ['revueHand'], spitter: ['revueTray'] };
/** M18: the Zecher (pub guests) on `fest` maps: a stained shirt and a mug; the Brocken keeps his hi-vis vest (after work). */
export type FestKey = 'festShirt' | 'festMug';
export const FEST: Partial<Record<EnemyKind, FestKey>> = { walker: 'festShirt', runner: 'festShirt', brute: 'festMug', spitter: 'festShirt' };

/** Clothing tint per kind (multiplies the painted rags): uniforms for the 1906 garrison. */
export const CLOTH: Partial<Record<EnemyKind, number>> = {
  // WP5 step 3 (Johannes): trousers per district. Köpenick 1906: dark Prussian blue (the captain's near black);
  // tunnel: the conductor's navy.
  spitter: 0x9aa878, brute: 0xb8a898, feldwebel: 0x3a4462, hauptmann: 0x2e3550, schaffner: 0x2a3248,
  // Xhain 1981: GDR stone grey (Grenzer), sooty turnout trousers (Brandmeister), oxblood rags (Rattenmutter), squat black.
  grenzer: 0x6c7060, brandmeister: 0x4a3e34, rattenmutter: 0x5a2a24, spreehexe: 0x2e2834,
  // M12c Mitte 2089: rags in violet-brown, the Boxenkopf's purple, black for the bouncer and the conductor.
  kabel: 0x6a5260, bass: 0x5a4a78, tuersteher: 0x2a2a30, dirigent: 0x26242a, bassprediger: 0x3e2c48,
  // M15 Alexanderplatz 1989: garden rags, the Brigadeghul's blue Blaumann.
  wurzler: 0x6a5634, wurzelmutter: 0x5a4a2a,
  // WP5: brown rags (Zünder), dark grey under the armour (Schildträger), a faded red shirt (Heuler).
  zuender: 0x6a5a44, schild: 0x4a5058, heuler: 0x9a3a30,
  // M16 Charlottenburg 1920: tux black, plum, the Ringvater's dark suit, violet tights under the glass.
  loge: 0x1e1c24, souffleur: 0x3a2244, scherbe: 0x8a6aa8, conferencier: 0x16141a, ringvater: 0x24222a, spiegelpaar: 0x6a5a8a, spiegelbild: 0x5a7aa0, diva: 0x4a2a58,
  // M18 Wedding: amber rags under the samovar, pastry brown, grey trousers, the Sultan's ruby.
  teeifrit: 0xc87a3a, baklava: 0x8a5a2a, hauptgericht: 0x8a5a2a, zugezogene: 0x2a2a34, sultan: 0x7a1830, zeitwart: 0x3e4a5a,
};
export const CLOTH_BRIGADE = 0x34528e;
/** WP5: rag tints for normal ghouls without own clothing colour (multiplies the painted rags), one per body. */
export const RAGS = [0xffffff, 0xd8b890, 0x8fa4c8, 0xc89880, 0x9cb088, 0xb49cc8, 0xe0d0a0, 0xa07868];

/** Proportions by bone scale; children inherit, so a big chest needs a smaller head to match. */
export const SHAPE: Partial<Record<EnemyKind, Record<string, number>>> = {
  runner: { upperarm_l: 1.12, upperarm_r: 1.12, Head: 0.94 },
  brute: { spine_02: 1.32, Head: 0.72 },
  // Bust E03: a bloated belly (the `belly` gear) under a narrow chest and a big head.
  spitter: { spine_01: 1.3, spine_03: 0.8, Head: 1.1 },
  feldwebel: { spine_02: 1.14, Head: 0.9 },
  hauptmann: { spine_02: 1.12, Head: 0.92 },
  schaffner: { spine_02: 1.18, Head: 0.9 },
  grenzer: { spine_02: 1.08, Head: 0.92 },
  brandmeister: { spine_02: 1.22, upperarm_l: 1.1, upperarm_r: 1.1, Head: 0.86 },
  // WP5 step 3: the rat head replaces the skull (mounted on the neck).
  rattenmutter: { spine_01: 1.15, spine_03: 1.12, Head: 0.05 },
  spreehexe: { upperarm_l: 0.92, upperarm_r: 0.92, Head: 0.96 },
  // Speaker heads: the skull shrinks into the box mounted on the neck.
  kabel: { spine_02: 0.82, upperarm_l: 1.12, upperarm_r: 1.12, Head: 1.06 },
  bass: { spine_02: 1.18, Head: 0.05 },
  tuersteher: { spine_02: 1.3, upperarm_l: 1.1, upperarm_r: 1.1, Head: 0.74 },
  dirigent: { spine_02: 0.92, Head: 1.02 },
  bassprediger: { spine_02: 1.12, Head: 0.05 },
  schild: { spine_02: 1.12, Head: 0.9 }, heuler: { spine_02: 0.9, Head: 1.12 },
  // M16: the Logenbrecher has the Brocken's chest, the Souffleur is thin, the Ringvater broad.
  loge: { spine_02: 1.3, upperarm_l: 1.12, upperarm_r: 1.12, Head: 0.74 }, souffleur: { spine_02: 0.88, Head: 1.02 },
  conferencier: { spine_02: 0.96, Head: 0.98 }, ringvater: { spine_02: 1.26, upperarm_l: 1.12, upperarm_r: 1.12, Head: 0.84 },
  wurzler: { upperarm_l: 1.1, upperarm_r: 1.1, Head: 0.05 }, wurzelmutter: { spine_02: 1.12, upperarm_l: 1.15, upperarm_r: 1.15, Head: 0.05 },
  // M18: the tea spirit has no legs (a samovar instead); the pastry golem's skull is a block; a belly for the regular and the Sultan.
  teeifrit: { thigh_l: 0.05, thigh_r: 0.05, spine_02: 0.95, Head: 1.08 },
  baklava: { spine_02: 1.3, upperarm_l: 1.15, upperarm_r: 1.15, Head: 0.05 }, hauptgericht: { spine_02: 1.3, upperarm_l: 1.15, upperarm_r: 1.15, Head: 0.05 },
  zugezogene: { spine_02: 0.94, Head: 1.0 }, sultan: { spine_01: 1.25, spine_02: 1.15, Head: 0.95 },
  zeitwart: { spine_01: 0.9, spine_02: 0.95, Head: 0.92 },
};

/** Extra stretch of the whole body: x/z, y. */
export const BUILD: Partial<Record<EnemyKind, [number, number]>> = {
  runner: [0.86, 1], brute: [1.12, 1], spitter: [1.12, 0.97], schild: [1.08, 1], heuler: [0.9, 1.04], feldwebel: [1.18, 1.12], hauptmann: [1.1, 1],
  grenzer: [1, 1.04], brandmeister: [1.12, 1], rattenmutter: [1.15, 0.85], spreehexe: [0.86, 1.16],
  kabel: [0.78, 1.04], bass: [1.08, 1], tuersteher: [1.16, 1], dirigent: [0.88, 1.08], bassprediger: [1, 1.03],
  wurzelmutter: [1.1, 1],
  loge: [1.14, 1], souffleur: [0.86, 1.08], scherbe: [0.86, 1.04], conferencier: [0.9, 1.08], ringvater: [1.18, 1], spiegelpaar: [0.9, 1.04], spiegelbild: [0.9, 1.04], diva: [0.9, 1.06],
  baklava: [1.15, 1], hauptgericht: [1.15, 1], zugezogene: [0.92, 1.04], sultan: [1.1, 1], zeitwart: [0.88, 1.08],
};
/** H3: humanoid bosses stand upright (`EnemyView.straighten`); the Rattenmutter keeps her hunch. */
export const UPRIGHT: Partial<Record<EnemyKind, true>> = {
  feldwebel: true, hauptmann: true, schaffner: true, grenzer: true, brandmeister: true, spreehexe: true,
  tuersteher: true, dirigent: true, bassprediger: true, wurzelmutter: true,
  scherbe: true, conferencier: true, ringvater: true, spiegelpaar: true, spiegelbild: true, diva: true,
  zugezogene: true, sultan: true, teeifrit: true, zeitwart: true,
};
/** The bones whose zombie-to-upright turn `straighten` applies. */
export const STRAIGHT = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'clavicle_r'] as const;
/** H3: arm bones, straightened only while walking or standing (strikes and specials keep their own arm motion). */
export const STRAIGHT_ARMS = ['upperarm_l', 'upperarm_r', 'lowerarm_l', 'lowerarm_r'] as const;
/** Bent forward all the time (the Rattenmutter's hunch, the Kabelghul's crouch). */
export const HUNCH: Partial<Record<EnemyKind, number>> = { rattenmutter: 0.34, kabel: 0.28, heuler: 0.12 };
/** Eye glow per kind (zombie rig); bosses default to ember, the rest to the zombie green. */
export const EYES: Partial<Record<EnemyKind, number>> = {
  spitter: 0x97ff5a, kabel: 0x43d1cf, tuersteher: 0xff4fa3, dirigent: 0xff4fa3,
  // M16: violet glass light in the revue ghouls; the reflection's eyes cold blue.
  scherbe: 0xc88cff, loge: 0xc88cff, souffleur: 0xc88cff, conferencier: 0xe8b4ff, spiegelpaar: 0xff8aa8, spiegelbild: 0x8ad8ff, diva: 0xffb4e0,
  // M18: gold eyes in the tea spirit and the host, the regular's bleary amber.
  teeifrit: 0xffe08a, zugezogene: 0xffb04a, sultan: 0xffd060, zeitwart: 0xffb040,
};
/** M12c: on neon maps these get pink cables and two lit implant dots (2D `D.cyber`). */
export const CYBER: Partial<Record<EnemyKind, true>> = { walker: true, runner: true, brute: true };
