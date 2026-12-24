"""Makes the loose cloth of the own boss bodies (coat skirts, capes, robes) hang without clipping, in place.

boss_body.py copies each vertex's weights from the nearest point of the base body. That is right for what lies on the
body and wrong for what hangs: a coat skirt splits into a left-leg and a right-leg half and tears at the seam, a hem
at the floor turns with the foot. Here

1. weights blend from the copied ones to a smooth field of the rest position the further a place hangs from the body,
   so neighbouring layers (cape, lining, coat) move together;
2. legs are slimmed where cloth covers them closely (`slim`), slits in the generated cloth are drawn shut (`SLIT`) and
   an inner coat is tucked behind the outer one (`TUCK`);
3. the walk and blow clips are played, and where a leg still breaks through its cloth the cloth is tied closer to that
   leg and the hidden leg gets slimmer (`pokes`); the count before and after is printed.

    blender -b --python tools/blender/cloth_weights.py -- [kind ...]        (or: python, with `pip install bpy`)

Weights, positions of covered places and the single-sided flag change; pictures and triangles stay as they are.
Safe to run again: the copied weights are taken afresh from the base body every time.
"""
import json
import os
import struct
import sys

import bpy  # noqa: F401  (makes mathutils importable outside Blender)
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform  # noqa: F401

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CHARS = f"{ROOT}/assets/characters"
# kind -> base body it was skinned from.
BASE = {
    "hauptmann": "human1", "dirigent": "human1", "bassprediger": "human1", "conferencier": "human1",
    "ringvater": "human1", "schaffner": "human1", "brandmeister": "human1", "sultan": "human1", "zeitwart": "human1",
    "feldwebel": "human1", "grenzer": "human1", "zugezogene": "human1",
    "diva": "human2", "wurzelmutter": "human2", "spreehexe": "human2", "spiegelpaar": "human2",
}
# Inner cloth that shows through the outer one: kind -> test of the outer cloth's painted colour (r, g, b in 0..1).
TUCK = {"hauptmann": lambda r, g, b: r > 1.5 * b}
# A slit the generated outer cloth has down the back: kind -> x and y range to look in (m). Its edges are drawn together.
SLIT = {"hauptmann": ((-0.03, 0.07), (0.5, 1.34))}
# The clips a boss walks and strikes with (`OWN_MOVES` in src/render/enemy/tables.ts), and the times looked at.
CLIPS = [("Walk_Formal_Loop", np.arange(8) / 6), ("Walk_Loop", np.arange(8) / 8), ("Idle_Loop", [0]), ("Sword_Idle", [0]),
         ("Sword_Attack", [0.1, 0.25, 0.333, 0.4, 0.466, 0.7]), ("Shield_Dash", [0.15, 0.3])]
TYPES = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


