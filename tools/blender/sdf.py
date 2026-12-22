"""Sculpting with signed distance fields for organic bodies (numpy, meshed with Blender's bundled OpenVDB).

A body is a list of blended primitives (tapered tubes, ellipsoids) added to or cut from a `Field`. Every primitive only
touches the grid cells around it, so a whole 1.8 m body at 3 mm takes a few seconds.

Space is Blender's: +x the body's left, -y its front, +z up, meters.
"""
import numpy as np


class Tube:
    """Tapered tube through points; `r` one radius per point. `smooth` > 0 adds Catmull-Rom steps between points.
    `squash`: scale of the cross-section per axis (0.6 on y = flatter front to back), measured from the tube's line."""

    def __init__(self, pts, r, smooth=0, squash=(1, 1, 1)):
        p = np.asarray(pts, np.float32)
        r = np.full(len(p), r, np.float32) if np.isscalar(r) else np.asarray(r, np.float32)
        if smooth and len(p) > 2:
            q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
            out, rad = [], []
            for i in range(1, len(q) - 2):
                for s in range(smooth):
                    t = s / smooth
                    a, b, c, d = q[i - 1], q[i], q[i + 1], q[i + 2]
                    out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
                    rad.append(r[i - 1] * (1 - t) + r[i] * t)
            p, r = np.array(out + [p[-1]], np.float32), np.array(rad + [r[-1]], np.float32)
        self.p, self.r, self.sq = p, r, np.asarray(squash, np.float32)
        m = r.max()
        self.lo, self.hi = p.min(0) - m, p.max(0) + m

    def __call__(self, x, y, z):
        s = self.sq
        d = None
        for a, b, ra, rb in zip(self.p[:-1], self.p[1:], self.r[:-1], self.r[1:]):
            ba = (b - a) / s
            l2 = max(float(ba @ ba), 1e-12)
            px, py, pz = (x - a[0]) / s[0], (y - a[1]) / s[1], (z - a[2]) / s[2]
            t = np.clip((px * ba[0] + py * ba[1] + pz * ba[2]) / l2, 0, 1)
            e = np.sqrt((px - ba[0] * t) ** 2 + (py - ba[1] * t) ** 2 + (pz - ba[2] * t) ** 2) - (ra + (rb - ra) * t)
            d = e if d is None else np.minimum(d, e)
        return d * float(s.min())


class Ell:
    """Ellipsoid; `rot` euler degrees (x, y, z)."""

    def __init__(self, c, r, rot=(0, 0, 0)):
        self.c, self.r = np.asarray(c, np.float32), np.asarray(r, np.float32)
        ax, ay, az = np.radians(rot)
        cx, sx, cy, sy, cz, sz = np.cos(ax), np.sin(ax), np.cos(ay), np.sin(ay), np.cos(az), np.sin(az)
        rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
        ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
        rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
        self.m = (rz @ ry @ rx).astype(np.float32)
        ext = np.sqrt(((self.m * self.r) ** 2).sum(1))
        self.lo, self.hi = self.c - ext, self.c + ext

    def __call__(self, x, y, z):
        dx, dy, dz = x - self.c[0], y - self.c[1], z - self.c[2]
        m, r = self.m, self.r
        q = [(m[0, i] * dx + m[1, i] * dy + m[2, i] * dz) / r[i] for i in range(3)]
        k0 = np.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2)
        k1 = np.sqrt((q[0] / r[0]) ** 2 + (q[1] / r[1]) ** 2 + (q[2] / r[2]) ** 2)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def mirror(prim):
    """The same primitive on the body's other side."""
    import copy
    q = copy.copy(prim)
    f = np.array([-1, 1, 1], np.float32)
    if isinstance(prim, Tube):
        q.p = prim.p * f
    else:
        q.c = prim.c * f
        q.m = prim.m * np.outer(f, f)
    q.lo, q.hi = np.array([-prim.hi[0], prim.lo[1], prim.lo[2]]), np.array([-prim.lo[0], prim.hi[1], prim.hi[2]])
    return q


