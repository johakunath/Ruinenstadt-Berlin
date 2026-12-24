// Danger on the ground: filling circles, hour sectors, rays, rush lines, the sweeping clock hand, burning and acid
// ground, the arc of a normal blow, roar rings, searchlight spots and the rings under bodies. One instanced quad per mark, all in ONE draw call, drawn in the shader in metres, so a line is as wide on a
// small circle as on a big one. The shape shown is exactly the area that hits (`src/sim/threats.ts`).
// Blending adds light and darkens the ground below, so a mark reads on bright paving as well as at night.
import { AddEquation, type Box3, Color, CustomBlending, DynamicDrawUsage, GreaterDepth, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, ZeroFactor } from 'three';
import type { ZoneKind } from '../sim/threats';
import { FX_LAYER } from './layers';

export const MAX_MARKS = 220;
/** Giant bosses whose bodies marks shine through at once (K17). */
export const GIANTS = 3;
/** Room round a shape for its glow, metres. */
const PAD = 0.35;
export const SHAPE = { circle: 0, sector: 1, rush: 2, ray: 3, pool: 4, arc: 5, wave: 6, spot: 7, ring: 8 } as const;
/** What fills a mark: a blow (teeth pointing in), fire, acid or roots, glass or light. */
export const STYLE = { blow: 0, fire: 1, acid: 2, glass: 3 } as const;
/** Rings under a body: open to be punished, a blow building up, protected, held, rooted, elite; and the Standarte's circle. */
export const RING = { open: 0, build: 1, guard: 2, held: 3, root: 4, elite: 5, banner: 6 } as const;
const STYLE_OF: Record<ZoneKind, number> = {
  slam: STYLE.blow, tail: STYLE.blow, shove: STYLE.blow, land: STYLE.blow, slab: STYLE.blow, hour: STYLE.blow, faust: STYLE.blow, carpet: STYLE.blow,
  flame: STYLE.fire, bomb: STYLE.fire, tea: STYLE.fire, acid: STYLE.acid, root: STYLE.acid, shard: STYLE.glass, prism: STYLE.glass, applause: STYLE.glass,
};
export const styleOf = (kind: ZoneKind): number => STYLE_OF[kind];

const VERT = /* glsl */ `
  attribute vec4 aMark;
  attribute vec4 aSize;
  attribute vec3 aColor;
  varying vec4 vMark;
  varying vec4 vSize;
  varying vec3 vColor;
  varying vec2 vP;
  #ifdef THROUGH
  varying vec3 vWorld;
  #endif
  void main() {
    vMark = aMark;
    vSize = aSize;
    vColor = aColor;
    vP = position.xz * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)) + vec2(0.0, aSize.w);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    #ifdef THROUGH
    vWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
    #endif
  }`;

