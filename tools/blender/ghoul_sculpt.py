"""The Schlurfer's high-poly sculpt: a starved, open-mouthed ghoul in the rest pose of the zombie skeleton
(board `docs/style/koepenick.png`). Anatomy as blended bones and muscles (`sdf.py`), then skin creases and colours.

`sculpt(h)` returns vertices, quads, the cloth mask and normals; `paint` colours them (display values 0..1). Joint positions are those of
`assets/characters/zombie.glb`; `ghoul_build.py` stretches forearms and fingers afterwards, with their bones.
"""
import numpy as np

from sdf import Ell, Field, Tube, noise, ridged, step, vertex_normals

FINGERS = {  # knuckle, middle joint, end joint, tip (zombie.glb rest pose, left hand)
    "index": [(0.824, 0.025, 1.448), (0.856, 0.025, 1.447), (0.884, 0.026, 1.446), (0.908, 0.026, 1.444), (0.930, 0.026, 1.441)],
    "middle": [(0.822, 0.050, 1.451), (0.859, 0.051, 1.449), (0.890, 0.052, 1.448), (0.920, 0.052, 1.446), (0.944, 0.053, 1.443)],
    "ring": [(0.816, 0.078, 1.451), (0.852, 0.078, 1.449), (0.880, 0.077, 1.448), (0.909, 0.077, 1.446), (0.932, 0.077, 1.443)],
    "pinky": [(0.805, 0.100, 1.449), (0.837, 0.101, 1.448), (0.864, 0.102, 1.447), (0.886, 0.103, 1.445), (0.904, 0.103, 1.442)],
    "thumb": [(0.740, 0.024, 1.428), (0.771, 0.009, 1.409), (0.799, -0.004, 1.392), (0.827, -0.017, 1.375), (0.842, -0.024, 1.364)],
}
TOES = [(0.078, 1.12), (0.098, 1.0), (0.116, 0.94), (0.134, 0.86), (0.151, 0.74)]  # x of each toe base, length
EYE = np.array([0.0335, -0.0665, 1.700])
HEM_R, HEM_L = 0.47, 0.72  # the torn trouser legs end below the right knee and at mid-thigh on the left

# Ribcage profile: half width at each height (its depth is 0.76 of that).
CAGE_Z = [1.150, 1.200, 1.260, 1.330, 1.400, 1.455, 1.500, 1.530]
CAGE_X = [0.086, 0.101, 0.117, 0.126, 0.122, 0.108, 0.082, 0.050]
CAGE_Y, DEPTH = 0.020, 0.76


def rib_point(z, phi, side, grow=1.0):
    """On the ribcage at height z; phi 0 = spine, pi = breastbone."""
    w = np.interp(z, CAGE_Z, CAGE_X) * grow
    return (side * w * np.sin(phi), CAGE_Y + w * DEPTH * np.cos(phi), z)


