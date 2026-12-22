"""Builds the Schlurfer's own body (assets/characters/body-walker.glb) from the sculpt in `ghoul_sculpt.py`.

    blender -b --python tools/blender/ghoul_build.py -- [--h 0.003] [--tris 4100] [--tex 1024] [--out x.glb] [--blend x.blend]

Steps: sculpt (cached in assets-src/blender/ghoul/ by source hash) -> low mesh (decimate, denser at head and hands) ->
bake colour, occlusion and normals -> weights from zombie.glb (nearest surface) -> teeth, claws, hair, rags ->
longer forearms and fingers (mesh and bones alike; the clips only turn bones) -> export.

Materials: `skin` and `cloth` (the game tints both per body) share one atlas; its lowest eighth holds the swatches of
the loose parts (rag, hair, claw, tooth). `eyes` glows in the game.
"""
import argparse
import hashlib
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import ghoul_sculpt as G  # noqa: E402
from sdf import noise, ridged, step  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--h", type=float, default=0.003)
ap.add_argument("--tris", type=int, default=4380)
ap.add_argument("--tex", type=int, default=1024)
ap.add_argument("--out", default=f"{ROOT}/assets/characters/body-walker.glb")
ap.add_argument("--tip", type=float, default=26, help="degrees the skull is tipped back on the neck")
ap.add_argument("--head", type=float, default=1.14, help="skull size: the game camera is far away")
ap.add_argument("--bulk", type=float, default=0.0055, help="m the limbs are thickened")
ap.add_argument("--sat", type=float, default=1.24)
ap.add_argument("--gamma", type=float, default=1.12)
ap.add_argument("--gain", type=float, default=0.93)
ap.add_argument("--blend", default="")
a = ap.parse_args(argv)
WORK = f"{ROOT}/assets-src/blender/ghoul"
os.makedirs(WORK, exist_ok=True)
BAND = 0.125  # share of the atlas under the body's islands
T0 = time.time()
rng = np.random.default_rng(1906)


def log(*x):
    print("GHOUL %5.1fs" % (time.time() - T0), *x, flush=True)


# ------------------------------------------------------------------ sculpt, cached
def digest(*parts):
    return hashlib.sha1("\n".join(map(str, parts)).encode()).hexdigest()[:10]


def source(name):
    return open(f"{HERE}/{name}.py", encoding="utf8").read()


def cached(name, key, make):
    """Arrays from assets-src/blender/ghoul/<name>-<key>.npz, made once per key."""
    path = f"{WORK}/{name}-{key}.npz"
    if not os.path.exists(path):
        for f in os.listdir(WORK):  # only the newest of a kind stays
            if f.startswith(name + "-") and f.endswith(".npz"):
                os.remove(f"{WORK}/{f}")
        np.savez(path, *make())
    z_ = np.load(path)
    return [z_[k] for k in z_.files]


shape_src, paint_src = source("ghoul_sculpt").split("def paint(")
k_shape = digest(source("sdf"), shape_src, paint_src.split("def cavity(")[1], a.h)
V, Q, CLOTH, NOR = cached("shape", k_shape, lambda: G.sculpt(a.h))
k_paint = digest(k_shape, paint_src)
COL, = cached("paint", k_paint, lambda: [G.paint(V, Q, CLOTH, NOR)])
log("sculpt", len(V), "verts")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f"{ROOT}/assets/characters/zombie.glb")
scene = bpy.context.scene
arm = next(o for o in scene.objects if o.type == "ARMATURE")
for m in bpy.data.materials:
    m.name = "old-" + m.name  # the new materials must be called exactly skin, cloth and eyes
old = max((o for o in scene.objects if o.type == "MESH" and not o.name.startswith(("Icosphere", "Eyes"))), key=lambda o: len(o.data.vertices))


def add_mesh(name, v, faces, mats=()):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(v).tolist(), [], [list(map(int, f)) for f in faces])
    me.update()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def only(*objs):
    for o in scene.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[-1]