class Glb:
    """A GLB with plain (uncompressed) buffers: arrays read, and written in place unless interleaved."""

    def __init__(self, path):
        b = open(path, "rb").read()
        n = struct.unpack("<I", b[12:16])[0]
        self.j, self.bin = json.loads(b[20:20 + n]), bytearray(b[28 + n:])

    def span(self, i):
        a = self.j["accessors"][i]
        v = self.j["bufferViews"][a["bufferView"]]
        t, w = np.dtype(TYPES[a["componentType"]]), WIDTH[a["type"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        return o, a["count"], w, t, v.get("byteStride", t.itemsize * w)

    def get(self, i):
        o, n, w, t, stride = self.span(i)
        return np.ndarray((n, w), t, self.bin, o, (stride, t.itemsize)).copy()

    def put(self, i, arr):
        o, n, w, t, stride = self.span(i)
        assert arr.shape == (n, w) and stride == t.itemsize * w, "interleaved buffer"
        self.bin[o:o + n * w * t.itemsize] = arr.astype(t).tobytes()
        a = self.j["accessors"][i]
        if "min" in a:
            a["min"], a["max"] = arr.min(0).astype(float).tolist(), arr.max(0).astype(float).tolist()

    def save(self, path):
        s = json.dumps(self.j, separators=(",", ":")).encode()
        s += b" " * (-len(s) % 4)
        with open(path, "wb") as f:
            f.write(b"glTF" + struct.pack("<II", 2, 28 + len(s) + len(self.bin)) + struct.pack("<I", len(s)) + b"JSON" + s
                    + struct.pack("<I", len(self.bin)) + b"BIN\0" + self.bin)

    def joints(self):
        """Joint names and rest positions in mesh space."""
        skin = self.j["skins"][0]
        names = [self.j["nodes"][n]["name"] for n in skin["joints"]]
        ibm = self.get(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        return names, {n: np.linalg.inv(m)[:3, 3] for n, m in zip(names, ibm)}

    def body(self):
        """The largest mesh, its primitives joined: positions, dense weights, triangles."""
        acc = self.j["accessors"]
        mesh = max(self.j["meshes"], key=lambda m: sum(acc[p["attributes"]["POSITION"]]["count"] for p in m["primitives"]))
        pos, wei, tri, n = [], [], [], 0
        for p in mesh["primitives"]:
            a = p["attributes"]
            v, jt, w = self.get(a["POSITION"]).astype(float), self.get(a["JOINTS_0"]), self.get(a["WEIGHTS_0"]).astype(float)
            d = np.zeros((len(v), len(self.j["skins"][0]["joints"])))
            for k in range(4):
                np.add.at(d, (np.arange(len(v)), jt[:, k]), w[:, k])
            pos.append(v), wei.append(d), tri.append(self.get(p["indices"]).reshape(-1, 3).astype(int) + n)
            n += len(v)
        return mesh["primitives"], np.vstack(pos), np.vstack(wei), np.vstack(tri)


def turn(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def poses(g):
    """Skin matrices (pose, joint, 4, 4) of the body `g` in every frame of `CLIPS`; the clips only turn bones."""
    anims, nodes, skin = Glb(f"{CHARS}/anims.glb"), g.j["nodes"], g.j["skins"][0]
    ibm = g.get(skin["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
    parent = {c: i for i, n in enumerate(nodes) for c in n.get("children", [])}
    clips, out = {a["name"]: a for a in anims.j["animations"]}, []
    for name, times in CLIPS:
        clip = clips[name]
        tracks = {anims.j["nodes"][c["target"]["node"]]["name"]: clip["samplers"][c["sampler"]]
                  for c in clip["channels"] if c["target"]["path"] == "rotation"}
        for t in times:
            world = {}

            def at(i):
                if i in world:
                    return world[i]
                n, q = nodes[i], nodes[i].get("rotation", [0, 0, 0, 1])
                if n.get("name") in tracks:
                    k = tracks[n["name"]]
                    ts, qs = anims.get(k["input"])[:, 0], anims.get(k["output"])
                    b = min(int(np.searchsorted(ts, t)), len(ts) - 1)
                    a = max(b - 1, 0)
                    f = 0 if a == b else np.clip((t - ts[a]) / (ts[b] - ts[a]), 0, 1)
                    q = qs[a] * (1 - f) + qs[b] * f * (1 if qs[a] @ qs[b] >= 0 else -1)
                    q = q / np.linalg.norm(q)
                m = np.eye(4)
                m[:3, :3] = turn(q) * np.array(n.get("scale", [1, 1, 1]))
                m[:3, 3] = n.get("translation", [0, 0, 0])
                world[i] = at(parent[i]) @ m if i in parent else m
                return world[i]

            out.append(np.stack([at(n) for n in skin["joints"]]) @ ibm)
    return np.stack(out)


def pokes(u, w, frames, tri, cloth, legs):
    """Where legs visibly break through their cloth: (leg sample, cloth face) per pose. `legs`: `leg_samples`."""
    corner, share, away = legs
    out = []
    for m in frames:
        s = np.einsum("vj,jab->vab", w, m)
        p = np.einsum("vab,vb->va", s[:, :3, :3], u) + s[:, :3, 3]
        tree, whole = (BVHTree.FromPolygons(p.tolist(), f.tolist()) for f in (cloth, tri))
        q = np.einsum("nk,nka->na", share, p[corner])
        d = np.einsum("nk,nkab,nb->na", share, s[corner][:, :, :3, :3], away)
        for i in range(len(q)):
            f = tree.ray_cast((q[i] - d[i] * 0.001).tolist(), (-d[i]).tolist(), 0.07)[2]
            # Between the thighs nobody sees it.
            if f is not None and whole.ray_cast((q[i] + d[i] * 0.004).tolist(), d[i].tolist(), 0.5)[2] is None:
                out.append((i, f))
    return out


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def copied(base, points):
    """Weights of the base body at the nearest surface point (as Data Transfer does), and the distance to it."""
    _, pos, wei, tri = base.body()
    tree = BVHTree.FromPolygons(pos.tolist(), tri.tolist())
    out, dist = np.zeros((len(points), wei.shape[1])), np.zeros(len(points))
    for i, p in enumerate(points.tolist()):
        hit, _, f, dist[i] = tree.find_nearest(p)
        a, b, c = (pos[k] for k in tri[f])
        v0, v1, v2 = b - a, c - a, np.array(hit) - a
        d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
        den = d00 * d11 - d01 * d01 or 1e-12
        v, w = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        out[i] = np.clip([1 - v - w, v, w], 0, 1) @ wei[tri[f]]
    return out / out.sum(1, keepdims=True), dist


def field(names, jp, p):
    """Weights of hanging cloth as a smooth function of the rest position alone."""
    x, y, z = p.T
    w = np.zeros((len(p), len(names)))
    col = {n: i for i, n in enumerate(names)}
    hip, knee = jp["thigh_l"], jp["calf_l"]
    # Down the back: chest, waist, pelvis.
    stops = ["pelvis", "spine_01", "spine_02", "spine_03"]
    at = np.array([jp[s][1] for s in stops])
    f = np.interp(y, at, np.arange(4))
    for i, s in enumerate(stops):
        w[:, col[s]] = np.clip(1 - np.abs(f - i), 0, 1)
    # Below the hip the legs take over: behind one leg its own, between them half and half. Cloth far off the legs
    # (a cape, a train) has room to spare: it follows them less and both alike, so it stays one sheet.
    far = smooth(0.1, 0.3, np.abs(z - hip[2]))
    leg = smooth(hip[1] + 0.02, hip[1] - 0.24, y) * (1 - 0.15 * far)
    half = 1.05 * hip[0] + 0.14 * far
    left = smooth(-half, half, x)
    # A bending knee pushes the cloth behind it; in front the cloth hangs straight. Feet move no cloth.
    calf = smooth(knee[1] + 0.09, knee[1] - 0.16, y) * (0.25 + 0.75 * smooth(0.06, -0.06, z - knee[2]))
    w *= (1 - leg)[:, None]
    for s, k in (("l", left), ("r", 1 - left)):
        w[:, col[f"thigh_{s}"]] = leg * k * (1 - calf)
        w[:, col[f"calf_{s}"]] = leg * k * calf
    return w


def leg_axis(jp, p):
    """The point on the nearer leg's axis at this height."""
    joints = [jp[n] for n in ("foot_l", "calf_l", "thigh_l")]
    x, z = (np.interp(p[1], [j[1] for j in joints], [j[k] for j in joints]) for k in (0, 2))
    return np.array([x if p[0] >= 0 else -x, p[1], z])


def arm_gap(jp, p):
    """Distance to the nearer arm's bones."""
    q, out = np.abs(p) * [1, 0, 0] + p * [0, 1, 1], np.full(len(p), 9.0)
    chain = [jp[n] for n in ("upperarm_l", "lowerarm_l", "hand_l", "middle_03_l")]
    for a, b in zip(chain, chain[1:]):
        t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        out = np.minimum(out, np.linalg.norm(q - a - t[:, None] * (b - a), axis=1))
    return out


def covered(q, u, tri, jp, reach):
    """Which points `q` lie on the leg's own surface under cloth: index -> (way out, distance to the axis, gap)."""
    tree, out = BVHTree.FromPolygons(u.tolist(), tri.tolist()), {}
    for i in np.flatnonzero((q[:, 1] < 0.86) & (q[:, 1] > 0.12)):
        d = q[i] - leg_axis(jp, q[i])
        r = np.linalg.norm(d)
        # The leg's own surface: nothing between it and the axis.
        if r < 0.03 or r > 0.16 or tree.ray_cast((q[i] - d / r * 0.004).tolist(), (-d / r).tolist(), r - 0.02)[0] is not None:
            continue
        gap = tree.ray_cast((q[i] + d / r * 0.002).tolist(), (d / r).tolist(), reach)[3]
        if gap is not None:
            out[i] = d / r, r, gap
    return out


def leg_samples(u, tri, jp):
    """Points on the leg under cloth, corners and faces alike (faces can be 5 cm wide): corners, shares, ways out."""
    mix = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [1 / 3] * 3])
    corner, share = np.repeat(tri, len(mix), 0), np.tile(mix, (len(tri), 1))
    q = np.einsum("nk,nka->na", share, u[corner])
    _, first = np.unique(q.round(5), axis=0, return_index=True)
    hit = covered(q[first], u, tri, jp, 0.12)
    i = first[list(hit)]
    return corner[i], share[i], np.array([d for d, _, _ in hit.values()]).reshape(-1, 3)


def slim(u, tri, jp, room=0.045, least=0.05):
    """Draws trousers and boots in where cloth covers them closer than `room`, so a bending leg stays under it."""
    for i, (d, r, gap) in covered(u, u, tri, jp, room).items():
        if r > least:
            u[i] -= d * min(room - gap, r - least)


def over_leg(u, tri, jp, touch=0.008):
    """How free a place hangs over the leg inside it: 0 on the leg's own surface or right on it, 1 from 6 cm off."""
    tree = BVHTree.FromPolygons(u.tolist(), tri.tolist())
    out = np.zeros(len(u))
    for i in np.flatnonzero(u[:, 1] < 0.9):
        p = u[i]
        d = leg_axis(jp, p) - p
        far = np.linalg.norm(d)
        if far > 0.03:
            d /= far
            gap = tree.ray_cast((p + d * 0.004).tolist(), d.tolist(), far - 0.02)[3]
            out[i] = 0 if gap is None else smooth(touch, 0.06, gap)
    return out


def painted(g, prims, inv, count):
    """The picture's colour at each welded place."""
    j = g.j
    v = j["bufferViews"][j["images"][0]["bufferView"]]
    o = v.get("byteOffset", 0)
    file = os.path.join(bpy.app.tempdir, "cloth.jpg")
    with open(file, "wb") as f:
        f.write(g.bin[o:o + v["byteLength"]])
    im = bpy.data.images.load(file)
    w, h = im.size
    px = np.array(im.pixels[:], np.float32).reshape(h, w, -1)[::-1, :, :3]
    bpy.data.images.remove(im)
    uv = np.vstack([g.get(p["attributes"]["TEXCOORD_0"]) for p in prims])
    c = px[np.clip((uv[:, 1] % 1 * h).astype(int), 0, h - 1), np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1)]
    out = np.zeros((count, 3))
    np.add.at(out, inv, c)
    return out / np.bincount(inv, minlength=count)[:, None]


def tuck(u, tri, outer):
    """Moves inner cloth on the back in front of the outer cloth's lining.

    Returns how many places moved, and for every place the point whose weights it takes: covered cloth moves exactly
    like the cloth over it.
    """
    tree = BVHTree.FromPolygons(u.tolist(), tri[outer[tri].sum(1) >= 2].tolist())
    n, under = 0, u.copy()
    for i in np.flatnonzero(~outer & (u[:, 2] < 0.02) & (u[:, 1] < 1.44) & (np.abs(u[:, 0]) < 0.3)):
        x, y, z = u[i]
        # From behind through every layer of the outer cloth near this place; the last one is its lining.
        at, last = -1.0, None
        while True:
            hit = tree.ray_cast((x, y, at), (0, 0, 1))[0]
            if hit is None or (last is not None and hit.z > last + 0.05):
                break
            last, at = hit.z, hit.z + 1e-4
        if last is None or z < last - 0.08:
            continue
        # The front half of a leg is not covered.
        under[i, 2] = z + (last - z) * smooth(0.0, -0.05, z)
        if z < last + 0.012:
            u[i, 2] = last + 0.012
            n += 1
    return n, under


def close_slit(u, tri, outer, xs, ys, reach=0.07):
    """Draws the edges of a slit in the outer cloth on the back together; the cloth beside it gives over `reach`."""
    tree = BVHTree.FromPolygons(u.tolist(), tri[outer[tri].sum(1) >= 2].tolist())
    rows, scan = [], np.arange(xs[0] - 0.02, xs[1] + 0.02, 0.002)
    for y in np.arange(ys[0], ys[1], 0.01):
        z = [h.z if (h := tree.ray_cast((x, y, -1), (0, 0, 1))[0]) and h.z < -0.05 else np.nan for x in scan]
        gap = np.flatnonzero(np.isnan(z))
        gap = gap[(gap > 0) & (gap < len(scan) - 1)]
        if len(gap):
            a, b = gap.min() - 1, gap.max() + 1
            rows.append((y, scan[a], scan[b], (z[a] + z[b]) / 2))
    if not rows:
        return 0
    r = np.array(rows)
    y = u[:, 1]
    a, b, zc = (np.interp(y, r[:, 0], r[:, k]) for k in (1, 2, 3))
    c = (a + b) / 2
    ease = smooth(r[0, 0] - 0.03, r[0, 0], y) * smooth(r[-1, 0] + 0.03, r[-1, 0], y)
    on = outer & (ease > 0) & (u[:, 2] < -0.05) & (np.abs(u[:, 2] - zc) < 0.05)
    left, right = on & (u[:, 0] <= c), on & (u[:, 0] > c)
    # A millimetre past the middle, so the edges overlap instead of meeting in a hairline.
    for side, edge, way in ((left, a, 1), (right, b, -1)):
        k = np.clip(1 - np.abs(edge - u[:, 0]) / reach, 0, 1) * ease * side
        u[:, 0] += k * (c - edge + way * 0.0015)
        u[:, 2] += k ** 3 * (zc - u[:, 2]) * 0.6
    return int((left | right).sum())


def fix(kind):
    path = f"{CHARS}/boss-{kind}.glb"
    g, base = Glb(path), Glb(f"{CHARS}/{BASE[kind]}.glb")
    prims, pos, was, tri = g.body()
    names, jp = g.joints()
    order_of = [base.joints()[0].index(n) for n in names]
    # Weld the UV seams: one row per place.
    u, inv = np.unique(pos.round(5), axis=0, return_inverse=True)
    inv = inv.reshape(-1)
    frames, legs = poses(g), leg_samples(u, inv[tri], jp)
    old = np.zeros((len(u), len(names)))
    old[inv] = was
    over = over_leg(u, inv[tri], jp, touch=0)
    is_cloth = (over > 0) | ((np.abs(u[:, 0]) < 0.03) & (u[:, 1] < 0.75))
    cloth = inv[tri][is_cloth[inv[tri]].all(1)]
    before = len(pokes(u, old, frames, inv[tri], cloth, legs))
    slim(u, inv[tri], jp)
    at = u
    if kind in TUCK:
        outer = TUCK[kind](*painted(g, prims, inv, len(u)).T)
        moved = close_slit(u, inv[tri], outer, *SLIT[kind]) if kind in SLIT else 0
        tucked, at = tuck(u, inv[tri], outer)
        print("CLOTH %-13s slit %d places, tucked %d" % (kind, moved, tucked))
    near, dist = copied(base, at)
    near = near[:, order_of]
    x, y, z = at.T
    # The hem: the lowest point between the legs, where only cloth can be
    # (stepping down from the crotch; toes and ribbons further below do not count).
    hem = 0.8
    for v in np.sort(y[(np.abs(x) < 0.045) & (y < 0.8)])[::-1]:
        if hem - v > 0.07:
            break
        hem = v
    # How loose: distance from the body. Shoes and boots are thick, so near the floor only what hangs far out counts.
    lo, hi = np.where(y < 0.17, 0.09, 0.012), np.where(y < 0.17, 0.14, 0.035)
    t = np.clip((dist - lo) / (hi - lo), 0, 1)
    loose = t * t * (3 - 2 * t) * smooth(hem - 0.05, hem + 0.03, y)
    # Trousers and boots are the leg, however wide.
    below = smooth(0.88, 0.8, y)
    loose *= 1 - below * (1 - np.maximum(over_leg(u, inv[tri], jp), smooth(0.05, 0.08, dist)))
    # Behind the heels only cloth can be (a train on the floor).
    loose = np.maximum(loose, smooth(-0.16, -0.2, z) * (y < 0.5))
    # Shoulders, the head and all round the arms (sleeves) keep the copied weights.
    loose *= smooth(1.42, 1.33, y) * smooth(0.13, 0.2, arm_gap(jp, at)) * smooth(0.42, 0.34, np.abs(x) - 0.35 * smooth(1.2, 1.0, y))
    e = np.unique(np.sort(np.vstack([inv[tri[:, [0, 1]]], inv[tri[:, [1, 2]]], inv[tri[:, [2, 0]]]]), axis=1), axis=0)
    deg = np.bincount(e.ravel(), minlength=len(u))[:, None].clip(1)

    def around(v):
        s = np.zeros_like(v)
        np.add.at(s, e[:, 0], v[e[:, 1]])
        np.add.at(s, e[:, 1], v[e[:, 0]])
        return s / deg

    hang = field(names, jp, at)

    def weights(near, loose):
        """The blend, evened out along the mesh where it is loose."""
        w = near * (1 - loose)[:, None] + hang * loose[:, None]
        for _ in range(6):
            w += (around(w) - w) * (0.6 * loose)[:, None]
        return w

    best = None
    # Where a leg comes through, tie the cloth closer to its own copied weights, or (second go) to that leg's; keep
    # the go and round with the fewest break-throughs.
    for take in (0, 0.6):
        n, l, v = near.copy(), loose.copy(), u.copy()
        for _ in range(10):
            want = weights(n, l)
            found = pokes(v, want, frames, inv[tri], cloth, legs)
            if best is None or len(found) < best[0]:
                best = len(found), want, v.copy()
            if not found:
                break
            leg, face = np.array(found).T
            through = np.einsum("nk,nkj->nj", legs[1][leg], want[legs[0][leg]])
            pull, hits = np.zeros_like(n), np.zeros(len(u))
            for c in range(3):
                np.add.at(pull, cloth[face, c], through)
                np.add.at(hits, cloth[face, c], 1)
            on = hits > 0
            n[on] = (1 - take) * n[on] + take * pull[on] / hits[on][:, None]
            tie = np.where(on, 0.5, 1)[:, None]
            l *= np.minimum(tie, 0.5 + 0.5 * around(tie))[:, 0]
            # The leg gets a little slimmer there.
            for i in np.unique(legs[0][leg]):
                d = v[i] - leg_axis(jp, v[i])
                r = np.linalg.norm(d)
                if r > 0.045:
                    v[i] -= d / r * 0.005
        if best[0] == 0:
            break
    after, want, u = best
    # Four bones per vertex.
    order = np.argsort(-want, axis=1)[:, :4]
    top = np.take_along_axis(want, order, 1)
    top /= top.sum(1, keepdims=True)
    o = 0
    for p in prims:
        a = p["attributes"]
        n = g.j["accessors"][a["POSITION"]]["count"]
        g.put(a["POSITION"], u[inv[o:o + n]])
        g.put(a["JOINTS_0"], order[inv[o:o + n]])
        g.put(a["WEIGHTS_0"], top[inv[o:o + n]])
        o += n
    for m in g.j["materials"]:
        m.pop("doubleSided", None)
    g.save(path)
    print("CLOTH %-13s hem %.2f m, leg through cloth in %d poses: %d -> %d of %d" % (kind, hem, len(frames), before, after, len(legs[0]) * len(frames)))


args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
for k in args or BASE:
    fix(k)