class Field:
    BAND = 0.045

    def __init__(self, lo, hi, h):
        self.h, self.lo = h, np.asarray(lo, np.float32)
        self.n = np.ceil((np.asarray(hi) - self.lo) / h).astype(int) + 1
        self.d = np.full(self.n, self.BAND, np.float32)

    def _box(self, prim, pad):
        i0 = np.clip(np.floor((prim.lo - pad - self.lo) / self.h).astype(int), 0, self.n)
        i1 = np.clip(np.ceil((prim.hi + pad - self.lo) / self.h).astype(int) + 1, 0, self.n)
        ax = [self.lo[i] + self.h * np.arange(i0[i], i1[i], dtype=np.float32) for i in range(3)]
        return tuple(slice(a, b) for a, b in zip(i0, i1)), ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]

    def add(self, prim, k=0.0):
        """Union; `k` is the width of the soft blend in meters."""
        s, x, y, z = self._box(prim, self.BAND)
        a = self.d[s]
        if a.size:
            b = np.minimum(prim(x, y, z), self.BAND)
            m = np.minimum(a, b)
            if k > 0:
                m -= np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
            self.d[s] = m
        return self

    def cut(self, prim, k=0.0):
        s, x, y, z = self._box(prim, self.BAND)
        a = self.d[s]
        if a.size:
            b = -prim(x, y, z)
            m = np.maximum(a, b)
            if k > 0:
                m += np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
            self.d[s] = np.minimum(m, self.BAND)
        return self

    def add2(self, prim, k=0.0):
        return self.add(prim, k).add(mirror(prim), k)

    def cut2(self, prim, k=0.0):
        return self.cut(prim, k).cut(mirror(prim), k)

    def sample(self, p):
        """Trilinear value at points (n, 3)."""
        q = np.clip((p - self.lo) / self.h, 0, self.n - 1.001)
        i = q.astype(int)
        f = (q - i).astype(np.float32)
        out = 0
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
            w = np.prod(np.where(o, f, 1 - f), axis=1)
            j = i + o
            out = out + w * self.d[j[:, 0], j[:, 1], j[:, 2]]
        return out

    def mesh(self):
        """Vertices and quads of the surface."""
        import openvdb as vdb
        g = vdb.FloatGrid(self.BAND)
        g.copyFromArray(self.d)
        pts, quads = g.convertToQuads(0.0)
        v = pts * self.h + self.lo
        # Outward faces: the enclosed volume must come out positive.
        p = v[quads].astype(np.float64)
        vol = np.einsum("ij,ij->", p[:, 0], np.cross(p[:, 1], p[:, 2]) + np.cross(p[:, 2], p[:, 3]))
        return v, quads if vol > 0 else quads[:, ::-1]


def vertex_normals(v, quads):
    a, b, c, d = (v[quads[:, i]] for i in range(4))
    fn = np.cross(c - a, d - b)
    n = np.zeros_like(v)
    for i in range(4):
        np.add.at(n, quads[:, i], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


_PERM = np.random.default_rng(7).permutation(256)
_GRAD = np.random.default_rng(8).normal(size=(256, 3))
_GRAD /= np.linalg.norm(_GRAD, axis=1, keepdims=True)


def noise(p, freq=1.0, octaves=1, seed=0):
    """Gradient noise at points (n, 3), about -1..1; `freq` a number or one per axis."""
    out, amp, tot = np.zeros(len(p)), 1.0, 0.0
    q = p * np.asarray(freq, float) + seed * 17.31
    for _ in range(octaves):
        i = np.floor(q).astype(int)
        f = q - i
        u = f * f * f * (f * (f * 6 - 15) + 10)
        s = 0
        for c in range(8):
            o = np.array([c & 1, c >> 1 & 1, c >> 2 & 1])
            j = (i + o) & 255
            h = _PERM[(_PERM[(_PERM[j[:, 0]] + j[:, 1]) & 255] + j[:, 2]) & 255]
            s = s + np.prod(np.where(o, u, 1 - u), axis=1) * ((f - o) * _GRAD[h]).sum(1)
        out += amp * s * 1.6
        tot += amp
        q, amp = q * 2.03 + 5.7, amp * 0.5
    return out / tot


def ridged(p, freq, octaves=2, seed=0):
    """Thin raised lines (sinews, creases), 0..1."""
    return 1 - np.abs(noise(p, freq, octaves, seed)) * 2.2


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