def body(f):
    # --- trunk: a wasted column, the ribcage over a hollow belly
    f.add(Ell((0, 0.036, 0.965), (0.122, 0.078, 0.085)))
    f.add(Tube([(0, 0.032, 0.97), (0, 0.030, 1.03), (0, 0.030, 1.10), (0, 0.024, 1.19)], [0.112, 0.104, 0.080, 0.090], 4, (1, 0.68, 1)), 0.03)
    f.add(Tube([(0, CAGE_Y, z) for z in CAGE_Z], np.array(CAGE_X) * 0.955, 3, (1, DEPTH, 0.5)), 0.03)
    f.cut(Ell((0, -0.092, 1.130), (0.070, 0.062, 0.080)), 0.045)
    # The torn flank (left): flesh gone between the lower ribs.
    f.cut(Ell((0.120, -0.018, 1.262), (0.042, 0.056, 0.064), (0, 8, 0)), 0.012)
    # Ribs slope down to the front; the upper seven reach the breastbone.
    for side in (-1, 1):
        for i in range(9):
            zb = 1.496 - i * 0.0345
            end = [172, 172, 171, 169, 166, 160, 146, 122, 96][i]
            pts = []
            for a in np.radians(np.linspace(8, end, 13)):
                drop = (0.058 + i * 0.003) * np.sin(a / 2) ** 2
                pts.append(rib_point(zb - drop, a, side, 0.985))
            free = side > 0 and i in (4, 5, 6, 7)
            f.add(Tube(pts, np.linspace(0.0085, 0.0062, 13) * (1.1 if free else 1), 2), 0.004 if free else 0.0125)
    f.add(Tube([(0, -0.062, 1.478), (0, -0.074, 1.40), (0, -0.074, 1.315)], [0.012, 0.0125, 0.007], 3), 0.018)
    # Costal arch: the lower edge of the ribcage over the belly.
    f.add2(Tube([(0.008, -0.070, 1.312), (0.040, -0.063, 1.270), (0.074, -0.038, 1.212), (0.092, 0.000, 1.176)], [0.007, 0.0085, 0.008, 0.006], 4), 0.018)
    # Spine: sharp vertebrae under the skin.
    for i in range(15):
        z = 1.005 + i * 0.0385
        y = np.interp(z, [1.0, 1.10, 1.2, 1.35, 1.47, 1.56], [0.104, 0.084, 0.098, 0.116, 0.100, 0.070])
        f.add(Ell((0, y, z), (0.0095, 0.0165 + 0.004 * np.sin(i * 0.7), 0.0125), (-24, 0, 0)), 0.012)
    f.add2(Tube([(0.026, 0.080, 1.02), (0.028, 0.076, 1.12), (0.032, 0.088, 1.25), (0.030, 0.092, 1.40)], [0.018, 0.017, 0.016, 0.012], 4), 0.024)
    # Hip bones.
    f.add2(Tube([(0.058, -0.034, 0.965), (0.090, -0.034, 1.018), (0.106, 0.004, 1.046), (0.088, 0.060, 1.052), (0.040, 0.085, 1.03)], [0.013, 0.0155, 0.0145, 0.012, 0.010], 4), 0.026)
    f.add2(Tube([(0.026, -0.030, 1.02), (0.030, -0.014, 1.10), (0.038, -0.034, 1.20)], [0.012, 0.0095, 0.009], 4), 0.022)  # wasted belly strands

    # --- shoulder girdle
    f.add(Tube([(-0.150, 0.045, 1.465), (0, 0.028, 1.482), (0.150, 0.045, 1.465)], [0.030, 0.043, 0.030], 4), 0.03)
    f.add2(Tube([(0.014, 0.050, 1.600), (0.055, 0.060, 1.540), (0.165, 0.064, 1.492)], [0.022, 0.026, 0.020], 4), 0.034)
    f.add2(Ell((0.066, -0.052, 1.412), (0.056, 0.022, 0.046), (10, 0, 14)), 0.026)
    f.cut2(Ell((0.076, -0.022, 1.528), (0.036, 0.018, 0.016), (0, 14, 0)), 0.014)
    f.add2(Tube([(0.014, -0.050, 1.482), (0.070, -0.046, 1.494), (0.135, -0.004, 1.503), (0.200, 0.040, 1.494)], [0.0105, 0.0090, 0.0090, 0.0105], 5), 0.012)
    f.add2(Ell((0.088, 0.098, 1.385), (0.046, 0.014, 0.072), (6, -10, -14)), 0.016)
    f.add2(Tube([(0.044, 0.104, 1.420), (0.115, 0.108, 1.455), (0.196, 0.078, 1.490)], [0.007, 0.010, 0.011], 4), 0.013)
    f.add2(Tube([(0.196, 0.060, 1.448), (0.125, 0.062, 1.350), (0.090, 0.066, 1.240)], [0.030, 0.024, 0.014], 4), 0.03)
    f.add2(Tube([(0.200, 0.050, 1.452), (0.110, -0.030, 1.425)], [0.026, 0.018]), 0.026)

    # --- arms: skin on bone, knobbly joints
    f.add2(Ell((0.226, 0.062, 1.462), (0.054, 0.039, 0.039)), 0.024)
    f.add2(Tube([(0.212, 0.065, 1.456), (0.463, 0.073, 1.456)], [0.031, 0.0215]), 0.018)
    f.add2(Ell((0.335, 0.054, 1.462), (0.074, 0.020, 0.022), (0, 0, 2)), 0.014)
    f.add2(Ell((0.322, 0.090, 1.449), (0.078, 0.0185, 0.022)), 0.014)
    f.add2(Ell((0.463, 0.073, 1.456), (0.030, 0.029, 0.026)), 0.014)
    f.add2(Ell((0.466, 0.100, 1.456), (0.017, 0.014, 0.013)), 0.012)
    f.add2(Tube([(0.463, 0.072, 1.455), (0.560, 0.072, 1.455), (0.706, 0.066, 1.455)], [0.024, 0.022, 0.0155], 3, (1, 1, 0.74)), 0.012)
    f.add2(Tube([(0.463, 0.084, 1.452), (0.585, 0.090, 1.451), (0.706, 0.080, 1.453)], [0.015, 0.0130, 0.0110], 3), 0.012)
    f.add2(Tube([(0.470, 0.060, 1.459), (0.585, 0.055, 1.461), (0.706, 0.051, 1.457)], [0.0165, 0.0145, 0.0120], 3), 0.012)
    f.add2(Ell((0.530, 0.066, 1.457), (0.064, 0.029, 0.025)), 0.014)
    f.add2(Ell((0.708, 0.066, 1.457), (0.018, 0.027, 0.0165)), 0.010)
    f.add2(Ell((0.704, 0.090, 1.462), (0.010, 0.008, 0.009)), 0.008)
    # Hands: tendons over a thin palm, fingers that swell at every joint.
    f.add2(Ell((0.768, 0.062, 1.450), (0.052, 0.040, 0.0125)), 0.012)
    f.add2(Tube([(0.722, 0.040, 1.446), (0.748, 0.026, 1.432), (0.771, 0.009, 1.409)], [0.013, 0.014, 0.0095], 3), 0.012)
    for name, p in FINGERS.items():
        p = np.array(p)
        if name != "thumb":
            f.add2(Tube([(0.716, 0.066 + (p[0][1] - 0.066) * 0.45, 1.459), p[0]], [0.0070, 0.0085]), 0.007)
        w = 1.10 if name == "thumb" else 0.88 if name == "pinky" else 1.0
        pts, rad = [p[0]], [0.0100 * w]
        for a, b, r in ((0, 1, 0.0098), (1, 2, 0.0090), (2, 3, 0.0080), (3, 4, 0.0058)):
            pts += [(p[a] + p[b]) / 2, p[b]]
            rad += [r * 0.78 * w, r * w]
        f.add2(Tube(pts, rad), 0.003)

    # --- legs
    f.add2(Tube([(0.098, 0.036, 0.945), (0.112, 0.036, 0.75), (0.114, 0.034, 0.560)], [0.064, 0.047, 0.034], 4), 0.03)
    f.add2(Ell((0.122, 0.004, 0.755), (0.031, 0.028, 0.130), (-2, 2, 0)), 0.02)
    f.add2(Ell((0.108, 0.068, 0.760), (0.031, 0.026, 0.125)), 0.02)
    f.add2(Ell((0.114, 0.034, 0.540), (0.037, 0.037, 0.040)), 0.018)
    f.add2(Ell((0.114, 0.000, 0.550), (0.022, 0.014, 0.026)), 0.010)
    f.add2(Tube([(0.113, 0.040, 0.520), (0.114, 0.056, 0.36), (0.113, 0.080, 0.20), (0.113, 0.090, 0.085)], [0.032, 0.031, 0.021, 0.024], 4, (0.92, 1, 1)), 0.018)
    f.add2(Tube([(0.111, 0.014, 0.500), (0.109, 0.032, 0.320), (0.110, 0.068, 0.100)], [0.0185, 0.0150, 0.0160], 4), 0.013)
    f.add2(Ell((0.120, 0.080, 0.400), (0.0285, 0.031, 0.095), (-7, 0, 0)), 0.022)
    f.add2(Tube([(0.115, 0.098, 0.30), (0.115, 0.112, 0.17), (0.114, 0.120, 0.060)], [0.012, 0.0095, 0.013], 3), 0.014)
    f.add2(Ell((0.136, 0.084, 0.084), (0.010, 0.013, 0.014)), 0.012)
    f.add2(Ell((0.091, 0.078, 0.092), (0.010, 0.013, 0.014)), 0.012)
    f.add2(Ell((0.114, 0.106, 0.034), (0.027, 0.036, 0.033)), 0.022)
    f.add2(Tube([(0.112, 0.076, 0.078), (0.112, 0.015, 0.050), (0.114, -0.045, 0.026)], [0.029, 0.025, 0.018], 4, (1.15, 1, 1)), 0.022)
    for i, (x, l) in enumerate(TOES):
        s = (x - 0.114) * 0.55
        f.add2(Tube([(0.108 + (x - 0.108) * 0.5, 0.03, 0.050 - i * 0.003), (x, -0.058, 0.021)], [0.007, 0.0095]), 0.008)
        f.add2(Tube([(x, -0.058, 0.020), (x + s * 0.3, -0.058 - 0.034 * l, 0.023), (x + s * 0.65, -0.058 - 0.062 * l, 0.0125), (x + s, -0.058 - 0.088 * l, 0.0095)], [0.0110, 0.0104, 0.0098, 0.0075], 2), 0.005)

    # --- neck: windpipe and cords
    f.add(Tube([(0, 0.040, 1.490), (0, 0.030, 1.560), (0, 0.022, 1.640)], [0.050, 0.038, 0.042], 4), 0.03)
    f.add2(Tube([(0.048, 0.020, 1.655), (0.036, -0.004, 1.565), (0.013, -0.044, 1.484)], [0.010, 0.0090, 0.0075], 4), 0.011)
    f.add(Tube([(0, -0.010, 1.590), (0, -0.014, 1.545), (0, -0.028, 1.490)], [0.012, 0.0125, 0.010], 4), 0.012)
    head(f)


