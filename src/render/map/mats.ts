// Map materials: the `MapMats` set (painted maps, local texture swaps) and `emissive`.

import type { Texture } from 'three';
import { type LotGroundMats, makeLotGroundMats } from '../lot-textures';
import { makeLandmarkFinishes } from '../landmark-finishes';
import type { MitteMats } from '../mitte-world';
import type { WeddingMats } from '../wedding-world';
import { type LitMaterial, Materials } from '../materials';
import type { GlbPlacement } from '../glb-props';
import { loadGroundTexture } from '../ground-textures';
import { swapPaintedMap } from '../surface-textures';
import { railRoughness } from '../tram-rails';
import { paintAsphalt, paintClock, paintConcrete, paintDirt, paintFern, paintLettering, paintLitter, type PaintOptions, paintRoofTiles, paintSlate, paintSRoundel, paintTextSign, paintWaterNormal } from '../paint';
import { makeMats, type Mats } from '../world';
import { sway } from '../wind';
import { groundMaterial } from './ground';

export interface MapMats extends Mats, LotGroundMats {
  /**
   * Charlottenburg stone (T9b sandstone and limestone, T9c tuff) and the Schloss plaster (T9d): own painted
   * maps on Charlottenburg, one draw call each in the chunks that use them; elsewhere the stucco itself.
   */
  stone: LitMaterial;
  tuff: LitMaterial;
  schlossWall: LitMaterial;
  railSteel: LitMaterial;
  ground: LitMaterial;
  /** Ground scatter atlas (puddles, leaves, trash, rubble). */
  litter: LitMaterial;
  asphalt: LitMaterial;
  path: LitMaterial;
  roof: LitMaterial;
  tar: LitMaterial;
  concrete: LitMaterial;
  mossy: LitMaterial;
  water: LitMaterial;
  trunk: LitMaterial;
  crown: LitMaterial;
  glass: LitMaterial;
  greenSign: LitMaterial;
  forumSign: LitMaterial;
  spatiSign: LitMaterial;
  frond: LitMaterial;
  // M11d landmarks.
  slate: LitMaterial;
  landmarkFinishes?: ReturnType<typeof makeLandmarkFinishes>;
  landmarkWear?: LitMaterial;
  /** LA2: GLB props placed by the landmark builders, drawn instanced after the chunks (`glb-props.ts`). */
  glbProps: GlbPlacement[];
  clock: LitMaterial;
  sRoundel: LitMaterial;
  stationName: LitMaterial;
  ratskeller: LitMaterial;
  /** M15 Alexanderplatz sign atlas (`alex-paint.ts`), only on that map. */
  alex?: LitMaterial;
  /** The Alexanderplatz world remaps its existing stucco batch to the stone atlas. */
  alexStoneAtlas?: boolean;
  /** M15 Alexanderplatz painted banners and Pioneer poster (2D art, alpha-tested), only on that map. */
  posters?: LitMaterial;
  /** Tunnel concrete uses an atlas within the original single concrete batch. */
  tunnelConcrete?: boolean;
  /** M15 Mitte materials (`mitte-world.ts`), only on that map. */
  mitte?: MitteMats;
  /** M18 Wedding sign atlas (`wedding-world.ts`), only on that map. */
  wedding?: WeddingMats;
}

export function emissive(materials: Materials, t: { map: Texture; emissiveMap: Texture }, color: number, intensity: number): LitMaterial {
  return materials.surface({ map: t.map, emissiveMap: t.emissiveMap, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });
}