const FRAG = /* glsl */ `
  uniform float time;
  // Shape, style, progress 0 to 1, seed.
  varying vec4 vMark;
  // Half width or radius, length or inner radius, live 0 to 1, offset of the quad's middle.
  varying vec4 vSize;
  varying vec3 vColor;
  varying vec2 vP;
  #ifdef THROUGH
  // Only what a giant's box hides from the camera: the line of sight has to cross it.
  varying vec3 vWorld;
  uniform vec3 lo[${GIANTS}], hi[${GIANTS}];
  bool behindGiant() {
    vec3 d = vWorld - cameraPosition;
    for (int i = 0; i < ${GIANTS}; i++) {
      vec3 a = (lo[i] - cameraPosition) / d, b = (hi[i] - cameraPosition) / d, n = min(a, b), f = max(a, b);
      if (hi[i].x > lo[i].x && max(max(n.x, n.y), n.z) < min(min(min(f.x, f.y), f.z), 1.0)) return true;
    }
    return false;
  }
  #endif
  float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    #ifdef THROUGH
    if (!behindGiant()) discard;
    #endif
    float shape = vMark.x, style = vMark.y, k = vMark.z, live = vSize.z;
    vec2 p = vP, q = vP + vMark.w * 3.7;
    float r = length(p), px = max(fwidth(p.x), fwidth(p.y)) * 1.2;
    // Metres to the border (negative inside), metres behind the filling front (negative: not filled yet), and a run
    // along the border for dashes and teeth.
    float edge, front, run;
    if (shape < 0.5 || shape > 3.5) { edge = r - vSize.x; front = vSize.x * k - r; run = atan(p.x, p.y) * vSize.x; }
    else if (shape < 1.5) {
      float side = r * abs(atan(p.x, p.y)) - r * ${(Math.PI / 24).toFixed(5)};
      edge = max(max(r - vSize.x, vSize.y - r), side);
      front = vSize.y + (vSize.x - vSize.y) * k - r;
      run = r;
    } else if (shape < 2.5) { edge = max(abs(p.x) - vSize.x, max(-p.y, p.y - vSize.y)); front = vSize.y * k - p.y; run = p.y; }
    else { edge = max(abs(p.x) - vSize.x, abs(p.y) - vSize.y); front = vSize.x * mix(0.25 + 0.5 * k, 1.0, live) - abs(p.x); run = p.y; }
    float inside = 1.0 - smoothstep(-px, px, edge);
    float light, dark, white = 0.0;
    if (shape > 7.5) {
      // A ring under a body: vSize is its radius and how far it is turned, k its strength.
      float R = vSize.x, a = atan(p.x, p.y) + vSize.y, w = clamp(R * 0.05, 0.03, 0.07), d = abs(r - R);
      float line = 1.0 - smoothstep(w, w + px, d), glow = exp(-d * 9.0) * 0.4;
      if (style < 0.5) {
        // Open to be punished: three arrows that point at the body between broken arcs.
        float c = clamp(R * 0.32, 0.34, 1.1), t = (fract(a * 0.4774648) - 0.5) / 0.4774648 * r, gap = smoothstep(c * 0.7, c * 0.7 + px, abs(t)), in_ = R + ${(PAD * 0.45).toFixed(3)} - r;
        float arrow = step(0.0, in_) * step(in_, c) * (1.0 - smoothstep(-px, px, abs(t) - (c - in_) * 0.62));
        light = line * gap + glow * 0.7 + arrow * 1.2;
      } else if (style < 1.5) {
        // Builds up: spokes run outward to the ring.
        float spoke = smoothstep(0.35, 0.5, abs(fract(a * 1.9098593) - 0.5)) * smoothstep(R * 0.45, R, r) * step(r, R);
        light = line + glow + spoke * 0.5;
      } else if (style < 2.5) {
        float d2 = abs(r - R * 0.82), beads = 1.0 - smoothstep(0.045, 0.045 + px, length(vec2((fract(a * 1.9098593) - 0.5) / 1.9098593 * r, r - R * 0.91)));
        light = line + (1.0 - smoothstep(w * 0.5, w * 0.5 + px, d2)) * 0.8 + beads + glow;
      } else if (style < 3.5) {
        // Held: teeth that close in.
        float t = abs(fract(a * 1.5915494) - 0.5) * 2.0, bite = step(r, R) * smoothstep(-0.08, 0.08, 1.0 - (R - r) / 0.22 - t);
        light = line + glow + bite;
      } else if (style > 5.5) {
        // The Standarte's circle: a calm double line with rays that reach in, one step to every metre of border.
        float n = max(12.0, floor(R * 6.2831853 / 1.2)) / 6.2831853, t = abs(fract(a * n) - 0.5) / n * r;
        float ray = smoothstep(0.16, 0.0, t) * smoothstep(R - 1.1, R - 0.1, r) * step(r, R);
        light = line + (1.0 - smoothstep(0.02, 0.02 + px, abs(r - R + 0.28))) * 0.6 + ray * 0.45 + glow + 0.05 * step(r, R);
      } else if (style > 4.5) {
        // Elite: a crown of points round the ring.
        float t = abs(fract(a * 1.2732395) - 0.5) * 2.0, point = step(R, r) * smoothstep(-0.12, 0.12, 1.0 - (r - R) / 0.2 - t * 1.6);
        light = line + point + (1.0 - smoothstep(0.015, 0.015 + px, abs(r - R + 0.12))) * 0.7 + glow;
      } else {
        // Roots: strands that wind round the feet.
        float s1 = abs(r - R * (0.86 + 0.13 * sin(a * 5.0))), s2 = abs(r - R * (0.86 - 0.13 * sin(a * 5.0 + 0.6)));
        float thorn = smoothstep(0.42, 0.5, abs(fract(a * 1.5915494) - 0.5)) * smoothstep(0.2, 0.0, abs(r - R));
        light = (1.0 - smoothstep(0.035, 0.035 + px, s1)) + (1.0 - smoothstep(0.025, 0.025 + px, s2)) * 0.7 + thorn * 0.8 + glow * 0.6;
      }
      dark = (0.3 * exp(-d * 5.0) + 0.3 * line) * k;
      light *= k;
    } else if (shape > 6.5) {
      // Searchlight spot: a bright pool with a turning sight; it closes as the hero stands in it and turns red.
      float R = vSize.x, a = atan(p.x, p.y) + time * mix(0.5, 3.0, k), d = abs(r - R * 0.96), sight = R * mix(0.7, 0.32, k);
      float line = 1.0 - smoothstep(0.05, 0.05 + px, d), dash = smoothstep(0.1, 0.1 + px, abs(fract(a * 0.6366198) - 0.5) / 0.6366198 * r);
      float tick = (1.0 - smoothstep(0.035, 0.035 + px, abs(fract(a * 0.6366198) - 0.5) / 0.6366198 * r)) * step(sight - 0.12, r) * step(r, sight + 0.22);
      float body = 1.0 - smoothstep(R * 0.9, R, r);
      light = (line * vSize.y + body * (0.2 + 0.14 * exp(-r * r / (R * R) * 3.0) + 0.22 * k + 0.3 * live) + (1.0 - smoothstep(0.03, 0.03 + px, abs(r - sight))) * dash * 0.7 + tick * 0.9 + exp(-d * 7.0) * 0.2);
      dark = 0.22 * body + 0.25 * line;
    } else if (shape > 5.5) {
      // Roar ring: a sharp crest and ripples that trail behind it. A harmless one is only a broken line.
      float d = r - vSize.x, a = atan(p.x, p.y), torn = noise(vec2(a * 9.0, vSize.x * 0.8)) - 0.5;
      float crest = 1.0 - smoothstep(0.1, 0.1 + px, abs(d)), behind = step(d, 0.0) * exp(d * 1.7);
      float ripple = smoothstep(0.55, 1.0, sin(d * 9.0 + torn * 3.0)) * behind;
      light = live > 0.5 ? crest * 1.3 + ripple * 0.6 + behind * 0.22 + exp(-abs(d) * 6.0) * 0.4
        : crest * smoothstep(0.2, 0.3, abs(fract(a * 6.3661977) - 0.5)) * 0.6 + behind * 0.06;
      dark = (0.3 * behind + 0.3 * crest) * live;
      white = crest * 0.15 * live;
      light *= k; dark *= k;
    } else if (shape > 4.5) {
      // A normal blow: quiet while the arm goes up, a bright swipe when it lands.
      float R = vSize.x, a = abs(atan(p.x, p.y)), side = (a - vSize.y) * r, e = max(max(r - R, 0.25 - r), side);
      float in_ = 1.0 - smoothstep(-px, px, e), f = R * k - r, fill = smoothstep(-px, px, f) * in_, out_ = r / R;
      float line = (1.0 - smoothstep(0.035, 0.035 + px, abs(e + 0.035))) * smoothstep(0.25, 0.8, out_), lip = fill * exp(-max(f, 0.0) * 6.0);
      // Three claw marks that run along the arc.
      float claw = smoothstep(0.2, 0.0, abs(fract(out_ * 4.0 + 0.1 * sin(a * 3.0)) - 0.5)) * smoothstep(0.3, 0.6, out_);
      light = line * (0.35 + 0.25 * k) + lip * 0.42 + in_ * (0.08 + 0.06 * k) * (0.4 + out_) + fill * 0.24 * k + exp(-abs(e) * 8.0) * 0.07;
      light = mix(light, in_ * (0.35 + 0.35 * out_ + claw * 0.8) + line * 0.7, live);
      white = max(lip * 0.3, live * (0.35 + 0.5 * claw));
      dark = in_ * (0.12 + 0.12 * k);
      light *= 1.0 - smoothstep(0.2, 0.35, e);
    } else if (shape > 3.5) {
      // Burning or acid ground: a ragged pool; k is how much of it is left.
      float n = noise(q * 1.7 + vec2(0.0, style < 1.5 ? -time * 1.4 : time * 0.15)) * 0.6 + noise(q * 4.3 - vec2(time * 0.2, style < 1.5 ? time * 2.2 : 0.0)) * 0.4;
      float d = r / vSize.x + (noise(q * 1.3) - 0.5) * 0.4, body = 1.0 - smoothstep(0.92, 1.1, d);
      if (style < 1.5) {
        // Tongues: bright veins between the noise hills.
        float tongue = smoothstep(0.16, 0.0, abs(n - 0.5)), core = smoothstep(0.75, 0.15, d);
        light = (tongue * (0.55 + 0.6 * core) + 0.28 * core + 0.18) * body;
        white = tongue * core * 0.55;
        dark = 0.6 * body;
      } else {
        // Slime with a bright rim and bubbles that swell and burst.
        float rim = smoothstep(0.74, 0.94, d) * body;
        vec2 g = q * 2.6, id = floor(g);
        float h = cell(id), age = fract(time * (0.35 + 0.4 * h) + h * 7.0), b = length(fract(g) - 0.3 - 0.4 * vec2(h, cell(id + 9.0))), rad = 0.24 * age;
        float bubble = (smoothstep(0.07, 0.0, abs(b - rad)) + 0.35 * step(b, rad)) * (1.0 - smoothstep(0.85, 1.0, age)) * step(0.35, h);
        light = (0.2 + 0.25 * n + 0.6 * rim + 0.7 * bubble) * body;
        white = bubble * 0.3;
        dark = 0.62 * body;
      }
      light *= k; dark *= k;
    } else {
      float R = shape < 0.5 ? vSize.x : vSize.x * 2.0, w = clamp(R * 0.045, 0.05, 0.13);
      float filled = smoothstep(-px, px, front) * inside;
      // The border: a firm line with a soft glow on both sides.
      float line = 1.0 - smoothstep(w * 0.5, w * 0.5 + px, abs(edge + w * 0.5));
      float glow = exp(-abs(edge + w * 0.5) * 6.0) * 0.32;
      // The front that runs to the border: when it arrives, it hits.
      float lip = filled * exp(-max(front, 0.0) * (shape > 2.5 ? 9.0 : 5.0)) * (shape > 2.5 ? 0.3 : 0.75);
      float pat, teeth = 0.0;
      if (shape > 1.5 && shape < 2.5) {
        // Rush: arrows that run ahead.
        float c = fract((p.y + abs(p.x) * 0.75) / 1.1 - time * 1.7);
        pat = smoothstep(0.0, 0.08, c) * (1.0 - smoothstep(0.34, 0.34 + 0.06, c));
      } else if (style < 0.5) {
        // Blow: teeth that point inward from the border.
        float n = shape < 0.5 ? max(8.0, floor(vSize.x * 5.0)) * 0.1591549 / vSize.x : 1.6, t = abs(fract(run * n) - 0.5) * 2.0;
        float len = clamp(R * 0.16, 0.16, 0.42);
        teeth = smoothstep(-0.1, 0.1, 1.0 + (edge + w) / len - t) * step(edge, -w);
        pat = 0.35 * noise(q * 3.0);
      } else if (style < 1.5) {
        float n = noise(q * 2.2 + vec2(0.0, -time * 1.8)) * 0.6 + noise(q * 5.1 + vec2(time * 0.4, -time * 3.0)) * 0.4;
        pat = smoothstep(0.14, 0.0, abs(n - 0.5)) + 0.25 * n;
      } else if (style < 2.5) {
        float n = noise(q * 1.8 + time * 0.25);
        pat = smoothstep(0.1, 0.0, abs(fract(n * 3.0 + time * 0.2) - 0.5) * 0.6) + 0.2 * n;
      } else {
        // Glass: straight splinters across each other.
        float a = abs(fract(dot(q, vec2(0.62, 0.34)) + 0.25 * sin(floor(q.y * 0.8))) - 0.5), b = abs(fract(dot(q, vec2(-0.41, 0.7))) - 0.5);
        pat = (smoothstep(0.05, 0.0, a) + smoothstep(0.05, 0.0, b)) * 0.7 + 0.2 * step(0.5, fract(dot(floor(q * 1.3), vec2(0.37, 0.61))));
      }
      // Last moment before it goes off: everything turns hot.
      float soon = smoothstep(0.82, 0.92, k) * (1.0 - live);
      light = line * 1.15 + glow + lip + inside * (0.05 + 0.09 * k) + teeth * inside * 0.5 + pat * inside * (0.12 + 0.34 * filled) + filled * (0.12 + 0.1 * k + 0.3 * soon);
      light += live * filled * 0.75;
      white = soon * 0.5 * filled + lip * 0.35 + live * filled * 0.45;
      dark = (0.3 + 0.12 * k) * inside + 0.35 * line;
      light *= 1.0 - smoothstep(${(PAD * 0.55).toFixed(3)}, ${PAD.toFixed(3)}, edge);
    }
    #ifdef THROUGH
    light *= 0.6; dark = min(0.8, dark * 0.75 + light * 0.45);
    #endif
    if (light + dark < 0.004) discard;
    gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.8, 0.52), clamp(white, 0.0, 1.0)) * light, dark);
  }`;

