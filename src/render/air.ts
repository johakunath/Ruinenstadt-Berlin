// The air between camera and ground, in one full-screen pass after the ink line (Köpenick light variants,
// `docs/tasks/k1-koepenick-light.md`): ground fog that drifts, a true halo round every pooled lamp (closed-form
// in-scatter of a point light along the view ray, cut off by the scene depth) and, on Qualität, shafts of moon or
// sun light marched through the existing shadow map. No extra scene render, no light, no draw call but the quad.
import { Color, Matrix4, Vector3, Vector4, type DirectionalLight, type PerspectiveCamera, type PointLight, type Texture } from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** Air of a sky (`Sky.air`); skies without it skip the pass. */
export interface Air {
  /** Ground fog: colour, density per metre at the ground, height in metres where it thins to a third, share of drifting banks (0 to 1). */
  mist: { color: number; density: number; height: number; banks: number };
  /** Strength of the lamp halos (0 = off). */
  lamps: number;
  /** Light shafts: strength per metre of lit air (Qualität only, 0 = off). */
  shafts: number;
}

export interface AirSource {
  sun: DirectionalLight;
  lights: readonly PointLight[];
}

/** Lit air reaches this high; the march starts there. */
const TOP = 11;
const STEPS = 20;

const FRAG = (lights: number, shafts: boolean): string => /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform mat4 invViewProj;
  uniform vec3 eye;
  uniform float time;
  uniform float groundY;
  uniform vec3 mistColor;
  uniform vec3 mist; // density, height, banks
  uniform vec4 lampPos[${lights}]; // xyz, reach
  uniform vec3 lampColor[${lights}];
  ${shafts ? 'uniform highp sampler2DShadow tShadow;\nuniform mat4 shadowMatrix;\nuniform vec3 shaftColor;' : ''}
  varying vec2 vUv;

  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float banks(vec2 p) {
    vec2 w = vec2(time * 0.22, time * 0.09);
    return noise(p * 0.16 + w) * 0.6 + noise(p * 0.41 - w * 1.7) * 0.4;
  }

  void main() {
    vec3 color = texture2D(tDiffuse, vUv).rgb;
    vec4 h = invViewProj * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
    vec3 p = h.xyz / h.w;
    vec3 ray = p - eye;
    float len = length(ray);
    vec3 dir = ray / len;

    // Ground fog: density falls off exponentially with height, integrated along the ray.
    float fall = 1.0 / mist.y;
    float yP = max(p.y - groundY, -2.0), yE = eye.y - groundY;
    float dy = yE - yP;
    float amount = mist.x * mist.y * (exp(-yP * fall) - exp(-yE * fall)) * len / max(dy, 0.5);
    // Sampled a little above the ground, so banks slide past legs and walls instead of sticking to them.
    vec2 q = p.xz - dir.xz * 0.9 / max(-dir.y, 0.2);
    amount *= mix(1.0, smoothstep(0.28, 0.78, banks(q)) * 2.0, mist.z);
    float fog = 1.0 - exp(-amount);

    // Lamps scatter in the air round them.
    vec3 glow = vec3(0.0);
    for (int i = 0; i < ${lights}; i++) {
      vec3 o = eye - lampPos[i].xyz;
      float b = dot(dir, o);
      float d2 = max(dot(o, o) - b * b, 0.02);
      float s = inversesqrt(d2);
      float l = s * (atan((len + b) * s) - atan(b * s));
      float reach = clamp(1.0 - d2 / (lampPos[i].w * lampPos[i].w), 0.0, 1.0);
      glow += lampColor[i] * l * reach * reach;
    }
    ${shafts ? /* glsl */ `
    // Shafts: how much of the air below ${TOP} m the moon or sun reaches along this ray.
    float t0 = clamp((groundY + ${TOP.toFixed(1)} - eye.y) / min(dir.y, -0.05), 0.0, len);
    float stepLen = (len - t0) / ${STEPS.toFixed(1)};
    float t = t0 + stepLen * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float lit = 0.0;
    for (int i = 0; i < ${STEPS}; i++) {
      vec3 w = eye + dir * t;
      vec4 sc = shadowMatrix * vec4(w, 1.0);
      float above = max(w.y - groundY, 0.0);
      lit += texture(tShadow, sc.xyz - vec3(0.0, 0.0, 0.002)) * (1.0 - above / ${TOP.toFixed(1)});
      t += stepLen;
    }
    glow += shaftColor * lit * stepLen * (0.75 + 0.5 * banks(q * 0.7));` : ''}
    gl_FragColor = vec4(mix(color, mistColor * (1.0 + 6.0 * glow), fog) + glow, 1.0);
  }`;

export class AirPass extends ShaderPass {
  private readonly viewProj = new Matrix4();

  constructor(depth: Texture, private readonly air: Air, private readonly source: AirSource, private readonly camera: PerspectiveCamera, qualitaet: boolean) {
    const n = Math.max(1, source.lights.length);
    const shafts = qualitaet && air.shafts > 0;
    super({
      name: 'AirShader',
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        invViewProj: { value: new Matrix4() },
        eye: { value: new Vector3() },
        time: { value: 0 },
        groundY: { value: 0 },
        mistColor: { value: new Color(air.mist.color) },
        mist: { value: new Vector3(air.mist.density, air.mist.height, air.mist.banks) },
        lampPos: { value: Array.from({ length: n }, () => new Vector4(0, -100, 0, 1)) },
        lampColor: { value: Array.from({ length: n }, () => new Vector3()) },
        ...(shafts ? { tShadow: { value: null }, shadowMatrix: { value: new Matrix4() }, shaftColor: { value: new Vector3() } } : {}),
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: FRAG(n, shafts),
    });
    this.uniforms.tDepth!.value = depth;
  }

  /** Before the composer runs: camera, lamps and the sun of this frame. `groundY` = ground height under the hero. */
  update(time: number, groundY: number): void {
    const u = this.uniforms, cam = this.camera;
    cam.updateMatrixWorld();
    u.invViewProj!.value.copy(this.viewProj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).invert();
    u.eye!.value.setFromMatrixPosition(cam.matrixWorld);
    u.time!.value = time;
    u.groundY!.value = groundY;
    this.source.lights.forEach((l, i) => {
      l.getWorldPosition(tmp);
      u.lampPos!.value[i].set(tmp.x, tmp.y, tmp.z, Math.max(1, l.distance * 0.55));
      const k = l.intensity * this.air.lamps;
      u.lampColor!.value[i].set(l.color.r * k, l.color.g * k, l.color.b * k);
    });
    if (!u.tShadow) return;
    const sun = this.source.sun, map = sun.shadow.map;
    // The first frame has no shadow map yet; the pass stays off until the beauty pass made one.
    this.enabled = !!map?.depthTexture;
    if (!map?.depthTexture) return;
    u.tShadow.value = map.depthTexture;
    u.shadowMatrix!.value = sun.shadow.matrix;
    const k = sun.intensity * this.air.shafts;
    u.shaftColor!.value.set(sun.color.r * k, sun.color.g * k, sun.color.b * k);
  }
}

const tmp = new Vector3();
