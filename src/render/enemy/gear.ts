// Code gear per kind on the zombie rig: `gearFor` builds the mount helpers and hands the kind to its family.

import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, type Object3D, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { alexKit, assemble as assembleAlex, type Part as AlexPart, zombieAlexGear } from '../enemies-alex';
import type { LitMaterial, Materials } from '../materials';
import { band, BodyFit, type Coat, fitCoat, modelQuat, onShell } from './fit';
import { gearCharlottenburg } from './gear-charlottenburg';
import { gearMitte } from './gear-mitte';
import { gearUniforms } from './gear-uniforms';
import { gearWedding } from './gear-wedding';
import { assemble, cable, gearKit, type GearKit, type Part, tf, VEST, vestShell } from './kit';
import type { FestKey, GearKey, RevueKey } from './tables';

/** Every gear key `gearFor` takes. */
export type GearKind = GearKey | RevueKey | FestKey | 'cyber';
/** The mount helpers of one `gearFor` call, handed to the gear families. */
export interface GearCtx {
  k: GearKit; model: Object3D;
  mount: (name: string, parts: Part[], dy?: number, dz?: number, dx?: number) => Object3D | undefined;
  hangOn: (g: Object3D | undefined, hang: number) => void;
  mountCoat: (coat: Coat, hang?: number) => void;
  mountAlex: (name: string, parts: AlexPart[], dy?: number, dz?: number) => void;
}

export function gearFor(kind: GearKind, model: Object3D, materials: Materials, castShadow: boolean, pulse?: LitMaterial): Object3D[] {
  const k = gearKit(materials);
  const out: Object3D[] = [];
  const bone = (n: string): Object3D | undefined => model.getObjectByName(n);
  const p = new Vector3();
  /** Builds parts in model space around a bone's rest position and hands them to the bone. */
  /** WP5 step 3: the bosses with fitted coats paint their unlit gear into one mesh per bone. */
  const paint = kind === 'feldwebel' || kind === 'hauptmann' || kind === 'schaffner' || kind === 'brandmeister' || kind === 'rattenmutter'
    // M16: every Charlottenburg body (glass and the glows keep their own material, the cloth merges).
    || kind === 'scherbe' || kind === 'loge' || kind === 'souffleur' || kind === 'conferencier' || kind === 'ringvater' || kind === 'spiegelpaar' || kind === 'spiegelbild' || kind === 'diva'
    || kind.startsWith('revue')
    // M18: every Wedding body and the Zecher dress.
    || kind === 'teeifrit' || kind === 'baklava' || kind === 'hauptgericht' || kind === 'zugezogene' || kind === 'sultan' || kind.startsWith('fest')
    // M17: Der Zeitwart.
    || kind === 'zeitwart';
  const mount = (name: string, parts: Part[], dy = 0, dz = 0, dx = 0): Object3D | undefined => {
    const b = bone(name);
    if (!b) return undefined;
    const g = assemble(k, parts, castShadow, pulse, paint);
    b.getWorldPosition(p);
    model.worldToLocal(p);
    g.position.set(p.x + dx, p.y + dy, p.z + dz);
    model.add(g);
    b.attach(g);
    out.push(g);
    return g;
  };
  /** WP5 step 3: this gear hangs (follows only part of its bone's turn, `EnemyView.hangSkirts`). */
  const hangOn = (g: Object3D | undefined, hang: number): void => {
    if (g?.parent) { g.userData.hang = hang; g.userData.hangQ = modelQuat(g.parent, model, new Quaternion()); }
  };
  /** A fitted coat; its skirt hangs. */
  const mountCoat = (coat: Coat, hang = 0.5): void => {
    for (const [b, list] of coat.parts) {
      const g = mount(b, list);
      // H4: an own body has its coat in the mesh; `OWN_MOVES.keep` never keeps these.
      if (g) g.userData.coat = true;
      if (b === 'pelvis') hangOn(g, hang);
    }
  };
  /** M15: the same, with the Alexanderplatz kit. */
  const mountAlex = (name: string, parts: AlexPart[], dy = 0, dz = 0): void => {
    const b = bone(name);
    if (!b) return;
    const g = assembleAlex(alexKit(materials), parts, castShadow);
    b.getWorldPosition(p);
    model.worldToLocal(p);
    g.position.set(p.x, p.y + dy, p.z + dz);
    model.add(g);
    b.attach(g);
    out.push(g);
  };
  const c: GearCtx = { k, model, mount, hangOn, mountCoat, mountAlex };
  for (const family of GEAR_FAMILIES) if (family(c, kind)) break;
  return out;
}