def head(f):
    f.add(Ell((0, 0.026, 1.738), (0.070, 0.088, 0.074)), 0.012)
    f.add(Ell((0, -0.034, 1.742), (0.054, 0.042, 0.044)), 0.024)
    f.cut2(Ell((0.080, -0.034, 1.732), (0.017, 0.030, 0.024)), 0.016)
    # Face: the mask of skin over the skull, then upper jaw, cheekbones and the muscle at the jaw joint.
    f.add(Ell((0, -0.030, 1.700), (0.059, 0.046, 0.036)), 0.016)
    f.add(Ell((0, -0.044, 1.668), (0.037, 0.042, 0.029)), 0.014)
    f.add(Ell((0, 0.006, 1.650), (0.053, 0.040, 0.052)), 0.022)
    f.add2(Tube([(0.022, -0.078, 1.674), (0.046, -0.064, 1.679), (0.062, -0.028, 1.687), (0.068, 0.014, 1.688)], [0.0090, 0.0115, 0.0095, 0.0075], 4), 0.013)
    f.add2(Tube([(0.007, -0.075, 1.7165), (0.028, -0.077, 1.7265), (0.052, -0.059, 1.7280), (0.062, -0.036, 1.710)], [0.0100, 0.0120, 0.0105, 0.0080], 4), 0.013)
    f.cut2(Ell(EYE + (0.0005, -0.012, 0.0005), (0.0180, 0.025, 0.0150), (0, -8, 0)), 0.007)
    f.add(Tube([(0, -0.070, 1.718), (0, -0.080, 1.701), (0, -0.0835, 1.692)], [0.0085, 0.0070, 0.0048], 3), 0.010)
    f.cut2(Ell((0.0050, -0.092, 1.6765), (0.0066, 0.019, 0.0125), (0, 12, 0)), 0.004)
    f.cut2(Ell((0.063, -0.044, 1.645), (0.015, 0.030, 0.022)), 0.016)
    # Jaw hanging wide open.
    f.add2(Tube([(0.056, 0.010, 1.676), (0.053, 0.006, 1.628), (0.041, -0.028, 1.588), (0.020, -0.060, 1.567), (0, -0.068, 1.563)], [0.0110, 0.0130, 0.0120, 0.0120, 0.0130], 4), 0.014)
    f.add(Ell((0, -0.018, 1.584), (0.036, 0.046, 0.014), (8, 0, 0)), 0.014)
    f.cut(Ell((0, -0.072, 1.6150), (0.0275, 0.052, 0.0325)), 0.005)
    f.cut(Ell((0, -0.026, 1.618), (0.024, 0.034, 0.023)), 0.006)
    f.add(Ell((0, -0.040, 1.590), (0.015, 0.030, 0.0080), (14, 0, 0)), 0.005)  # tongue
    # Torn cheeks: strands of skin between the jaws.
    f.add2(Tube([(0.034, -0.062, 1.655), (0.0325, -0.052, 1.615), (0.031, -0.049, 1.580)], [0.0056, 0.0032, 0.0052], 4), 0.008)
    f.add2(Tube([(0.043, -0.040, 1.655), (0.042, -0.030, 1.620), (0.040, -0.030, 1.590)], [0.0080, 0.0060, 0.0075], 4), 0.009)
    f.add(Ell((0.072, 0.020, 1.692), (0.0065, 0.015, 0.023), (12, 0, 12)), 0.005)
    f.add(Ell((-0.070, 0.018, 1.690), (0.0055, 0.010, 0.012), (12, 0, -12)), 0.006)