const m4 = new Matrix4();
const col = new Color();
const scl = new Vector3();

/** One for the whole fight: `Fx` begins and ends the frame, `ThreatView` (enemies) and `AbilityView` (hero) add to it. */
export class DangerMarks {
  readonly mesh: InstancedMesh;
  /** The same marks once more, fainter, where a giant boss hides them (K17); drawn only while one lives. */
  readonly through: InstancedMesh;
  private readonly mark = new InstancedBufferAttribute(new Float32Array(MAX_MARKS * 4), 4).setUsage(DynamicDrawUsage);
  private readonly size = new InstancedBufferAttribute(new Float32Array(MAX_MARKS * 4), 4).setUsage(DynamicDrawUsage);
  private readonly color = new InstancedBufferAttribute(new Float32Array(MAX_MARKS * 3), 3).setUsage(DynamicDrawUsage);
  private readonly material: ShaderMaterial;
  private readonly lo = Array.from({ length: GIANTS }, () => new Vector3());
  private readonly hi = Array.from({ length: GIANTS }, () => new Vector3());
  private giants = 0;
  private n = 0;

  constructor() {
    const geo = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    geo.setAttribute('aMark', this.mark);
    geo.setAttribute('aSize', this.size);
    geo.setAttribute('aColor', this.color);
    this.material = new ShaderMaterial({
      uniforms: { time: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      // Premultiplied; the target's own alpha (the mirror mask of wet ground) stays as it is.
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    });
    this.mesh = new InstancedMesh(geo, this.material, MAX_MARKS);
    const behind = this.material.clone();
    behind.defines = { THROUGH: 1 };
    behind.uniforms = { time: this.material.uniforms.time!, lo: { value: this.lo }, hi: { value: this.hi } };
    behind.depthFunc = GreaterDepth;
    this.through = new InstancedMesh(geo, behind, MAX_MARKS);
    this.through.instanceMatrix = this.mesh.instanceMatrix;
    for (const m of [this.mesh, this.through]) {
      m.layers.set(FX_LAYER);
      m.frustumCulled = false;
      m.renderOrder = 2;
      m.count = 0;
    }
  }

  /** Boxes of the living giants, for `through`. */
  behind(boxes: readonly { box: Box3 }[]): void {
    this.giants = Math.min(GIANTS, boxes.length);
    for (let i = 0; i < GIANTS; i++) {
      const b = i < this.giants ? boxes[i]!.box : null;
      if (b) { this.lo[i]!.copy(b.min); this.hi[i]!.copy(b.max); } else { this.lo[i]!.set(1, 1, 1); this.hi[i]!.set(0, 0, 0); }
    }
  }

  begin(time: number): void {
    this.n = 0;
    this.material.uniforms.time!.value = time;
  }

  private put(x: number, y: number, z: number, yaw: number, hx: number, hz: number, off: number, shape: number, style: number, k: number, a: number, b: number, live: number, color: number, bright = 1): void {
    if (this.n >= MAX_MARKS) return;
    const i = this.n++;
    // The quad's middle lies `off` metres ahead of the origin of the shape.
    this.mesh.setMatrixAt(i, m4.makeRotationY(yaw).scale(scl.set(hx, 1, hz)).setPosition(x + Math.sin(yaw) * off, y, z + Math.cos(yaw) * off));
    this.mark.setXYZW(i, shape, style, k, (x * 0.37 + z * 0.71) % 5);
    this.size.setXYZW(i, a, b, live, off);
    col.setHex(color).multiplyScalar(bright);
    this.color.setXYZ(i, col.r, col.g, col.b);
  }

  /** A circle of radius `r` that fills until it goes off (`k` 1). */
  circle(x: number, y: number, z: number, r: number, k: number, style: number, color: number): void {
    this.put(x, y, z, 0, r + PAD, r + PAD, 0, SHAPE.circle, style, k, r, 0, 0, color);
  }

  /** One of 24 slices of a ring from `r0` to `r`, centred on direction `yaw`. */
  sector(x: number, y: number, z: number, yaw: number, r0: number, r: number, k: number, color: number): void {
    this.put(x, y, z, yaw, r * Math.sin(Math.PI / 24) + PAD, (r - r0) / 2 + PAD, (r + r0) / 2, SHAPE.sector, STYLE.blow, k, r, r0, 0, color);
  }

  /** A strip from (x, z) along `yaw` that somebody is about to rush down. */
  rush(x: number, y: number, z: number, yaw: number, half: number, len: number, k: number, color: number): void {
    this.put(x, y, z, yaw, half + PAD, len / 2 + PAD, len / 2, SHAPE.rush, STYLE.blow, k, half, len, 0, color);
  }

  /** A strip through (x, z), `len` metres each way; `live` while it hits. */
  ray(x: number, y: number, z: number, yaw: number, half: number, len: number, k: number, live: boolean, style: number, color: number): void {
    this.put(x, y, z, yaw, half + PAD, len + PAD, 0, SHAPE.ray, style, k, half, len, live ? 1 : 0, color);
  }

  /** Ground that burns or eats; `left` fades it in and out. */
  pool(x: number, y: number, z: number, r: number, left: number, fire: boolean, color = fire ? 0xff6a1c : 0x86d83a): void {
    this.put(x, y, z, 0, r * 1.35, r * 1.35, 0, SHAPE.pool, fire ? STYLE.fire : STYLE.acid, left, r, 0, 0, color, 1.25);
  }

  /** The arc of a normal blow ahead of a body, as far as it reaches; `strike` while it lands. */
  arc(x: number, y: number, z: number, yaw: number, reach: number, half: number, k: number, strike: boolean, color: number): void {
    // Up to 90 degrees to each side the arc lies in front of the body; a wider one gets the full square.
    const front = half <= Math.PI / 2;
    this.put(x, y, z, yaw, reach * (front ? Math.sin(half) : 1) + PAD, (front ? reach / 2 : reach) + PAD, front ? reach / 2 : 0, SHAPE.arc, STYLE.blow, k, reach, half, strike ? 1 : 0, color);
  }

  /** A ring of sound that runs outward; one that does not hurt is only a broken line. */
  wave(x: number, y: number, z: number, r: number, strength: number, hurts: boolean, color: number): void {
    this.put(x, y, z, 0, r + PAD * 2, r + PAD * 2, 0, SHAPE.wave, STYLE.blow, strength, r, 0, hurts ? 1 : 0, color);
  }

  /** Searchlight on the ground: `heat` 0 to 1 until it locks. */
  spot(x: number, y: number, z: number, r: number, heat: number, locked: boolean, rim: number, color: number): void {
    this.put(x, y, z, 0, r + PAD, r + PAD, 0, SHAPE.spot, STYLE.glass, heat, r, rim, locked ? 1 : 0, color);
  }

  /** A ring under a body (`RING`), turned by `turn`. */
  ring(x: number, y: number, z: number, r: number, kind: number, strength: number, turn: number, color: number): void {
    this.put(x, y, z, 0, r + PAD, r + PAD, 0, SHAPE.ring, kind, strength, r, turn, 0, color);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.through.count = this.n;
    this.through.visible = this.n > 0 && this.giants > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = this.mark.needsUpdate = this.size.needsUpdate = this.color.needsUpdate = true;
  }

  /** Marks drawn this frame (tests, debug). */
  get count(): number { return this.n; }
}
