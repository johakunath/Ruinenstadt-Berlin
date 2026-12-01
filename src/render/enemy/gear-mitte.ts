// Gear of the Mitte kinds and the WP5 ghouls: cables, speaker heads, the Zünder, Schildträger, Heuler.

import { BoxGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import type { GearCtx, GearKind } from './gear';
import { riotShield, speakerHead, tunic } from './hats';
import { cable, cables, implants, kabelLoops, type Part, tf, vestShell } from './kit';

/** Mitte kinds and the WP5 ghouls. */
export function gearMitte(c: GearCtx, kind: GearKind): boolean {
  const { mount } = c;
  switch (kind) {
    case 'cyber':
      // Neon maps (2D `D.cyber`): three pink cables and two implant dots on the plain bodies.
      mount('neck_01', cables(3, 0.16));
      mount('Head', implants());
      break;
    case 'kabel':
      // Kabelghul (bust E13): four cyan cables arching from the skull to the back, implants, a red scarf.
      mount('neck_01', [...kabelLoops('cyan'), [tf(new TorusGeometry(0.085, 0.03, 6, 16).scale(1.2, 1, 1.1), 0, 0.0, 0.01, Math.PI / 2), 'red']]);
      mount('Head', implants('cyan'));
      break;
    case 'zuender':
      // Bust E07: dynamite strapped to the chest, a detonator with a dial, a fuse with its spark, a red scarf.
      // The spark rides in its own group (gear [0]) so it can flicker; it flares while the fuse burns.
      // The fuse burns at its tip: a spark and a small flame (gear [0], its origin at the tip so it can flicker in place).
      mount('spine_03', [
        [tf(new SphereGeometry(0.028, 8, 6), 0, 0, 0), 'spark'],
        [tf(new ConeGeometry(0.035, 0.12, 8), 0, 0.06, 0), 'flame'],
        [tf(new ConeGeometry(0.02, 0.08, 6), 0.015, 0.05, 0.01, 0, 0, -0.4), 'flame'],
      ], 0.08 + 0.17, 0.25, 0.1);
      mount('spine_03', [
        ...[-0.105, -0.035, 0.035, 0.105].map((x): Part => [tf(new CylinderGeometry(0.034, 0.034, 0.3, 8), x, -0.1, 0.2), 'red']),
        [tf(new BoxGeometry(0.3, 0.035, 0.08), 0, 0.0, 0.2), 'dark'],
        [tf(new BoxGeometry(0.3, 0.035, 0.08), 0, -0.2, 0.2), 'dark'],
        [tf(new BoxGeometry(0.13, 0.1, 0.06), -0.12, -0.3, 0.22), 'dark'],
        [tf(new CylinderGeometry(0.03, 0.03, 0.012, 10), -0.12, -0.3, 0.255, Math.PI / 2), 'brass'],
        [cable([[0.035, 0.05, 0.2], [0.06, 0.12, 0.23], [0.1, 0.17, 0.25]], 0.008), 'dark'],
      ], 0.08);
      mount('neck_01', [[tf(new TorusGeometry(0.1, 0.035, 5, 12).scale(1.2, 1, 1.1), 0, -0.06, 0.01, Math.PI / 2), 'red']]);
      break;
    case 'schild':
      // Bust E06: riot gear. The shield is gear [0]: it hangs from its top edge on the chest and swings aside while
      // the guard is open. Bevelled rounded plate with a rim, a viewing window, rivets and scratches.
      mount('spine_03', riotShield(0.5, 0.82), 0.16, 0.34);
      mount('Head', [
        [tf(new SphereGeometry(0.152, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), 0, -0.01, 0), 'riot'],
        [tf(new CylinderGeometry(0.162, 0.166, 0.035, 24, 1, true), 0, -0.035, 0), 'riot'],
        [tf(new TorusGeometry(0.163, 0.008, 6, 28), 0, -0.052, 0, Math.PI / 2), 'dark'],
        // The visor: a curved strip of clear plastic swung up over the brow, with its two hinge bolts.
        [tf(new CylinderGeometry(0.178, 0.178, 0.13, 20, 1, true, -0.95, 1.9), 0, 0.06, 0, -0.5), 'visor'],
        ...[-1, 1].map((sd): Part => [tf(new CylinderGeometry(0.018, 0.018, 0.02, 10), sd * 0.165, 0.0, 0.0, 0, 0, Math.PI / 2), 'steel']),
        [new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.15, -0.04, 0.02), new Vector3(-0.08, -0.15, 0.07), new Vector3(0, -0.18, 0.09), new Vector3(0.08, -0.15, 0.07), new Vector3(0.15, -0.04, 0.02)]), 16, 0.008, 5, false), 'dark'],
      ], 0.03);
      // Chest armour in plates, layered shoulder pads.
      mount('spine_03', [
        [vestShell([[0.19, -0.3], [0.215, -0.2], [0.235, -0.08], [0.24, 0.02], [0.225, 0.1], [0.19, 0.15]], 0.25), 'riot'],
        ...[-0.2, -0.08, 0.04].map((y): Part => [vestShell([[0.232 + y * 0.05, y - 0.012], [0.236 + y * 0.05, y + 0.012]], 0.25, 1.02), 'dark']),
        ...[-1, 1].flatMap((sd): Part[] => [
          [tf(new SphereGeometry(0.12, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(1.05, 0.75, 1), sd * 0.24, 0.04, 0, 0, 0, -sd * 0.4), 'riot'],
          [tf(new SphereGeometry(0.1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(1.05, 0.75, 1), sd * 0.29, -0.03, 0, 0, 0, -sd * 0.75), 'riot'],
          [tf(new TorusGeometry(0.105, 0.006, 5, 24).scale(1.05, 1, 1), sd * 0.24, 0.05, 0, Math.PI / 2, 0, -sd * 0.4), 'dark'],
        ]),
      ], 0.08);
      for (const sd of ['l', 'r']) {
        mount(`calf_${sd}`, [[tf(new SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 1.2, 0.8), 0, 0.02, 0.05, Math.PI / 2), 'riot']]);
        mount(`lowerarm_${sd}`, [[tf(new SphereGeometry(0.055, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 1.1, 0.8), 0, 0, -0.04, -Math.PI / 2), 'riot']]);
      }
      break;
    case 'heuler':
      // Bust E08: a swollen throat (gear [0]) that bulges while it howls, the rest is rags.
      mount('neck_01', [
        [tf(new SphereGeometry(0.105, 16, 12).scale(1.25, 1.1, 1.05), 0, 0.0, 0.07), 'flesh'],
        [tf(new SphereGeometry(0.055, 12, 8), 0.085, 0.03, 0.04), 'flesh'],
        [tf(new SphereGeometry(0.05, 12, 8), -0.085, 0.02, 0.04), 'flesh'],
      ]);
      break;
    case 'bass':
      // Boxenkopf (2D art, board E14): a speaker for a head, purple rags with a yellow hazard band.
      mount('neck_01', speakerHead(0.42, 0.5, 0.36), 0.02);
      mount('spine_03', [...tunic('violet', 'hazard'), [tf(new BoxGeometry(0.46, 0.05, 0.34), 0, -0.16, 0.01), 'hazard']], 0.08);
      break;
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
