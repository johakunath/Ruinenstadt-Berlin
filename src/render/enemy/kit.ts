// The shared gear kit of the code-built enemy gear (materials, `assemble`), cables, implants and the Brocken vest.

import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { KIT_CELLS, kitAtlas, paintPart } from '../kit-atlas';
import type { LitMaterial, Materials } from '../materials';
import { loadPaintedTexture } from '../surface-textures';

export interface GearKit {
  steel: LitMaterial; brass: LitMaterial; rust: LitMaterial; dark: LitMaterial; red: LitMaterial; bone: LitMaterial; acid: LitMaterial; lamp: LitMaterial;
  olive: LitMaterial; punk: LitMaterial; flame: LitMaterial;
  neon: LitMaterial; cyan: LitMaterial; violet: LitMaterial; speaker: LitMaterial; cone: LitMaterial; hazard: LitMaterial; paper: LitMaterial; jacket: LitMaterial; lining: LitMaterial;
  vest: LitMaterial; reflect: LitMaterial; plate: LitMaterial; belly: LitMaterial; flesh: LitMaterial; riot: LitMaterial; visor: LitMaterial; spark: LitMaterial;
  // WP5 step 3 (boss looks): coats per district, the Brandmeister's bands, the Rattenmutter's fur, the Turmwächter's tower.
  garde: LitMaterial; officer: LitMaterial; navy: LitMaterial; zwcoat: LitMaterial; turnout: LitMaterial; band: LitMaterial; helmet: LitMaterial;
  hair: LitMaterial; white: LitMaterial; fur: LitMaterial; furDark: LitMaterial; grime: LitMaterial; rags: LitMaterial; pink: LitMaterial; eye: LitMaterial;
  tower: LitMaterial; shaft: LitMaterial; beacon: LitMaterial; fire: LitMaterial; window: LitMaterial; helmFire: LitMaterial; helmFlame: LitMaterial; garden: LitMaterial;
  /** Shared vertex-coloured materials of the boss gear (`assemble` with `paint`). */
  paint: LitMaterial; metal: LitMaterial;
  // M16 Charlottenburg (board `docs/style/charlottenburg.png`: silver-lilac cut glass, violet, crimson, pearls).
  glass: LitMaterial; smoke: LitMaterial; frost: LitMaterial; mirror: LitMaterial; velvet: LitMaterial; plum: LitMaterial; tux: LitMaterial;
  shirt: LitMaterial; feather: LitMaterial; pearl: LitMaterial; silver: LitMaterial; heart: LitMaterial; chandelier: LitMaterial; stagecloth: LitMaterial;
  // M18 Wedding (board `docs/style/wedding.png`: gold, emerald, ruby, tea, baklava).
  beer: LitMaterial; stain: LitMaterial; cardigan: LitMaterial; filo: LitMaterial; honey: LitMaterial; pistachio: LitMaterial; meat: LitMaterial;
  tea: LitMaterial; steam: LitMaterial; emerald: LitMaterial; plume: LitMaterial; urn: LitMaterial; net: LitMaterial;
}
let kit: GearKit | null = null;
export function gearKit(m: Materials): GearKit {
  kit ??= {
    steel: m.surface({ color: 0x8a9096, roughness: 0.4, metalness: 0.75 }),
    brass: m.surface({ color: 0xc9a23a, roughness: 0.35, metalness: 0.85 }),
    rust: m.surface({ color: 0x6e4a34, roughness: 0.7, metalness: 0.5 }),
    dark: m.surface({ color: 0x1c1d22, roughness: 0.6, metalness: 0.2 }),
    red: m.surface({ color: 0xa8281e, roughness: 0.9, doubleSided: true }),
    bone: m.surface({ color: 0xd9d2b4, roughness: 0.8 }),
    acid: m.surface({ color: 0x5a7a2a, emissive: 0x97c459, emissiveIntensity: 1.6, roughness: 0.4 }),
    lamp: m.surface({ color: 0x3a2a12, emissive: 0xffb04a, emissiveIntensity: 3, roughness: 0.4 }),
    olive: m.surface({ color: 0x55604a, roughness: 0.9, doubleSided: true }),
    punk: m.surface({ color: 0x7a2ab8, emissive: 0x9a3ae0, emissiveIntensity: 0.6, roughness: 0.6 }),
    // Torch flame: emissive only, no light (the light count stays constant).
    flame: m.surface({ color: 0x5a1a04, emissive: 0xff6a1a, emissiveIntensity: 4, roughness: 0.5 }),
    // M12c Mitte (board palette: magenta #ff4fa3, cyan #43d1cf): lit cables and implants, emissive only (no lights).
    neon: m.surface({ color: 0x5a1034, emissive: 0xff4fa3, emissiveIntensity: 1.8, roughness: 0.5 }),
    cyan: m.surface({ color: 0x0a3a3a, emissive: 0x43d1cf, emissiveIntensity: 2.4, roughness: 0.4 }),
    violet: m.surface({ color: 0x4a3a62, roughness: 0.9, doubleSided: true }),
    speaker: m.surface({ color: 0x1a181e, roughness: 0.55, metalness: 0.2 }),
    cone: m.surface({ color: 0x2e2c34, roughness: 0.4, metalness: 0.5 }),
    hazard: m.surface({ color: 0xc8a020, roughness: 0.7 }),
    paper: m.surface({ color: 0xe4dccb, roughness: 0.9, doubleSided: true }),
    jacket: m.surface({ color: 0x2c3328, roughness: 0.75, doubleSided: true }),
    lining: m.surface({ color: 0xe1792a, roughness: 0.8, doubleSided: true }),
    // WP5: the Brocken's high-vis vest with its reflective bands (bust E02), the Speier's belly in its skin tone,
    // the Heuler's swollen throat, riot gear, the Zünder's fuse spark (emissive only, no light).
    vest: m.surface({ color: 0xd8641c, roughness: 0.85, doubleSided: true }),
    reflect: m.surface({ color: 0xc8ccbc, emissive: 0x3a3c34, emissiveIntensity: 0.6, roughness: 0.4, doubleSided: true }),
    belly: m.surface({ color: 0x9cb478, roughness: 0.8 }),
    flesh: m.surface({ color: 0xa86a62, roughness: 0.7 }),
    riot: m.surface({ color: 0x3a4248, roughness: 0.55, metalness: 0.4 }),
    plate: m.surface({ color: 0x8c8472, roughness: 0.6, metalness: 0.25 }),
    visor: m.surface({ color: 0x6a7a80, roughness: 0.15, metalness: 0.6, doubleSided: true }),
    spark: m.surface({ color: 0x5a2a04, emissive: 0xffc04a, emissiveIntensity: 4, roughness: 0.5 }),
    // Köpenick 1906: Prussian blue greatcoats (the captain's darker), red collars and capes; tunnel: the conductor's navy.
    garde: m.surface({ color: 0x34477a, roughness: 0.85, doubleSided: true }),
    officer: m.surface({ color: 0x28355e, roughness: 0.8, doubleSided: true }),
    navy: m.surface({ color: 0x232c44, roughness: 0.85, doubleSided: true }),
    // M17 Der Zeitwart: the grey-blue GDR work coat of the Zeitnormal's duty officers (board 2).
    zwcoat: m.surface({ color: 0x4e5e72, roughness: 0.85, doubleSided: true }),
    // Xhain 1981: a sooty turnout coat with yellow reflective bands, a leather fire helmet.
    turnout: m.surface({ color: 0x3c3229, roughness: 0.9, doubleSided: true }),
    band: m.surface({ color: 0xe0b428, emissive: 0x4a3a08, emissiveIntensity: 0.7, roughness: 0.45, doubleSided: true }),
    helmet: m.surface({ color: 0x6a4224, roughness: 0.55, metalness: 0.15, doubleSided: true }),
    hair: m.surface({ color: 0x4a4038, roughness: 0.9 }),
    white: m.surface({ color: 0xdcd8cc, roughness: 0.9 }),
    fur: m.surface({ color: 0x6e604e, roughness: 1, doubleSided: true }),
    // H3: the Rattenmutter's matted, dirty fur (darker tufts, grime on the snout, a scar).
    furDark: m.surface({ color: 0x3e342a, roughness: 1, doubleSided: true }),
    grime: m.surface({ color: 0x2a221c, roughness: 1 }),
    rags: m.surface({ color: 0x6a2e26, roughness: 0.95, doubleSided: true }),
    pink: m.surface({ color: 0xc08478, roughness: 0.7 }),
    eye: m.surface({ color: 0x401010, emissive: 0xff4030, emissiveIntensity: 2.6, roughness: 0.4 }),
    // The Turmwächter: the Fernsehturm's steel sphere and its ribbed concrete shaft; the red beacon on the antenna.
    tower: m.surface({ color: 0x8c8474, roughness: 0.4, metalness: 0.6 }),
    shaft: m.surface({ color: 0x74685a, roughness: 0.85, doubleSided: true }),
    beacon: m.surface({ color: 0x401008, emissive: 0xff3a1a, emissiveIntensity: 3, roughness: 0.4 }),
    // H3: the sphere's window ring, its own material so it can flare while he fires (one Turmwächter at a time).
    window: m.surface({ color: 0x0a3a3a, emissive: 0x43d1cf, emissiveIntensity: 2.4, roughness: 0.4 }),
    // The Brandmeister's helmet fire: orange outer flames (less intense than the torch so they stay orange), yellow cores.
    fire: m.surface({ color: 0x6a1a04, emissive: 0xff5a14, emissiveIntensity: 3.4, roughness: 0.5 }),
    // H3: the Brandmeister's helmet fire has its own pair, so pulsing it leaves the Zünder's fuse flame alone (review fix).
    // H3: the Wurzel-Mutter's garden dress on the female base.
    garden: m.surface({ color: 0x4e5a30, roughness: 0.95, doubleSided: true }),
    helmFire: m.surface({ color: 0x6a1a04, emissive: 0xff5a14, emissiveIntensity: 3.4, roughness: 0.5 }),
    helmFlame: m.surface({ color: 0x5a1a04, emissive: 0xff6a1a, emissiveIntensity: 4, roughness: 0.5 }),
    paint: m.surface({ color: 0xffffff, roughness: 0.85, vertexColors: true, doubleSided: true }),
    metal: m.surface({ color: 0xffffff, roughness: 0.4, metalness: 0.8, vertexColors: true }),
    // M16: cut glass keeps a faint lilac inner glow (emissive only, no light), so it stays its own material in
    // `paint` mode and reads as glass at night; smoked glass for the Logenbrecher, cold frost for the reflection.
    glass: m.surface({ color: 0xd8d0f0, emissive: 0x8a7ac8, emissiveIntensity: 0.55, roughness: 0.12, metalness: 0.55, doubleSided: true }),
    smoke: m.surface({ color: 0x8a84a4, emissive: 0x4a3a7a, emissiveIntensity: 0.7, roughness: 0.12, metalness: 0.6, doubleSided: true }),
    frost: m.surface({ color: 0xb8d0ee, emissive: 0x5a8ac8, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.55, doubleSided: true }),
    mirror: m.surface({ color: 0xd8e0ea, roughness: 0.08, metalness: 0.95 }),
    velvet: m.surface({ color: 0x8a1a34, roughness: 0.9, doubleSided: true }),
    plum: m.surface({ color: 0x4e2258, roughness: 0.9, doubleSided: true }),
    tux: m.surface({ color: 0x18161c, roughness: 0.6, doubleSided: true }),
    shirt: m.surface({ color: 0xece8e0, roughness: 0.8, doubleSided: true }),
    feather: m.surface({ color: 0xb478d8, roughness: 0.9, doubleSided: true }),
    pearl: m.surface({ color: 0xf2eee6, roughness: 0.3, metalness: 0.2 }),
    silver: m.surface({ color: 0xc8ccd6, roughness: 0.3, metalness: 0.85 }),
    heart: m.surface({ color: 0x5a1020, emissive: 0xff5a6a, emissiveIntensity: 2.6, roughness: 0.3 }),
    chandelier: m.surface({ color: 0x3a2a12, emissive: 0xffc878, emissiveIntensity: 2.2, roughness: 0.4 }),
    stagecloth: m.surface({ color: 0x5a4a3a, roughness: 0.95, doubleSided: true }),
    // M18 Wedding. The tea glows a little (emissive only, no light): the Tee-Ifrit's glasses, the Sultan's urn belly.
    beer: m.surface({ color: 0xd89428, roughness: 0.25, metalness: 0.1 }),
    stain: m.surface({ color: 0x8a6a3a, roughness: 0.95, doubleSided: true }),
    cardigan: m.surface({ color: 0x6a4a30, roughness: 0.95, doubleSided: true }),
    filo: m.surface({ color: 0xe0a64a, roughness: 0.75 }),
    honey: m.surface({ color: 0xc8780e, roughness: 0.2, metalness: 0.25 }),
    pistachio: m.surface({ color: 0x7aa83a, roughness: 0.8 }),
    meat: m.surface({ color: 0x8a4a24, roughness: 0.8 }),
    tea: m.surface({ color: 0x8a2a10, emissive: 0xff7a2a, emissiveIntensity: 0.9, roughness: 0.2 }),
    steam: m.surface({ color: 0xf0e4d4, emissive: 0x6a5040, emissiveIntensity: 0.5, roughness: 0.9, doubleSided: true }),
    emerald: m.surface({ color: 0x1f6a4a, roughness: 0.85, doubleSided: true }),
    plume: m.surface({ color: 0xf0ece0, roughness: 0.9, doubleSided: true }),
    urn: m.surface({ color: 0x6a1a10, emissive: 0xff8a3a, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.3 }),
    net: m.surface({ color: 0x2f6a3a, roughness: 0.95, doubleSided: true }),
  };
  // The intensity each material was made with (animated glows change theirs; `assemble` sorts by this one).
  for (const mat of Object.values(kit)) mat.userData.baseEmissive ??= mat.emissiveIntensity;
  // KA: the shared kit atlas on the two baked materials (flat cells until painted ones arrive: no visible change).
  if (typeof document !== 'undefined' && !kit.paint.map) {
    kit.paint.map = kit.metal.map = kitAtlas(m.profile.smallTextures);
    kit.paint.needsUpdate = kit.metal.needsUpdate = true;
  }
  // T8 (local FLUX.2 klein): matted, dirty fur for the Rattenmutter and the other fur parts. Neutral grey, so the
  // kit colours keep the hue; repeated 3 × 3 on the primitives' own UVs so the strands stay small.
  if (typeof document !== 'undefined') {
    const furMats = [kit.fur, kit.furDark];
    loadPaintedTexture(new URL('../../../assets/textures/enemies/fur.webp', import.meta.url).href, 4, (t) => {
      t.repeat.set(3, 3);
      for (const mat of furMats) { mat.map = t; mat.needsUpdate = true; }
    });
    // T8: worn wool for the uniform and turnout coats (the kit colour gives Prussian blue, navy, grey-blue, soot).
    const coatMats = [kit.garde, kit.officer, kit.navy, kit.zwcoat, kit.turnout];
    loadPaintedTexture(new URL('../../../assets/textures/enemies/wool.webp', import.meta.url).href, 4, (t) => {
      t.repeat.set(2, 2);
      for (const mat of coatMats) { mat.map = t; mat.needsUpdate = true; }
    });
  }
  return kit;
}

