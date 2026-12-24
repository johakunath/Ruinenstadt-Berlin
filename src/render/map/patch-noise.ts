// Noise for things that grow or wear in patches. `wobble` (map-geom) has a diagonal wave in it: fine for river banks,
// but as a patch mask it painted parallel streaks across every square.

const hash = (i: number, j: number): number => {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** Smooth value noise, one cell per unit, 0..1. */
export function valueNoise(x: number, z: number): number {
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}

/** Irregular patches 4 to 10 m across without a direction; about -1..1, spread like `wobble`. */
export function patches(x: number, z: number): number {
  const px = x + 4.4 * (valueNoise(x * 0.23 + 9, z * 0.23) - 0.5), pz = z + 4.4 * (valueNoise(x * 0.23, z * 0.23 + 31) - 0.5);
  return (valueNoise(px / 9, pz / 9) * 0.6 + valueNoise(px / 4, pz / 4 + 50) * 0.28 + valueNoise(px / 1.8 + 20, pz / 1.8) * 0.12 - 0.5) * 3.1;
}
