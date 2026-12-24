// The clothes the tailor cuts from the ghoul's body: they stay outside the skin, move with it, and are sewn once.
import { readFileSync } from 'node:fs';
import { Bone, BufferAttribute, BufferGeometry, Group, Matrix4, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { EnemyKind } from '../../data/enemies';
import type { LitMaterial } from '../materials';
import type { GearKit } from './kit';
import { sculpt } from './sculpt';
import { CYBER, FEST, REVUE } from './tables';
import { above, below, bodyShape, dress, hold, neckline, sleeveless, stripe, Tailor } from './tailor';

interface Gltf {
  nodes: Array<{ name?: string; mesh?: number; children?: number[] }>;
  skins: Array<{ joints: number[]; inverseBindMatrices: number }>;
  meshes: Array<{ primitives: Array<{ indices: number; material: number; attributes: Record<string, number> }> }>;
  accessors: Array<{ bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean }>;
  bufferViews: Array<{ byteOffset?: number; byteStride?: number }>;
  materials: Array<{ name: string }>;
}

/** The shared ghoul body in its bind pose, without a loader (no DOM here): skin and rags on one skeleton. */
function ghoul(): Group {
  const b = readFileSync(new URL('../../../assets/characters/zombie.glb', import.meta.url)), n = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + n).toString('utf8')) as Gltf, bin = 28 + n;
  const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const read = (i: number): number[] => {
    const a = g.accessors[i]!, v = g.bufferViews[a.bufferView]!, k = SIZE[a.type]!, wide = a.componentType === 5126 || a.componentType === 5125 ? 4 : a.componentType === 5123 ? 2 : 1;
    const at = bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? k * wide, out: number[] = [];
    for (let e = 0; e < a.count; e++) for (let c = 0; c < k; c++) {
      const o = at + e * step + c * wide;
      out.push(a.componentType === 5126 ? b.readFloatLE(o) : a.componentType === 5125 ? b.readUInt32LE(o) : wide === 2 ? b.readUInt16LE(o) / (a.normalized ? 65535 : 1) : b.readUInt8(o) / (a.normalized ? 255 : 1));
    }
    return out;
  };
  const skin = g.skins[0]!, inv = read(skin.inverseBindMatrices);
  const inverses = skin.joints.map((_, i) => new Matrix4().fromArray(inv, i * 16));
  const bones = skin.joints.map((j, i) => { const o = new Bone(); o.name = g.nodes[j]!.name!; inverses[i]!.clone().invert().decompose(o.position, o.quaternion, o.scale); return o; });
  const model = new Group(), skeleton = new Skeleton(bones, inverses);
  model.add(...bones);
  for (const m of g.meshes) for (const p of m.primitives) {
    const name = g.materials[p.material]!.name;
    if (name === 'eyes') continue;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(read(p.attributes.POSITION!)), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(read(p.attributes.NORMAL!)), 3));
    geo.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(read(p.attributes.JOINTS_0!)), 4));
    geo.setAttribute('skinWeight', new BufferAttribute(new Float32Array(read(p.attributes.WEIGHTS_0!)), 4));
    geo.setIndex(read(p.indices));
    const mesh = new SkinnedMesh(geo, new MeshBasicMaterial({ name }));
    model.add(mesh);
    mesh.bind(skeleton, new Matrix4());
  }
  model.updateMatrixWorld(true);
  return model;
}

const kit = {} as GearKit, wool = new MeshBasicMaterial() as unknown as LitMaterial;
const model = ghoul(), body = bodyShape(model);
const VEST = { mat: 0xd8641c, keep: [above(1.0), below(1.6), sleeveless(0.2), neckline(1.5, 0.06, 0.1)], pad: 0.02, drape: 4 };
const points = (g: BufferGeometry): Vector3[] => { const p = g.getAttribute('position'); return Array.from({ length: p.count }, (_, i) => new Vector3().fromBufferAttribute(p, i)); };

