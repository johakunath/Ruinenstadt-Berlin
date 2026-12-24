// Hidden character contours only (hero gold, enemies red, V1 2026-11-17; hidden finds amber within 15 m, 2026-11-19). World materials are never faded, clipped or replaced in beauty.
// Cost (R1, docs/tasks/r1-outline-cost.md): nothing is drawn unless an occluder's box overlaps the
// hero's screen rectangle in front of her. Then only the masks with such boxes render their depth,
// both depth renders and the contour are scissored to her rectangle, and the contour is blended onto
// the read buffer (no full-screen copy).
// Giants (K16): Rex, Koloss, Weltzeituhr and the big Uhrwerkläufer hide the hero too. Their bodies join the
// occluder depth only on frames in which one stands before the hero (or a find); other enemies behind them get no contour.
// Finds (2026-11-19): one more depth render of the few LOOT_LAYER meshes (hidden blessing shards, the cache),
// scissored like the others and only on frames the pass already runs; same small cost on both profiles.
import {
  Box3, Color, DepthTexture, MeshDepthMaterial, NearestFilter, NoBlending, NormalBlending, RedFormat, ShaderMaterial,
  Sphere, UniformsUtils, Vector2, Vector3, Vector4, WebGLRenderTarget, type Mesh, type Object3D, type PerspectiveCamera, type Scene,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { ENEMY_LAYER, HERO_LAYER, LOOT_LAYER, OCCLUDER_LAYER } from './layers';

const OutlineShader = {
  uniforms: {
    tHero: { value: null }, tEnemy: { value: null }, tLoot: { value: null }, tOccluder: { value: null },
    fill: { value: 0 }, stepUv: { value: new Vector2() }, near: { value: 1 }, far: { value: 120 },
    outlineColor: { value: new Color(0xf2cc83) }, enemyColor: { value: new Color(0xe5483a) }, lootColor: { value: new Color(0xffb84a) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  // Contour colour with the edge as alpha, blended over the frame (same result as mixing the beauty).
  fragmentShader: /* glsl */ `
    uniform sampler2D tHero, tEnemy, tLoot, tOccluder;
    uniform vec2 stepUv;
    uniform float near, far, fill;
    uniform vec3 outlineColor, enemyColor, lootColor;
    varying vec2 vUv;
    float distanceToCamera(float d) { return near * far / (far - d * (far - near)); }
    void main() {
      float lo = 1.0, hi = 0.0, hidden = 0.0;
      float elo = 1.0, ehi = 0.0, ehidden = 0.0;
      float llo = 1.0, lhi = 0.0, lhidden = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 uv = vUv + vec2(float(x), float(y)) * stepUv;
        float hero = texture2D(tHero, uv).x;
        float enemy = texture2D(tEnemy, uv).x;
        float objectDepth = texture2D(tOccluder, uv).x;
        float wall = 1.0 - step(0.999999, objectDepth);
        float wallDist = distanceToCamera(objectDepth);
        float present = 1.0 - step(0.999999, hero);
        lo = min(lo, present); hi = max(hi, present);
        // A small depth margin avoids a contour where feet merely meet a wall or deck.
        hidden = max(hidden, present * step(0.035, distanceToCamera(hero) - wallDist) * wall);
        float epresent = 1.0 - step(0.999999, enemy);
        elo = min(elo, epresent); ehi = max(ehi, epresent);
        ehidden = max(ehidden, epresent * step(0.035, distanceToCamera(enemy) - wallDist) * wall);
        float loot = texture2D(tLoot, uv).x;
        float lpresent = 1.0 - step(0.999999, loot);
        llo = min(llo, lpresent); lhi = max(lhi, lpresent);
        lhidden = max(lhidden, lpresent * step(0.035, distanceToCamera(loot) - wallDist) * wall);
      }
      float h = (hi - lo) * hidden;
      float e = (ehi - elo) * ehidden;
      // A hidden find also fills faintly, so the small shard reads through the wall, not only its edge.
      float l = max((lhi - llo) * lhidden, lhidden * 0.35);
      // Behind a giant the figure is dark inside, so the gold line reads on a pale body too.
      float dark = lo * hidden * fill;
      gl_FragColor = dark > 0.0 ? vec4(0.05, 0.03, 0.03, dark) : h > 0.0 ? vec4(outlineColor, h * 0.95) : e > 0.0 ? vec4(enemyColor, e * 0.9) : vec4(lootColor, l * 0.95);
    }`,
};

/** Depth target; WebGL needs a colour attachment, so it is the smallest one (one byte per pixel). */
function depthTarget(): WebGLRenderTarget {
  return new WebGLRenderTarget(4, 4, {
    format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: new DepthTexture(4, 4),
  });
}

/** Screen rectangle in 0..1 (x0, y0, x1, y1) of a sphere; null if the sphere is behind the camera. */
function sphereRect(s: Sphere, camera: PerspectiveCamera, out: Vector4): Vector4 | null {
  const p = v.copy(s.center).applyMatrix4(camera.matrixWorldInverse);
  const depth = -p.z;
  if (depth <= camera.near) return null;
  const ty = Math.tan((camera.fov * Math.PI) / 360) * depth;
  const tx = ty * camera.aspect;
  // A sphere's projection is a little wider than radius / depth: pad by the view angle.
  const r = s.radius * (1 + Math.hypot(p.x, p.y) / depth * 0.5);
  return out.set(((p.x - r) / tx + 1) / 2, ((p.y - r) / ty + 1) / 2, ((p.x + r) / tx + 1) / 2, ((p.y + r) / ty + 1) / 2);
}

/** Screen rectangle in 0..1 of a box, or the whole screen if a corner is behind the camera. */
function boxRect(b: Box3, camera: PerspectiveCamera, out: Vector4): Vector4 {
  out.set(Infinity, Infinity, -Infinity, -Infinity);
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(camera.matrixWorldInverse);
    if (-v.z <= camera.near) return out.set(0, 0, 1, 1);
    v.applyMatrix4(camera.projectionMatrix);
    out.x = Math.min(out.x, (v.x + 1) / 2); out.y = Math.min(out.y, (v.y + 1) / 2);
    out.z = Math.max(out.z, (v.x + 1) / 2); out.w = Math.max(out.w, (v.y + 1) / 2);
  }
  return out;
}

const v = new Vector3();
const cam = new Vector3();
const heroRect = new Vector4();
const rect = new Vector4();
const bounds = new Sphere();
const enemyRect = new Vector4();
/** Enemy contours: at most this many, nearest first (the caller orders them). */
export const ENEMY_OUTLINES = 24;
/** Hidden finds with a contour at once (hidden blessings, Funde and the cache near the hero). */
export const LOOT_OUTLINES = 8;

/** A body big enough to hide the hero: what to draw and its box in the world. */
export interface Giant { root: Object3D; box: Box3 }
/** Half width and height in m, a little generous (the depth test decides per pixel). */
const GIANT: Partial<Record<string, readonly [number, number]>> = { rex: [3.2, 4.2], koloss: [2.8, 7], clock: [4.6, 9.5], mechBig: [2.4, 5] };
export const isGiant = (body: string): boolean => GIANT[body] !== undefined;
export function giantBox(body: string, x: number, y: number, z: number, out: Box3): Box3 {
  const [w, h] = GIANT[body] ?? [1, 2];
  out.min.set(x - w, y, z - w);
  out.max.set(x + w, y + h, z + w);
  return out;
}

export class HeroOutline extends Pass {
  private readonly heroDepth = depthTarget();
  private readonly enemyDepth = depthTarget();
  private readonly enemySpheres = Array.from({ length: ENEMY_OUTLINES }, () => new Sphere());
  private readonly lootDepth = depthTarget();
  private readonly lootSpheres = Array.from({ length: LOOT_OUTLINES }, () => new Sphere());
  private lootN = 0;
  private readonly occluderDepth = depthTarget();
  private readonly depthMaterial = new MeshDepthMaterial({ blending: NoBlending });
  private readonly material = new ShaderMaterial({ ...OutlineShader, uniforms: UniformsUtils.clone(OutlineShader.uniforms), transparent: true, blending: NormalBlending, depthTest: false, depthWrite: false });
  private readonly quad = new FullScreenQuad(this.material);
  /** Occluder masks found in the scene (refreshed now and then: map chunks are built at load). */
  private masks: Mesh[] = [];
  private scanned = -1;
  /** This frame: draw the contour (an occluder overlaps the hero), and where (0..1 rectangle). */
  private active = false;
  private readonly area = new Vector4();
  /** This frame: giants before the hero or a find, and the others. */
  private covering: Giant[] = [];
  private aside: Giant[] = [];

  /**
   * `heroBounds` writes a world sphere around the hero and her weapon; without it every frame is
   * treated as possibly occluded (no skipping, whole screen).
   */
  constructor(
    private readonly scene: Scene, private readonly camera: PerspectiveCamera, private readonly heroBounds?: (out: Sphere) => Sphere,
    /** Fills spheres around living enemies (nearest first) and returns how many. */
    private readonly enemyBounds?: (out: Sphere[]) => number,
    /** Fills spheres around hidden finds near the hero and returns how many. */
    private readonly lootBounds?: (out: Sphere[]) => number,
    /** Living giants (`isGiant`). */
    private readonly giants?: () => readonly Giant[],
  ) {
    super();
    this.needsSwap = false;
    this.material.uniforms.tHero!.value = this.heroDepth.depthTexture;
    this.material.uniforms.tEnemy!.value = this.enemyDepth.depthTexture;
    this.material.uniforms.tLoot!.value = this.lootDepth.depthTexture;
    this.material.uniforms.tOccluder!.value = this.occluderDepth.depthTexture;
  }

  resizeMasks(width: number, height: number, dpr: number, scale: number): void {
    this.heroDepth.setSize(Math.max(1, Math.round(width * dpr * scale)), Math.max(1, Math.round(height * dpr * scale)));
    this.occluderDepth.setSize(this.heroDepth.width, this.heroDepth.height);
    this.enemyDepth.setSize(this.heroDepth.width, this.heroDepth.height);
    this.lootDepth.setSize(this.heroDepth.width, this.heroDepth.height);
    // Constant CSS-pixel width on both profiles and at different DPRs.
    this.material.uniforms.stepUv!.value.set(1.25 / width, 1.25 / height);
  }

  /** Occluder masks with their per-object boxes (BatchSet.occluderMesh). */
  private scan(): void {
    this.masks = [];
    this.scene.traverse((o: Object3D) => {
      if ((o as Mesh).isMesh && o.layers.isEnabled(OCCLUDER_LAYER) && Array.isArray(o.userData.boxes)) this.masks.push(o as Mesh);
    });
  }

  /**
   * Which masks have a box in front of the hero that overlaps her screen rectangle. Fills `area`
   * with that rectangle (padded by the contour width); returns the masks, or null if none.
   */
  private occluding(): Mesh[] | null {
    if (!this.heroBounds) {
      this.area.set(0, 0, 1, 1);
      return this.masks.length ? this.masks : null;
    }
    const camPos = cam.setFromMatrixPosition(this.camera.matrixWorld);
    const giants = this.giants?.() ?? [];
    this.covering = [];
    // Screen rectangles to test: the hero, then the enemies.
    const spheres: Sphere[] = [this.heroBounds(bounds)];
    const n = this.enemyBounds ? this.enemyBounds(this.enemySpheres) : 0;
    for (let i = 0; i < n; i++) spheres.push(this.enemySpheres[i]!);
    this.lootN = this.lootBounds ? this.lootBounds(this.lootSpheres) : 0;
    for (let i = 0; i < this.lootN; i++) spheres.push(this.lootSpheres[i]!);
    const hits: Mesh[] = [];
    this.area.set(Infinity, Infinity, -Infinity, -Infinity);
    for (const s of spheres) {
      const r = s === bounds ? heroRect : enemyRect;
      if (!sphereRect(s, this.camera, r)) continue;
      if (r.z < 0 || r.x > 1 || r.w < 0 || r.y > 1) continue;
      const far = camPos.distanceTo(s.center) + s.radius;
      let covered = false;
      for (const m of this.masks) {
        if (!m.visible) continue;
        for (const b of m.userData.boxes as Box3[]) {
          if (b.distanceToPoint(camPos) > far) continue;
          boxRect(b, this.camera, rect);
          if (rect.x > r.z || rect.z < r.x || rect.y > r.w || rect.w < r.y) continue;
          if (!hits.includes(m)) hits.push(m);
          covered = true;
          break;
        }
      }
      // An enemy's own body is no cover for it, and enemies share one depth: giants count for the hero and finds only.
      if (s === bounds || this.lootSpheres.includes(s)) for (const g of giants) {
        if (g.box.distanceToPoint(camPos) > far) continue;
        boxRect(g.box, this.camera, rect);
        if (rect.x > r.z || rect.z < r.x || rect.y > r.w || rect.w < r.y) continue;
        if (!this.covering.includes(g)) this.covering.push(g);
        covered = true;
      }
      if (covered) this.area.set(Math.min(this.area.x, r.x), Math.min(this.area.y, r.y), Math.max(this.area.z, r.z), Math.max(this.area.w, r.w));
    }
    this.aside = giants.filter((g) => !this.covering.includes(g));
    if (!hits.length && !this.covering.length) return null;
    const pad = 0.01;
    this.area.set(Math.max(0, this.area.x - pad), Math.max(0, this.area.y - pad), Math.min(1, this.area.z + pad), Math.min(1, this.area.w + pad));
    return hits;
  }

  prepare(renderer: WebGLRenderer): void {
    if (this.scanned < 0 || ++this.scanned > 120) { this.scan(); this.scanned = 0; }
    this.camera.updateMatrixWorld();
    const hits = this.occluding();
    this.active = hits !== null && this.area.z > this.area.x && this.area.w > this.area.y;
    if (!this.active) return;
    this.material.uniforms.near!.value = this.camera.near;
    this.material.uniforms.far!.value = this.camera.far;
    this.material.uniforms.fill!.value = this.covering.length ? 0.6 : 0;
    const target = renderer.getRenderTarget();
    const clear = renderer.getClearColor(new Color()), alpha = renderer.getClearAlpha();
    const background = this.scene.background, override = this.scene.overrideMaterial;
    const layers = this.camera.layers.mask, shadows = renderer.shadowMap.autoUpdate;
    const skipped = this.masks.filter((m) => m.visible && !hits!.includes(m));
    try {
      this.scene.background = null;
      this.scene.overrideMaterial = this.depthMaterial;
      renderer.shadowMap.autoUpdate = false;
      renderer.setClearColor(0x000000, 0);
      for (const m of skipped) m.visible = false;
      const passes: Array<[number, WebGLRenderTarget]> = [[HERO_LAYER, this.heroDepth]];
      if (this.enemyBounds) passes.push([ENEMY_LAYER, this.enemyDepth]);
      // The find mask is cleared even when no find is near, so an old contour never stays behind.
      if (this.lootBounds) passes.push([LOOT_LAYER, this.lootDepth]);
      passes.push([OCCLUDER_LAYER, this.occluderDepth]);
      for (const [layer, depth] of passes) {
        this.camera.layers.set(layer);
        if (layer === OCCLUDER_LAYER) for (const g of this.aside) g.root.visible = false;
        renderer.setRenderTarget(depth);
        this.scissor(depth, renderer);
        renderer.clear();
        // Only a giant covers her: enemies need no contour, their cleared mask is enough.
        if (layer !== ENEMY_LAYER || hits!.length) renderer.render(this.scene, this.camera);
        depth.scissorTest = false;
      }
    } finally {
      for (const m of skipped) m.visible = true;
      for (const g of this.aside) g.root.visible = true;
      this.camera.layers.mask = layers;
      this.scene.overrideMaterial = override;
      this.scene.background = background;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.setRenderTarget(target);
      renderer.setClearColor(clear, alpha);
    }
  }

  /** Limits drawing into `target` to this frame's area. */
  private scissor(target: WebGLRenderTarget, renderer: WebGLRenderer): void {
    const w = target.width, h = target.height, a = this.area;
    target.scissor.set(Math.floor(a.x * w), Math.floor(a.y * h), Math.ceil((a.z - a.x) * w) + 1, Math.ceil((a.w - a.y) * h) + 1);
    target.scissorTest = true;
    renderer.setRenderTarget(target);
  }

  override render(renderer: WebGLRenderer, _writeBuffer: WebGLRenderTarget, readBuffer: WebGLRenderTarget): void {
    if (!this.active) return;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    this.scissor(readBuffer, renderer);
    this.quad.render(renderer);
    readBuffer.scissorTest = false;
    renderer.autoClear = auto;
  }

  override dispose(): void {
    this.heroDepth.dispose(); this.enemyDepth.dispose(); this.lootDepth.dispose(); this.occluderDepth.dispose(); this.depthMaterial.dispose();
    this.material.dispose(); this.quad.dispose();
  }
}
