// Gear of the Mitte bosses: cables, speaker heads, long coats (the ghouls of Mitte: `gear-mobs.ts`).

import { BoxGeometry, ConeGeometry, CylinderGeometry, TorusGeometry } from 'three';
import type { GearCtx, GearKind } from './gear';
import { speakerHead, tunic } from './hats';
import { cable, cables, implants, type Part, tf } from './kit';

/** The Mitte bosses. */
export function gearMitte(c: GearCtx, kind: GearKind): boolean {
  const { mount } = c;
  switch (kind) {
    case 'tuersteher':
      // Kabelbrocken in a bomber jacket with orange lining, dark glasses, the guest list on a clipboard.
      mount('neck_01', [...cables(4, 0.24, 0.02), [tf(new TorusGeometry(0.11, 0.03, 5, 12).scale(1.2, 1, 1.05), 0, -0.04, 0, Math.PI / 2), 'lining']]);
      mount('Head', [...implants(), [tf(new BoxGeometry(0.2, 0.04, 0.05), 0, 0.03, 0.13), 'dark']]);
      // The jacket fits the Brocken chest (spine ×1.3): a wider shell than the uniform tunic.
      mount('spine_03', [
        [tf(new CylinderGeometry(0.24, 0.2, 0.46, 12, 1, true).scale(1.2, 1, 0.9), 0, -0.12, 0.01), 'jacket'],
        [tf(new BoxGeometry(0.03, 0.42, 0.02), 0, -0.12, 0.225), 'lining'],
        [tf(new BoxGeometry(0.5, 0.06, 0.36), 0, -0.34, 0), 'jacket'],
      ], 0.08);
      mount('hand_l', [
        [tf(new BoxGeometry(0.22, 0.3, 0.018), 0, -0.14, 0.05, 0, 0.3), 'rust'],
        [tf(new BoxGeometry(0.19, 0.24, 0.006), 0, -0.15, 0.062, 0, 0.3), 'paper'],
        [tf(new BoxGeometry(0.07, 0.03, 0.03), 0, -0.01, 0.06, 0, 0.3), 'steel'],
      ]);
      break;
    case 'dirigent':
      // Torn tailcoat, white shirt front and bow tie, a rebar baton, a speaker on his back.
      mount('neck_01', [
        ...cables(2, 0.14),
        [tf(new ConeGeometry(0.035, 0.07, 4), -0.035, -0.06, 0.1, 0, 0, Math.PI / 2), 'red'],
        [tf(new ConeGeometry(0.035, 0.07, 4), 0.035, -0.06, 0.1, 0, 0, -Math.PI / 2), 'red'],
      ]);
      mount('spine_03', [
        ...tunic('dark', 'dark'),
        [tf(new BoxGeometry(0.12, 0.3, 0.02), 0, 0.06, 0.2), 'paper'],
        [tf(new BoxGeometry(0.3, 0.36, 0.2), 0, 0.0, -0.26), 'speaker'],
        [tf(new CylinderGeometry(0.04, 0.1, 0.04, 12), 0, 0.0, -0.38, Math.PI / 2), 'cone'],
        [tf(new TorusGeometry(0.1, 0.015, 4, 14), 0, 0.0, -0.4), 'pulse'],
      ], 0.08);
      mount('pelvis', [[tf(new CylinderGeometry(0.21, 0.28, 0.66, 10, 1, true, Math.PI * 0.52, Math.PI * 0.96), 0, -0.3, 0), 'dark']]);
      mount('hand_r', [[tf(new CylinderGeometry(0.012, 0.009, 0.5, 5), 0, -0.04, 0.2, Math.PI / 2 - 0.3), 'rust']]);
      break;
    case 'bassprediger':
      // 2D art: speaker head, five pink cables, cyan eyes; from the bust (X09): preacher's collar, a mixer on the chest.
      mount('neck_01', [...speakerHead(0.46, 0.56, 0.38), ...[0, 1, 2, 3, 4].map((i): Part => [cable([[-0.16 + i * 0.08, 0.3, -0.19], [-0.22 + i * 0.11, 0.18, -0.3], [-0.26 + i * 0.13, -0.05, -0.3], [-0.3 + i * 0.15, -0.3, -0.2]], 0.02), 'neon'])], 0.02);
      mount('spine_03', [
        ...tunic('violet', 'paper'),
        [tf(new BoxGeometry(0.34, 0.2, 0.08), 0, -0.14, 0.22, -0.2), 'speaker'],
        ...[0, 1, 2, 3, 4].map((i): Part => [tf(new BoxGeometry(0.035, 0.04 + (i % 3) * 0.03, 0.01), -0.12 + i * 0.06, -0.11, 0.27, -0.2), i % 2 ? 'cyan' : 'neon']),
      ], 0.08);
      mount('pelvis', [[tf(new CylinderGeometry(0.22, 0.32, 0.78, 10, 1, true, Math.PI * 0.6, Math.PI * 1.8), 0, -0.36, 0), 'violet']]);
      break;
    default:
      return false;
  }
  return true;
}
