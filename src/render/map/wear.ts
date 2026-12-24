// Worn, wet streets and living water, in the shaders of the existing ground materials (no draw calls):
// puddles that take the sky and the lamps, cracks, tar patches, potholes down to the old cobbles, rain rings,
// and waves with foam along the banks. Everything is placed in world metres from two small tiling textures.
// Pixels that mirror write 1 - strength into alpha; `mirror.ts` turns that into reflections on Qualität.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGFormat, RepeatWrapping, RGBAFormat, type Texture, Vector3, Vector4 } from 'three';
import { isWater, type MapDef, WATER_Y } from '../../data/map';
import { Rng } from '../../sim/math';
import type { LitMaterial } from '../materials';
import type { Profile } from '../profile';
import type { Sky } from '../sky';
import { canvas, toTexture } from '../paint';

/** World metres of one tile of the field texture (puddles, wear, waves) and of the crack texture. */
export const FIELD_M = 37;
const CRACK_M = 13;
/** Height of the clouds mirrored in puddles, metres (low, so they visibly move against the ground). */
const CLOUD_M = 14;
/** Puddle share of flat paved ground at `wet` 1. */
const COVER = 0.17;

/** Values shared by every wear material of one world; `update` moves the time, the weather sets the rain. */
export interface WearUniforms {
  uWearTime: { value: number };
  /** Rain rings, 0 to 1. */
  uRain: { value: number };
  /** Puddle threshold in the field's 0 to 1 range (1 = dry). */
  uDry: { value: number };
  /** Colour of the sky in the puddles (`skyTint`). */
  uSkyTint: { value: Vector3 };
  uField: { value: Texture };
  uCracks: { value: Texture | null };
  uStones: { value: Texture | null };
  uBank: { value: Texture | null };
  /** Map bounds for the bank texture: min x, min z, 1 / width, 1 / depth. */
  uBounds: { value: Vector4 };
  /** View-space place of the hero's fill light: it lights the ground but leaves no mirror image (nothing hangs there). */
  uFill: { value: Vector3 };
}

/**
 * Tiling fractal noise, equalised: every value from 0 to 1 is equally common, so a threshold is a share of the
 * ground. `n` samples per edge, `base` cells in the coarsest octave.
 */
export function equalNoise(n: number, base: number, octaves: number, seed: number): Float32Array {
  const rng = new Rng(seed);
  const out = new Float32Array(n * n);
  let amp = 1;
  for (let o = 0, cells = base; o < octaves; o++, cells *= 2, amp *= 0.5) {
    const g = Float32Array.from({ length: cells * cells }, () => rng.next());
    const s = (t: number): number => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) {
      const v = (y / n) * cells, j = Math.floor(v), fy = s(v - j), j1 = (j + 1) % cells;
      for (let x = 0; x < n; x++) {
        const u = (x / n) * cells, i = Math.floor(u), fx = s(u - i), i1 = (i + 1) % cells;
        const a = g[j * cells + i]! * (1 - fx) + g[j * cells + i1]! * fx;
        const b = g[j1 * cells + i]! * (1 - fx) + g[j1 * cells + i1]! * fx;
        out[y * n + x]! += amp * (a * (1 - fy) + b * fy);
      }
    }
  }
  const order = Array.from(out.keys()).sort((a, b) => out[a]! - out[b]!);
  order.forEach((k, rank) => { out[k] = rank / (n * n - 1); });
  return out;
}

