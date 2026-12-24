import { Box3, Group, Mesh, PerspectiveCamera, Scene, type Sphere, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { type Giant, giantBox, HeroOutline, isGiant } from './hero-outline';
import { OCCLUDER_LAYER } from './layers';

/** Runs `prepare` for a giant at z (hero at 0, camera south of the hero) and returns which roots each pass drew. */
function passes(zs: number[]): boolean[][] | null {
  const scene = new Scene(), camera = new PerspectiveCamera(36, 1.6, 0.5, 120);
  camera.position.set(0, 13, 13);
  camera.lookAt(0, 0, 0);
  const giants: Giant[] = zs.map((z) => ({ root: new Group().add(new Mesh()), box: giantBox('koloss', 0, 0, z, new Box3()) }));
  const drawn: boolean[][] = [];
  const nothing = (): void => undefined;
  const renderer = {
    shadowMap: { autoUpdate: false }, getRenderTarget: () => null, setRenderTarget: nothing, setClearColor: nothing, clear: nothing,
    getClearColor: (c: unknown) => c, getClearAlpha: () => 1,
    render: () => { if (camera.layers.mask === 1 << OCCLUDER_LAYER) drawn.push(giants.map((g) => g.root.visible)); },
  } as unknown as WebGLRenderer;
  const outline = new HeroOutline(scene, camera, (o: Sphere) => o.set(o.center.set(0, 1.1, 0), 3.5), undefined, undefined, () => giants);
  outline.prepare(renderer);
  expect(giants.every((g) => g.root.visible)).toBe(true);
  return drawn.length ? drawn : null;
}

describe('hero contour behind giants (K16)', () => {
  it('counts the four huge bodies and no normal one', () => {
    const kinds = Object.values(ENEMIES).filter((e) => isGiant(e.body)).map((e) => e.kind).sort();
    expect(kinds).toEqual(['bauherr', 'rex', 'uhrwerkgross', 'volkskoloss', 'weltzeituhr']);
  });

  it('draws only a giant in front of the hero, and nothing without one', () => {
    expect(passes([3])).toEqual([[true]]);
    expect(passes([-25])).toBeNull();
    expect(passes([3, -25])).toEqual([[true, false]]);
    expect(passes([])).toBeNull();
  });
});