def to_linear(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


# ------------------------------------------------------------------ low mesh and bakes, cached
high = add_mesh("high", V, Q)
attr = high.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")


def vertex_ao():
    """Occlusion per sculpt vertex, with nothing else in the scene (a coincident low mesh would shadow it in patches)."""
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.world = scene.world or bpy.data.worlds.new("w")
    scene.world.light_settings.distance = 0.16
    for o in scene.objects:
        o.hide_render = o is not high
    only(high)
    scene.render.bake.target = "VERTEX_COLORS"
    bpy.ops.object.bake(type="AO")
    scene.render.bake.target = "IMAGE_TEXTURES"
    px = np.empty(len(V) * 4, np.float32)
    attr.data.foreach_get("color", px)
    log("occlusion")
    return [px.reshape(-1, 4)[:, 0]]


AO, = cached("ao", k_shape, vertex_ao)
SHADED = to_linear(COL) * (1 - 0.86 * (1 - np.clip(AO, 0, 1)) ** 0.8)[:, None]
attr.data.foreach_set("color", np.c_[SHADED, np.ones(len(COL))].astype(np.float32).ravel())


def make_low():
    """Decimated copy with packed UVs: vertices, triangles, UV per corner."""
    low = high.copy()
    low.data = high.data.copy()
    low.name = "body"
    scene.collection.objects.link(low)
    x, z = np.abs(V[:, 0]), V[:, 2]
    dense = 0.12 + 0.84 * step(1.56, 1.63, z) * step(0.12, 0.10, x) + 0.55 * step(0.70, 0.76, x) + 0.30 * step(0.10, 0.04, z)
    dense = dense + 0.22 * step(0.20, 0.14, x) * step(1.10, 1.16, z) * step(1.52, 1.48, z)
    dense = np.clip(dense * (1 - 0.6 * CLOTH), 0.03, 1)
    vg = low.vertex_groups.new(name="dense")
    for lo_ in np.linspace(0, 1, 24)[:-1]:
        ids = np.nonzero((dense >= lo_) & (dense < lo_ + 1 / 23))[0]
        if len(ids):
            vg.add(ids.tolist(), float(lo_ + 0.5 / 23), "REPLACE")
    only(low)
    dec = low.modifiers.new("dec", "DECIMATE")
    dec.ratio = a.tris / (2 * len(Q))
    dec.vertex_group = "dense"
    dec.vertex_group_factor = 0.35  # 0.5 stalls the decimate at 37,000 triangles
    bpy.ops.object.modifier_apply(modifier=dec.name)
    log("decimated")
    low.vertex_groups.clear()
    low.data.color_attributes.remove(low.data.color_attributes["Col"])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.uv.smart_project(angle_limit=1.22, island_margin=0.0, area_weight=0.3)
    bpy.ops.object.mode_set(mode="OBJECT")
    # The head gets twice the texture area of the rest (portraits, reveals), then everything is packed by outline.
    lay = low.data.uv_layers[0]
    for p in low.data.polygons:
        c = p.center
        if c.z > 1.555 and abs(c.x) < 0.1 and (c.z > 1.61 or c.y < -0.02):
            for li in p.loop_indices:
                lay.data[li].uv = lay.data[li].uv * 1.45
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.context.scene.tool_settings.use_uv_select_sync = True
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, rotate_method="ANY", scale=True, margin_method="ADD", margin=0.0018, shape_method="CONCAVE")  # FRACTION packs again and again (45 s)
    bpy.ops.object.mode_set(mode="OBJECT")
    uv = low.data.uv_layers[0]
    uv.name = "UVMap"
    co = np.empty(len(uv.data) * 2, np.float32)
    uv.data.foreach_get("uv", co)
    co = co.reshape(-1, 2)
    co[:, 1] = BAND + 0.004 + co[:, 1] * (1 - BAND - 0.006)
    uv.data.foreach_set("uv", co.ravel())
    log("low", len(low.data.polygons), "triangles")
    if len(low.data.polygons) > a.tris * 1.02:
        sys.exit("GHOUL Error: the decimate stalled above --tris")
    out = [np.array([v.co[:] for v in low.data.vertices]), np.array([p.vertices[:] for p in low.data.polygons]), np.array([l.uv[:] for l in low.data.uv_layers[0].data])]
    bpy.data.objects.remove(low)
    return out


low_src = source("ghoul_build").split("def make_low():")[1].split("# -----")[0]
k_low = digest(k_shape, low_src, a.tris, a.tex)
lv, lf, luv = cached("low", k_low, make_low)
low = add_mesh("body", lv, lf)
low.data.uv_layers.new(name="UVMap").data.foreach_set("uv", luv.astype(np.float32).ravel())

# ------------------------------------------------------------------ bakes
mat_h = bpy.data.materials.new("high")
mat_h.use_nodes = True
nt = mat_h.node_tree
bsdf = nt.nodes["Principled BSDF"]
c_node = nt.nodes.new("ShaderNodeVertexColor")
c_node.layer_name = "Col"
geo = nt.nodes.new("ShaderNodeNewGeometry")
fine = nt.nodes.new("ShaderNodeTexNoise")
fine.inputs["Scale"].default_value = 170
fine.inputs["Detail"].default_value = 5
nt.links.new(geo.outputs["Position"], fine.inputs["Vector"])
bump = nt.nodes.new("ShaderNodeBump")
bump.inputs["Distance"].default_value = 0.0011
bump.inputs["Strength"].default_value = 0.55
nt.links.new(fine.outputs["Fac"], bump.inputs["Height"])
nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
emit = nt.nodes.new("ShaderNodeEmission")
nt.links.new(c_node.outputs["Color"], emit.inputs["Color"])
high.data.materials.clear()
high.data.materials.append(mat_h)