function fieldTexture(): Texture {
  const n = 256;
  // R puddles (blobs of 2 to 5 m), G wear (potholes), B waves and small breaks.
  const r = equalNoise(n, 9, 3, 11), g = equalNoise(n, 12, 3, 23), b = equalNoise(n, 16, 4, 37);
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) d.set([r[i]! * 255, g[i]! * 255, b[i]! * 255, 255], i * 4);
  const t = new DataTexture(d, n, n, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** R: cracks, G: tar patches, B: moss that follows the cracks. Tiles over `CRACK_M`. */
function crackTexture(size: number, anisotropy: number): Texture {
  const S = size, k = S / 1024, rng = new Rng(907);
  const [c, ctx] = canvas(S, S);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'lighter';
  // Draws on all neighbouring tiles that the shape touches, so it repeats without a seam.
  const tiled = (f: () => void): void => {
    for (const x of [-S, 0, S]) for (const y of [-S, 0, S]) { ctx.save(); ctx.translate(x, y); f(); ctx.restore(); }
  };
  for (let i = 0; i < 6; i++) {
    const x = rng.range(0, S), y = rng.range(0, S), w = rng.range(90, 230) * k, h = rng.range(60, 130) * k, a = rng.pick([0, Math.PI / 2]) + rng.range(-0.06, 0.06);
    tiled(() => { ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#00ff00'; ctx.fillRect(-w / 2, -h / 2, w, h); });
  }
  const walk = (x: number, y: number, a: number, steps: number, w: number): void => {
    const pts: Array<[number, number]> = [[x, y]];
    for (let s = 0; s < steps; s++) {
      a += rng.range(-0.55, 0.55);
      const l = rng.range(12, 30) * k;
      x += Math.cos(a) * l;
      y += Math.sin(a) * l;
      pts.push([x, y]);
      if (w > 1.4 && rng.next() < 0.22) walk(x, y, a + rng.pick([-1, 1]) * rng.range(0.6, 1.3), Math.floor(steps * 0.45), w * 0.6);
    }
    const line = (color: string, width: number, blur: number): void => tiled(() => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * k;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = blur * k;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    });
    line('#ff0000', w, 0);
    if (w > 1.4) line('#000060', w * 5, 10);
  };
  for (let i = 0; i < 9; i++) walk(rng.range(0, S), rng.range(0, S), rng.range(0, Math.PI * 2), 16 + rng.int(12), rng.range(2.4, 4));
  const t = toTexture(c, true, anisotropy);
  t.colorSpace = '';
  return t;
}

/** Distance to the bank in metres (0 on land, up to `max`) on a grid of `cell` metres: a two-pass chamfer. */
export function bankDistance(w: number, h: number, water: (i: number, j: number) => boolean, cell: number, max: number): Float32Array {
  const d = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = water(i, j) ? max : 0;
  const S2 = cell * Math.SQRT2;
  const at = (i: number, j: number): number => (i < 0 || j < 0 || i >= w || j >= h ? max : d[j * w + i]!);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) d[j * w + i] = Math.min(at(i, j), at(i - 1, j) + cell, at(i, j - 1) + cell, at(i - 1, j - 1) + S2, at(i + 1, j - 1) + S2);
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) d[j * w + i] = Math.min(at(i, j), at(i + 1, j) + cell, at(i, j + 1) + cell, at(i + 1, j + 1) + S2, at(i - 1, j + 1) + S2);
  return d;
}

/**
 * Samples `at` on a grid, but asks every point only near a border: a block of `n` × `n` whose corners and centre
 * agree is filled. Water narrower than about `n` cells could slip through, so `n` stays below the smallest stream.
 */
export function coarseGrid(w: number, h: number, n: number, at: (i: number, j: number) => boolean): Uint8Array {
  const out = new Uint8Array(w * h), seen = new Map<number, boolean>();
  const ask = (i: number, j: number): boolean => {
    const k = j * w + i;
    let v = seen.get(k);
    if (v === undefined) seen.set(k, (v = at(i, j)));
    return v;
  };
  for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) {
    const x1 = Math.min(w - 1, x + n), y1 = Math.min(h - 1, y + n), v = ask(x, y);
    const same = ask(x1, y) === v && ask(x, y1) === v && ask(x1, y1) === v && ask((x + x1) >> 1, (y + y1) >> 1) === v;
    for (let j = y; j < Math.min(h, y + n); j++) for (let i = x; i < Math.min(w, x + n); i++) out[j * w + i] = +(same ? v : ask(i, j));
  }
  return out;
}