export function makeMapMats(materials: Materials, district?: 'alex' | 'mitte' | 'tunnel' | 'charlottenburg' | 'xhain'): MapMats {
  const base = makeMats(materials, district === 'mitte' ? undefined : district);
  const o: PaintOptions = { flatten: materials.look.flatten, normalMaps: materials.profile.normalMaps, anisotropy: materials.profile.anisotropy };
  const dirt = paintDirt(o).map;
  const asphalt = paintAsphalt(o).map;
  const uDirt = { value: dirt };
  const m: MapMats = {
    ...base,
    ...makeLotGroundMats(materials, dirt, district !== 'tunnel'),
    stone: base.stucco,
    tuff: base.stucco,
    schlossWall: base.stucco,
    railSteel: materials.surface({ color: 0xbfc6c2, roughness: railRoughness(typeof location === 'undefined' ? '' : location.search, district), metalness: 0.6, vertexColors: true }),
    ground: groundMaterial(materials, o, uDirt),
    litter: materials.surface({ map: paintLitter(), alphaTest: 0.5, roughness: 0.55, vertexColors: true }),
    asphalt: materials.surface({ map: asphalt, roughness: 0.85, vertexColors: true }),
    path: materials.surface({ map: dirt, color: 0xc0b0a0, roughness: 0.95, vertexColors: true }),
    roof: materials.surface({ map: paintRoofTiles(o).map, roughness: 0.8, vertexColors: true }),
    tar: materials.surface({ map: asphalt, color: 0x5a5650, roughness: 0.9, vertexColors: true }),
    mossy: materials.surface({ map: paintConcrete(o, '#6f7a5c').map, roughness: 0.9, vertexColors: true }),
    // M11d: rippled, reflective water; the normal map scrolls in `update` (Qualität only: one extra texture read on water pixels).
    water: materials.surface({ color: 0x1a5560, emissive: 0x0a2228, roughness: 0.08, metalness: 0.55, normalMap: o.normalMaps ? (() => { const t = paintWaterNormal(); t.repeat.set(70, 70); return t; })() : null }),
    trunk: materials.surface({ color: 0x3a2c22, roughness: 0.95 }),
    crown: materials.surface({ color: 0xffffff, roughness: 0.85 }),
    glass: materials.surface({ color: 0x1a2a2c, emissive: 0x5a8a7a, emissiveIntensity: 0.25, roughness: 0.15, metalness: 0.3 }),
    greenSign: materials.surface({ color: 0x0e3a1c, emissive: 0x2fbf5a, emissiveIntensity: 1.6, roughness: 0.5 }),
    spatiSign: (() => {
      const t = paintTextSign('SPÄTI', '#1a1e22', '#f2d14b');
      return materials.surface({ map: t.map, emissiveMap: t.emissiveMap, emissive: 0xffd060, emissiveIntensity: 1.5, roughness: 0.6 });
    })(),
    forumSign: (() => {
      const t = paintTextSign('FORUM', '#2a1a14', '#f0b27a');
      return materials.surface({ map: t.map, emissiveMap: t.emissiveMap, emissive: 0xffa050, emissiveIntensity: 1.4, roughness: 0.6 });
    })(),
    frond: materials.surface({ map: paintFern(), alphaTest: 0.5, doubleSided: true, roughness: 0.8, vertexColors: true }),
    glbProps: [],
    slate: materials.surface({ map: paintSlate(o).map, roughness: 0.55, metalness: 0.15, vertexColors: true }),
    clock: emissive(materials, paintClock(), 0xffe0a0, 1.1),
    sRoundel: emissive(materials, paintSRoundel(), 0x40ff90, 1.3),
    stationName: emissive(materials, paintLettering('BERLIN-KÖPENICK', '#d8cdb0', '#0d6a3a', 0.7, 0.62), 0x40e080, 0.55),
    ratskeller: emissive(materials, paintLettering('RATSKELLER', '#1e2a22', '#d9b25a', 1, 0.3), 0xffc060, 1.1),
  };
  sway(m.frond, 1, 0.09, true);
  // P47: every tiling surface opts into the profile's cap (512 px on Leistung); see `loadPaintedTexture`.
  const tile = materials.profile.tileEdge;
  loadGroundTexture('dirt', o.anisotropy, tile, texture => {
    uDirt.value = m.path.map = texture;
    dirt.dispose();
  });
  // The litter atlas's decals are 1 to 3 m, so a 256 px cell still beats the ground's 102 px per metre.
  loadGroundTexture('litter', o.anisotropy, tile, texture => {
    m.litter.map?.dispose();
    m.litter.map = texture;
  });
  loadGroundTexture(district === 'mitte' ? 'mitteAsphalt' : 'asphalt', o.anisotropy, tile, texture => {
    m.asphalt.map = m.tar.map = texture;
    asphalt.dispose();
  });
  // T9e: Charlottenburg has its own worn roof tiles and slate (local FLUX.2 klein); elsewhere slate stays painted.
  const charl = district === 'charlottenburg';
  swapPaintedMap([m.roof], charl ? new URL('../../../assets/textures/charlottenburg/roof-tiles.webp', import.meta.url).href : new URL('../../../assets/textures/common/roof-tiles.webp', import.meta.url).href, o.anisotropy, true, tile);
  if (charl) swapPaintedMap([m.slate], new URL('../../../assets/textures/charlottenburg/slate.webp', import.meta.url).href, o.anisotropy, true, tile);
  if (charl) {
    const own = (url: string): LitMaterial => {
      const mat = materials.surface({ map: base.stucco.map!.clone(), roughness: 0.85, vertexColors: true });
      swapPaintedMap([mat], url, o.anisotropy, true, tile);
      return mat;
    };
    m.stone = own(new URL('../../../assets/textures/charlottenburg/stone.webp', import.meta.url).href);
    m.tuff = own(new URL('../../../assets/textures/charlottenburg/tuff.webp', import.meta.url).href);
    m.schlossWall = own(new URL('../../../assets/textures/charlottenburg/schloss.webp', import.meta.url).href);
    // T9j: on Charlottenburg `mossy` is only greenery (maze and garden hedges, lawn strips, firs): clipped box leaves.
    swapPaintedMap([m.mossy], new URL('../../../assets/textures/charlottenburg/hedge.webp', import.meta.url).href, o.anisotropy, true, tile);
  }
  return m;
}
