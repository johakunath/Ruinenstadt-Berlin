// Dev tool page: one enemy body through the poses that show clothing faults (walk phases, blow, stagger), one row
// per camera side. Never part of the game build.
//   /tools/pose-check.html?kind=hauptmann[&views=front,back&zoom=1&w=250&h=330&clay=1&own=0]
import { Color, DirectionalLight, HemisphereLight, MeshStandardMaterial, PerspectiveCamera, Scene, WebGLRenderer, type Mesh } from 'three';
import { ENEMIES, type EnemyKind } from '../src/data/enemies';
import { loadCharacters } from '../src/render/characters';
import { EnemyView, ownKind } from '../src/render/enemies';
import { kitReady } from '../src/render/kit-atlas';
import { LOOK } from '../src/render/looks';
import { Materials } from '../src/render/materials';
import { PROFILES } from '../src/render/profile';
import { spawnEnemy } from '../src/sim/enemies';
import { createSim } from '../src/sim/sim';
import type { EnemyState } from '../src/sim/types';

const q = new URLSearchParams(location.search);
/** State, share of the state's time (walk: share of the cycle). */
const POSES: Array<[EnemyState, number, boolean]> = [
  ['chase', 0, false], ['chase', 0, true], ['chase', 0.25, true], ['chase', 0.5, true], ['chase', 0.75, true],
  ['windup', 0.6, false], ['windup', 1, false], ['strike', 1, false], ['recover', 0.5, false], ['stagger', 0.4, false],
];
const VIEWS: Record<string, [number, number, number]> = {
  front: [2.2, 1.7, 5.4], back: [-2.2, 1.7, -5.4], left: [5.8, 1.4, 0.4], right: [-5.8, 1.4, 0.4], game: [0, 6, 5.4],
};

async function main(): Promise<void> {
  const kind = (q.get('kind') ?? 'feldwebel') as EnemyKind;
  const views = (q.get('views') ?? 'front,back').split(',');
  const W = Number(q.get('w') ?? 250), H = Number(q.get('h') ?? 330), zoom = Number(q.get('zoom') ?? 1);
  const poses = q.get('poses') ? q.get('poses')!.split(',').map((i) => POSES[Number(i)]!) : POSES;
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W * poses.length, H * views.length, false);
  canvas.style.width = `${W * poses.length}px`;
  const materials = new Materials(LOOK, PROFILES.qualitaet);
  const assets = await loadCharacters(materials, true);
  const scene = new Scene();
  scene.background = new Color(0x3a464c);
  scene.add(new HemisphereLight(0xdfeeff, 0x4a4030, 2.4));
  const sun = new DirectionalLight(0xfff0d8, 2.6);
  scene.add(sun);
  const sim = createSim({ empty: true });
  const def = ENEMIES[kind];
  const own = q.get('own') === '0' ? undefined : ownKind(kind);
  const make = () => {
    const e = spawnEnemy(sim, 0, 0, kind);
    e.facing = e.pfacing = 0;
    const v = new EnemyView(assets, materials, def.body, false, { own, gdr: q.get('gdr') === '1' });
    const dress = (x: typeof e): void => v.assign(x, q.get('neon') === '1', q.get('revue') === '1' ? 'revue' : q.get('fest') === '1' ? 'fest' : null);
    // `was=walker`: a pooled body that was another kind before, as in the game.
    const was = q.get('was') as EnemyKind | null;
    if (was) dress({ ...e, kind: was, def: ENEMIES[was] });
    dress(e);
    return { e, v };
  };
  // What the clothes and gear cost: time of the first dressing (built) and of a second body (shared), draws, triangles.
  const cost = (): string => {
    const t0 = performance.now(), a = make().v, t1 = performance.now();
    make();
    const t2 = performance.now();
    let draws = 0, tris = 0, gear = 0, gearTris = 0;
    a.root.traverseVisible((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const n = (m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3;
      draws++; tris += n;
      if (!(m as { isSkinnedMesh?: boolean }).isSkinnedMesh || m.userData.wear) { gear++; gearTris += n; }
    });
    return `${kind}: ${draws} draws (gear ${gear}), ${tris} triangles (gear ${gearTris}), first ${(t1 - t0).toFixed(0)} ms, next ${(t2 - t1).toFixed(0)} ms`;
  };
  console.info(`[cost] ${cost()}`);
  await new Promise((r) => setTimeout(r, Number(q.get('wait') ?? 600)));
  await kitReady();
  const clay = q.get('clay') === '1' ? new MeshStandardMaterial({ color: 0xb8b0a8, roughness: 0.9 }) : null;
  const cam = new PerspectiveCamera(26, W / H, 0.1, 80);
  renderer.setScissorTest(true);
  poses.forEach(([state, f, walk], i) => {
    const { e, v } = make();
    e.state = state;
    e.staggerDur = 0.6;
    e.stateT = f * (state === 'windup' ? def.windup : state === 'strike' ? def.active : state === 'recover' ? def.recovery : state === 'stagger' ? 0.6 : 0);
    e.speed = walk ? 1.15 * def.scale : 0;
    scene.add(v.root);
    const steps = 30 + Math.round(walk ? f * 1.33 * 30 : 0);
    for (let s = 0; s < steps; s++) v.update(e, 0, 1 / 30, false, 0);
    if (clay) v.root.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).material = clay; });
    const size = def.scale / zoom;
    views.forEach((name, j) => {
      const p = VIEWS[name]!;
      cam.position.set(p[0] * size, p[1] * size, p[2] * size);
      cam.lookAt(0, (name === 'game' ? 0.7 : Number(q.get('cy') ?? 1)) * def.scale, 0);
      sun.position.set(p[0] + 3, 5, p[2]);
      renderer.setViewport(i * W, (views.length - 1 - j) * H, W, H);
      renderer.setScissor(i * W, (views.length - 1 - j) * H, W, H);
      renderer.render(scene, cam);
    });
    scene.remove(v.root);
    sim.enemies.length = 0;
  });
  document.title = `done ${kind}`;
}
void main();