/** Marks the cells of every water larger than `min` cells: only these have surf, a pond lies still (K18). */
export function openWater(w: number, h: number, wet: Uint8Array, min: number): Uint8Array {
  const out = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let k = 0; k < wet.length; k++) {
    if (!wet[k] || seen[k]) continue;
    const body = [k];
    seen[k] = 1;
    for (let q = 0; q < body.length; q++) {
      const c = body[q]!, i = c % w;
      for (const n of [i > 0 ? c - 1 : -1, i < w - 1 ? c + 1 : -1, c - w, c + w]) if (n >= 0 && n < wet.length && wet[n] && !seen[n]) { seen[n] = 1; body.push(n); }
    }
    if (body.length > min) for (const c of body) out[c] = 1;
  }
  return out;
}

/** The bank texture holds the distance to the bank from this far on land (water drawn past the map's own line) to this far out. */
const BANK_MIN = -2, BANK_MAX = 12;
function bankTexture(m: MapDef): Texture {
  const B = m.bounds, cell = 0.75;
  const w = Math.ceil((B.maxX - B.minX) / cell), h = Math.ceil((B.maxZ - B.minZ) / cell);
  const wet = coarseGrid(w, h, 4, (i, j) => isWater(m, B.minX + ((i + 0.5) / w) * (B.maxX - B.minX), B.minZ + ((j + 0.5) / h) * (B.maxZ - B.minZ)));
  const d = bankDistance(w, h, (i, j) => wet[j * w + i] === 1, cell, BANK_MAX);
  const land = bankDistance(w, h, (i, j) => wet[j * w + i] === 0, cell, -BANK_MIN);
  // Second channel: surf, for waters over 400 m², a cell past their edge so the filter does not cut the foam.
  const surf = openWater(w, h, wet, 400 / (cell * cell)), px = new Uint8Array(w * h * 2);
  for (let k = 0; k < w * h; k++) {
    px[k * 2] = (((d[k]! > 0 ? d[k]! : -land[k]!) - BANK_MIN) / (BANK_MAX - BANK_MIN)) * 255;
    px[k * 2 + 1] = surf[k] || surf[k - 1] || surf[k + 1] || surf[k - w] || surf[k + w] ? 255 : 0;
  }
  const t = new DataTexture(px, w, h, RGFormat);
  t.magFilter = t.minFilter = LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export function makeWearUniforms(profile: Profile, wet: number, stones: Texture | null): WearUniforms {
  const lean = profile.id === 'leistung';
  return {
    uWearTime: { value: 0 },
    uRain: { value: 0 },
    uDry: { value: 1 - COVER * wet },
    uSkyTint: { value: new Vector3(0.18, 0.195, 0.21) },
    uField: { value: fieldTexture() },
    uCracks: { value: lean ? null : crackTexture(profile.smallTextures ? 512 : 1024, profile.anisotropy) },
    uStones: { value: stones },
    uBank: { value: null },
    uBounds: { value: new Vector4() },
    uFill: { value: new Vector3(0, 0, 1e4) },
  };
}

/** What a puddle shows of a sky: its colour half way up, where the camera's mirrored view ends, always equally bright (the lights of the map make it light or dark). */
export function skyTint(sky: Pick<Sky, 'env'>, out: Vector3): Vector3 {
  const { top, horizon } = sky.env, c = top.map((t, i) => t * 0.55 + horizon[i]! * 0.45), l = c[0]! * 0.3 + c[1]! * 0.6 + c[2]! * 0.1;
  // Mostly grey: the map's lights colour it once more, and a violet pool in Mitte would read as poison.
  return out.set(...(c.map((v) => 0.195 * (0.7 + (0.3 * v) / Math.max(l, 1e-4))) as [number, number, number]));
}

/** The bank distances of the map, once its water is known. */
export function setBanks(u: WearUniforms, m: MapDef): void {
  const B = m.bounds;
  u.uBank.value = bankTexture(m);
  u.uBounds.value.set(B.minX, B.minZ, 1 / (B.maxX - B.minX), 1 / (B.maxZ - B.minZ));
}

const VERT_HEAD = 'varying vec3 vWearPos;\nvarying float vWearUp;\nvoid main() {';
const VERT_TAIL = '#include <worldpos_vertex>\nvWearPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWearUp = normalize(mat3(modelMatrix) * objectNormal).y;';

const HEAD = /* glsl */ `
varying vec3 vWearPos;
varying float vWearUp;
uniform float uWearTime;
uniform float uRain;
uniform float uDry;
uniform vec3 uSkyTint;
uniform sampler2D uField;
uniform sampler2D uCracks;
uniform sampler2D uStones;
uniform sampler2D uBank;
uniform vec4 uBounds;
#ifdef WEAR_RINGS
// Slope of the rings that rain drops leave: one drop per cell and beat, two layers.
vec2 rainRings(vec2 p) {
  vec2 g = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (1.7 + float(i) * 0.6) + float(i) * 7.3;
    vec2 id = floor(q);
    vec3 h = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5);
    float t = fract(uWearTime * (0.9 + h.z * 0.5) + h.z * 9.0);
    vec2 d = fract(q) - 0.25 - 0.5 * h.xy;
    float r = length(d);
    float w = (r - t * 0.42) * 26.0;
    g += d / max(r, 0.02) * sin(w) * exp(-w * w * 0.12) * (1.0 - t);
  }
  return g;
}
#endif
void main() {
  float wPud = 0.0;
  float wDamp = 0.0;
  vec2 wSlope = vec2(0.0);`;

/**
 * Single paving slabs of the splat ground. `paving.webp` shows 10 x 10 slabs on 5 m, its joints half a slab off the
 * origin; every slab gets its own shade, some sink on one side, crack or lose a corner, and in worn spots some are
 * gone: earth and grass with a shaded rim. Uses `tG`, `tD` and `sw` of the ground splat.
 */
const SLABS = /* glsl */ `
    {
      vec2 g2 = wp / 0.5 - 0.5, id = floor(g2), q = fract(g2);
      vec4 h4 = fract(sin(vec4(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)), dot(id, vec2(53.7, 97.3)))) * 43758.5);
      float is = smoothstep(0.45, 0.8, sw.z), px = clamp(fwidth(g2.x) * 1.5, 0.01, 0.3);
      // Worn spots are places, not single slabs: the coarse field decides how bad it gets.
      float worn = smoothstep(0.6, 0.92, texture2D(uField, (id + 0.5) * 0.5 / ${FIELD_M.toFixed(1)} + 0.37).g);
      vec2 dirn = normalize(h4.xy - 0.5 + 1e-3);
      float tilt = dot(q - 0.5, dirn);
      float edge = min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y));
      float shade = 0.92 + 0.16 * h4.z + tilt * (0.06 + 0.4 * step(0.72, h4.w) * (0.2 + worn));
      // A jagged crack across the slab, every third with a branch. Its own random numbers: h4.y picks the slab, so
      // with dirn all cracks ran the same way (K21).
      vec4 r4 = fract(h4.yzwx * vec4(57.31, 91.73, 37.17, 71.9)) * 6.2832;
      vec2 cd = vec2(cos(r4.x), sin(r4.x)), cq = q - 0.5;
      float al = dot(cq, vec2(-cd.y, cd.x)), jag = 0.045 * sin(al * 11.0 + r4.y) + 0.022 * sin(al * 27.0 + r4.z);
      float side = dot(cq, cd) + jag + (r4.w - 3.14) * 0.05, w0 = 0.006 + 0.009 * abs(sin(al * 5.0 + r4.z)), aa = px * 0.6;
      float cut = abs(side), arm = abs(al + 0.55 * side + jag - 0.05) + step(side, 0.0) + step(r4.y, 4.2);
      float crack = (1.0 - smoothstep(w0, w0 + aa, min(cut, arm))) * step(1.0 - 0.03 - 0.3 * worn, h4.y);
      // A broken corner, or the whole slab gone.
      vec2 c2 = vec2(h4.x > 0.5 ? q.x : 1.0 - q.x, h4.z > 0.5 ? q.y : 1.0 - q.y);
      float corner = smoothstep(-px, px, 0.36 + 0.2 * h4.y - c2.x - c2.y * (0.8 + 0.5 * h4.w)) * step(1.0 - 0.015 - 0.25 * worn, h4.w);
      float gone = max(step(1.0 - 0.003 - 0.5 * worn * worn, h4.x), corner) * smoothstep(0.0, px, edge + 0.02) * is;
      // The dirt photo is red clay; under Berlin's slabs lies grey-brown sand.
      vec3 sand = mix(tD.rgb, vec3(dot(tD.rgb, vec3(0.3, 0.6, 0.1))), 0.65) * vec3(1.12, 1.0, 0.8) * 1.15;
      vec3 earth = mix(sand, tG.rgb * 0.95, smoothstep(0.35, 0.6, tG.g + (h4.z - 0.5) * 0.5));
      // The rim towards the camera light is in shade: the bed lies lower than the slabs around it.
      earth *= 0.6 + 0.4 * smoothstep(0.0, 0.22, min(q.y, q.x * 1.4));
      diffuseColor.rgb *= mix(1.0, shade * (1.0 - 0.62 * crack), is);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.13, 0.05), (1.0 - smoothstep(0.03, 0.03 + px + 0.04 * h4.y, edge)) * worn * is * 0.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, earth, gone);
      hole = max(hole, gone * 0.6);
    }`;

/** `paved`: GLSL for the share of this pixel that can hold a puddle; `tar`: cracks, patches and potholes. */
function groundWear(paved: string, tar: boolean, slabs = false): string {
  return /* glsl */ `#include <map_fragment>
  if (vWearUp > 0.99) {
    vec2 wp = vWearPos.xz;
    vec3 f = texture2D(uField, wp / ${FIELD_M.toFixed(1)}).rgb;
    float grain = dot(diffuseColor.rgb, vec3(0.33));
    float paved = ${paved};
    float hole = 0.0;${slabs ? SLABS : ''}
    ${tar ? /* glsl */ `
    // Potholes: the asphalt broke away over the old cobbles; a dark lip, water in the deepest ones.
    float g = f.g + (grain - 0.2) * 0.08 + (f.b - 0.5) * 0.03;
    hole = smoothstep(0.958, 0.962, g);
    #ifdef WEAR_CRACKS
      vec3 ck = texture2D(uCracks, wp / ${CRACK_M.toFixed(1)}).rgb;
      float old = smoothstep(0.35, 0.75, f.g);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.67, 0.7), ck.g * step(0.45, f.b));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.075, 0.04), min(0.75, ck.b * 1.5) * old * smoothstep(0.3, 0.8, f.b));
      diffuseColor.rgb *= 1.0 - 0.8 * ck.r * old;
      diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uStones, wp / 3.2).rgb * vec3(0.8, 0.76, 0.7), hole);
    #else
      diffuseColor.rgb *= 1.0 - 0.25 * hole;
    #endif
    diffuseColor.rgb *= 1.0 - 0.62 * smoothstep(0.944, 0.957, g) * (1.0 - smoothstep(0.962, 0.974, g));` : ''}
    float lvl = f.r + (0.22 - grain) * 0.03 + hole * 0.02 * step(uDry, 0.999);
    wPud = smoothstep(uDry, uDry + 0.012, lvl) * smoothstep(0.35, 0.6, paved);
    wDamp = smoothstep(uDry - 0.09, uDry, lvl) * paved * step(uDry, 0.999);
    diffuseColor.rgb *= 1.0 - 0.42 * wDamp;
    #ifdef WEAR_RINGS
      if (wPud > 0.0) wSlope = rainRings(wp) * 0.16 * uRain;
    #endif
    // A thin mirror over the dark, wet ground: shallow at the rim, deeper inside, broken by slow wind patches.
    float deep = smoothstep(uDry, uDry + 0.07, lvl);
    float wind = texture2D(uField, wp / 9.0 + uWearTime * vec2(0.004, 0.002)).b;
    // The sky in it: clouds ${CLOUD_M} m up, found along the mirrored view, so they slide as the camera moves.
    vec3 look = normalize(vWearPos - cameraPosition);
    vec2 sky = wp + look.xz / max(-look.y, 0.2) * ${CLOUD_M.toFixed(1)} + wSlope * 6.0;
    float cloud = texture2D(uField, sky / 60.0 + uWearTime * vec2(0.0008, 0.0003), 3.0).r * 0.65 + texture2D(uField, sky / 29.0 + 0.4, 3.0).b * 0.35;
    float glare = 0.34 + 0.5 * smoothstep(0.25, 0.9, cloud) + 0.12 * wind;
    // A thin bright lip where the water bends up at the edge.
    float lip = smoothstep(uDry + 0.004, uDry + 0.01, lvl) * (1.0 - smoothstep(uDry + 0.012, uDry + 0.026, lvl));
    vec3 pool = diffuseColor.rgb * mix(0.75, 0.3, deep) + uSkyTint * (mix(0.4, glare, deep) + 0.36 * lip);
    diffuseColor.rgb = mix(diffuseColor.rgb, pool, wPud);
  }`;
}