/** `pulse`: the speaker rings of this body, its own material so one Boxenkopf can swell alone. */
export type Part = [BufferGeometry, keyof GearKit | 'pulse'];
export const tf = (g: BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): BufferGeometry => {
  if (rx || ry || rz) g.rotateX(rx).rotateY(ry).rotateZ(rz);
  return g.translate(x, y, z);
};

/** Merges parts per material into a few meshes. */
/** Kit materials with a painted map (T8 fur and coat wool): never baked into the shared vertex-coloured mesh, or the map is lost. */
const TEXTURED: ReadonlySet<keyof GearKit | 'pulse'> = new Set<keyof GearKit>(['fur', 'furDark', 'garde', 'officer', 'navy', 'zwcoat', 'turnout']);

export function assemble(k: GearKit, parts: Part[], castShadow: boolean, pulse?: LitMaterial, paint = false): Group {
  const by = new Map<keyof GearKit | 'pulse', BufferGeometry[]>();
  // WP5 step 3 (`paint`): the boss coats would cost one draw per material per bone. Unlit materials share one
  // vertex-coloured mesh per bone; metal keeps its shine only where it is a large part of the bone's gear.
  const family = (m: keyof GearKit | 'pulse'): keyof GearKit | 'pulse' => {
    if (!paint || m === 'pulse' || TEXTURED.has(m)) return m;
    const mat = k[m];
    // By the intensity the material was made with: some glows are animated (the tower's window ring dims on
    // death), and a body built meanwhile must still keep them as glows (review fix).
    const base = (mat.userData.baseEmissive as number | undefined) ?? (mat.userData.baseEmissive = mat.emissiveIntensity);
    const glow = base * Math.max(mat.emissive.r, mat.emissive.g, mat.emissive.b);
    if (glow > 0.3) return m;
    return mat.metalness >= 0.6 ? 'metal' : 'paint';
  };
  const tris = new Map<string, number>();
  if (paint) for (const [g, m] of parts) { const f = family(m); tris.set(f, (tris.get(f) ?? 0) + (g.index?.count ?? g.attributes.position!.count)); }
  const total = [...tris.values()].reduce((a, b) => a + b, 0);
  for (const [g, m] of parts) {
    let f = family(m);
    if (f === 'metal' && (tris.get('metal') ?? 0) < total * 0.3) f = 'paint';
    const flat = g.index ? g.toNonIndexed() : g;
    // KA: baked parts read their kit material's cell of the shared atlas (cell 0, plain, for the rest).
    if (f === 'paint' || f === 'metal') paintPart(flat, k[m as keyof GearKit].color.getHex(), KIT_CELLS[m]);
    const list = by.get(f) ?? [];
    list.push(flat);
    by.set(f, list);
  }
  const group = new Group();
  for (const [m, list] of by) {
    const mesh = new Mesh(mergeGeometries(list), m === 'pulse' ? pulse ?? k.neon : k[m]);
    // Lit cables and rings cast no shadow (thin, emissive).
    mesh.castShadow = castShadow && m !== 'neon' && m !== 'pulse' && m !== 'cyan' && m !== 'fire' && m !== 'flame';
    group.add(mesh);
  }
  return group;
}