mat_b = bpy.data.materials.new("bake")
mat_b.use_nodes = True
tex = mat_b.node_tree.nodes.new("ShaderNodeTexImage")
mat_b.node_tree.nodes.active = tex
low.data.materials.clear()
low.data.materials.append(mat_b)

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.use_denoising = False
bk = scene.render.bake
bk.use_selected_to_active = True
bk.cage_extrusion = 0.009
bk.max_ray_distance = 0.022
bk.margin = 6
only(high, low)
out_node = nt.nodes["Material Output"]


def bake(kind, samples, colour):
    img = bpy.data.images.new(kind, a.tex, a.tex, alpha=False, float_buffer=not colour)
    if not colour:
        img.colorspace_settings.name = "Non-Color"
    tex.image = img
    scene.cycles.samples = samples
    nt.links.new((emit if kind == "EMIT" else bsdf).outputs[0], out_node.inputs["Surface"])
    bpy.ops.object.bake(type=kind)
    px = np.empty(a.tex * a.tex * 4, np.float32)
    img.pixels.foreach_get(px)
    log("bake", kind)
    return px.reshape(a.tex, a.tex, 4)[:, :, :3].copy()




normal, = cached("relief", k_low, lambda: [bake("NORMAL", 2, False)])
colour, = cached("colour", digest(k_low, k_paint, source("ghoul_build").split("SHADED = ")[1].split("\n")[0]), lambda: [bake("EMIT", 1, True)])
colour, normal = colour.copy(), normal.copy()
bpy.data.objects.remove(high)
hit = colour.max(2) > 0.004

# Grade: the game multiplies skin and cloth by a muted tint and lights them dimly, so the painting is lighter and more
# saturated than the look it gives (mean near the old body's 0.6).
g_ = np.where(colour <= 0.0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - 0.055)
lum = g_ @ np.array([0.30, 0.55, 0.15])
g_ = lum[:, :, None] + (g_ - lum[:, :, None]) * a.sat
g_ = np.clip(g_, 0, 1) ** a.gamma * a.gain
colour = to_linear(np.clip(g_, 0, 1))

# ------------------------------------------------------------------ swatches of the loose parts (lowest eighth)
N = a.tex
bh = int(N * BAND)
yy, xx = np.mgrid[0:bh, 0:N]
u, w = xx / N, yy / bh
SW = {"rag": (0.0, 0.62), "hair": (0.63, 0.76), "claw": (0.77, 0.88), "tooth": (0.89, 1.0)}
p2 = np.stack([u.ravel() * 8, w.ravel(), np.zeros(u.size)], 1)


def nz(freq, octv, seed):
    return noise(p2, freq, octv, seed).reshape(bh, N)


# Rag: rough weave, darker and dirtier to the frayed end (u runs along the strip).
t = np.clip(u / 0.62, 0, 1)
weave = 0.5 + 0.25 * np.sin(xx * np.pi / 1.5) + 0.25 * np.sin(yy * np.pi / 1.5)
rag = np.array([0.52, 0.465, 0.385])[None, None] * (0.86 + 0.16 * weave + 0.34 * nz((3, 9, 1), 3, 71))[:, :, None]
dirt = np.clip(step(0.45, 1.0, t + 0.22 * nz((4, 5, 1), 3, 72)) * 0.75 + step(0.1, 0.5, nz((5, 4, 1), 3, 73)) * 0.35, 0, 0.9)
rag = rag * (1 - dirt[:, :, None]) + np.array([0.17, 0.115, 0.09]) * dirt[:, :, None]
hair = np.array([0.36, 0.30, 0.25])[None, None] * (0.8 + 0.9 * np.clip(nz((6, 60, 1), 2, 74), -0.4, 1))[:, :, None]
tc = np.clip((u - 0.77) / 0.11, 0, 1)
claw = np.array([0.34, 0.15, 0.115]) * (1 - tc[:, :, None]) + np.array([0.68, 0.60, 0.45]) * tc[:, :, None]
tt = np.clip((u - 0.89) / 0.11, 0, 1)
tooth = np.array([0.36, 0.13, 0.09]) * (1 - step(0, 0.35, tt))[:, :, None] + np.array([0.76, 0.68, 0.48]) * step(0, 0.35, tt)[:, :, None]
band = np.where((u < 0.625)[:, :, None], rag, np.where((u < 0.765)[:, :, None], hair, np.where((u < 0.885)[:, :, None], claw, tooth)))
colour[:bh] = to_linear(np.clip(band, 0, 1))
flat = np.dstack([0.5 + 0.10 * nz((9, 30, 1), 2, 75) * (u < 0.765), 0.5 + 0.16 * nz((6, 40, 1), 2, 76) * (u < 0.765), np.ones_like(u)])
normal[:bh] = flat