/** Ghouls and the Alexanderplatz gear, Der Zeitwart. */
export function gearBase(c: GearCtx, kind: GearKind): boolean {
  const { model, mount, mountCoat, mountAlex } = c;
  switch (kind) {
    case 'wurzler': case 'wurzelmutter': case 'brigade':
      zombieAlexGear(kind, mountAlex);
      // H3: on the female base the Wurzel-Mutter wears a torn moss-green garden dress fitted to her body.
      if (kind === 'wurzelmutter') mountCoat(fitCoat(new BodyFit(model), { mat: 'garden', pad: 0.03, hem: 0.3, flare: 0.2, open: 0.9, sleeves: 'upper', jag: 0.08 }), 0.45);
      break;
    case 'brute':
      // Bust E02: an open orange high-vis vest with two reflective bands over the rags, a rusted collar.
      // A lathed vest that follows the Brocken's chest (waist in, chest out), open at the front; straps over the shoulders.
      mount('spine_03', [
        [vestShell(VEST, 0.8), 'vest'],
        [vestShell([[0.262, -0.1], [0.268, -0.04]], 0.8, 1.012), 'reflect'],
        [vestShell([[0.232, -0.26], [0.244, -0.2]], 0.8, 1.012), 'reflect'],
        ...[-1, 1].map((sd): Part => [tf(new BoxGeometry(0.09, 0.025, 0.36), sd * 0.13, 0.11, 0, 0, 0, sd * 0.3), 'vest']),
      ], 0.08);
      break;
    case 'spitter':
      // Swollen throat sac that glows before it spits, boils on the back.
      mount('neck_01', [
        [tf(new SphereGeometry(0.105, 10, 8), 0, -0.02, 0.09), 'acid'],
        [tf(new SphereGeometry(0.06, 8, 6), 0.09, -0.1, -0.1), 'acid'],
        [tf(new SphereGeometry(0.05, 8, 6), -0.07, -0.16, -0.12), 'acid'],
      ]);
      // Bust E03: a bloated belly that hangs over the belt (after the sac: the sac is gear [0]).
      mount('spine_01', [[tf(new SphereGeometry(0.21, 12, 9).scale(1.22, 1.05, 1.15), 0, 0.02, 0.09), 'belly']]);
      break;
    case 'zeitwart': {
      // M17 Der Zeitwart (board 2, `docs/style/fernsehturm-zeitwart.webp`): a humanoid robot, the last duty officer of
      // the Zeitnormal. Long grey-blue work coat with brass buttons and a belt, watch chains across the chest, the
      // Unruh ticking in an open brass housing on his chest (J2: his heart), a peaked cap with a dial badge, a dial
      // monocle with an amber lens, the long brass minute hand as his right forearm blade, the short heavy hour hand on
      // the left, a pendulum on his back. Head and hands are the steel skin (`TINTS`).
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'zwcoat', pad: 0.035, hem: 0.22, flare: 0.14, open: 1.3, collar: 'zwcoat' });
      const o3 = coat.o('spine_03'), o1 = coat.o('spine_01');
      for (const f of [1.6, 2.5, 3.4]) coat.add('spine_03', [onShell(new SphereGeometry(0.017, 6, 4), coat.chest, o3, f, -0.32, 0.006), 'brass']);
      for (const f of [2.4, 3.5]) coat.add('spine_01', [onShell(new SphereGeometry(0.017, 6, 4), coat.belly, o1, f, -0.3, 0.006), 'brass']);
      coat.add('spine_01', [band(coat.belly, o1, 1.2, 1.7, 0.012), 'dark'], [onShell(new BoxGeometry(0.07, 0.055, 0.012), coat.belly, o1, 1.45, 0, 0.016), 'brass']);
      for (const sd of ['l', 'r'] as const) coat.add(`lowerarm_${sd}`, [band(coat.arm[`lowerarm_${sd}`], coat.o(`lowerarm_${sd}`), 2.4, 3, 0.008), 'brass']);
      mountCoat(coat);
      // The Unruh: a brass wheel with spokes and a hairspring in an open ring housing, glowing at its hub.
      mount('spine_03', [
        [tf(new TorusGeometry(0.11, 0.016, 6, 24), 0, -0.02, 0.2), 'brass'],
        [tf(new TorusGeometry(0.075, 0.009, 4, 20), 0, -0.02, 0.21), 'brass'],
        ...[0, 1, 2].map((i): Part => [tf(new BoxGeometry(0.2, 0.012, 0.012), 0, -0.02, 0.21, 0, 0, (i * Math.PI) / 3), 'brass']),
        [tf(new SphereGeometry(0.03, 8, 6), 0, -0.02, 0.22), 'spark'],
        // Watch chains from the buttons to the pockets.
        [cable([[-0.16, 0.1, 0.17], [-0.06, -0.02, 0.2], [0.08, -0.08, 0.19], [0.18, 0.02, 0.15]], 0.008), 'brass'],
        [cable([[-0.18, -0.12, 0.16], [-0.04, -0.2, 0.19], [0.14, -0.16, 0.16]], 0.007), 'brass'],
      ], 0.02);
      // The pendulum on his back: a rod down from the shoulders and a heavy brass bob at the knees.
      mount('spine_02', [
        [tf(new CylinderGeometry(0.012, 0.012, 0.85, 6), 0, -0.3, -0.24), 'brass'],
        [tf(new CylinderGeometry(0.11, 0.11, 0.04, 18), 0, -0.74, -0.25, Math.PI / 2), 'brass'],
      ]);
      // Peaked cap with a dial badge; the dial monocle over the right eye with its amber lens.
      const head = fit.box(['Head']), hp = fit.at('Head');
      // The head is drawn smaller (`SHAPE`), so the cap sits lower than the Schaffner's.
      const at = new Vector3(head.c.x, head.max.y - 0.14, head.c.z - 0.01);
      const eye = fit.eyes.clone().add(new Vector3(-0.035, 0, 0.03)).sub(at);
      mount('Head', [
        ...([
          [tf(new CylinderGeometry(0.155, 0.138, 0.1, 16).scale(1, 1, 1.1), 0, 0.05, 0), 'zwcoat'],
          [tf(new CylinderGeometry(0.16, 0.16, 0.02, 16).scale(1, 1, 1.12), 0, 0.1, 0), 'zwcoat'],
          [tf(new CylinderGeometry(0.141, 0.141, 0.035, 16, 1, true).scale(1, 1, 1.1), 0, 0.018, 0), 'dark'],
          [tf(new CylinderGeometry(0.14, 0.14, 0.012, 14, 1, false, -1.2, 2.4).scale(1, 1, 1.45), 0, -0.002, 0.012, 0.3), 'dark'],
          [tf(new CylinderGeometry(0.03, 0.03, 0.01, 14), 0, 0.06, 0.168, Math.PI / 2 - 0.1), 'brass'],
        ] as Part[]).map(([g, m]): Part => [g.rotateX(0.16), m]),
        [tf(new TorusGeometry(0.035, 0.007, 4, 16), eye.x, eye.y, eye.z), 'brass'],
        [tf(new CircleGeometry(0.03, 12), eye.x, eye.y, eye.z + 0.002), 'lamp'],
        [cable([[eye.x - 0.03, eye.y - 0.02, eye.z], [eye.x - 0.06, eye.y - 0.12, eye.z - 0.04]], 0.004), 'brass'],
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      // Clock hands as arms: the long minute hand on the right, the short heavy hour hand on the left.
      mount('hand_r', [
        [tf(new BoxGeometry(0.05, 0.9, 0.012), 0, -0.48, 0.03), 'brass'],
        [tf(new ConeGeometry(0.06, 0.18, 4).scale(1, 1, 0.25), 0, -1.0, 0.03, Math.PI), 'brass'],
        [tf(new CylinderGeometry(0.045, 0.045, 0.03, 12), 0, 0, 0.03, Math.PI / 2), 'brass'],
      ]);
      mount('hand_l', [
        [tf(new BoxGeometry(0.09, 0.5, 0.016), 0, -0.28, 0.03), 'brass'],
        [tf(new ConeGeometry(0.1, 0.16, 4).scale(1, 1, 0.25), 0, -0.6, 0.03, Math.PI), 'brass'],
        [tf(new CylinderGeometry(0.055, 0.055, 0.035, 12), 0, 0, 0.03, Math.PI / 2), 'brass'],
      ]);
      break;
    }
    default:
      return false;
  }
  return true;
}

/** The gear families in turn; the first that knows the kind builds its gear. */
const GEAR_FAMILIES = [gearBase, gearUniforms, gearMitte, gearCharlottenburg, gearWedding];
