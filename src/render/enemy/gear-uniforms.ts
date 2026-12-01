// Gear of the uniformed and Xhain bosses: Köpenick garrison, the Schaffner, Grenzer, Brandmeister, Rattenmutter, Spreehexe.

import { BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { lerp } from '../../sim/math';
import { band, BodyFit, fitCoat, onShell, ringAt, ringGrow, shell, strip } from './fit';
import type { GearCtx, GearKind } from './gear';
import { moustache, pickelhaube, tunic } from './hats';
import { type GearKit, type Part, tf } from './kit';

/** Köpenick, tunnel and Xhain bosses. */
export function gearUniforms(c: GearCtx, kind: GearKind): boolean {
  const { model, mount, hangOn, mountCoat } = c;
  switch (kind) {
    case 'feldwebel': case 'hauptmann': {
      // Busts X04, X01 (Johannes 2026-11-19, A and B): Pickelhaube with the gold eagle, a high-collared greatcoat
      // (the captain's longer, to the calf), gold epaulettes, a moustache (the captain's white); the captain also
      // wears a red cape over the shoulders and a gold sash. The sabre comes from the weapon rack.
      const fit = new BodyFit(model);
      const cap = kind === 'hauptmann';
      const coat = fitCoat(fit, { mat: cap ? 'officer' : 'garde', hem: cap ? 0.3 : 0.44, flare: cap ? 0.16 : 0.13, open: 1.7, collar: 'red' });
      const o3 = coat.o('spine_03'), o1 = coat.o('spine_01');
      for (const f of [1.6, 2.5, 3.4, 4.3]) coat.add('spine_03', [onShell(new SphereGeometry(0.017, 6, 4), coat.chest, o3, f, 0, 0.006), 'brass']);
      for (const f of [2.6, 3.6]) coat.add('spine_01', [onShell(new SphereGeometry(0.017, 6, 4), coat.belly, o1, f, 0, 0.006), 'brass']);
      // A belt over the waist.
      coat.add('spine_01', [band(coat.belly, o1, 1.2, 1.7, 0.012), 'dark'], [onShell(new BoxGeometry(0.07, 0.055, 0.012), coat.belly, o1, 1.45, 0, 0.016), 'brass']);
      for (const sd of ['l', 'r'] as const) {
        // Epaulettes on top of the coat's shoulder (the chest shell's highest point over the arm), fringed.
        const up = `upperarm_${sd}` as const, s = sd === 'l' ? 1 : -1;
        const cl = fit.box([`clavicle_${sd}`]), arm = coat.o(up);
        const top = new Vector3(arm.x - s * 0.03, cl.max.y + 0.035, (cl.c.z + arm.z) / 2).sub(arm);
        // H3 (Johannes): the Feldwebel's epaulettes wider and bigger.
        const ep = cap ? 1 : 1.35;
        coat.add(up,
          [tf(new BoxGeometry(0.14 * ep, 0.022, 0.11 * ep), top.x - s * 0.06 * ep, top.y + 0.005, top.z, 0, 0, s * 0.12), 'brass'],
          [tf(new CylinderGeometry(0.07 * ep, 0.07 * ep, 0.03, 16), top.x + s * 0.03 * ep, top.y, top.z), 'brass'],
          [tf(new CylinderGeometry(0.072 * ep, 0.09 * ep, 0.085 * ep, 16, 1, true), top.x + s * 0.03 * ep, top.y - 0.055 * ep, top.z), 'brass'],
          [band(coat.arm[`lowerarm_${sd}`], coat.o(`lowerarm_${sd}`), 2.45, 3, 0.008), 'red'],
        );
      }
      if (cap) {
        // The cape hangs from the shoulders down the back to the knees, open at the front; the sash over the coat.
        // It follows the coat's own rings from the shoulders down (held off it), so the coat never shows through.
        const c = coat.chest, top = c.length - 1;
        const cape = [ringGrow(c[top - 1]!, 1.05, 0.025), ringGrow(c[top - 2]!, 1.08, 0.04), ringGrow(c[top - 3]!, 1.08, 0.05), ringGrow(c[2]!, 1.06, 0.06),
          ringGrow(coat.belly[3]!, 1.1, 0.07), ringGrow(coat.belly[0]!, 1.12, 0.08), ...[2, 3].map((i) => ringGrow(coat.skirt[i]!, 1.06, 0.07))];
        coat.add('spine_03', [shell(cape, o3, cape.map((_, i) => lerp(2.3, 3.3, i / (cape.length - 1))), 22), 'red']);
        coat.add('spine_03', [strip(coat.chest.slice(1), o3, -0.9, 0.5, 0.2, 0.014), 'brass']);
        coat.add('spine_01', [strip(coat.belly.slice(2), o1, 0.75, 0.55, 0.2, 0.016), 'brass']);
      }
      mountCoat(coat);
      // The helmet sits over the skull, tipped forward with the face; the moustache under the nose.
      const head = fit.box(['Head']), hp = fit.at('Head');
      // H3 (Johannes): the Feldwebel's helmet sits higher and is narrower at the bottom.
      const at = new Vector3(head.c.x, head.max.y - (cap ? 0.1 : 0.065), head.c.z - 0.01);
      const lip = fit.eyes.clone().add(new Vector3(0, -0.045, 0.025)).sub(at);
      const helm = pickelhaube(cap ? 1 : 0.82).map(([g, m]): Part => [g.rotateX(0.18), m]);
      mount('Head', [...helm, ...moustache(lip, cap ? 0.075 : 0.065, cap ? -0.022 : 0.022, cap ? 0.019 : 0.011, cap ? 'white' : 'hair')], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      break;
    }
    case 'schaffner': {
      // Bust X05 (Johannes 2026-11-19, A): peaked cap with a brass badge, a long double-breasted coat (two rows of
      // buttons), the signal disc (Kelle) held high in the right hand on a long handle.
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'navy', hem: 0.27, flare: 0.15, open: 1.45, collar: 'navy' });
      const o3 = coat.o('spine_03'), o1 = coat.o('spine_01');
      for (const a of [-0.36, 0.36]) {
        for (const f of [1.5, 2.4, 3.3, 4.2]) coat.add('spine_03', [onShell(new SphereGeometry(0.018, 6, 4), coat.chest, o3, f, a * (1 + (f - 1.5) * 0.12), 0.006), 'brass']);
        for (const f of [2.4, 3.6]) coat.add('spine_01', [onShell(new SphereGeometry(0.018, 6, 4), coat.belly, o1, f, a * 0.85, 0.006), 'brass']);
      }
      // The overlapping front edge and the lapels in a darker cloth, brass cuff buttons.
      coat.add('spine_03', [strip(coat.chest.slice(1, 6), o3, 0.55, 0.12, 0.05, 0.01), 'dark']);
      coat.add('spine_01', [strip(coat.belly.slice(1), o1, 0.12, 0.12, 0.035, 0.01), 'dark']);
      for (const sd of ['l', 'r'] as const) coat.add(`lowerarm_${sd}`, [band(coat.arm[`lowerarm_${sd}`], coat.o(`lowerarm_${sd}`), 2.4, 3, 0.008), 'dark']);
      mountCoat(coat);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.075, head.c.z - 0.01);
      mount('Head', [
        [tf(new CylinderGeometry(0.155, 0.138, 0.1, 16).scale(1, 1, 1.1), 0, 0.05, 0), 'navy'],
        [tf(new CylinderGeometry(0.158, 0.158, 0.02, 16).scale(1, 1, 1.1), 0, 0.1, 0), 'navy'],
        [tf(new CylinderGeometry(0.141, 0.141, 0.035, 16, 1, true).scale(1, 1, 1.1), 0, 0.018, 0), 'dark'],
        [tf(new CylinderGeometry(0.14, 0.14, 0.012, 14, 1, false, -1.2, 2.4).scale(1, 1, 1.45), 0, -0.002, 0.012, 0.3), 'dark'],
        [tf(new BoxGeometry(0.06, 0.03, 0.01), 0, 0.06, 0.168, -0.1), 'brass'],
        [tf(new TorusGeometry(0.141, 0.006, 4, 18).scale(1, 1.1, 1), 0, 0.036, 0, Math.PI / 2), 'brass'],
      ].map(([g, m]): Part => [(g as BufferGeometry).rotateX(0.16), m as keyof GearKit]), at.y - hp.y, at.z - hp.z, at.x - hp.x);
      // The Kelle: a long handle up from the fist, leaning out, the red disc with a white ring over the head.
      mount('hand_r', [
        [tf(new CylinderGeometry(0.014, 0.016, 0.95, 6), 0.0, 0.36, 0.03, 0, 0, 0.18), 'rust'],
        [tf(new CylinderGeometry(0.115, 0.115, 0.02, 20), -0.15, 0.88, 0.04, Math.PI / 2), 'red'],
        [tf(new TorusGeometry(0.1, 0.012, 4, 20), -0.15, 0.88, 0.052), 'white'],
        [tf(new TorusGeometry(0.117, 0.008, 4, 20), -0.15, 0.88, 0.04), 'rust'],
      ], -0.04, 0.02);
      break;
    }
    case 'grenzer':
      // GDR border guard: peaked cap with a high crown, grey-green tunic, a rifle in the right hand.
      mount('Head', [
        [tf(new CylinderGeometry(0.15, 0.13, 0.1, 12), 0, 0.06, 0), 'olive'],
        [tf(new CylinderGeometry(0.17, 0.15, 0.04, 12).scale(1, 1, 1.08), 0, 0.12, -0.01), 'olive'],
        [tf(new BoxGeometry(0.2, 0.015, 0.1), 0, 0.01, 0.12, 0.2), 'dark'],
        [tf(new TorusGeometry(0.135, 0.012, 4, 14), 0, 0.03, 0, Math.PI / 2), 'red'],
        [tf(new SphereGeometry(0.022, 6, 4), 0, 0.09, 0.14), 'brass'],
      ], 0.12);
      mount('spine_03', [...tunic('olive', 'dark'), [tf(new BoxGeometry(0.42, 0.04, 0.3), 0, -0.36, 0), 'dark']], 0.08);
      mount('hand_r', [
        [tf(new BoxGeometry(0.05, 0.07, 0.62), 0, -0.04, 0.16), 'dark'],
        [tf(new BoxGeometry(0.045, 0.1, 0.2), 0, -0.07, -0.22, -0.2), 'rust'],
        [tf(new BoxGeometry(0.035, 0.13, 0.05), 0, -0.13, 0.12, 0.3), 'dark'],
      ]);
      break;
    case 'brandmeister': {
      // Bust X10 (Johannes 2026-11-19, A): a burning fire helmet (the flames are gear [0] and flicker), a turnout
      // coat with yellow reflective bands fitted to his body (it clipped through him before), a lamp on the chest.
      const fit = new BodyFit(model);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.09, head.c.z - 0.02);
      const flames: Part[] = [];
      for (const [x, z, h, r, lean] of [[0, 0.02, 0.34, 0.075, -0.15], [0.07, -0.05, 0.26, 0.06, -0.35], [-0.07, -0.04, 0.27, 0.06, -0.3], [0.1, 0.07, 0.18, 0.045, 0.1], [-0.1, 0.06, 0.2, 0.045, 0.15], [0, -0.13, 0.2, 0.055, -0.6], [0.16, -0.1, 0.13, 0.035, -0.4], [-0.15, -0.12, 0.14, 0.035, -0.5]] as const) {
        // H3 (Johannes): the flames stand higher.
        const hh = h * 1.65;
        flames.push([tf(new ConeGeometry(r, hh, 7), x, 0.13 + hh / 2 - 0.02, z, lean, 0, x * 2), 'helmFire']);
        flames.push([tf(new ConeGeometry(r * 0.5, hh * 0.6, 6), x, 0.13 + hh * 0.28, z + 0.01, lean, 0, x * 2), 'helmFlame']);
      }
      // The fire keeps burning upwards when he throws his head back.
      hangOn(mount('Head', flames, at.y - hp.y, at.z - hp.z, at.x - hp.x), 0.75);
      mount('Head', [
        [tf(new SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1.12), 0, 0, 0), 'helmet'],
        // The long brim, wide at the back like an old leather fire helmet; the front shield with its badge; the comb.
        [tf(new CylinderGeometry(0.2, 0.21, 0.014, 20).scale(1, 1, 1.35), 0, -0.004, -0.06, -0.12), 'helmet'],
        [tf(new BoxGeometry(0.13, 0.11, 0.014), 0, 0.07, 0.17, -0.3), 'helmet'],
        [tf(new BoxGeometry(0.08, 0.06, 0.008), 0, 0.072, 0.18, -0.3), 'brass'],
        [tf(new BoxGeometry(0.025, 0.05, 0.3).scale(1, 1, 1), 0, 0.13, -0.02), 'brass'],
        [tf(new TorusGeometry(0.152, 0.008, 4, 20).scale(1, 1.12, 1), 0, 0.01, 0, Math.PI / 2), 'brass'],
      ].map(([g, m]): Part => [(g as BufferGeometry).rotateX(0.15), m as keyof GearKit]), at.y - hp.y, at.z - hp.z, at.x - hp.x);
      const coat = fitCoat(fit, { mat: 'turnout', pad: 0.035, hem: 0.5, flare: 0.1, open: 1.35, collar: 'turnout' });
      const o3 = coat.o('spine_03'), o1 = coat.o('spine_01'), op = coat.o('pelvis');
      // Two bands round the chest and the waist, one round the hem, two on each sleeve.
      coat.add('spine_03', [band(coat.chest, o3, 1.0, 1.45, 0.012), 'band']);
      coat.add('spine_01', [band(coat.belly, o1, 2.0, 2.5, 0.012), 'band']);
      coat.add('pelvis', [shell([ringGrow(ringAt(coat.skirt, 4.0), 1, 0.012), ringGrow(ringAt(coat.skirt, 4.45), 1, 0.012)], op, [1.25, 1.3]), 'band']);
      for (const sd of ['l', 'r'] as const) {
        coat.add(`upperarm_${sd}`, [band(coat.arm[`upperarm_${sd}`], coat.o(`upperarm_${sd}`), 1.5, 1.85, 0.01), 'band']);
        coat.add(`lowerarm_${sd}`, [band(coat.arm[`lowerarm_${sd}`], coat.o(`lowerarm_${sd}`), 2.2, 2.55, 0.01), 'band']);
      }
      // The lamp on the left of the chest: a brass housing, its lit lens, a strap; the coat's buckles.
      coat.add('spine_03',
        [onShell(tf(new CylinderGeometry(0.058, 0.065, 0.06, 14), 0, 0, 0.03, Math.PI / 2), coat.chest, o3, 2.6, 0.45, 0.004), 'brass'],
        [onShell(tf(new CylinderGeometry(0.044, 0.044, 0.012, 14), 0, 0, 0.062, Math.PI / 2), coat.chest, o3, 2.6, 0.45, 0.004), 'lamp'],
        [strip(coat.chest.slice(1, 6), o3, 0.45, 0.45, 0.06, 0.01), 'dark'],
        ...[1.9, 3.3].map((f): Part => [onShell(new BoxGeometry(0.05, 0.022, 0.012), coat.chest, o3, f, 0.04, 0.008), 'steel']),
      );
      coat.add('spine_01', ...[1.5, 3.2].map((f): Part => [onShell(new BoxGeometry(0.05, 0.022, 0.012), coat.belly, o1, f, 0.04, 0.008), 'steel']));
      mountCoat(coat);
      break;
    }
    case 'rattenmutter': {
      // Bust X06 (Johannes 2026-11-19, A): a giant rat head with a crown replaces the human head (the skull is
      // shrunk away, SHAPE Head 0.05; mounted on the neck as the Wurzler's sunflower), a fur cloak over the shoulders
      // and a long torn rag dress; strongly hunched (HUNCH), so the head is built tipped up.
      const fit = new BodyFit(model);
      const hd = fit.at('Head'), nk = fit.at('neck_01');
      const rat: Part[] = [
        [tf(new SphereGeometry(0.16, 16, 12).scale(1, 0.9, 1.25), 0, 0, 0), 'fur'],
        [tf(new ConeGeometry(0.105, 0.3, 14).scale(1, 0.78, 1), 0, -0.03, 0.24, Math.PI / 2), 'fur'],
        [tf(new SphereGeometry(0.036, 10, 8), 0, -0.035, 0.39), 'pink'],
        // The open lower jaw, the long yellow incisors, a dark mouth.
        [tf(new ConeGeometry(0.07, 0.24, 10).scale(1, 0.6, 1), 0, -0.1, 0.18, Math.PI / 2 + 0.28), 'fur'],
        [tf(new BoxGeometry(0.09, 0.012, 0.16), 0, -0.075, 0.24, 0.12), 'dark'],
        ...[-1, 1].map((sd): Part => [tf(new BoxGeometry(0.02, 0.06, 0.012), sd * 0.013, -0.085, 0.355, -0.15), 'bone']),
        ...[-1, 1].map((sd): Part => [tf(new SphereGeometry(0.026, 8, 6), sd * 0.085, 0.045, 0.15), 'eye']),
        // H3 (Johannes): big round ears, half again the old size, pink inside with dark veins, one torn at the rim.
        ...[-1, 1].flatMap((sd): Part[] => [
          [tf(new SphereGeometry(0.13, 16, 10).scale(1, 1.12, 0.26), sd * 0.15, 0.17, -0.05, -0.25, sd * 0.4, -sd * 0.4), 'fur'],
          [tf(new SphereGeometry(0.095, 14, 10).scale(1, 1.1, 0.18), sd * 0.153, 0.172, -0.026, -0.25, sd * 0.4, -sd * 0.4), 'pink'],
          [tf(new CylinderGeometry(0.004, 0.003, 0.12, 3), sd * 0.155, 0.17, -0.018, -0.25, sd * 0.4, -sd * 0.4 + sd * 0.3), 'grime'],
          [tf(new BoxGeometry(0.04, 0.03, 0.05), sd * 0.24, 0.26, -0.06, 0, 0, sd * 0.6), sd > 0 ? 'furDark' : 'fur'],
        ]),
        // Matted tufts all over the skull, cheeks and neck in two shades, pointing back and out (placed from a fixed pattern).
        ...Array.from({ length: 34 }, (_, n): Part => {
          const u = (n * 0.618034) % 1, v = ((n * 0.381966 + 0.13) % 1);
          const a = (u - 0.5) * Math.PI * 1.5, b = -0.3 + v * 1.25;
          const r = 0.165;
          const x = Math.sin(a) * Math.cos(b) * r, y = Math.sin(b) * r * 0.9, z = Math.cos(a) * Math.cos(b) * r * 1.2 - 0.03;
          const len = 0.09 + ((n * 7) % 5) * 0.018;
          return [tf(new ConeGeometry(0.03 + (n % 3) * 0.006, len, 4), x, y, z, -1.1 - b * 0.4, 0, -Math.sin(a) * 1.1), n % 3 === 0 ? 'furDark' : 'fur'];
        }),
        // Grime: a dark muzzle, dirt under the eyes, a scar across the snout, a chipped incisor.
        [tf(new SphereGeometry(0.06, 10, 8).scale(1.1, 0.7, 1.6), 0, -0.05, 0.3), 'grime'],
        ...[-1, 1].map((sd): Part => [tf(new SphereGeometry(0.03, 8, 6).scale(1.4, 0.6, 0.5), sd * 0.09, 0.02, 0.155), 'grime']),
        [tf(new BoxGeometry(0.012, 0.008, 0.12), 0.03, 0.035, 0.27, 0, 0.5, 0), 'pink'],
        [tf(new BoxGeometry(0.02, 0.025, 0.013), -0.013, -0.12, 0.358, -0.15), 'grime'],
        // Whiskers, three a side.
        ...[-1, 1].flatMap((sd) => [0.18, 0, -0.18].map((a): Part => [tf(new CylinderGeometry(0.003, 0.002, 0.24, 3), sd * 0.15, -0.03 + a * 0.12, 0.32, a, 0, sd * (Math.PI / 2 - 0.25)), 'white'])),
        // The crown: a brass band with five points and red stones.
        [tf(new CylinderGeometry(0.1, 0.09, 0.06, 14, 1, true), 0, 0.15, 0.0), 'brass'],
        ...[0, 1, 2, 3, 4].flatMap((n): Part[] => {
          const a = (n / 5) * Math.PI * 2;
          return [
            [tf(new ConeGeometry(0.022, 0.08, 5), Math.sin(a) * 0.095, 0.21, Math.cos(a) * 0.095), 'brass'],
            [tf(new SphereGeometry(0.014, 6, 4), Math.sin(a) * 0.1, 0.152, Math.cos(a) * 0.1), 'red'],
          ];
        }),
        // A fur ruff where the head meets the neck.
        ...[0, 1, 2, 3, 4, 5, 6].map((n): Part => {
          const a = Math.PI * 0.55 + (n / 6) * Math.PI * 0.9;
          return [tf(new ConeGeometry(0.05, 0.2, 6), Math.sin(a) * 0.12, -0.06, Math.cos(a) * 0.12 - 0.08, Math.cos(a) * 1.2 + 1.2, 0, -Math.sin(a) * 1.2), 'fur'];
        }),
      ];
      mount('neck_01', rat.map(([g, m]): Part => [g.scale(1.5, 1.5, 1.5).rotateX(-0.7), m]), hd.y - nk.y + 0.1, hd.z - nk.z + 0.1, hd.x - nk.x);
      const coat = fitCoat(fit, { mat: 'rags', pad: 0.03, hem: 0.22, flare: 0.17, open: 1.2, sleeves: 'upper', jag: 0.07 });
      // The fur cloak: from the neck over the shoulders and the hump, torn, open a little at the front.
      const c = coat.chest, top = c.length - 1;
      const cloak = [ringGrow(c[top]!, 1.08, 0.015), ringGrow(c[top - 1]!, 1.02, 0.03), ringGrow(c[top - 2]!, 1.02, 0.04), ringGrow(c[top - 3]!, 1.02, 0.045), ringGrow(c[3]!, 1.02, 0.05), ringGrow(c[1]!, 1.03, 0.055)];
      coat.add('spine_03', [shell(cloak, coat.o('spine_03'), cloak.map((_, i) => lerp(1.2, 2.1, i / (cloak.length - 1))), 24, 0.09), 'fur']);
      coat.add('spine_01', [band(coat.belly, coat.o('spine_01'), 1.3, 1.7, 0.012), 'dark']);
      mountCoat(coat, 0.45);
      break;
    }
    case 'spreehexe':
      // Punk witch of the squats: a purple and green crest, a long black coat, acid glowing in her hand.
      mount('Head', [
        ...[0, 1, 2, 3, 4, 5].map((i): Part => [tf(new ConeGeometry(0.045, 0.3 - Math.abs(i - 2.5) * 0.04, 5).scale(0.5, 1, 1), 0, 0.17, 0.14 - i * 0.055, -0.2 + i * 0.08), i % 2 ? 'acid' : 'punk']),
      ], 0.06);
      mount('spine_03', [...tunic('dark', 'dark'), [tf(new BoxGeometry(0.05, 0.05, 0.05), -0.12, 0.05, 0.19), 'steel'], [tf(new BoxGeometry(0.05, 0.05, 0.05), 0.12, 0.05, 0.19), 'steel']], 0.08);
      mount('pelvis', [[tf(new CylinderGeometry(0.22, 0.36, 0.86, 10, 1, true, Math.PI * 0.55, Math.PI * 1.9), 0, -0.4, 0), 'dark']]);
      mount('hand_l', [[tf(new SphereGeometry(0.1, 10, 8), 0, -0.14, 0), 'acid'], [tf(new TorusGeometry(0.14, 0.008, 4, 14), 0, -0.14, 0, Math.PI / 2), 'acid']]);
      break;
    default:
      return false;
  }
  return true;
}