def image(name, px, colour_space):
    img = bpy.data.images.new(name, N, N, alpha=False)
    img.colorspace_settings.name = colour_space
    buf = np.ones((N, N, 4), np.float32)
    if colour_space == "sRGB":  # an 8-bit image keeps display values
        px = np.where(px <= 0.0031308, px * 12.92, 1.055 * np.maximum(px, 1e-9) ** (1 / 2.4) - 0.055)
    buf[:, :, :3] = np.clip(px, 0, 1)
    img.pixels.foreach_set(buf.ravel())
    img.filepath_raw = f"{WORK}/{name}.png"
    img.file_format = "PNG"
    img.save()
    return img


img_c, img_n = image("ghoul-colour", colour, "sRGB"), image("ghoul-normal", normal, "Non-Color")
srgb = np.where(colour <= 0.0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-9) ** (1 / 2.4) - 0.055)
log("atlas mean (body)", srgb[bh:][hit[bh:]].mean(0).round(3), "coverage %.2f" % hit[bh:].mean())


def material(name, double):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = not double
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.92 if double else 0.78
    c = n.new("ShaderNodeTexImage")
    c.image = img_c
    l.new(c.outputs["Color"], b.inputs["Base Color"])
    t_ = n.new("ShaderNodeTexImage")
    t_.image = img_n
    nm = n.new("ShaderNodeNormalMap")
    l.new(t_.outputs["Color"], nm.inputs["Color"])
    l.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m


SKIN, RAG = material("skin", False), material("cloth", True)
EYES = bpy.data.materials.new("eyes")
EYES.use_nodes = True
EYES.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.9, 0.85, 0.5, 1)
low.data.materials.clear()
low.data.materials.append(SKIN)
low.data.materials.append(RAG)
# Trouser faces take the cloth material: by the sculpt's cloth mask at the nearest sculpt vertex.
from mathutils.kdtree import KDTree  # noqa: E402

near = np.nonzero((V[:, 2] > 0.35) & (V[:, 2] < 1.12) & (np.abs(V[:, 0]) < 0.24))[0]
kd = KDTree(len(near))
for i, j in enumerate(near):
    kd.insert(V[j], i)
kd.balance()
for p in low.data.polygons:
    c = p.center
    if 0.36 < c.z < 1.10 and abs(c.x) < 0.24:
        p.material_index = int(CLOTH[near[kd.find(c)[1]]] > 0.5)

# ------------------------------------------------------------------ weights: the old body at the nearest surface point
for g in old.vertex_groups:
    low.vertex_groups.new(name=g.name)
only(low)
mod = low.modifiers.new("w", "DATA_TRANSFER")
mod.object = old
mod.use_vert_data = True
mod.data_types_verts = {"VGROUP_WEIGHTS"}
mod.vert_mapping = "POLYINTERP_NEAREST"
mod.layers_vgroup_select_src = "ALL"
mod.layers_vgroup_select_dst = "NAME"
bpy.ops.object.modifier_apply(modifier=mod.name)
names = [g.name for g in low.vertex_groups]
W = np.zeros((len(low.data.vertices), len(names)))
for v in low.data.vertices:
    for g in v.groups:
        W[v.index, g.group] = g.weight
P = np.array([v.co for v in low.data.vertices])
B = {n: i for i, n in enumerate(names)}
# The skull and the hanging jaw are one rigid piece; the neck starts behind and below it.
hd = step(-0.010, 0.022, (P[:, 2] - 1.606) + np.clip(-0.012 - P[:, 1], -0.05, 0.06) * 1.25) * (np.abs(P[:, 0]) < 0.10)
W *= (1 - hd)[:, None]
W[:, B["Head"]] += hd
e = np.array([ed.vertices[:] for ed in low.data.edges])
# Smooth once round the joints: nearest-surface weights jump where the thin body sits deep inside the old one.
for _ in range(2):
    acc, cnt = W.copy(), np.ones(len(W))
    np.add.at(acc, e[:, 0], W[e[:, 1]])
    np.add.at(acc, e[:, 1], W[e[:, 0]])
    np.add.at(cnt, e[:, 0], 1)
    np.add.at(cnt, e[:, 1], 1)
    k = (np.abs(P[:, 0]) < 0.74)[:, None] & (hd < 0.5)[:, None]
    W = np.where(k, acc / cnt[:, None], W)

# ------------------------------------------------------------------ loose parts
verts, faces, uvs, mats_, wts = [], [], [], [], []
bvh = BVHTree.FromPolygons([v.co for v in low.data.vertices], [p.vertices[:] for p in low.data.polygons])
kl = KDTree(len(P))
for i, p in enumerate(P):
    kl.insert(p, i)
kl.balance()


def near_w(p):
    return W[kl.find(p)[1]]


def bone_w(**kw):
    r = np.zeros(len(names))
    for n, v in kw.items():
        r[B[n]] = v
    return r