def trousers(c):
    """Torn work trousers: hips, one leg to below the knee, one ripped off at the thigh."""
    c.add(Ell((0, 0.034, 0.945), (0.137, 0.094, 0.066)))
    c.add(Tube([(0, 0.034, 0.990), (0, 0.034, 0.93)], [0.128, 0.128], 0, (1, 0.70, 1)), 0.02)
    c.add(Tube([(-0.102, 0.035, 0.93), (-0.118, 0.034, 0.74), (-0.118, 0.032, 0.56), (-0.116, 0.044, HEM_R + 0.01)], [0.072, 0.063, 0.055, 0.060], 4), 0.03)
    c.add(Tube([(0.102, 0.035, 0.93), (0.118, 0.034, HEM_L + 0.01)], [0.072, 0.066], 0), 0.03)


def sculpt(h=0.003):
    f = Field((-0.965, -0.20, -0.012), (0.965, 0.19, 1.845), h)
    body(f)
    c = Field((-0.22, -0.13, 0.36), (0.22, 0.19, 1.10), h)
    trousers(c)
    # Cut the legs off at ragged hems and the waistband at the hip bones.
    ax = [c.lo[i] + h * np.arange(c.n[i], dtype=np.float32) for i in range(3)]
    X, Y, Z = np.meshgrid(*ax, indexing="ij")
    P = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    near = c.d.ravel() < 0.03
    rag = np.zeros(len(P), np.float32)
    ang = np.arctan2(P[near, 1] - 0.035, np.abs(P[near, 0]) - 0.115)
    ring = np.stack([np.cos(ang), np.sin(ang), np.sign(P[near, 0]) * 3], 1)
    rag[near] = 0.030 * noise(ring, 2.2, 2, 3)
    hem = np.where(P[:, 0] > 0, HEM_L, HEM_R) + rag
    waist = 1.008 + 0.012 * np.sin(P[:, 0] * 30 + 1) - np.maximum(0, -P[:, 1]) * 0.25 + rag * 0.3
    c.d = np.maximum(c.d, np.maximum(hem - P[:, 2], P[:, 2] - waist).reshape(c.d.shape)).astype(np.float32)
    # Folds in the cloth: soft vertical creases, deeper at the crotch and the knee.
    fold = np.zeros(len(P), np.float32)
    fold[near] = 0.0085 * noise(P[near], (30, 30, 5), 1, 11) + 0.0016 * ridged(P[near] + 0.05 * np.stack([noise(P[near], 7, 1, 61)] * 3, 1), (6, 6, 16), 1, 5)
    c.d += fold.reshape(c.d.shape)

    s = tuple(slice(int(round((c.lo[i] - f.lo[i]) / h)), int(round((c.lo[i] - f.lo[i]) / h)) + c.n[i]) for i in range(3))
    skin_only = f.d[s].copy()
    f.d[s] = np.minimum(f.d[s], c.d)
    v, q = f.mesh()
    v = v.astype(np.float64)

    # Cloth where the trousers lie outside the skin.
    inside = np.all((v > c.lo + 2 * h) & (v < c.lo + (c.n - 3) * h), axis=1)
    cloth = np.zeros(len(v))
    g = Field(c.lo, c.lo + (c.n - 1) * h, h)
    g.d = skin_only[: g.n[0], : g.n[1], : g.n[2]]
    dc, ds = c.sample(v[inside]), g.sample(v[inside])
    cloth[inside] = step(-0.001, 0.0015, ds - dc)
    return detail(v, q, cloth)