/** A cable through these points (model meters around the mount bone), as a thin tube. */
export const cable = (pts: Array<[number, number, number]>, r = 0.014): BufferGeometry =>
  new TubeGeometry(new CatmullRomCurve3(pts.map(([x, y, z]) => new Vector3(x, y, z))), 10, r, 4, false);

/** 2D `D.cyber` (and the Kabelghul): `n` lit cables from the skull base out and down to the shoulder blades (mounted on the neck). Pink; cyan on the Kabelghul (bust E13). */
export function cables(n: number, spread: number, r = 0.014, lit: 'neon' | 'cyan' = 'neon'): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) - 0.5 : 0;
    out.push([cable([[t * 0.08, 0.07, -0.05], [t * spread * 0.8, 0.02, -0.17], [t * spread * 1.3, -0.13, -0.21], [t * spread * 1.7, -0.32, -0.15]], r), lit]);
  }
  return out;
}
/** A dark plug sleeve with a lit ring where a cable meets the body, aligned with the curve at `t` (0 or 1). */
function plug(curve: CatmullRomCurve3, t: number, lit: 'neon' | 'cyan'): Part[] {
  const at = curve.getPoint(t), dir = curve.getTangent(t);
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir);
  const place = (g: BufferGeometry, k: number): BufferGeometry => g.applyQuaternion(q).translate(at.x + dir.x * k, at.y + dir.y * k, at.z + dir.z * k);
  const into = t === 0 ? 1 : -1;
  return [
    [place(new CylinderGeometry(0.022, 0.026, 0.05, 10), into * 0.018), 'dark'],
    [place(new TorusGeometry(0.022, 0.006, 4, 12).rotateX(Math.PI / 2), into * 0.045), lit],
  ];
}
/**
 * WP5 Kabelghul (bust E13): five smooth cables that loop up off the skull and plug into the shoulder blades,
 * each with a sleeve at both ends; the loops differ in height so they read as a tangle, not a comb.
 */