describe('Tailor', () => {
  const vest = new Tailor(body, kit).cut(VEST).finish().get('cloth')!;

  it('cuts cloth where the pattern says, outside the body', () => {
    const p = points(vest), n = vest.getAttribute('normal');
    expect(p.length).toBeGreaterThan(300);
    for (const q of p) { expect(q.y).toBeGreaterThan(0.93); expect(q.y).toBeLessThan(1.65); }
    // Seen from outside, the cloth comes before the skin (level rays towards the spine at belly height).
    let checked = 0;
    p.forEach((q, i) => {
      const out = new Vector3(n.getX(i), 0, n.getZ(i));
      if (q.y < 1.05 || q.y > 1.25 || out.length() < 0.9 || out.dot(new Vector3(q.x, 0, q.z + 0.03)) < 0) return;
      out.normalize();
      const from = q.clone().addScaledVector(out, 0.2), hit = body.ray(from, out.clone().negate());
      if (!hit) return;
      checked++;
      expect(hit.p.distanceTo(from), `at ${q.toArray().map((v) => v.toFixed(3)).join()}`).toBeGreaterThan(0.2);
    });
    expect(checked).toBeGreaterThan(50);
  });

  it('gives every vertex full weights on bones of the body', () => {
    const w = vest.getAttribute('skinWeight'), s = vest.getAttribute('skinIndex');
    const bones = (model.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh).skeleton.bones.length;
    for (let i = 0; i < w.count; i++) {
      expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 3);
      for (const k of [s.getX(i), s.getY(i), s.getZ(i), s.getW(i)]) expect(k).toBeLessThan(bones);
    }
  });

  it('paints a narrow band all the way round', () => {
    const g = new Tailor(body, kit).cut({ ...VEST, trim: [[stripe(1.12, 0.01), 0xffffff]] }).finish().get('cloth')!;
    const p = points(g), c = g.getAttribute('color'), seen = new Set<number>();
    p.forEach((q, i) => { if (Math.abs(q.y - 1.12) < 0.03 && c.getZ(i) > 0.4) seen.add(Math.floor(((Math.atan2(q.x, q.z + 0.03) + Math.PI) / (Math.PI * 2)) * 12)); });
    expect(seen.size).toBeGreaterThanOrEqual(12);
  });

  it('keeps a second layer above the first', () => {
    const t = new Tailor(body, kit).cut(VEST), under = t.on({ y: 1.15, from: 'back' }).p.z;
    t.cut({ mat: 0x202020, keep: [above(1.1), below(1.2), sleeveless(0.2)], pad: 0.001 });
    expect(t.on({ y: 1.15, from: 'back' }).p.z).toBeLessThan(under - 0.003);
  });
});

describe('dress', () => {
  it('sews an outfit once and hands every body the same geometry on its own skeleton', () => {
    let sewn = 0;
    const sew = (t: Tailor): void => { sewn++; t.cut(VEST); };
    const a = dress(model, 'test', kit, wool, true, sew), b = dress(model, 'test', kit, wool, true, sew);
    expect(sewn).toBe(1);
    expect(a[0]!.geometry).toBe(b[0]!.geometry);
    expect(a[0]!.skeleton).toBe((model.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh).skeleton);
  });

  it('names a body shape for every mesh, so a pooled body never keeps clothes cut for another', () => {
    const mesh = model.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh, shapes = new Map<BufferGeometry, string>();
    for (const kind of Object.keys({ ...FEST, ...REVUE, ...CYBER }) as EnemyKind[]) {
      const shape = sculpt(model, kind), known = shapes.get(mesh.geometry);
      if (known) expect(shape).toBe(known); else expect([...shapes.values()], kind).not.toContain(shape);
      shapes.set(mesh.geometry, shape);
    }
    // The Zecher shirt is shared by the Schlurfer and the Speier, whose belly needs its own cut.
    expect(FEST.walker).toBe(FEST.spitter);
    const cut = (kind: EnemyKind): BufferGeometry => { sculpt(model, kind); return dress(model, 'shirt', kit, wool, true, (t) => t.cut(VEST))[0]!.geometry; };
    const far = (g: BufferGeometry): number => Math.max(...points(g).map((p) => p.z));
    expect(far(cut('spitter'))).toBeGreaterThan(far(cut('walker')) + 0.05);
    sculpt(model, null);
  });

  it('holds a rigid piece at its place in the bind pose', () => {
    const g = new Group(), at = new Vector3(0.1, 1.2, 0.2);
    hold(model, 'spine_03', g, at);
    model.updateMatrixWorld(true);
    expect(g.getWorldPosition(new Vector3()).distanceTo(at)).toBeLessThan(0.002);
  });
});