def sheet(rows, mat, sw, weights, lane=None, closed=False):
    """A strip or ring of vertex rows (each row a list of points); a row of one point ends it in a tip."""
    base = len(verts)
    u0, u1 = SW[sw]
    lane = rng.uniform(0, 0.55) if lane is None else lane
    idx = []
    for i, row in enumerate(rows):
        r = []
        for j, p in enumerate(row):
            verts.append(tuple(p))
            wts.append(weights(np.array(p), i / max(1, len(rows) - 1)))
            jj = j / max(1, len(row) - 1) if len(row) > 1 else 0.5
            uvs.append((u0 + 0.01 + (u1 - u0 - 0.02) * i / max(1, len(rows) - 1), (0.04 + (lane + 0.40 * jj) * 0.95) * BAND))
            r.append(base + len(verts) - 1 - base)
        idx.append(r)
    for r, s in zip(idx[:-1], idx[1:]):
        n = len(r)
        for j in range(n if closed and n > 1 else n - 1):
            k_ = (j + 1) % n
            if len(s) == 1:
                faces.append((r[j], r[k_], s[0]))
            else:
                faces.append((r[j], r[k_], s[k_]))
                faces.append((r[j], s[k_], s[j]))
            mats_.extend([mat] * (1 if len(s) == 1 else 2))


def spike(p0, p1, r, sw, w, side, bend=(0, 0, 0), mid=True):
    """Three-sided curved spike (claw, tooth)."""
    p0, p1, bend = map(np.asarray, (p0, p1, bend))
    d = (p1 - p0) / np.linalg.norm(p1 - p0)
    s = np.cross(d, side)
    s /= np.linalg.norm(s)
    o = np.cross(s, d)
    ring = lambda c, q: [c + q * (np.cos(t_) * s + np.sin(t_) * o) for t_ in np.radians((90, 210, 330))]
    rows = [ring(p0, r)] + ([ring((p0 + p1) / 2 - bend, r * 0.72)] if mid else []) + [[p1]]
    n0 = len(faces)
    sheet(rows, 0, sw, lambda *_: w, lane=0.3, closed=True)
    c = (p0 + p1) / 2
    if sum(np.dot(np.cross(*(np.array(verts[i]) - verts[f[0]] for i in f[1:])), np.array(verts[f[0]]) - c) for f in faces[n0:]) < 0:
        faces[n0:] = [f[::-1] for f in faces[n0:]]  # outward


# Claws: long on the hands, short on the feet.
for s in (-1, 1):
    side = "l" if s > 0 else "r"
    for name, q in G.FINGERS.items():
        q = np.array(q) * (s, 1, 1)
        d = q[4] - q[2]
        d /= np.linalg.norm(d)
        L = {"thumb": 0.036, "pinky": 0.034}.get(name, 0.044)
        w_ = bone_w(**{f"{name}_03_{side}": 1.0})
        spike(q[4] - d * 0.007, q[4] + d * L + (0, 0, -0.013), 0.0078, "claw", w_, (0, 1, 0), (0, 0, -0.0045))
    for tx, l in G.TOES:
        dx = (tx - 0.114) * 0.55
        p0 = np.array([s * (tx + dx), -0.058 - 0.080 * l, 0.012])
        spike(p0, p0 + (s * dx * 0.3, -0.026, -0.009), 0.0080, "claw", bone_w(**{f"ball_{side}": 1.0}), (1, 0, 0), mid=False)
HEAD = bone_w(Head=1.0)
# Teeth: uneven, some missing.
for k, t_ in enumerate(np.linspace(-1, 1, 9)):
    ang = t_ * 1.12
    if k not in (2, 6):
        p = np.array([0.0285 * np.sin(ang), -0.034 - 0.052 * np.cos(ang), 1.6490])
        spike(p, p + (0, 0.002, -0.0165 - 0.006 * (k % 3 == 1)), 0.0044, "tooth", HEAD, (0, 1, 0), mid=False)
    if k not in (0, 5):
        p = np.array([0.0265 * np.sin(ang), -0.030 - 0.046 * np.cos(ang), 1.5785])
        spike(p, p + (0, -0.001, 0.0155 + 0.006 * (k % 2)), 0.0042, "tooth", HEAD, (0, 1, 0), mid=False)
