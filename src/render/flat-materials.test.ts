import { describe, expect, it } from 'vitest';
import { flatMaterials } from './map-world';

describe('materials without a shadow of their own', () => {
  it('leaves everything that stands free in the shadow pass', () => {
    const mats = new Proxy({}, { get: (_, k) => k }) as unknown as Parameters<typeof flatMaterials>[0];
    const flat = flatMaterials(mats) as unknown as Set<string>;
    for (const k of ['litter', 'windows', 'lampGlass']) expect(flat.has(k)).toBe(true);
    // Walls, roofs, posts, cloth and signs throw shadows the player sees.
    for (const k of ['brick', 'brickRuin', 'stucco', 'concrete', 'enamel', 'iron', 'rust', 'wood', 'darkWood', 'tar', 'roof', 'carPaint', 'burlap', 'awning', 'linen', 'tarp', 'sign']) expect(flat.has(k), k).toBe(false);
  });
});
