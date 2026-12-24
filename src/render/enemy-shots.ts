// What enemies shoot, drawn as light that faces the camera and points where it flies: embers, acid drops, lasers,
// clockwork gears and glass blades. One instanced quad per shot, one draw call for all, painted in the shader.
// The solid body of a shot is as wide as the circle that hits (`EnemyShot.r`).
import { AddEquation, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, ZeroFactor } from 'three';
import type { EnemyKind } from '../data/enemies';
import type { EnemyShot } from '../sim/threats';
import { FX_LAYER } from './layers';

const MAX = 192;
export const SHOT = { ember: 0, acid: 1, laser: 2, gear: 3, glass: 4 } as const;
const LOOK: Partial<Record<EnemyKind, number>> = {
  drone: SHOT.laser, wachdrohne: SHOT.laser, waechter: SHOT.laser,
  uhrwerk: SHOT.gear, uhrwerkgross: SHOT.gear, volkskoloss: SHOT.gear, weltzeituhr: SHOT.gear, bauherr: SHOT.gear,
  scherbe: SHOT.glass, diva: SHOT.glass, spiegelpaar: SHOT.glass,
  spreehexe: SHOT.acid, wurzelmutter: SHOT.acid, rattenmutter: SHOT.acid,
};
/** How a shot of this enemy looks (undefined: the shooter is gone). */
export const shotLook = (kind: EnemyKind | undefined, boss: boolean): number => (kind && LOOK[kind]) ?? (boss ? SHOT.ember : SHOT.acid);

const VERT = /* glsl */ `
  // Look, radius, seed, spin; flight direction on the ground.
  attribute vec4 aShot;
  attribute vec2 aDir;
  varying vec4 vShot;
  varying vec2 vP;
  void main() {
    vShot = aShot;
    vec4 mid = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec2 f = (viewMatrix * vec4(aDir.x, 0.0, aDir.y, 0.0)).xy;
    f = length(f) > 1e-3 ? normalize(f) : vec2(1.0, 0.0);
    // From 5 radii behind the body to 2.2 ahead of it.
    vP = vec2(position.x * 3.6 - 1.4, position.y * 2.2);
    mid.xy += (f * vP.x + vec2(-f.y, f.x) * vP.y) * aShot.y;
    gl_Position = projectionMatrix * mid;
  }`;