# Hair: a few greasy clumps from the sides and back of a mostly bald skull; every strand is pointed at both ends.
SK = np.array([0, 0.026, 1.738])
for clump in (-128, -98, -62, -20, 14, 52, 88, 122):
    lean, z0, L0 = rng.uniform(-0.02, 0.02), rng.uniform(0.25, 0.65), rng.uniform(0.11, 0.19)
    for k in range(4):
        ang = np.radians(clump + rng.uniform(-11, 11))
        d = np.array([np.sin(ang), np.cos(ang), z0 + rng.uniform(-0.22, 0.22)])
        hitp, nor, *_ = bvh.ray_cast(Vector(SK) + Vector(d) * 0.3, -Vector(d))
        if hitp is None or hitp.y < -0.045:
            continue
        root, L = np.array(hitp), L0 * rng.uniform(0.6, 1.15)
        out = np.array([d[0], d[1], 0]) / np.linalg.norm(d[:2])
        tang = np.array([-out[1], out[0], 0])
        mid = root + out * 0.010 + tang * lean * 0.4 + (0, 0, -L * 0.42)
        q_ = (mid - SK) / (0.080, 0.098, 0.084)
        if np.linalg.norm(q_) < 1:
            mid = SK + (mid - SK) / np.linalg.norm(q_)
        tip = mid + out * rng.uniform(-0.004, 0.022) + tang * (lean + rng.uniform(-0.006, 0.006)) + (0, 0, -L * 0.6)
        wd, lane = tang * rng.uniform(0.0016, 0.0040), rng.uniform(0, 0.5)
        sheet([[mid + wd, mid - wd], [root - out * 0.002]], 1, "hair", lambda *_: HEAD, lane=lane)
        sheet([[mid - wd, mid + wd], [tip]], 1, "hair", lambda *_: HEAD, lane=lane)


def rag_strip(top, side, down, length, width, w, segs=3, flare=0.0, out=(0, 0, 0)):
    """Hanging shred: narrows unevenly to a torn tip."""
    side, down, out = np.asarray(side, float), np.asarray(down, float), np.asarray(out, float)
    rows, k0 = [], rng.uniform(0, 6)
    for i in range(segs):
        t_ = i / segs
        c = np.asarray(top) + down * length * t_ + out * flare * t_ ** 1.3 + side * 0.010 * np.sin(k0 + 4 * t_) + out * 0.006 * np.sin(k0 + 7 * t_)
        wd = width * (1 - 0.45 * t_) * rng.uniform(0.85, 1.12) / 2
        rows.append([c - side * wd, c + side * wd])
    tip = np.asarray(top) + down * length + out * flare + side * rng.uniform(-0.4, 0.4) * width
    rows.append([tip])
    sheet(rows, 1, "rag", w)


# Waist: a knotted rope of cloth and long shreds, longest in front and behind.
RX, RY, CY, ZW = 0.148, 0.108, 0.034, 0.985
ring_pts = lambda zz, g_: [(np.sin(t_) * RX * g_, CY - np.cos(t_) * RY * g_, zz + 0.012 * np.sin(2 * t_ + 0.5)) for t_ in np.linspace(0, 2 * np.pi, 15)[:-1]]
sheet([ring_pts(ZW + 0.034, 0.93), ring_pts(ZW + 0.012, 1.03), ring_pts(ZW - 0.018, 0.99)], 1, "rag", lambda *_: bone_w(pelvis=1.0), closed=True)
for i in range(16):
    t_ = 2 * np.pi * (i + rng.uniform(-0.25, 0.25)) / 16
    o = np.array([np.sin(t_), -np.cos(t_) * 0.8, 0])
    o /= np.linalg.norm(o)
    fb = abs(np.cos(t_)) ** 1.5
    L = (0.17 + 0.27 * fb) * rng.uniform(0.75, 1.2)
    top = (np.sin(t_) * RX, CY - np.cos(t_) * RY, ZW + 0.004)
    thigh = "thigh_l" if o[0] > 0 else "thigh_r"

    def w_(p, r, thigh=thigh, k=min(1, abs(o[0]) * 1.6)):
        f = 0.75 * r ** 1.2 * (0.35 + 0.65 * k)
        return bone_w(**{"pelvis": 1 - f, thigh: f})
    rag_strip(top, (np.cos(t_), np.sin(t_) * 0.8, 0), (0, 0, -1), L, rng.uniform(0.065, 0.10), w_, 3, 0.075, o)


def on_body(x_, z_, back, lift):
    """Point on the sculpt seen from the front or the back, lifted off the surface."""
    s = 1 if back else -1
    p, n_, *_ = bvh.ray_cast(Vector((x_, 0.4 * s, z_)), Vector((0, -s, 0)))
    y = p.y if p is not None else 0.05 * s
    return np.array([x_, y + s * lift, z_])


# Back: what is left of a shirt, from the right shoulder across the shoulder blades, in shreds below.
xs = np.linspace(-0.205, 0.125, 9)
grid = []
for r, zt in enumerate((1.505, 1.445, 1.375, 1.31)):
    row = []
    for j, x_ in enumerate(xs):
        zz = zt - 0.02 * np.sin(j * 1.7 + r) * r * 0.5 + 0.04 * np.clip(x_, 0, 1) * (r - 1) * 4
        zz = min(zz, 1.500 - 0.14 * max(0, abs(x_) - 0.14))
        row.append(on_body(np.clip(x_ * (1 - 0.06 * r), -0.19 + 0.012 * r, 1), zz, True, 0.016 + 0.006 * r))
    grid.append(row)
