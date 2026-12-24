// Gear of the Wedding bosses (M18; the ghouls: `gear-mobs.ts`).

import { BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { BodyFit, fitCoat, onShell, strip } from './fit';
import type { GearCtx, GearKind } from './gear';
import { moustache } from './hats';
import { cable, type Part, tf } from './kit';

/** The Wedding bosses. */
export function gearWedding(c: GearCtx, kind: GearKind): boolean {
  const { model, mount, mountCoat } = c;
  switch (kind) {
    // M18 Wedding (spec m12e, board `docs/style/wedding.png`).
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
    default:
      return false;
  }
  return true;
}
