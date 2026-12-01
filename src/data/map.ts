// Expedition map format (M10/M11). A map is authored as anchors in meters (`koepenick.ts`); a
// scale factor stretches distances while buildings, streets and characters keep their size, so the
// whole map can grow if it plays too small. Lots (ordinary buildings, trees) are generated along
// streets and inside zones from a seed, so a bigger map simply gets more of them.
// One source for sim (colliders, walkability, encounters) and renderer (meshes).

// The code is split by job; this module re-exports all of it, so importers keep using `./map`.
export * from './map-format';
export * from './map-geom';
export * from './map-landmarks';
export * from './map-lots';
export * from './map-props';
export * from './map-edge';
export * from './map-level';