const FRAG = /* glsl */ `
  uniform float time;
  varying vec4 vShot;
  varying vec2 vP;
  float cell(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cell(i), cell(i + vec2(1, 0)), f.x), mix(cell(i + vec2(0, 1)), cell(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float look = vShot.x, r = length(vP), px = fwidth(vP.y) * 1.3, back = clamp(-vP.x / 5.0, 0.0, 1.0), a = atan(vP.y, vP.x);
    float halo = exp(-r * r * 0.9) * 0.55, trail = step(vP.x, 0.0) * (1.0 - back) * exp(-vP.y * vP.y * (2.0 + back * 9.0));
    vec3 light;
    float solid = 0.0;
    if (look < 0.5) {
      // Ember: a white-hot heart in a shell of moving fire, flames that tear off behind.
      float n = noise(vec2(a * 2.0, r * 2.5 - time * 5.0) + vShot.z), tear = noise(vec2(vP.x * 1.4 + time * 11.0, vP.y * 2.4 + vShot.z));
      solid = 1.0 - smoothstep(0.92 - px, 1.0 + px, r + (n - 0.5) * 0.25);
      light = solid * mix(vec3(1.6, 0.34, 0.03), vec3(2.6, 1.9, 0.9), smoothstep(0.85, 0.1, r + n * 0.3)) + vec3(1.0, 0.3, 0.05) * (halo + trail * smoothstep(0.25, 0.8, tear + 0.25 * (1.0 - back)));
    } else if (look < 1.5) {
      // Acid: a wobbling drop with a dark rim and a glint, small drops behind it.
      float w = 1.0 + 0.09 * sin(a * 3.0 + time * 13.0 + vShot.z), d = r / w;
      solid = 1.0 - smoothstep(1.0 - px, 1.0 + px, d);
      vec2 g = vec2(vP.x * 1.1 + time * 5.0, vP.y * 1.3);
      float h = cell(floor(g) + vShot.z), drop = step(0.45, h) * (1.0 - smoothstep(0.2 * h, 0.2 * h + 0.08, length(fract(g) - 0.5))) * step(vP.x, -0.9) * (1.0 - back) * smoothstep(1.4, 0.5, abs(vP.y));
      light = solid * mix(vec3(0.62, 1.15, 0.16), vec3(0.16, 0.42, 0.04), smoothstep(0.55, 0.95, d)) + vec3(1.3, 1.5, 0.9) * solid * (1.0 - smoothstep(0.16, 0.24, length(vP - vec2(0.25, 0.4))));
      light += vec3(0.35, 0.75, 0.1) * (halo * 0.8 + trail * 0.35 + drop);
      solid = max(solid, drop);
    } else if (look < 2.5) {
      // Laser: a white rod in a red sheath.
      float d = length(vec2(max(abs(vP.x + 0.9) - 1.5, 0.0), vP.y));
      solid = 1.0 - smoothstep(0.42 - px, 0.42 + px, d);
      light = mix(vec3(1.5, 0.08, 0.05), vec3(2.2, 1.5, 1.2), 1.0 - smoothstep(0.1, 0.26, d)) * solid + vec3(1.1, 0.04, 0.03) * exp(-d * d * 5.0) * (0.85 + 0.15 * sin(time * 60.0));
    } else if (look < 3.5) {
      // Gear: brass cog that spins, with a glowing rim.
      float b = a + vShot.w, tooth = smoothstep(-0.25, 0.25, sin(b * 9.0)), outer = mix(0.84, 1.08, tooth);
      solid = (1.0 - smoothstep(outer - px, outer + px, r)) * smoothstep(0.2 - px, 0.2 + px, r);
      float spoke = smoothstep(0.34, 0.4, r) * (1.0 - smoothstep(0.62, 0.68, r)) * smoothstep(0.1, 0.25, abs(sin(b * 2.0)) * r);
      solid *= 1.0 - spoke;
      light = solid * (vec3(1.25, 0.72, 0.18) * (0.65 + 0.45 * sin(a * 2.0 + 0.8)) + vec3(1.2, 0.8, 0.3) * smoothstep(0.68, 0.9, r) * 0.6) + vec3(1.0, 0.5, 0.1) * (halo * 1.1 + trail * 0.45);
    } else {
      // Glass: a long blade, one half lighter than the other, with a ridge.
      vec2 q = vec2(vP.x > 0.0 ? vP.x / 1.7 : -vP.x / 2.1, abs(vP.y) / 0.62);
      float d = q.x + q.y;
      solid = 1.0 - smoothstep(1.0 - px, 1.0 + px, d);
      float side = step(0.0, vP.y), ridge = 1.0 - smoothstep(0.03, 0.03 + px, abs(vP.y));
      light = solid * (mix(vec3(0.75, 0.62, 1.15), vec3(1.35, 1.25, 1.7), side) + ridge * 0.9 + smoothstep(0.8, 1.0, d) * 0.5) + vec3(0.6, 0.45, 1.0) * (halo * 0.8 + trail * 0.4);
    }
    float a_ = solid * 0.92;
    if (a_ + light.r + light.g + light.b < 0.01) discard;
    gl_FragColor = vec4(light, a_);
  }`;

const m4 = new Matrix4();

export class EnemyShots {
  readonly mesh: InstancedMesh;
  private readonly shot = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(DynamicDrawUsage);
  private readonly dir = new InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(DynamicDrawUsage);
  private readonly material: ShaderMaterial;
  /** The look is chosen when a shot is first seen, so it stays when the shooter dies. */
  private readonly looks = new WeakMap<EnemyShot, number>();
  private n = 0;

  constructor() {
    const geo = new PlaneGeometry(2, 2);
    geo.setAttribute('aShot', this.shot);
    geo.setAttribute('aDir', this.dir);
    this.material = new ShaderMaterial({
      uniforms: { time: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    });
    this.mesh = new InstancedMesh(geo, this.material, MAX);
    this.mesh.layers.set(FX_LAYER);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.count = 0;
  }

  begin(time: number): void {
    this.n = 0;
    this.material.uniforms.time!.value = time;
  }

  add(q: EnemyShot, x: number, y: number, z: number, time: number, kind: () => EnemyKind | undefined): number {
    let look = this.looks.get(q);
    if (look === undefined) this.looks.set(q, (look = shotLook(kind(), q.boss)));
    if (this.n < MAX) {
      const i = this.n++, seed = (q.vx * 3.7 + q.vz * 1.9) % 7;
      this.mesh.setMatrixAt(i, m4.makeTranslation(x, y, z));
      this.shot.setXYZW(i, look, q.r, seed, time * 9 + seed);
      this.dir.setXY(i, q.vx, q.vz);
    }
    return look;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) this.mesh.instanceMatrix.needsUpdate = this.shot.needsUpdate = this.dir.needsUpdate = true;
  }
}

/** Colour of the sparks a shot leaves (HDR). */
export const SHOT_SPARK: readonly (readonly [number, number, number])[] = [[5, 2.2, 0.5], [1.4, 4.2, 0.5], [6, 0.7, 0.5], [4.5, 2.8, 0.9], [3, 2.4, 5]];