def detail(v, q, cloth):
    """Creased skin: moves the surface by up to 2 mm."""
    n = vertex_normals(v, q)
    skin = 1 - cloth
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]
    arm = step(0.20, 0.30, x)
    leg = step(0.90, 0.75, z) * (1 - arm)
    headm = step(1.60, 1.65, z) * (1 - arm)
    torso = (1 - arm) * (1 - leg) * (1 - headm)
    # Sinews run along each limb: noise stretched along its axis.
    sin_arm = ridged(v, (9, 75, 75), 2, 1)
    sin_leg = ridged(v, (60, 60, 9), 2, 2)
    sin_torso = ridged(v, (26, 26, 60), 2, 4)
    crease = arm * sin_arm + leg * sin_leg + torso * sin_torso * 0.7 + headm * ridged(v, (60, 60, 60), 2, 6) * 0.45
    lumps = noise(v, 38, 2, 9)
    v = v + n * (skin * (0.0012 * (crease - 0.45) + 0.0009 * lumps))[:, None]
    return v, q, cloth, vertex_normals(v, q)


def paint(v, q, cloth, n):
    """Colour per vertex, from where it lies on the body and how it is curved."""
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]
    arm = step(0.20, 0.30, x)

    # Cavity (concave dark, ridges light): how far the surface lies below its smoothed neighbourhood.
    cav = cavity(v, q, n)
    hollow, ridge = step(0.0002, 0.0034, cav), step(0.0005, 0.0050, -cav)

    def mix(a, b, k):
        return a * (1 - k[:, None]) + np.asarray(b) * k[:, None]

    blot, blot2, blot3 = noise(v, 11, 3, 21), noise(v, 24, 3, 22), noise(v, 6, 3, 24)
    col = np.tile(np.array([0.68, 0.575, 0.465]), (len(v), 1))
    col = mix(col, (0.55, 0.53, 0.40), step(-0.05, 0.40, blot) * 0.85)   # sallow, greenish patches
    col = mix(col, (0.45, 0.27, 0.28), step(0.02, 0.42, blot2) * 0.72)   # bruises
    col = mix(col, (0.37, 0.29, 0.22), step(-0.02, 0.40, blot3) * 0.72)   # grime
    wob = v + 0.014 * np.stack([noise(v, 26, 2, i) for i in (31, 32, 33)], 1)
    veins = np.maximum(step(0.88, 0.99, ridged(wob, 13, 1, 23)), 0.7 * step(0.90, 0.99, ridged(wob, 27, 1, 25)))
    col = mix(col, (0.29, 0.17, 0.24), veins * 0.62)
    col = mix(col, (0.30, 0.17, 0.13), step(0.34, 0.50, noise(v, 62, 2, 26)) * 0.65)  # sores
    # Raw ends: forearms to fingertips and shins to toes darken to dried blood and dirt.
    col = mix(col, (0.31, 0.155, 0.12), step(0.46, 0.92, x + 0.12 * blot + 0.05 * blot2) * 0.86)
    col = mix(col, (0.29, 0.195, 0.145), step(0.46, 0.06, z + 0.08 * blot) * (1 - arm) * 0.80)
    # Torn flank, mouth, eye sockets, nose.
    wound = step(1.25, 0.72, np.linalg.norm((v - (0.112, -0.018, 1.258)) / (0.050, 0.074, 0.082), axis=1) + 0.25 * blot2)
    col = mix(col, (0.30, 0.055, 0.045), wound * np.clip(1.15 - ridge * 1.3, 0, 1))
    col = mix(col, (0.80, 0.70, 0.54), wound * ridge * 0.9)
    mouth = step(1.45, 0.85, np.linalg.norm((v - (0, -0.066, 1.612)) / (0.034, 0.050, 0.043), axis=1) + 0.2 * blot2)
    col = mix(col, (0.27, 0.045, 0.040), mouth * 0.92)
    chin = step(0.05, 0.6, noise(v, (70, 70, 12), 2, 41)) * step(1.60, 1.57, z) * step(1.40, 1.50, z) * step(0.02, -0.02, y) * step(0.07, 0.03, x)
    col = mix(col, (0.30, 0.05, 0.04), chin * 0.8)
    for s in (-1, 1):
        d = np.linalg.norm((v - EYE * (s, 1, 1)) / (0.024, 0.034, 0.021), axis=1)
        col = mix(col, (0.10, 0.055, 0.055), step(1.35, 0.75, d) * 0.95)
    col = mix(col, (0.10, 0.04, 0.04), step(1.2, 0.7, np.linalg.norm((v - (0, -0.094, 1.6745)) / (0.014, 0.014, 0.014), axis=1)))
    col = mix(col, (0.22, 0.105, 0.095), hollow * 0.80 * (1 - mouth))
    col = mix(col, (0.84, 0.73, 0.57), ridge * 0.42 * (1 - mouth) * (1 - 0.65 * arm) * step(0.0, 0.5, z))

    # Cloth: neutral grey-brown (the game tints it per body), darker in the folds and at the wet hems.
    cl = np.tile(np.array([0.50, 0.455, 0.39]), (len(v), 1)) * (1 + 0.22 * noise(v, 16, 3, 51))[:, None]
    cl = cl * (1 - 0.6 * hollow + 0.28 * ridge)[:, None]
    stain = step(0.12, 0.5, noise(v, 9, 3, 52))
    cl = mix(cl, (0.21, 0.13, 0.10), stain * 0.6)
    hem = np.where(v[:, 0] > 0, HEM_L, HEM_R)
    cl = mix(cl, (0.17, 0.125, 0.10), step(0.09, 0.0, z - hem) * 0.75)
    col = mix(col, 0, cloth) + cl * cloth[:, None]
    return np.clip(col, 0.01, 1)


def cavity(v, q, n, rounds=14):
    """Signed height of the smoothed surface over the point, along the normal (> 0 in hollows)."""
    e = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 3]], q[:, [3, 0]]])
    a, b = e[:, 0], e[:, 1]
    cnt = np.bincount(a, minlength=len(v)) + np.bincount(b, minlength=len(v))
    s = v.copy()
    for _ in range(rounds):
        acc = np.stack([np.bincount(a, s[b, i], len(v)) + np.bincount(b, s[a, i], len(v)) for i in range(3)], 1)
        s = acc / np.maximum(cnt, 1)[:, None]
    return ((s - v) * n).sum(1)
