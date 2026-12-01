// Gear of the Charlottenburg kinds (M16): glass, tux and gowns, and the 1920s dress on `revue` maps.

import { BoxGeometry, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, IcosahedronGeometry, OctahedronGeometry, Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { band, BodyFit, fitCoat, onShell, ringDrop, ringGrow, shell, strip } from './fit';
import type { GearCtx, GearKind } from './gear';
import { glassFan, moustache, shard, topHat, tunic } from './hats';
import { cable, type GearKit, type Part, tf } from './kit';

/** Charlottenburg kinds and the revue dress. */
export function gearCharlottenburg(c: GearCtx, kind: GearKind): boolean {
  const { model, mount, hangOn, mountCoat } = c;
  switch (kind) {
    case 'scherbe': case 'spiegelpaar': case 'spiegelbild': {
      // M16 board: a revue dancer in cut glass. Scherbentänzerin: a glass bodice and a torn shard tutu, violet
      // feathers, a porcelain half mask, pearls. Spiegelpaar: the same cut in silver glass with a red sash and a lit
      // heart (the real one); the reflection in cold frost without either.
      const fit = new BodyFit(model);
      const real = kind === 'spiegelpaar', refl = kind === 'spiegelbild';
      const mat: keyof GearKit = refl ? 'frost' : 'glass';
      const coat = fitCoat(fit, { mat, pad: 0.014, hem: 0.62, flare: 0.3, open: 0.2, sleeves: 'none', jag: 0.09 });
      const o3 = coat.o('spine_03'), op = coat.o('pelvis');
      // A corset to the bust, the shoulders bare (the fitted chest shell would reach over the shoulders).
      coat.parts.set('spine_03', [[band(coat.chest, o3, 0.2, 3.3, 0.004), mat]]);
      // Shards stand out of the skirt's hem and the bodice, pointing down and out like a broken tutu.
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        coat.add('pelvis', [onShell(shard(0.035, 0.16 + (i % 3) * 0.04).rotateX(Math.PI * 0.62), coat.skirt, op, 4.2 + (i % 2) * 0.5, a, 0.006), mat]);
      }
      for (const a of [-0.7, -0.25, 0.25, 0.7]) coat.add('spine_03', [onShell(shard(0.03, 0.12).rotateX(-0.3), coat.chest, o3, 2.6, a, 0.004), mat]);
      if (real) {
        coat.add('spine_03', [strip(coat.chest.slice(1), o3, -0.9, 0.7, 0.16, 0.016), 'red']);
        coat.add('spine_03', [onShell(new OctahedronGeometry(0.045, 0).scale(1, 1.25, 0.6), coat.chest, o3, 3.1, 0.35, 0.012), 'heart']);
      }
      mountCoat(coat, 0.35);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.05, head.c.z - 0.02);
      // The female base has no eye mesh: the mask sits on the front of the head box.
      const eye = new Vector3(head.c.x, head.c.y - 0.005, head.max.z - 0.03).sub(at);
      const plume: Part[] = [];
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * 0.32;
        const len = 0.56 - Math.abs(i - 2) * 0.08;
        plume.push([tf(new ConeGeometry(0.05, len, 5).scale(1, 1, 0.35).translate(0, len / 2, 0), Math.sin(a) * 0.05, 0.08, -0.06, -0.3, 0, -a * 1.4), refl ? 'silver' : 'feather']);
      }
      mount('Head', [
        ...plume,
        [tf(new TorusGeometry(0.12, 0.01, 4, 18), 0, 0.03, 0, Math.PI / 2 - 0.25), refl ? 'frost' : 'glass'],
        ...[-1, 0, 1].map((k): Part => [tf(shard(0.022, 0.08), k * 0.06, 0.05, 0.1 - Math.abs(k) * 0.02, -0.4, 0, -k * 0.4), mat]),
        // The porcelain half mask over the eyes.
        [tf(new SphereGeometry(0.11, 12, 6, Math.PI / 2 - 1.1, 2.2, 1.15, 0.6), eye.x, eye.y - 0.02, eye.z - 0.085), refl ? 'frost' : 'shirt'],
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      mount('neck_01', [[tf(new TorusGeometry(0.075, 0.012, 5, 16).scale(1.1, 1, 1.05), 0, -0.04, 0.012, Math.PI / 2 + 0.3), 'pearl']]);
      break;
    }
    case 'loge': {
      // M16 board: a box-seat bruiser in a torn tux. The smoked-glass front on the chest is gear [0]: it hangs from its
      // top edge and swings aside while his guard is down; a lit chandelier glows behind it. Glass shards on the shoulders
      // and fists, a crimson cape scrap.
      const plate = new Shape();
      const W = 0.21, H = 0.44;
      plate.moveTo(-W, 0); plate.lineTo(W, 0); plate.lineTo(W * 1.08, -H * 0.45); plate.lineTo(W * 0.6, -H); plate.lineTo(-W * 0.6, -H); plate.lineTo(-W * 1.08, -H * 0.45); plate.lineTo(-W, 0);
      const pane = new ExtrudeGeometry(plate, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 1, curveSegments: 1 });
      const facets: Part[] = [[pane, 'smoke']];
      for (const [x, y, w, h, r] of [[-0.08, -0.13, 0.04, 0.14, 0.4], [0.09, -0.17, 0.035, 0.15, -0.5], [0, -0.3, 0.05, 0.12, 0.1], [-0.12, -0.33, 0.03, 0.08, -0.6], [0.14, -0.06, 0.03, 0.07, 0.9]] as const) facets.push([tf(shard(w, h), x, y, 0.03, 0, 0, r), 'glass']);
      facets.push([new TubeGeometry(new CatmullRomCurve3(plate.getPoints(1).map((q) => new Vector3(q.x, q.y, 0.03)), true), 24, 0.01, 4, true), 'silver']);
      mount('spine_03', facets, 0.06, 0.27);
      mount('spine_03', [
        // The chandelier inside his chest: three lit drops on a brass ring.
        [tf(new TorusGeometry(0.08, 0.008, 4, 14), 0, -0.1, 0.24, Math.PI / 2), 'brass'],
        ...[-1, 0, 1].map((k): Part => [tf(new OctahedronGeometry(0.03, 0).scale(1, 1.6, 1), k * 0.07, -0.16 - (k === 0 ? 0.04 : 0), 0.25), 'chandelier']),
      ], 0.08);
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'tux', pad: 0.03, hem: 0.42, flare: 0.12, open: 1.5, collar: 'velvet', jag: 0.06 });
      const o3 = coat.o('spine_03');
      const c = coat.chest, top = c.length - 1;
      coat.add('spine_03', [shell([ringGrow(c[top - 1]!, 1.06, 0.02), ringGrow(c[top - 3]!, 1.06, 0.03), ringGrow(c[1]!, 1.04, 0.04)], o3, [2.6, 3.4, 4.2], 14, 0.1), 'velvet']);
      for (const sd of ['l', 'r'] as const) {
        const up = `upperarm_${sd}` as const, lo = `lowerarm_${sd}` as const, s = sd === 'l' ? 1 : -1;
        coat.add(up, ...[0, 1, 2].map((i): Part => [tf(shard(0.05, 0.16 - i * 0.03), s * 0.04, 0.02 - i * 0.03, -0.03 + i * 0.05, 0.3 - i * 0.3, 0, s * (1.1 + i * 0.2)), 'smoke']));
        coat.add(lo, [band(coat.arm[lo], coat.o(lo), 1.6, 3, 0.012), 'smoke']);
      }
      mountCoat(coat, 0.5);
      for (const sd of ['l', 'r']) mount(`hand_${sd}`, [0, 1, 2, 3].map((i): Part => [tf(shard(0.035, 0.1), (i - 1.5) * 0.03, -0.05, 0.03, Math.PI * 0.7, 0, (i - 1.5) * 0.3), i % 2 ? 'glass' : 'smoke']));
      break;
    }
    case 'souffleur': {
      // M16 board: the prompter in a long plum coat, a white mirror mask, a fan crest of glass behind the head, violet
      // ribbons trailing from the shoulders. He hovers (`poseZombie`).
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'plum', pad: 0.025, hem: 0.3, flare: 0.18, open: 1.1, jag: 0.12 });
      mountCoat(coat, 0.55);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.c.y, head.c.z);
      const eye = fit.eyes.clone().sub(at);
      mount('Head', [
        ...glassFan(11, Math.PI * 1.15, 0.44, 0.05).map(([g, m]): Part => [g.rotateX(-0.35).translate(0, 0.0, -0.12), m]),
        [tf(new SphereGeometry(0.115, 14, 10, Math.PI / 2 - 1.2, 2.4, 0.5, 1.9).scale(1, 1.12, 1), eye.x, eye.y - 0.02, eye.z - 0.085), 'shirt'],
        ...[-1, 1].map((k): Part => [tf(new BoxGeometry(0.035, 0.012, 0.01), eye.x + k * 0.04, eye.y, eye.z + 0.035), 'mirror']),
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      mount('spine_03', [-1, -0.4, 0.4, 1].map((k): Part => [cable([[k * 0.14, 0.12, -0.12], [k * 0.22, -0.1, -0.22], [k * 0.26, -0.45, -0.18], [k * 0.3, -0.8, -0.26]], 0.014), 'feather']), 0.08);
      break;
    }
    case 'conferencier': {
      // M16: the master of ceremonies. Tailcoat open at the front, white shirt front and a crimson bow tie, a top hat,
      // a half mask of mirror shards over the right eye, a cane with a cut-glass knob.
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'tux', pad: 0.025, hem: 0.36, flare: 0.08, open: 2.7, collar: 'tux' });
      const o3 = coat.o('spine_03');
      coat.add('spine_03', [strip(coat.chest.slice(1, 6), o3, 0, 0, 0.32, 0.006), 'shirt']);
      for (const f of [2, 2.8, 3.6]) coat.add('spine_03', [onShell(new SphereGeometry(0.012, 6, 4), coat.chest, o3, f, 0, 0.014), 'pearl']);
      mountCoat(coat, 0.45);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.06, head.c.z - 0.01);
      const eye = fit.eyes.clone().sub(at);
      mount('Head', [
        ...topHat(),
        ...[[-0.045, 0.01, 0.4], [-0.07, -0.02, -0.3], [-0.03, -0.04, 1.2], [-0.075, 0.025, 2.2]].map(([x, y, r]): Part => [tf(shard(0.03, 0.06), eye.x + x!, eye.y + y!, eye.z + 0.01, 0.1, 0, r), 'mirror']),
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      mount('neck_01', [
        [tf(new ConeGeometry(0.035, 0.07, 4), -0.035, -0.07, 0.1, 0, 0, Math.PI / 2), 'velvet'],
        [tf(new ConeGeometry(0.035, 0.07, 4), 0.035, -0.07, 0.1, 0, 0, -Math.PI / 2), 'velvet'],
      ]);
      mount('hand_r', [
        [tf(new CylinderGeometry(0.012, 0.012, 0.95, 6), 0, -0.4, 0.03), 'silver'],
        [tf(new IcosahedronGeometry(0.05, 0), 0, 0.08, 0.03), 'glass'],
        [tf(new CylinderGeometry(0.02, 0.014, 0.05, 6), 0, -0.88, 0.03), 'silver'],
      ]);
      break;
    }
    case 'ringvater': {
      // M16: head of the Ringverein „Treue Hand“ (invented): a long dark coat with a thick fur collar, a bowler, the
      // club's crimson sash with a brass hand badge, heavy signet rings, a moustache.
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'navy', pad: 0.035, hem: 0.3, flare: 0.14, open: 1.3 });
      const o3 = coat.o('spine_03'), c = coat.chest, top = c.length - 1;
      coat.add('spine_03', [shell([ringGrow(c[top]!, 1.25, 0.03), ringGrow(c[top - 1]!, 1.2, 0.04), ringGrow(c[top - 2]!, 1.1, 0.04)], o3, [0.9, 1.1, 1.6], 22, 0.07), 'fur']);
      coat.add('spine_03', [strip(c.slice(1, top - 1), o3, -0.85, 0.75, 0.14, 0.02), 'velvet']);
      coat.add('spine_03', [onShell(new CylinderGeometry(0.035, 0.035, 0.01, 12).rotateX(Math.PI / 2), c, o3, 2.2, -0.1, 0.03), 'brass']);
      mountCoat(coat, 0.5);
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.max.y - 0.07, head.c.z - 0.01);
      const lip = fit.eyes.clone().add(new Vector3(0, -0.045, 0.025)).sub(at);
      mount('Head', [
        [tf(new SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 1.08), 0, 0.03, 0), 'dark'],
        [tf(new CylinderGeometry(0.18, 0.18, 0.012, 18).scale(1, 1, 1.12), 0, 0.03, 0), 'dark'],
        [tf(new CylinderGeometry(0.131, 0.131, 0.03, 16, 1, true), 0, 0.05, 0), 'velvet'],
        ...moustache(lip, 0.07, -0.015, 0.016, 'hair'),
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      for (const sd of ['l', 'r']) mount(`hand_${sd}`, [0, 1, 2].flatMap((i): Part[] => [
        [tf(new TorusGeometry(0.018, 0.007, 4, 10), (i - 1) * 0.022, -0.07, 0.01, Math.PI / 2), 'brass'],
        [tf(new SphereGeometry(0.01, 6, 4), (i - 1) * 0.022, -0.07, 0.03), i === 1 ? 'red' : 'brass'],
      ]));
      break;
    }
    case 'diva': {
      // M16 board: Die Diamantene Diva. A glass bodice, a gown of three cut-glass tiers (each its own mount with
      // `userData.tier`: the bottom one breaks at 66 %, the middle at 33 %), a violet cape, a halo of feathers and
      // diamonds, a lit crystal heart, a stage mask. The floating fans are their own group (`EnemyView.divaFans`).
      const fit = new BodyFit(model);
      const coat = fitCoat(fit, { mat: 'glass', pad: 0.014, sleeves: 'none' });
      const o3 = coat.o('spine_03');
      coat.parts.set('spine_03', [[band(coat.chest, o3, 0.2, 3.4, 0.004), 'glass']]);
      coat.add('spine_03', [onShell(new OctahedronGeometry(0.06, 0).scale(1, 1.3, 0.6), coat.chest, o3, 3.0, 0, 0.014), 'heart']);
      const c = coat.chest, top = c.length - 1;
      // The cape from the shoulders down the back, open at the front, to the floor.
      const pel = fit.at('pelvis'), foot = fit.at('foot_l');
      const cape = [ringGrow(c[top - 1]!, 1.12, 0.03), ringGrow(c[2]!, 1.1, 0.05), ringGrow(coat.belly[0]!, 1.2, 0.08),
        ringDrop(coat.belly[0]!, (pel.y - foot.y) * 0.55, -0.06, 0.34, 0.3), ringDrop(coat.belly[0]!, pel.y - foot.y + 0.02, -0.1, 0.5, 0.46)];
      coat.add('spine_03', [shell(cape, o3, [2.2, 2.6, 3.0, 3.3, 3.5], 22, 0.06), 'plum']);
      mountCoat(coat, 0.4);
      // Three tiers of overlapping fan-shaped glass panels (board, 2026-11-19: no longer stacked cones that read as
      // lampshades). The tiers step down the body, each starting under the hem of the one above: a ring of pleated
      // fans, narrow at the top, flaring out and down to a hem of pointed shards, silver ribs on two folds,
      // crystal drops on the lowest hem. Tier 1 is the bottom one (breaks at 66 %), tier 3 the top (stays).
      const drop = pel.y - foot.y;
      const tiers: Array<[number, number, number, number, number]> = [[0.56, 1.0, 0.32, 0.62, 13], [0.3, 0.72, 0.25, 0.5, 11], [0.03, 0.44, 0.19, 0.38, 9]];
      tiers.forEach(([f0, f1, r0, r1, n], i) => {
        const y0 = drop * f0, y1 = drop * f1, blades = 6, wide = (Math.PI / n) * 1.32, narrow = (Math.PI / n) * (i === 2 ? 1.08 : 0.55);
        const parts: Part[] = [];
        for (let p = 0; p < n; p++) {
          const th = (p / n) * Math.PI * 2 + i * 0.3, lift = (p % 2) * 0.012, pos: number[] = [], idx: number[] = [];
          // A pleated fan: blade edges from the narrow top to the wide hem; folds alternate in and out, tips and notches.
          for (let j = 0; j <= blades; j++) {
            const t = j / blades - 0.5, fold = j % 2 ? -0.035 : 0.03, tip = j % 2 ? 0.09 : 0;
            const at = th + t * 2 * narrow, ab = th + t * 2 * wide;
            pos.push(Math.sin(at) * (r0 + lift), -y0, Math.cos(at) * (r0 + lift) + 0.02);
            pos.push(Math.sin(ab) * (r1 + lift + fold), -y1 + tip, Math.cos(ab) * (r1 + lift + fold) + 0.02);
          }
          for (let j = 0; j < blades; j++) { const a = j * 2, b = a + 1, c2 = a + 2, d = a + 3; idx.push(a, b, d, a, d, c2); }
          // Unshared vertices (flat facets: each blade catches the light on its own), indexed like the other parts.
          const flat = idx.flatMap((k) => [pos[k * 3]!, pos[k * 3 + 1]!, pos[k * 3 + 2]!]), g = new BufferGeometry();
          g.setAttribute('position', new Float32BufferAttribute(flat, 3));
          g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((flat.length / 3) * 2), 2));
          g.setIndex(idx.map((_, k) => k));
          g.computeVertexNormals();
          parts.push([g, 'glass']);
          // Silver ribs on the outward folds, from the top to the hem.
          for (const j of [2, 4]) {
            const top = new Vector3(pos[j * 6]!, pos[j * 6 + 1]!, pos[j * 6 + 2]!), hem = new Vector3(pos[j * 6 + 3]!, pos[j * 6 + 4]!, pos[j * 6 + 5]!);
            const len = top.distanceTo(hem), mid = top.clone().add(hem).multiplyScalar(0.5);
            const rib = new CylinderGeometry(0.0045, 0.0045, len, 3, 1, true);
            rib.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), hem.clone().sub(top).normalize()));
            parts.push([rib.translate(mid.x, mid.y, mid.z), 'silver']);
          }
          if (i === 0) parts.push([tf(new OctahedronGeometry(0.03, 0).scale(1, 1.8, 1), Math.sin(th) * (r1 + 0.03), -y1 - 0.05, Math.cos(th) * (r1 + 0.03) + 0.02), p % 3 ? 'glass' : 'silver']);
        }
        const g = mount('pelvis', parts);
        if (g) g.userData.tier = i + 1;
        hangOn(g, 0.6);
      });
      const head = fit.box(['Head']), hp = fit.at('Head');
      const at = new Vector3(head.c.x, head.c.y, head.c.z);
      const eye = new Vector3(head.c.x, head.c.y - 0.005, head.max.z - 0.03).sub(at);
      const halo: Part[] = [];
      // The halo (board: tall): plumes of violet feathers, the middle ones tallest, glass spikes between them, diamonds
      // on the silver arc.
      for (let i = 0; i < 13; i++) {
        const a = (i / 12 - 0.5) * Math.PI * 1.25, rise = 1 - Math.abs(i / 12 - 0.5) * 0.9;
        const feather = i % 2 === 0;
        halo.push([tf((feather ? new ConeGeometry(0.055, 0.62 * rise, 5).scale(1, 1, 0.3).translate(0, 0.31 * rise, 0) : shard(0.03, 0.44 * rise)).rotateZ(-a), 0, 0.06, -0.09), feather ? 'feather' : 'glass']);
      }
      for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * Math.PI * 1.1; halo.push([tf(new OctahedronGeometry(0.03, 0).scale(1, 1.4, 0.6), -Math.sin(a) * 0.21, 0.06 + Math.cos(a) * 0.21, -0.07), 'silver']); }
      halo.push([tf(new TorusGeometry(0.2, 0.008, 4, 28, Math.PI * 1.3), 0, 0.06, -0.09, 0, 0, Math.PI * 0.5 - Math.PI * 0.65), 'silver']);
      mount('Head', [
        ...halo,
        [tf(new SphereGeometry(0.115, 12, 6, Math.PI / 2 - 1.15, 2.3, 1.15, 0.55), eye.x, eye.y - 0.02, eye.z - 0.09), 'shirt'],
        [tf(new TorusGeometry(0.11, 0.01, 4, 18), 0, 0.12, 0, Math.PI / 2 - 0.2), 'glass'],
      ], at.y - hp.y, at.z - hp.z, at.x - hp.x);
      mount('neck_01', [[tf(new TorusGeometry(0.075, 0.014, 5, 16).scale(1.1, 1, 1.05), 0, -0.05, 0.012, Math.PI / 2 + 0.3), 'pearl']]);
      break;
    }
    // M16 1920s dress for the plain Zeitlose on `revue` maps.
    case 'revueTails':
      mount('spine_03', [...tunic('tux', 'tux'), [tf(new BoxGeometry(0.12, 0.3, 0.02), 0, 0.04, 0.2), 'shirt'],
        [tf(new ConeGeometry(0.03, 0.06, 4), -0.03, 0.17, 0.19, 0, 0, Math.PI / 2), 'velvet'], [tf(new ConeGeometry(0.03, 0.06, 4), 0.03, 0.17, 0.19, 0, 0, -Math.PI / 2), 'velvet']], 0.08);
      mount('pelvis', [[tf(new CylinderGeometry(0.21, 0.26, 0.6, 10, 1, true, Math.PI * 0.6, Math.PI * 0.8), 0, -0.28, 0), 'tux']]);
      break;
    case 'revueUsher':
      mount('spine_03', [...tunic('velvet', 'brass'), [tf(new BoxGeometry(0.42, 0.04, 0.3), 0, -0.36, 0), 'brass']], 0.08);
      mount('Head', [[tf(new CylinderGeometry(0.12, 0.12, 0.08, 12), 0, 0.05, 0), 'velvet'], [tf(new TorusGeometry(0.121, 0.008, 4, 14), 0, 0.03, 0, Math.PI / 2), 'brass']], 0.12);
      break;
    case 'revuePage':
      mount('spine_03', [...tunic('velvet', 'brass')], 0.08);
      mount('Head', [[tf(new CylinderGeometry(0.09, 0.09, 0.07, 12), 0.03, 0.05, 0, 0, 0, -0.25), 'velvet'], [tf(new CylinderGeometry(0.092, 0.092, 0.015, 12), 0.03, 0.08, 0, 0, 0, -0.25), 'brass']], 0.13);
      break;
    case 'revueHand':
      // The stagehand: a leather apron, a flat cap, a coil of rope on the shoulder.
      mount('spine_03', [[tf(new BoxGeometry(0.4, 0.5, 0.02), 0, -0.2, 0.25, 0.08), 'stagecloth'], [tf(new TorusGeometry(0.14, 0.03, 5, 14), 0.2, 0.08, -0.04, 0.3, 0.4, 1.3), 'paper']], 0.08);
      mount('pelvis', [[tf(new BoxGeometry(0.42, 0.42, 0.02), 0, -0.22, 0.2, 0.12), 'stagecloth']]);
      mount('Head', [[tf(new CylinderGeometry(0.14, 0.14, 0.05, 12).scale(1, 1, 1.1), 0, 0.04, -0.01), 'dark'], [tf(new BoxGeometry(0.2, 0.012, 0.09), 0, 0.02, 0.13, 0.15), 'dark']], 0.1);
      break;
    case 'revueTray':
      // The cigarette girl: a tray on a strap in front of the belly, a pillbox hat.
      mount('spine_01', [
        [tf(new BoxGeometry(0.42, 0.03, 0.22), 0, 0.02, 0.36), 'velvet'],
        [tf(new BoxGeometry(0.43, 0.05, 0.23), 0, 0.045, 0.36), 'brass'],
        ...[-0.14, -0.05, 0.04, 0.13].map((x): Part => [tf(new BoxGeometry(0.06, 0.05, 0.08), x, 0.06, 0.36), 'shirt']),
      ]);
      mount('neck_01', [[cable([[-0.12, -0.02, 0.08], [-0.2, -0.3, 0.2], [-0.2, -0.55, 0.32]], 0.012), 'velvet'], [cable([[0.12, -0.02, 0.08], [0.2, -0.3, 0.2], [0.2, -0.55, 0.32]], 0.012), 'velvet']]);
      mount('Head', [[tf(new CylinderGeometry(0.09, 0.09, 0.06, 12), -0.04, 0.05, 0, 0, 0, 0.3), 'velvet']], 0.13);
      break;
    default:
      return false;
  }
  return true;
}
