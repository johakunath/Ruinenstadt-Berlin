// The Schlurfer's own body (tools/blender/ghoul_build.py) must keep the ghoul skeleton: same joints in the same rest
// turn (the clips only turn bones), the material names the game tints by, and the shared body's triangle budget.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Node { name?: string; rotation?: number[]; translation?: number[]; children?: number[]; mesh?: number; skin?: number }
interface Gltf {
  nodes: Node[];
  skins: Array<{ joints: number[] }>;
  meshes: Array<{ primitives: Array<{ indices: number; material: number; attributes: Record<string, number> }> }>;
  accessors: Array<{ count: number }>;
  materials: Array<{ name: string }>;
}

function glb(name: string): Gltf {
  const b = readFileSync(new URL(`../../assets/characters/${name}.glb`, import.meta.url));
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as Gltf;
}
const joints = (g: Gltf): Map<string, Node> => new Map(g.skins[0]!.joints.map((i) => [g.nodes[i]!.name!, g.nodes[i]!]));
const triangles = (g: Gltf): number => g.meshes.reduce((s, m) => s + m.primitives.reduce((t, p) => t + g.accessors[p.indices]!.count / 3, 0), 0);

describe('body-walker.glb', () => {
  const own = glb('body-walker'), shared = glb('zombie');

  it('has the joints of zombie.glb in the same rest turn', () => {
    const a = joints(own), b = joints(shared);
    expect([...a.keys()].sort()).toEqual([...b.keys()].sort());
    for (const [name, n] of b) {
      const p = a.get(name)!.rotation ?? [0, 0, 0, 1], q = n.rotation ?? [0, 0, 0, 1];
      const dot = Math.abs(p.reduce((s, v, i) => s + v * q[i]!, 0));
      expect(dot, name).toBeGreaterThan(0.99999);
    }
  });

  it('keeps hips and legs where the walk cycle plants the feet, and has longer arms', () => {
    const a = joints(own), b = joints(shared);
    const len = (n: Node): number => Math.hypot(...(n.translation ?? [0, 0, 0]));
    for (const name of ['pelvis', 'calf_l', 'calf_r', 'foot_l', 'foot_r']) expect(len(a.get(name)!), name).toBeCloseTo(len(b.get(name)!), 3);
    for (const name of ['hand_l', 'hand_r']) expect(len(a.get(name)!), name).toBeGreaterThan(len(b.get(name)!) * 1.1);
  });

  it('uses the material names the game tints, in three draw calls, within the shared body\'s triangles', () => {
    const prims = own.meshes.flatMap((m) => m.primitives);
    expect(prims.map((p) => own.materials[p.material]!.name).sort()).toEqual(['cloth', 'eyes', 'skin']);
    expect(triangles(own)).toBeLessThanOrEqual(triangles(shared));
    // One set of four weights per vertex.
    for (const p of prims) expect(p.attributes.JOINTS_1, 'more than four bones per vertex').toBeUndefined();
  });
});
