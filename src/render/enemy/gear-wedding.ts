// Gear of the Wedding kinds (M18) and the Zecher dress on `fest` maps.

import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { BodyFit, fitCoat, onShell, strip } from './fit';
import type { GearCtx, GearKind } from './gear';
import { moustache, tunic } from './hats';
import { cable, type Part, tf } from './kit';

/** Wedding kinds and the fest dress. */
export function gearWedding(c: GearCtx, kind: GearKind): boolean {
  const { model, mount, mountCoat } = c;
  switch (kind) {
    // M18 Wedding (spec m12e, board `docs/style/wedding.png`).
    case 'teeifrit': {
      // A tea spirit rising out of a brass samovar: the legs are scaled away, the samovar hangs under the pelvis to the
      // ground, a skirt of steam over the join, steam wisps off the shoulders, a glowing tea glass in each hand.
      mount('pelvis', [
        [tf(new CylinderGeometry(0.15, 0.19, 0.07, 12), 0, -0.9, 0), 'brass'],
        [tf(new CylinderGeometry(0.07, 0.11, 0.16, 10), 0, -0.79, 0), 'brass'],
        [tf(new SphereGeometry(0.25, 14, 10).scale(1, 1.15, 1), 0, -0.48, 0), 'brass'],
        [tf(new TorusGeometry(0.252, 0.022, 5, 18), 0, -0.48, 0, Math.PI / 2), 'tea'],
        [tf(new TorusGeometry(0.2, 0.012, 4, 16), 0, -0.26, 0, Math.PI / 2), 'rust'],
        [tf(new CylinderGeometry(0.018, 0.018, 0.14, 6), 0, -0.62, 0.27, Math.PI / 2), 'brass'],
        [tf(new SphereGeometry(0.025, 6, 4), 0, -0.62, 0.34), 'tea'],
        ...[-1, 1].map((sd): Part => [tf(new TorusGeometry(0.05, 0.012, 4, 10), sd * 0.27, -0.42, 0, 0, Math.PI / 2), 'brass']),
        // The spirit's tail of steam: twisted wisps from the samovar's lid up into the waist.
        ...[0, 1, 2, 3, 4].map((i): Part => {
          const a = (i / 5) * Math.PI * 2;
          return [cable([[Math.sin(a) * 0.08, -0.26, Math.cos(a) * 0.08], [Math.sin(a + 0.9) * 0.17, -0.14, Math.cos(a + 0.9) * 0.17], [Math.sin(a + 1.8) * 0.2, 0.0, Math.cos(a + 1.8) * 0.2]], 0.045), 'steam'];
        }),
      ]);
      // Steam trails off the back (kept low and behind, so it never reads as horns).
      mount('spine_03', [-1, 0, 1].map((k): Part => [cable([[k * 0.12, 0.0, -0.14], [k * 0.18, 0.06, -0.32], [k * 0.14, 0.16, -0.48], [k * 0.2, 0.2, -0.62]], 0.028), 'steam']), 0.08);
      for (const sd of ['l', 'r']) mount(`hand_${sd}`, [
        [tf(new CylinderGeometry(0.032, 0.024, 0.08, 8), 0, -0.08, 0.05), 'tea'],
        [tf(new CylinderGeometry(0.05, 0.05, 0.01, 10), 0, -0.125, 0.05), 'brass'],
      ]);
      break;
    }
    case 'baklava': case 'hauptgericht': {
      // A golem of stacked filo slabs with honey between the layers and on the fists, a block head with pistachio
      // crumbs and green eyes. The Baklava-Brocken's silver tray is gear [0] (hangs from its top edge, swings aside
      // while open); the Hauptgericht holds the tray in the left hand and turns a meat spit in the right (gear [0]).
      const boss = kind === 'hauptgericht';
      if (boss) {
        mount('hand_r', [
          // Held upright like a torch: the rod through the fist, the meat cone above it.
          [tf(new CylinderGeometry(0.022, 0.022, 1.2, 6), 0, 0.35, 0.04), 'steel'],
          [tf(new CylinderGeometry(0.18, 0.1, 0.55, 12), 0, 0.45, 0.04), 'meat'],
          ...[0.3, 0.45, 0.6].map((y): Part => [tf(new TorusGeometry(0.11 + (y - 0.3) * 0.13, 0.014, 4, 14), 0, y, 0.04, Math.PI / 2), 'filo']),
          [tf(new SphereGeometry(0.05, 8, 6), 0, 0.97, 0.04), 'brass'],
          [tf(new CylinderGeometry(0.1, 0.1, 0.02, 12), 0, 0.15, 0.04), 'steel'],
        ]);
        mount('hand_l', [
          [tf(new CylinderGeometry(0.3, 0.3, 0.02, 20), 0, -0.06, 0.12), 'silver'],
          [tf(new TorusGeometry(0.3, 0.014, 4, 22), 0, -0.05, 0.12, Math.PI / 2), 'brass'],
          ...[[-0.1, -0.06], [0.08, -0.1], [0, 0.1], [0.12, 0.08]].map(([x, z]): Part => [tf(new BoxGeometry(0.1, 0.05, 0.1), x!, -0.02, 0.12 + z!, 0, 0.4), 'filo']),
        ]);
      } else {
        mount('spine_03', [
          [tf(new CylinderGeometry(0.34, 0.34, 0.025, 24), 0, -0.34, 0, Math.PI / 2), 'silver'],
          [tf(new TorusGeometry(0.34, 0.016, 5, 28), 0, -0.34, 0.012), 'brass'],
          [tf(new TorusGeometry(0.22, 0.008, 4, 24), 0, -0.34, 0.016), 'brass'],
          [tf(new SphereGeometry(0.03, 8, 6), 0, -0.34, 0.02), 'brass'],
        ], 0.16, 0.36);
      }
      mount('neck_01', [
        [tf(new BoxGeometry(0.34, 0.28, 0.3), 0, 0.16, 0.02), 'filo'],
        ...[0.08, 0.17, 0.25].map((y): Part => [tf(new BoxGeometry(0.352, 0.022, 0.312), 0, y, 0.02), 'honey']),
        ...[[-0.1, 0.06], [0.04, -0.05], [0.11, 0.08], [-0.03, 0.1], [0.08, -0.08]].map(([x, z]): Part => [tf(new BoxGeometry(0.04, 0.025, 0.04), x!, 0.31, z!, 0, x! * 6), 'pistachio']),
        ...[-1, 1].map((sd): Part => [tf(new SphereGeometry(0.034, 8, 6), sd * 0.075, 0.18, 0.175), 'acid']),
        [tf(new BoxGeometry(0.16, 0.03, 0.02), 0, 0.09, 0.172), 'dark'],
      ]);
      mount('spine_03', [
        ...[-0.26, -0.09, 0.08].map((y, i): Part => [tf(new BoxGeometry(0.56 - i * 0.02, 0.15, 0.4), 0, y, 0.02, 0, (i - 1) * 0.08), 'filo']),
        ...[-0.175, -0.005].map((y): Part => [tf(new BoxGeometry(0.58, 0.022, 0.41), 0, y, 0.02), 'honey']),
        ...[[-0.2, -0.04], [0.06, -0.21], [0.22, -0.02], [-0.08, -0.36]].map(([x, y]): Part => [tf(new SphereGeometry(0.028, 6, 5).scale(1, 2.2, 1), x!, y!, 0.23), 'honey']),
        ...[[-0.18, 0.16], [0.12, 0.17], [0.0, 0.15]].map(([x, y]): Part => [tf(new BoxGeometry(0.05, 0.03, 0.05), x!, y!, 0.1, 0, x! * 5), 'pistachio']),
      ], 0.08);
      for (const sd of ['l', 'r'] as const) {
        mount(`upperarm_${sd}`, [[tf(new BoxGeometry(0.22, 0.2, 0.22), 0, 0.02, 0, 0, 0.3), 'filo'], [tf(new BoxGeometry(0.23, 0.02, 0.23), 0, 0.12, 0, 0, 0.3), 'honey']]);
        mount(`lowerarm_${sd}`, [[tf(new BoxGeometry(0.15, 0.15, 0.3), 0, 0, -0.08), 'filo']]);
        if (!boss) mount(`hand_${sd}`, [[tf(new SphereGeometry(0.1, 10, 8), 0, -0.06, 0.02), 'honey']]);
      }
      mount('pelvis', [[tf(new BoxGeometry(0.44, 0.18, 0.34), 0, -0.04, 0.01), 'filo'], [tf(new BoxGeometry(0.45, 0.02, 0.35), 0, 0.05, 0.01), 'honey']]);
      break;
    }
    case 'zugezogene': {
      // Der Zugezogene (Johannes, 2026-11-21): a newcomer hipster. Knit beanie, round glasses, a waxed moustache,
      // an open olive jacket over a white shirt, a tote bag on the hip, an oat-milk coffee in the left hand. His
      // e-scooter shows only while he charges (`EnemyView.scooter`).
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'olive', pad: 0.02, hem: 0.12, flare: 0.04, open: 1.6 });
      const o3 = coat.o('spine_03');
      coat.add('spine_03', [strip(coat.chest.slice(1, 6), o3, 0, 0, 0.5, 0.006), 'shirt']);
      mountCoat(coat, 0.5);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.07, head.c.z - 0.01);
      const eye = fit.eyes.clone().sub(at);
      const lip = fit.eyes.clone().add(new Vector3(0, -0.045, 0.025)).sub(at);
      mount('Head', [
        // A slouchy knit beanie (oxblood, sits back on the head; no brim, so it never reads as a hard hat).
        [tf(new SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.6, 1.08), 0, 0.03, -0.04, -0.4), 'rags'],
        [tf(new TorusGeometry(0.128, 0.018, 6, 18).scale(1, 1, 1.08), 0, 0.035, -0.02, Math.PI / 2 - 0.4), 'rags'],
        ...[-1, 1].map((sd): Part => [tf(new TorusGeometry(0.03, 0.006, 4, 14), eye.x + sd * 0.042, eye.y, eye.z + 0.03), 'dark']),
        [tf(new BoxGeometry(0.024, 0.006, 0.006), eye.x, eye.y + 0.005, eye.z + 0.03), 'dark'],
        ...moustache(lip, 0.07, 0.012, 0.012, 'hair'),
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      mount('spine_03', [
        [tf(new BoxGeometry(0.03, 0.32, 0.28), 0.3, -0.55, -0.02, 0, 0, 0.08), 'paper'],
        [cable([[-0.15, 0.14, 0.02], [0.0, 0.0, 0.17], [0.22, -0.24, 0.08], [0.29, -0.4, 0.0]], 0.01), 'paper'],
      ], 0.08);
      mount('hand_l', [
        [tf(new CylinderGeometry(0.042, 0.032, 0.12, 10), 0, -0.07, 0.05), 'paper'],
        [tf(new CylinderGeometry(0.044, 0.044, 0.02, 10), 0, 0.0, 0.05), 'dark'],
        [tf(new CylinderGeometry(0.043, 0.04, 0.04, 10), 0, -0.07, 0.05), 'stagecloth'],
      ]);
      break;
    }
    case 'sultan': {
      // Sultan Nimmersatt (board: Der Ewige Gastgeber): an emerald robe with ruby sash and gold, a glass tea-urn belly
      // that glows, serving trays on the shoulders with a dish each (the Vorspeise goes at 66 %, the Hauptgang at
      // 33 %: `userData.tier`), a gold crown band with jewels and a white feather (no religious sign), a beard, a
      // spoon sceptre. The carpet he floats on is its own group (`EnemyView.carpet`).
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'emerald', pad: 0.04, hem: 0.5, flare: 0.3, open: 1.2, collar: 'brass' });
      const o3 = coat.o('spine_03');
      coat.add('spine_03', [strip(coat.chest.slice(1, 6), o3, -0.9, 0.7, 0.12, 0.02), 'velvet']);
      for (const f of [1.6, 2.4, 3.2]) coat.add('spine_03', [onShell(new SphereGeometry(0.016, 6, 4), coat.chest, o3, f, 0.35, 0.02), 'brass']);
      mountCoat(coat, 0.5);
      mount('spine_01', [
        // A glass urn in a brass cage: three meridians and two rings, a tap in front.
        [tf(new SphereGeometry(0.23, 16, 12), 0, 0.04, 0.12), 'urn'],
        ...[-0.1, 0.16].map((y): Part => [tf(new TorusGeometry(Math.sqrt(0.237 ** 2 - y * y), 0.014, 5, 20), 0, 0.04 + y, 0.12, Math.PI / 2), 'brass']),
        ...[0, 1, 2].map((i): Part => [tf(new TorusGeometry(0.237, 0.011, 4, 24), 0, 0.04, 0.12, 0, (i * Math.PI) / 3), 'brass']),
        [tf(new CylinderGeometry(0.018, 0.018, 0.1, 6), 0, -0.08, 0.38, Math.PI / 2), 'brass'],
      ]);
      const dish = (sd: 'l' | 'r', tier: number, food: Part[]): void => {
        const g = mount(`clavicle_${sd}`, [
          [tf(new CylinderGeometry(0.2, 0.2, 0.02, 18), 0, 0.12, 0), 'brass'],
          [tf(new TorusGeometry(0.2, 0.012, 4, 18), 0, 0.13, 0, Math.PI / 2), 'brass'],
          ...food,
        ], 0.06, -0.02, sd === 'l' ? 0.26 : -0.26);
        if (g) g.userData.tier = tier;
      };
      dish('l', 1, [0, 1, 2].map((i): Part => [tf(new SphereGeometry(0.05, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), Math.sin(i * 2.1) * 0.1, 0.13, Math.cos(i * 2.1) * 0.1), i === 1 ? 'pistachio' : 'velvet']));
      dish('r', 2, [[tf(new SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.13, 0), 'meat'], [tf(new SphereGeometry(0.02, 6, 4), 0, 0.25, 0), 'filo']]);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.05, head.c.z - 0.01);
      const lip = fit.eyes.clone().add(new Vector3(0, -0.045, 0.025)).sub(at);
      mount('Head', [
        [tf(new CylinderGeometry(0.15, 0.14, 0.1, 18, 1, true), 0, 0.03, 0), 'brass'],
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i): Part => [tf(new ConeGeometry(0.025, 0.07, 4), Math.sin(i * Math.PI / 4) * 0.15, 0.11, Math.cos(i * Math.PI / 4) * 0.15), 'brass']),
        ...[0, 1, 2, 3, 4, 5].map((i): Part => [tf(new SphereGeometry(0.018, 6, 4), Math.sin(i * Math.PI / 3) * 0.152, 0.03, Math.cos(i * Math.PI / 3) * 0.152), i % 2 ? 'emerald' : 'velvet']),
        // Two feathers swept back from the band (white and emerald), not upright.
        [tf(new ConeGeometry(0.05, 0.36, 6).scale(1, 1, 0.3).translate(0, 0.18, 0), 0.05, 0.08, -0.08, -1.15, 0, -0.3), 'plume'],
        [tf(new ConeGeometry(0.035, 0.28, 6).scale(1, 1, 0.3).translate(0, 0.14, 0), -0.03, 0.08, -0.1, -1.3, 0, 0.25), 'emerald'],
        [tf(new SphereGeometry(0.03, 8, 6), 0, 0.09, 0.15), 'heart'],
        ...moustache(lip, 0.08, -0.025, 0.018, 'hair'),
        [tf(new SphereGeometry(0.06, 8, 6).scale(1, 1.3, 0.7), lip.x, lip.y - 0.07, lip.z - 0.02), 'hair'],
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      mount('hand_r', [
        [tf(new CylinderGeometry(0.016, 0.016, 1.05, 6), 0, 0.3, 0.03), 'brass'],
        [tf(new SphereGeometry(0.08, 10, 8).scale(1, 0.4, 1.4), 0, 0.88, 0.06, 0.3), 'brass'],
        [tf(new SphereGeometry(0.03, 8, 6), 0, 0.8, 0.03), 'heart'],
      ]);
      break;
    }
    // M18 Zecher on `fest` maps: a stained shirt over the rags and a mug in the right hand; the Brocken only the mug.
    case 'festShirt':
      mount('spine_03', [...tunic('shirt', 'shirt').slice(0, 2),
        [tf(new CircleGeometry(0.04, 7), 0.06, -0.05, 0.215), 'stain'], [tf(new CircleGeometry(0.03, 7), -0.08, -0.2, 0.205), 'stain']], 0.08);
      mount('pelvis', [[tf(new CylinderGeometry(0.22, 0.25, 0.16, 10, 1, true), 0, 0.02, 0.01), 'shirt']]);
      mount('hand_r', [[tf(new CylinderGeometry(0.05, 0.045, 0.14, 10), 0, -0.08, 0.06), 'beer'], [tf(new CylinderGeometry(0.052, 0.052, 0.025, 10), 0, 0.0, 0.06), 'shirt']]);
      break;
    case 'festMug':
      mount('hand_r', [[tf(new CylinderGeometry(0.065, 0.06, 0.18, 10), 0, -0.1, 0.06), 'beer'], [tf(new CylinderGeometry(0.067, 0.067, 0.03, 10), 0, 0.0, 0.06), 'shirt']]);
      break;
    default:
      return false;
  }
  return true;
}