const WATER_WEAR = /* glsl */ `#include <map_fragment>
  float wFoam = 0.0;
  {
    vec2 wp = vWearPos.xz;
    // Two wave fields drifting apart; their slope bends the normal, their height tints the water.
    vec2 a = wp / 15.0 + uWearTime * vec2(0.013, 0.008), b = wp.yx / 7.3 - uWearTime * vec2(0.011, 0.017);
    const vec2 e = vec2(0.012, 0.0);
    float ha = texture2D(uField, a).b, hb = texture2D(uField, b).b;
    wSlope = vec2(texture2D(uField, a + e.xy).b - ha, texture2D(uField, a + e.yx).b - ha) * 0.5
      + vec2(texture2D(uField, b + e.yx).b - hb, texture2D(uField, b + e.xy).b - hb) * 0.35;
    #ifdef WEAR_RINGS
      wSlope += rainRings(wp) * 0.12 * uRain;
    #endif
    float river = step(abs(vWearPos.y - (${WATER_Y.toFixed(3)})), 0.05);
    vec2 bu = (wp - uBounds.xy) * uBounds.zw;
    vec2 shore = texture2D(uBank, clamp(bu, 0.0, 1.0)).rg;
    float bank = mix(${BANK_MAX.toFixed(1)}, shore.r * ${(BANK_MAX - BANK_MIN).toFixed(1)} + ${BANK_MIN.toFixed(1)}, river);
    float h = ha * 0.6 + hb * 0.4;
    diffuseColor.rgb = mix(vec3(0.05, 0.13, 0.11), diffuseColor.rgb, smoothstep(0.0, 5.0, bank)) * (0.55 + 0.9 * h);
    // Foam: a broken lip on the bank and two thin lines that roll in.
    float lap = bank + (h - 0.5) * 1.3;
    float roll = fract(lap * 0.42 + uWearTime * 0.11);
    // Water past the map's own line (a pond's round edge) lies still: no foam sheet there.
    float lip = (1.0 - smoothstep(0.28, 0.42, lap)) * smoothstep(-0.75, -0.3, lap);
    wFoam = max(lip, smoothstep(0.9, 0.95, roll) * (1.0 - smoothstep(0.98, 1.0, roll)) * step(0.5, hb) * (1.0 - smoothstep(2.4, 4.2, bank)) * 0.7);
    // Crests far from the bank: short painted strokes.
    wFoam = max(wFoam, smoothstep(0.93, 0.95, ha * 0.55 + hb * 0.5) * 0.3) * step(0.02, bank);
    wFoam *= mix(1.0, shore.g, river);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.7, 0.72), wFoam);
    wPud = 1.0 - wFoam;
  }`;