sheet(grid, 1, "rag", lambda p, r: near_w(p), lane=0.05)
for j in range(8):
    x0 = (grid[3][j][0] + grid[3][j + 1][0]) / 2
    z0, L, wd = (grid[3][j][2] + grid[3][j + 1][2]) / 2 + 0.012, rng.uniform(0.15, 0.33), rng.uniform(0.052, 0.070)
    rows, dx = [], rng.uniform(-0.03, 0.03)
    for i in range(3):
        t_ = i / 3
        c = [on_body(x0 + dx * t_ + s_ * wd * (1 - 0.4 * t_) / 2, z0 - L * t_, True, 0.018 + 0.040 * t_) for s_ in (-1, 1)]
        rows.append(c)
    rows.append([on_body(x0 + dx, z0 - L, True, 0.095)])
    sheet(rows, 1, "rag", lambda p, r: near_w(p))
# Front: one torn flap over the right chest.
flap = [[on_body(x_, zz + 0.10 * (x_ + 0.13), False, 0.010) for x_ in (-0.185, -0.145, -0.105, -0.065)] for zz in (1.500, 1.44, 1.385)]
sheet(flap, 1, "rag", lambda p, r: near_w(p), lane=0.3)
for j in range(3):
    top = (flap[2][j] + flap[2][j + 1]) / 2 + (0, 0.002, 0.010)
    w0 = near_w(top)
    rag_strip(top, (1, 0, 0), (0, -0.05, -1), rng.uniform(0.07, 0.16), 0.046, lambda p, r, w0=w0: w0, 2, 0.012, (0, -1, 0))
# Sleeve: long shreds from the shirt's shoulder down the right arm, no cuff.
for j in range(8):
    t_ = np.radians(-20 + j * 200 / 7 + rng.uniform(-8, 8))  # over the top of the arm, front to back
    o = np.array([0, -np.cos(t_), np.sin(t_)])
    top = np.array([-0.188 - 0.012 * np.sin(t_), 0.062, 1.462]) + o * (0.041, 0.043, 0.041)
    w0 = near_w(top)
    rag_strip(top, (0, np.sin(t_), np.cos(t_)), (-1, 0, -0.03), rng.uniform(0.13, 0.27), 0.052,
              lambda p, r_, w0=w0: w0 * (1 - min(1, r_ * 1.6)) + bone_w(upperarm_r=min(1, r_ * 1.6)), 3, 0.028, o)
# Hems.
for s, zt, r in ((1, G.HEM_L, 0.068), (-1, G.HEM_R, 0.060)):
    for j in range(6):
        t_ = 2 * np.pi * (j + rng.uniform(-0.3, 0.3)) / 6
        o = np.array([np.sin(t_), -np.cos(t_), 0])
        top = np.array([s * 0.117, 0.037, zt + 0.022]) + o * r
        w0 = near_w(top)
        rag_strip(top, (np.cos(t_), np.sin(t_), 0), (0, 0, -1), rng.uniform(0.06, 0.15), 0.052, lambda p, r_, w0=w0: w0, 2, 0.008, o)

extra = add_mesh("extra", verts, faces, (SKIN, RAG))
extra.data.polygons.foreach_set("material_index", np.array(mats_, np.int32))
ul = extra.data.uv_layers.new(name="UVMap")
for l in extra.data.loops:
    ul.data[l.index].uv = uvs[l.vertex_index]
for n in names:
    extra.vertex_groups.new(name=n)
log("loose parts", len(faces), "triangles")


def write_weights(o, w):
    """At most four bones per vertex, normalised."""
    w = w.copy()
    cutoff = np.sort(w, 1)[:, -4][:, None]
    w[(w < cutoff) | (w < 0.02)] = 0
    w /= w.sum(1, keepdims=True)
    for g in o.vertex_groups:
        ids = np.nonzero(w[:, g.index] > 0)[0]
        g.remove(range(len(w)))
        for i in ids:
            g.add([int(i)], float(w[i, g.index]), "REPLACE")


# Read from the game camera: arms and shins thicker, hands and feet larger than life.
nn = np.array([v.normal for v in low.data.vertices])
ax_, zz_ = np.abs(P[:, 0]), P[:, 2]
grow = a.bulk * np.maximum(step(0.24, 0.34, ax_) * (1 - 0.55 * step(0.72, 0.80, ax_)), step(0.62, 0.48, zz_) * step(0.30, 0.20, ax_) * (1 - 0.5 * step(0.10, 0.04, zz_)))
P2 = P + nn * grow[:, None]
low.data.vertices.foreach_set("co", P2.ravel())
low.data.update()
write_weights(low, W)
write_weights(extra, np.array(wts))
only(extra, low)
bpy.ops.object.join()
body = low

