// Marks that blows leave on the ground: cracks that glow and cool down after a slam or a shock ring, soot after
// fire and blasts. One instanced draw call on FX_LAYER, painted in the fragment shader, the oldest mark goes first.
import { CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three';
import type { SimEvent } from '../sim/types';
import { groundY } from './ground';
import { FX_LAYER } from './layers';

const MAX = 20;
/** Seconds a mark stays. */
export const MARK_LIFE = 7;
export type MarkKind = 'crack' | 'soot';

/** Which mark an event leaves, if any: kind and radius in metres. */
export function markOf(ev: SimEvent): { kind: MarkKind; x: number; z: number; r: number } | null {
  if (ev.type === 'shock') return ev.kind === 'earth' || ev.kind === 'guard' ? { kind: 'crack', x: ev.x, z: ev.z, r: Math.min(3, ev.radius * 0.75) } : null;
  if (ev.type === 'impact') return { kind: 'soot', x: ev.x, z: ev.z, r: Math.min(2.6, ev.radius * 0.95) };
  if (ev.type === 'zoneHit') {
    if (ev.kind === 'slam') return { kind: 'crack', x: ev.x, z: ev.z, r: Math.min(3.4, ev.r) };
    if (ev.kind === 'bomb' || ev.kind === 'flame') return { kind: 'soot', x: ev.x, z: ev.z, r: Math.min(3, ev.r) };
  }
  return null;
}

const m4 = new Matrix4();

export class GroundMarks {
  readonly mesh: InstancedMesh;
  private readonly info: InstancedBufferAttribute;
  private readonly material: ShaderMaterial;
  private readonly born: number[] = [];
  private next = 0;
  private time = 0;

  constructor() {
    const geo = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.info = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage);
    geo.setAttribute('info', this.info);
    this.material = new ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute vec3 info;
        varying vec3 vInfo;
        varying vec2 vP;
        void main() {
          vInfo = info;
          vP = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time;
        varying vec3 vInfo;
        varying vec2 vP;
        float hash(float n) { return fract(sin(n * 127.1 + vInfo.y * 311.7) * 43758.5); }
        float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vInfo.y * 57.0) * 43758.5); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y);
        }
        // Straight pieces with hard bends: how far crack 'id' strays from its ray at radius r.
        float jag(float id, float r) {
          float k = r * 6.0 + hash(id + 60.0), i = floor(k);
          return mix(hash(id * 7.0 + i), hash(id * 7.0 + i + 1.0), fract(k)) - 0.5;
        }
        void main() {
          float r = length(vP), age = time - vInfo.z;
          if (r > 1.0 || age > ${MARK_LIFE.toFixed(1)}) discard;
          float out_ = 1.0 - smoothstep(${(MARK_LIFE * 0.55).toFixed(1)}, ${MARK_LIFE.toFixed(1)}, age);
          float rough_ = noise(vP * 5.0) * 0.6 + noise(vP * 13.0) * 0.4;
          float dark, hot;
          if (vInfo.x < 0.5) {
            // Nine main cracks of different length, a fork on each, short splits between them, a broken pit.
            float n = 9.0, a = atan(vP.y, vP.x) / 6.2831853 + 0.5, s = (a + vInfo.y) * n, arc = r * 6.2831853 / n, line = 0.0;
            for (int j = -1; j <= 1; j++) {
              float id = floor(s) + float(j), at = id + 0.5 + (hash(mod(id, n)) - 0.5) * 0.7, k = mod(id, n);
              float reach = (0.42 + 0.58 * hash(k + 20.0)) * min(1.0, 0.25 + age * 8.0);
              float d = abs((s - at) * arc + jag(k, r) * 0.13), w = 0.032 * (1.0 - r / reach);
              line = max(line, smoothstep(w, w * 0.45, d) * step(r, reach));
              float from = reach * (0.3 + 0.3 * hash(k + 30.0)), side = hash(k + 40.0) > 0.5 ? 0.75 : -0.75;
              d = abs((s - at) * arc + jag(k, from) * 0.13 - (r - from) * side + jag(k + 9.0, r) * 0.08);
              w = 0.02 * (1.0 - r / (reach * 0.92));
              line = max(line, smoothstep(w, w * 0.4, d) * step(from, r) * step(r, reach * 0.92));
            }
            float pit = smoothstep(0.17, 0.08, r + 0.16 * (rough_ - 0.5));
            dark = max(max(line * 0.95, pit * 0.8), 0.34 * smoothstep(0.8, 0.15, r + 0.4 * (rough_ - 0.5)));
            hot = max(line * smoothstep(0.75, 0.1, r), pit * rough_) * exp(-age * 2.2) * 0.42;
          } else {
            float edge = r + 0.75 * (rough_ - 0.5);
            dark = (smoothstep(0.85, 0.25, edge) * 0.6 + smoothstep(0.45, 0.1, edge) * 0.25) * smoothstep(1.0, 0.85, r);
            // Embers: thin veins that thin out as they cool.
            float vein = abs(noise(vP * 9.0 + 3.0) - 0.5) + 0.5 * abs(noise(vP * 23.0) - 0.5);
            hot = smoothstep(0.075, 0.0, vein + age * 0.012) * smoothstep(0.75, 0.25, edge) * exp(-age * 0.9) * 0.55;
          }
          // Premultiplied: the glow adds light, the mark darkens what is under it.
          gl_FragColor = vec4(vec3(3.4, 1.05, 0.18) * hot + vec3(0.012, 0.01, 0.01) * dark * out_, dark * out_);
        }`,
      transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new InstancedMesh(geo, this.material, MAX);
    this.mesh.layers.set(FX_LAYER);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
  }

  onEvent(ev: SimEvent): void {
    const k = markOf(ev);
    if (!k) return;
    const i = this.next;
    this.next = (i + 1) % MAX;
    this.mesh.setMatrixAt(i, m4.makeScale(k.r, 1, k.r).setPosition(k.x, groundY(k.x, k.z) + 0.065, k.z));
    this.info.setXYZ(i, k.kind === 'crack' ? 0 : 1, (k.x * 0.37 + k.z * 0.71) % 1, this.time);
    this.born[i] = this.time;
    this.mesh.count = Math.max(this.mesh.count, i + 1);
    this.mesh.instanceMatrix.needsUpdate = this.info.needsUpdate = true;
  }

  update(dt: number): void {
    this.time += dt;
    this.material.uniforms.time!.value = this.time;
    this.mesh.visible = this.born.some((t) => this.time - t < MARK_LIFE);
  }
}