export function kabelLoops(lit: 'neon' | 'cyan'): Part[] {
  const out: Part[] = [];
  const loops: Array<[number, number, number]> = [[-0.1, 0.11, 0.9], [-0.05, 0.17, 1.05], [0.005, 0.14, 1], [0.055, 0.18, 1.1], [0.1, 0.1, 0.85]];
  for (const [x, h, w] of loops) {
    const c = new CatmullRomCurve3([[x * 0.5, 0.1, -0.06], [x * 1.2, 0.1 + h * 0.7, -0.12], [x * 1.8, 0.1 + h, -0.2 * w], [x * 2.1, 0.04 + h * 0.4, -0.27 * w], [x * 1.9, -0.08, -0.23], [x * 1.6, -0.17, -0.13]].map(([a, b, d]) => new Vector3(a, b, d)));
    out.push([new TubeGeometry(c, 28, 0.014, 7, false), lit], ...plug(c, 0, lit), ...plug(c, 1, lit));
  }
  return out;
}
/** Two lit implant dots on the temple and the cheek (mounted on the head). */
export const implants = (lit: 'neon' | 'cyan' = 'neon'): Part[] => [[tf(new SphereGeometry(0.022, 6, 4), 0.08, 0.06, 0.07), lit], [tf(new SphereGeometry(0.017, 6, 4), 0.09, 0.0, 0.07), lit]];

/** Brocken vest profile (radius, height) from the waist to the shoulders, around spine_03. */
export const VEST: Array<[number, number]> = [[0.2, -0.34], [0.226, -0.24], [0.255, -0.12], [0.268, -0.02], [0.262, 0.06], [0.22, 0.13]];
/** A lathed shell along `profile`, open by `gap` at the front, `grow` pushes it out (bands over the vest). */
export function vestShell(profile: Array<[number, number]>, gap: number, grow = 1): BufferGeometry {
  const pts = profile.map(([r, y]) => new Vector2(r * grow, y));
  return new LatheGeometry(pts, 24, gap / 2, Math.PI * 2 - gap).scale(1.2, 1, 0.98).translate(0, 0, 0.02);
}
