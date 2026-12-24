// Map ground: blended splat material, height lookup and the chunked ground mesh with water banks.

import { BufferAttribute, BufferGeometry, Group, Mesh, PlaneGeometry, type Texture } from 'three';
import { GROUND_STEP, meshSurface } from '../ground';
import { onCampFloor } from '../../data/camp-map';
import { areaAt, BED_Y, type GroundKind, heightAt, inPoly, inTunnel, isQuay, isWater, type MapDef, onBridge, onStair, streetDist, WATER_Y } from '../../data/map';
import { type LitMaterial, Materials } from '../materials';
import { loadGroundTexture } from '../ground-textures';
import { paintGrass, paintLeafLitter, type PaintOptions, paintPaving } from '../paint';
import type { RGB } from '../map-world';
import { GrassField } from './grass';
import type { MapMats } from './mats';
import { patches } from './patch-noise';

export const CHUNK = 32;
/** Ground chunks: the multiple of the ground grid step nearest below CHUNK, so chunk edges stay on the grid `meshSurface` samples. */
const GROUND_CHUNK = Math.floor(CHUNK / GROUND_STEP) * GROUND_STEP;

// ---------------------------------------------------------------- ground and water

/**
 * Ground variant C (M11b, Johannes 2026-11-16): grass, dirt, paving and leaf litter blended per
 * vertex (`splat` weights) with a height blend, so grass grows into the paving joints and areas fade
 * into each other. Cost: three extra texture reads on ground pixels, no extra draw calls.
 */
export function groundMaterial(materials: Materials, o: PaintOptions, uDirt: { value: Texture }): LitMaterial {
  const mat = materials.surface({ map: paintGrass(o).map, roughness: 0.95, vertexColors: true });
  const uPave = { value: paintPaving(o).map };
  const uLeaf = { value: paintLeafLitter(o).map };
  const tile = materials.profile.tileEdge;
  loadGroundTexture('grass', o.anisotropy, tile, texture => {
    mat.map?.dispose();
    mat.map = texture;
  });
  for (const [surface, uniform] of [['paving', uPave], ['leaves', uLeaf]] as const) {
    loadGroundTexture(surface, o.anisotropy, tile, texture => {
      uniform.value.dispose();
      uniform.value = texture;
    });
  }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDirt = uDirt;
    shader.uniforms.uPave = uPave;
    shader.uniforms.uLeaf = uLeaf;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec4 splat;\nvarying vec4 vSplat;\nvoid main() {\n  vSplat = splat;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D uDirt;\nuniform sampler2D uPave;\nuniform sampler2D uLeaf;\nvarying vec4 vSplat;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `vec4 tG = texture2D(map, vMapUv);
        vec4 tD = texture2D(uDirt, vMapUv * 0.83 + 0.31);
        vec4 tP = texture2D(uPave, vMapUv);
        vec4 tL = texture2D(uLeaf, vMapUv * 1.17 + 0.57);
        // Height blend: dark paving joints and bright grass stalks win where weights are close.
        vec4 hgt = vec4(tG.g, tD.r, 1.0 - tP.r * 1.6, tL.r * 1.4);
        vec4 sw = vSplat + (hgt - 0.3) * 0.55 * step(0.02, vSplat);
        float top = max(max(sw.x, sw.y), max(sw.z, sw.w));
        sw = max(sw - (top - 0.2), vec4(0.0));
        sw /= max(1e-4, sw.x + sw.y + sw.z + sw.w);
        diffuseColor *= tG * sw.x + tD * sw.y + tP * sw.z + tL * sw.w;`,
      );
  };
  mat.customProgramCacheKey = () => 'ground-splat';
  return mat;
}

/** Base ground weights (grass, dirt, paving, leaves) per area kind. */
const GROUND_SPLAT: Record<GroundKind, readonly [number, number, number, number]> = {
  cobbles: [0.1, 0.05, 0.85, 0],
  asphalt: [0.05, 0.1, 0.85, 0],
  grass: [0.85, 0.15, 0, 0],
  forest: [0.25, 0.15, 0, 0.6],
  jungle: [0.75, 0.1, 0, 0.15],
};

/** Vertex tint per kind (the textures carry the hue; this only shifts it). */
export const GROUND_TINT: Record<GroundKind, RGB> = {
  cobbles: [1, 0.97, 0.94],
  asphalt: [0.78, 0.78, 0.76],
  grass: [1, 1, 1],
  forest: [0.85, 0.9, 0.82],
  jungle: [0.9, 1.15, 0.8],
};

export function groundSplat(m: MapDef, x: number, z: number, shore: boolean): [number, number, number, number] {
  // No grass underground: trodden concrete with dirt washed over it.
  if (m.tunnel) { const dirt = Math.min(0.75, Math.max(0.12, 0.35 + patches(x + 77, z - 31) * 0.5)); return [0, dirt, 1 - dirt, 0]; }
  // Soft area borders: average the base weights over a 6 m cross.
  const w = [0, 0, 0, 0];
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) {
    const k = GROUND_SPLAT[areaAt(m, x + dx, z + dz)?.ground ?? m.defaultGround];
    for (let i = 0; i < 4; i++) w[i]! += k[i]! / 5;
  }
  // Overgrowth: grass takes over patches of paving.
  const grow = Math.min(1, Math.max(0, patches(x - 13, z + 29) + 0.2) * 1.2);
  const take = w[2]! * grow * 0.8;
  w[2]! -= take;
  w[0]! += take;
  // Bare earth patches, worn verges along streets, mud on natural banks.
  w[1]! += Math.max(0, patches(x + 77, z - 31) - 0.25) * 0.9;
  if (shore) w[1]! += 0.7;
  const sd = streetDist(m, x, z).d;
  if (sd < 1.5 && w[0]! > 0.4) w[1]! += 0.35;
  return [w[0]!, w[1]!, w[2]!, w[3]!];
}