# Eyes sunk into the sockets.
ev, ef = [], []
for s in (-1, 1):
    c = G.EYE * (s, 1, 1) + (0, 0.004, 0)
    b0 = len(ev)
    for i in range(1, 5):
        for j in range(8):
            th, ph = np.pi * i / 5, 2 * np.pi * j / 8
            ev.append(c + 0.0098 * np.array([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)]))
    ev += [c + (0, 0.0098, 0), c - (0, 0.0098, 0)]
    for i in range(3):
        for j in range(8):
            q = [b0 + i * 8 + j, b0 + i * 8 + (j + 1) % 8, b0 + (i + 1) * 8 + (j + 1) % 8, b0 + (i + 1) * 8 + j]
            ef += [q[:3], [q[0], q[2], q[3]]]
    for j in range(8):
        ef += [[b0 + 32, b0 + (j + 1) % 8, b0 + j], [b0 + 33, b0 + 24 + j, b0 + 24 + (j + 1) % 8]]
eyes = add_mesh("Eyes", ev, ef, (EYES,))


# The ghoul clips bend spine and neck until the face looks at the ground; tipped back on its neck, the skull looks
# ahead in them (and out of the picture in the rest pose).
def tip(o, k):
    n = len(o.data.vertices)
    c = np.empty(n * 3)
    o.data.vertices.foreach_get("co", c)
    c = c.reshape(-1, 3)
    t_ = np.radians(-a.tip) * k
    c[:, 0] *= 1 + (a.head - 1) * k
    y, z_ = (c[:, 1] - 0.030) * (1 + (a.head - 1) * k), (c[:, 2] - 1.600) * (1 + (a.head - 1) * k)
    c[:, 1], c[:, 2] = 0.030 + y * np.cos(t_) - z_ * np.sin(t_), 1.600 + y * np.sin(t_) + z_ * np.cos(t_)
    o.data.vertices.foreach_set("co", c.ravel())
    o.data.update()


hw = np.zeros(len(body.data.vertices))
hi_ = body.vertex_groups["Head"].index
for v in body.data.vertices:
    for g in v.groups:
        if g.group == hi_:
            hw[v.index] = g.weight
tip(body, hw)
tip(eyes, np.ones(len(ev)))
eyes.vertex_groups.new(name="Head").add(list(range(len(ev))), 1.0, "REPLACE")
only(eyes)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")

# ------------------------------------------------------------------ longer forearms, hands and fingers
KX = [0, 0.463, 0.706, 0.80, 1.10]
KY = np.cumsum([0, 0.463, 0.243 * 1.15, 0.094 * 1.22, 0.30 * 1.46])


def far(x_):
    return np.sign(x_) * np.interp(np.abs(x_), KX, KY)


for o in (body,):
    c = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", c)
    c = c.reshape(-1, 3)
    k_ = step(0.71, 0.80, np.abs(c[:, 0]))
    c[:, 1] = 0.062 + (c[:, 1] - 0.062) * (1 + 0.30 * k_)
    c[:, 2] = 1.450 + (c[:, 2] - 1.450) * (1 + 0.25 * k_)
    c[:, 0] = far(c[:, 0])
    o.data.vertices.foreach_set("co", c.ravel())
    o.data.update()
only(arm)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm.data.edit_bones
for b in eb:
    b.use_connect = False
moves = {b.name: far(b.head.x) - b.head.x for b in eb}
for b in eb:
    if abs(moves[b.name]) > 1e-6:
        h_, t_ = b.head.copy(), b.tail.copy()
        k_ = float(step(0.71, 0.80, abs(h_.x)))
        d = Vector((float(moves[b.name]), (h_.y - 0.062) * 0.30 * k_, (h_.z - 1.450) * 0.25 * k_))
        b.head, b.tail = h_ + d, t_ + d
bpy.ops.object.mode_set(mode="OBJECT")

for o in (body, eyes):
    o.parent = arm
    m = o.modifiers.new("Armature", "ARMATURE")
    m.object = arm
for o in list(scene.objects):
    if o not in (arm, body, eyes):
        bpy.data.objects.remove(o, do_unlink=True)
body.name = body.data.name = "walker"
for o in scene.objects:
    o.select_set(True)
if a.blend:
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=a.blend)
bpy.ops.export_scene.gltf(filepath=a.out, export_format="GLB", use_selection=True, export_skins=True, export_animations=False,
                          export_yup=True, export_image_format="WEBP", export_image_quality=88, export_vertex_color="NONE")
tri = {m.name: sum(1 for p in body.data.polygons if body.data.materials[p.material_index] == m) for m in body.data.materials}
log("OK", a.out, "%d KB" % (os.path.getsize(a.out) // 1024), "triangles", tri, "eyes", len(ef), "total", len(body.data.polygons) + len(ef))