/** Every light as before, but the fill light without its highlight. */
const NO_FILL_GLARE = /* glsl */ `#include <lights_physical_pars_fragment>
uniform vec3 uFill;
void RE_Direct_Wear(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
  vec3 before = reflectedLight.directSpecular;
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  if (dot(directLight.direction, normalize(uFill - geometryPosition)) > 0.99999) reflectedLight.directSpecular = before;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Wear`;
const ROUGH = '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor * (1.0 - 0.35 * wDamp), 0.07, wPud);';
const METAL = '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 0.85, wPud);';
const WATER_ROUGH = '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.9, roughnessFactor, wPud);';
const WATER_METAL = '#include <metalnessmap_fragment>\n  metalnessFactor *= wPud;';
const NORMAL = /* glsl */ `#include <normal_fragment_maps>
  if (wPud > 0.0) normal = normalize(mix(normal, (viewMatrix * vec4(normalize(vec3(-wSlope.x, 1.0, -wSlope.y)), 0.0)).xyz, wPud));`;

/** Patches `mat`; keeps an `onBeforeCompile` it already has (the ground splat). */
export function wear(mat: LitMaterial, kind: 'tar' | 'stone' | 'splat' | 'water', u: WearUniforms, profile: Profile): void {
  const before = mat.onBeforeCompile.bind(mat), key = mat.customProgramCacheKey.bind(mat);
  const old = kind === 'stone' || kind === 'water' ? '' : key();
  mat.onBeforeCompile = (shader, renderer) => {
    if (kind === 'splat') before(shader, renderer);
    Object.assign(shader.uniforms, u);
    const defs = `${profile.normalMaps ? '#define WEAR_RINGS\n' : ''}${u.uCracks.value ? '#define WEAR_CRACKS\n' : ''}`;
    shader.vertexShader = shader.vertexShader.replace('void main() {', VERT_HEAD).replace('#include <worldpos_vertex>', VERT_TAIL);
    let f = defs + shader.fragmentShader.replace('void main() {', HEAD);
    if (kind === 'water') f = f.replace('#include <map_fragment>', WATER_WEAR).replace('#include <roughnessmap_fragment>', WATER_ROUGH).replace('#include <metalnessmap_fragment>', WATER_METAL);
    else {
      const body = groundWear(kind === 'splat' ? 'clamp(sw.z + sw.y * 0.9, 0.0, 1.0)' : '1.0', kind === 'tar', kind === 'splat');
      // The splat already replaced its map chunk: append after its last line instead.
      f = kind === 'splat' ? f.replace('+ tL * sw.w;', `+ tL * sw.w;\n${body.replace('#include <map_fragment>', '')}`) : f.replace('#include <map_fragment>', body);
      f = f.replace('#include <roughnessmap_fragment>', ROUGH).replace('#include <metalnessmap_fragment>', METAL);
    }
    shader.fragmentShader = f
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <lights_physical_pars_fragment>', NO_FILL_GLARE)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n  gl_FragColor.a = 1.0 - wPud * ${kind === 'water' ? '0.8' : '0.95'};`);
  };
  mat.customProgramCacheKey = () => `${old}wear-${kind}-${u.uCracks.value ? 1 : 0}`;
}