const surfaces = new WeakMap<MapDef, (x: number, z: number) => number>();
/** Height of the drawn ground under (x, z): see `meshSurface`. */
export function surfaceAt(m: MapDef, x: number, z: number): number {
  let f = surfaces.get(m);
  if (!f) {
    f = meshSurface(m.bounds.minX, m.bounds.minZ, (px, pz) => heightAt(m, px, pz));
    surfaces.set(m, f);
  }
  return f(x, z);
}

/** Builds the ground and water meshes; returns where the grass grows (`grass.ts`). */
export function buildGround(m: MapDef, mats: MapMats, group: Group): GrassField {
  const step = GROUND_STEP;
  const B = m.bounds;
  const grass = new GrassField(B.minX, B.minZ, B.maxX, B.maxZ, step);
  // Under bridges the bed runs on, so decks span the water on their piers (M11d: no ground sheet beside the deck).
  // M15 bridge terraces (Warschauer Brücke) keep the ground below their deck; `xhain-world.ts` draws the deck.
  const underDeck = (x: number, z: number): boolean => m.terraces.some((t) => t.bridge && (inPoly(t.poly, x, z) || onStair(t, x, z) !== null));
  // Under bridge decks and ferry piers on land the ground sinks below the deck: relief within a few cm of the
  // deck top z-fought it (Lange Brücke and the Grünau pier, playtest 2026-11-18).
  const height = (x: number, z: number): number => (isWater(m, x, z) ? BED_Y : underDeck(x, z) ? 0 : onBridge(m, x, z) ? Math.min(heightAt(m, x, z), -0.15) : heightAt(m, x, z));
  for (let cz = B.minZ; cz < B.maxZ; cz += GROUND_CHUNK) {
    for (let cx = B.minX; cx < B.maxX; cx += GROUND_CHUNK) {
      const n = Math.ceil(Math.min(GROUND_CHUNK, B.maxX - cx) / step);
      const k = Math.ceil(Math.min(GROUND_CHUNK, B.maxZ - cz) / step);
      const pos: number[] = [];
      const col: number[] = [];
      const uv: number[] = [];
      const splat: number[] = [];
      const wet: boolean[] = [];
      for (let j = 0; j <= k; j++) {
        for (let i = 0; i <= n; i++) {
          const x = cx + i * step;
          const z = cz + j * step;
          const y = height(x, z);
          wet.push(y < BED_Y + 0.5);
          pos.push(x, y, z);
          uv.push(x / 5, z / 5);
          const a = areaAt(m, x, z);
          const t = GROUND_TINT[a?.ground ?? m.defaultGround];
          const noise = 0.82 + 0.3 * (0.5 + 0.5 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.cos(z * 0.19 + Math.sin(x * 0.13) * 1.6));
          const nearWater = y >= BED_Y + 0.5 && (isWater(m, x + 1.6, z) || isWater(m, x - 1.6, z) || isWater(m, x, z + 1.6) || isWater(m, x, z - 1.6));
          // Damp, dark banks.
          const shore = y < BED_Y + 0.5 ? 0.35 : y < -0.3 ? 0.55 : nearWater ? 0.6 : 1;
          // M19 tunnel: ground outside the tubes is rock in the dark (the walls hide most of it).
          const rock = (m.tunnel && !inTunnel(m, x, z, -1.5)) || (m.camp && !onCampFloor(m.camp, x, z) && !onCampFloor(m.camp, x + 1.5, z) && !onCampFloor(m.camp, x - 1.5, z) && !onCampFloor(m.camp, x, z + 1.5) && !onCampFloor(m.camp, x, z - 1.5)) ? 0.06 : 1;
          col.push(t[0] * noise * shore * rock, t[1] * noise * shore * rock, t[2] * noise * shore * rock);
          const sp = groundSplat(m, x, z, nearWater && !isQuay(m, x, z));
          splat.push(...sp);
          // Bare earth and leaves thin it out; the drowned bed has none.
          grass.set(x, z, y < -0.3 || rock < 1 ? 0 : sp[0] - 0.6 * sp[1] - 0.8 * sp[3]);
        }
      }
      const idx: number[] = [];
      const row = n + 1;
      for (let j = 0; j < k; j++) {
        for (let i = 0; i < n; i++) {
          const a = j * row + i;
          const b = a + 1;
          const c = a + row;
          const d = c + 1;
          if (wet[a] && wet[b] && wet[c] && wet[d]) continue;
          idx.push(a, c, b, b, c, d);
        }
      }
      if (idx.length === 0) continue;
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
      g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('splat', new BufferAttribute(new Float32Array(splat), 4));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new Mesh(g, mats.ground);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  const water = new Mesh(new PlaneGeometry(B.maxX - B.minX + 200, B.maxZ - B.minZ + 200), mats.water);
  water.rotation.x = -Math.PI / 2;
  water.position.set((B.minX + B.maxX) / 2, WATER_Y, (B.minZ + B.maxZ) / 2);
  water.receiveShadow = true;
  group.add(water);
  return grass;
}
