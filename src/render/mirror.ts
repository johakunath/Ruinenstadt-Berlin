// Screen-space mirror for puddles and water (Qualität only): the ground shaders write 1 - strength into the alpha
// of the beauty image (`map/wear.ts`); here those pixels follow the mirrored view ray through the pre-pass depth
// and take the colour of what it meets: lamps, neon, lit windows, facades. One full-screen quad; pixels without
// a mirror leave after one texture read.
import { Matrix4, type PerspectiveCamera, type Texture } from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const STEPS = 28;

const MirrorShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null as Texture | null },
    proj: { value: new Matrix4() },
    projInv: { value: new Matrix4() },
    up: { value: new Matrix4() },
  },
  vertexShader: 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform mat4 proj;
    uniform mat4 projInv;
    uniform mat4 up;
    varying vec2 vUv;
    vec3 viewPos(vec2 uv) {
      vec4 p = projInv * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0);
      return p.xyz / p.w;
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float k = 1.0 - c.a;
      gl_FragColor = vec4(c.rgb, 1.0);
      if (k < 0.04) return;
      vec3 p = viewPos(vUv);
      vec3 n = (up * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
      vec3 v = normalize(p);
      vec3 r = reflect(v, n);
      // Steps grow with the distance; a jitter per pixel hides them.
      float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
      float t = 0.15, last = 0.0;
      vec3 hit = vec3(0.0);
      float found = 0.0;
      for (int i = 0; i < ${STEPS}; i++) {
        float s = t + j * (0.12 + t * 0.12);
        vec3 q = p + r * s;
        vec4 h = proj * vec4(q, 1.0);
        vec2 uv = h.xy / h.w * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float gap = viewPos(uv).z - q.z;
        if (gap > 0.0 && gap < 0.5 + s * 0.35) {
          // Between the last free point and this one.
          float a = last, b = s;
          for (int m = 0; m < 4; m++) {
            float mid = 0.5 * (a + b);
            vec4 hm = proj * vec4(p + r * mid, 1.0);
            vec2 um = hm.xy / hm.w * 0.5 + 0.5;
            if (viewPos(um).z > (p + r * mid).z) { b = mid; uv = um; } else a = mid;
          }
          vec2 rim = smoothstep(vec2(0.0), vec2(0.08), uv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - uv);
          found = rim.x * rim.y;
          hit = texture2D(tDiffuse, uv).rgb;
          break;
        }
        last = s;
        t += 0.12 + t * 0.12;
      }
      gl_FragColor.rgb = mix(c.rgb, c.rgb * 0.25 + hit * 0.8, found * k);
    }`,
};

export class MirrorPass extends ShaderPass {
  constructor(depth: Texture, private readonly camera: PerspectiveCamera) {
    super(MirrorShader);
    this.uniforms.tDepth!.value = depth;
  }

  update(): void {
    const u = this.uniforms, cam = this.camera;
    (u.proj!.value as Matrix4).copy(cam.projectionMatrix);
    (u.projInv!.value as Matrix4).copy(cam.projectionMatrixInverse);
    (u.up!.value as Matrix4).copy(cam.matrixWorldInverse);
  }
}
