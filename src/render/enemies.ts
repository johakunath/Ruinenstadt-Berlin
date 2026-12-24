// Enemy bodies (M12). Five rigs: the CC0 zombie body in dressed variants (proportions by bone
// scale, gear built in code), the raptor and the Rex (Quaternius dinosaurs, repainted in
// tools/build-creatures.mjs), a crow built from a few boxes with a procedural wing beat and (M12b)
// a rat from six small meshes (shared geometry) with a run cycle from sim time.
// M12c (Mitte): Kabelghul, Boxenkopf and four bosses on the zombie rig (cables and speakers in code),
// pink cables on every Schlurfer, Hetzer and Brocken on neon maps, and drones built in code (shared
// geometry, the four rotors one instanced mesh spun from time).
// M15 Alexanderplatz: the Quaternius mechs (Uhrwerkläufer, Großer Uhrwerkläufer) with a clock-face
// shield, the code-built Kernspeier and Koloss, the Weltzeituhr (the landmark's own rig on four legs),
// Wurzler gear and the Brigadeghul's Blaumann (`enemies-alex.ts`, `clock.ts`).
// WP5: bodies match their Kodex busts (Brocken's orange vest, the Kabelghul's cyan cables, the Speier's belly);
// Zünder (dynamite and a lit fuse), Schildträger (riot helmet, shield that drops when the guard opens), Heuler.
// M16 Charlottenburg (board `docs/style/charlottenburg.png`): the Scherbentänzerin on the female base (glass tutu,
// feathers, mask), the Logenbrecher (tux, a smoked-glass front that swings aside when open, a lit chandelier behind
// it), the Spiegelsouffleur (mirror mask, glass fan crest, ribbons; hovers), four bosses on the human and female
// bases, and 1920s dress for the plain Zeitlose on `revue` maps (tails or an usher's jacket, a page, a stagehand,
// a cigarette girl), like the neon cables.
// One-shot poses follow sim time, so wind-up, release and hitbox always agree.
import { type AnimationClip, AnimationMixer, type Bone, BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, Mesh, type Object3D, Quaternion, type SkinnedMesh, Sphere, SphereGeometry, Vector3 } from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { DINO_BITE } from '../data/combat';
import { type BodyKind, BOSS, ELITES, type EnemyKind, SPAWN } from '../data/enemies';
import { lerp, lerpAngle } from '../sim/math';
import { DT, type Enemy } from '../sim/types';
import { CLOCK } from './alex-world';
import { Animator, type CharacterAssets, OWN_BODIES } from './characters';
import { clockMats, type ClockRig, makeClockRig } from './clock';
import { buildDialMark, updateDialMark } from './echo-mark';
import { buildClockLegs, buildKern, buildKoloss, type ClockLeg, type Kern, type Koloss } from './enemies-alex';
import { bauherrSet, poseClock, poseKern, poseKoloss } from './enemy/alex-bodies';
import { buildCrow, type Crow, poseCrow } from './enemy/crow';
import { DINO_HEAD, poseDino } from './enemy/dino';
import { buildDrone, type Drone, poseDrone } from './enemy/drone';
import { modelQuat } from './enemy/fit';
import { gearFor } from './enemy/gear';
import { glassFan } from './enemy/hats';
import { assemble, gearKit, type Part, tf, wearCloth } from './enemy/kit';
import { sculpt } from './enemy/sculpt';
import { MECH, mechGear, type MechSet, poseMech, TOWER_BONES, towerGear } from './enemy/mech';
import { poseZombie } from './enemy/pose-zombie';
import { buildRat, poseRat, type Rat } from './enemy/rat';
import { buildRug, poseRug, type Rug } from './enemy/rug';
import { BUILD, CLOTH, CLOTH_BRIGADE, CYBER, EYES, FEST, type FestKey, type GearKey, OWN_MOVES, OWN_TINTS, RAGS, REVUE, type RevueKey, SHAPE, STRAIGHT, STRAIGHT_ARMS, TINTS, UPRIGHT } from './enemy/tables';
import { groundY } from './ground';
import type { LitMaterial, Materials } from './materials';
import { ZAP_TIME } from './status-fx';
import { WeaponRack } from './weapons';

const FLASH_TIME = 0.1;
const WHITE = new Color(0xffffff);
/** H4: the own-body kind a view of this enemy kind is pooled under, if it has one. */
export const ownKind = (kind: EnemyKind): EnemyKind | undefined => (OWN_BODIES[kind] ? kind : undefined);
/** H4: an own body's render height factor (`BUILD`), for what sits over its head (the health bar). */
export const ownHeight = (kind: EnemyKind): number => (OWN_BODIES[kind] ? BUILD[kind]?.[1] ?? 1 : 1);
const qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion(), qd = new Quaternion();

/** Eye position from the head joint, in Rex meters (the raptor scales it down). */
const EYE = { x: 0.24, y: 0.1, z: 0.4 };

/**
 * One pooled enemy body. Fields without `private` are also read by the pose and gear functions in `enemy/`,
 * which take the view as their first argument.
 */
export class EnemyView {
  readonly root = new Group();
  id = -1;
  kind: EnemyKind = 'walker';
  /** Frames to skip between animation updates (distance LOD). */
  private skip = 0;
  private pending = 0;
  private flash = 0;
  /** E1: a shock hit strobes the body cyan this long (render state; the sim keeps no shock status). */
  private zap = 0;
  private status = 0;
  time = Math.random() * 10;
  readonly inner = new Group();
  readonly anim: Animator | null = null;
  readonly crow: Crow | null = null;
  readonly rat: Rat | null = null;
  /** M12c drones, built on first use (one view can carry a small drone or the Wachdrohne). */
  private readonly drones: { small?: Drone; big?: Drone } = {};
  drone: Drone | null = null;
  /** M12c: pink cables on neon maps (plain bodies), and the speaker rings of this body. */
  private cyber: Object3D[] | null = null;
  /** M16: 1920s dress on `revue` maps, built per dress on first use; the Diva's floating fans (one merged mesh). */
  private readonly revue = new Map<RevueKey | FestKey, Object3D[]>();
  /** M18: the Sultan's carpet, the Bauherr's scaffold and mixer on the Koloss, the code-built Teppichschlinger. */
  carpet: Group | null = null;
  scooter: Group | null = null;
  /** M17: the clock dial under an echo boss or Der Zeitwart (`echo-mark.ts`). */
  private dial: Group | null = null;
  bauherr: { group: Group; mixer: Group } | null = null;
  rug: Rug | null = null;
  spitT = 0;
  frameDt = 0;
  divaFans: Group | null = null;
  readonly pulse: LitMaterial | null = null;
  private wool: LitMaterial | null = null;
  readonly kern: Kern | null = null;
  readonly koloss: Koloss | null = null;
  readonly clock: { rig: ClockRig; legs: ClockLeg[]; legGroup: Object3D } | null = null;
  /** Mech gear that moves: the shield (swings aside when the guard opens), the Großer Uhrwerkläufer's key. */
  shield: Object3D | null = null;
  key: Object3D | null = null;
  /** H3: gear sets of a mech body per kind ('clock': the Uhrwerkläufer's, built at once; the Turmwächter's tower on first use). */
  private readonly mechSets = new Map<'clock' | 'waechter', MechSet>();
  mechSet: MechSet | null = null;
  /** H3: the mech's bones in their rest pose (`inRest`). */
  private readonly rest: Array<[Object3D, Vector3, Quaternion]> = [];
  /** Skeleton the clips belong to (a mech falls back to the zombie when the mech pack is not loaded). */
  private readonly skin: 'zombie' | 'raptor' | 'rex' | 'mech' | 'mechBig' | null = null;
  spinDrum = 0;
  spinOrbit = 0;
  spinRing = 0;
  private readonly mats: LitMaterial[] = [];
  private readonly cloth: LitMaterial[] = [];
  readonly glow: LitMaterial[] = [];
  readonly seed = Math.random();
  readonly gear = new Map<GearKey, Object3D[]>();
  /** WP5 step 3: coat skirts of the worn gear that hang instead of turning fully with the pelvis. */
  private hanging: Object3D[] = [];
  private readonly bones = new Map<string, Object3D>();
  /** H3: this body stands upright (humanoid bosses): the zombie clips' hunch is taken out of the spine. */
  private upright = false;
  /** H4: this view shows a boss's own skinned body (`CharacterAssets.bosses`): no code gear, no bone proportions. */
  ownBody = false;
  /** Pool of this view: its own-body kind, else its body. */
  get poolKey(): string { return this.ownBody ? this.opts.own! : this.body; }
  moves: (typeof OWN_MOVES)[EnemyKind];
  /** H3: per spine bone, the turn from the zombie idle pose to the upright idle pose (local space). */
  private straight: Array<{ bone: Object3D; fix: Quaternion; arm: boolean; pre: Quaternion; post: Quaternion; set: boolean }> | null = null;
  /** H3: how much of the arm fix applies (eases with the clip fade between walking and striking). */
  private armK = 1;
  private readonly model: Object3D | null = null;
  private readonly clips: Map<string, AnimationClip> | null = null;
  private rack: WeaponRack | null = null;

  /** `gdr`: Alexanderplatz (walkers wear the Brigadeghul's Blaumann); `clockRig`: the map's maker of Weltzeituhr rigs. */
  constructor(assets: CharacterAssets, readonly materials: Materials, readonly body: BodyKind, readonly castShadow: boolean, private readonly opts: { gdr?: boolean; clockRig?: () => ClockRig; own?: EnemyKind } = {}) {
    this.root.add(this.inner);
    if (body === 'kern') {
      this.kern = buildKern(materials, castShadow);
      this.inner.add(this.kern.model);
      this.collect(this.kern.model);
      return;
    }
    if (body === 'koloss') {
      this.koloss = buildKoloss(materials, castShadow);
      this.inner.add(this.koloss.model);
      this.collect(this.koloss.model);
      return;
    }
    if (body === 'clock') {
      const rig = opts.clockRig?.() ?? makeClockRig(clockMats(materials));
      const legs = buildClockLegs(materials, CLOCK.drum, castShadow);
      rig.body.add(legs.group);
      this.inner.add(rig.group);
      this.clock = { rig, legs: legs.legs, legGroup: legs.group };
      this.collect(rig.group);
      return;
    }
    if (body === 'crow') {
      this.crow = buildCrow(materials, castShadow);
      this.inner.add(this.crow.model);
      this.mats.push(...this.crow.mats);
      this.glow.push(this.crow.eyes);
      return;
    }
    if (body === 'rat') {
      this.rat = buildRat(materials, castShadow);
      this.inner.add(this.rat.model);
      this.mats.push(...this.rat.mats);
      this.glow.push(this.rat.eyes);
      return;
    }
    if (body === 'drone') return;
    if (body === 'carpet') {
      this.rug = buildRug(materials, castShadow);
      this.inner.add(this.rug.model);
      this.mats.push(...this.rug.mats);
      this.glow.push(this.rug.eyes);
      return;
    }
    this.pulse = materials.surface({ color: 0x5a1034, emissive: 0xff4fa3, emissiveIntensity: 1.6, roughness: 0.5 });
    const mech = body === 'mech' ? assets.mech : body === 'mechBig' && assets.mech?.big ? assets.mech : undefined;
    const skin = mech ? (body as 'mech' | 'mechBig') : body === 'raptor' || body === 'rex' ? body : 'zombie';
    this.skin = skin;
    const ownSrc = opts.own ? assets.bosses?.bodies.get(opts.own) : undefined;
    this.ownBody = !!ownSrc;
    this.moves = ownSrc ? OWN_MOVES[opts.own!] : undefined;
    const src = skin === 'mech' ? mech!.small : skin === 'mechBig' ? mech!.big! : skin === 'zombie' ? ownSrc ?? (body === 'human' ? assets.human ?? assets.zombie : body === 'female' ? assets.female?.body ?? assets.zombie : assets.zombie) : skin === 'raptor' ? assets.raptor : assets.rex;
    // (crow, rat and the code-built bodies returned above)
    const clips: Map<string, AnimationClip> = skin === 'mech' ? mech!.smallClips : skin === 'mechBig' ? mech!.bigClips! : skin === 'zombie' ? (ownSrc && assets.bosses && body !== 'zombie' ? (body === 'female' ? assets.bosses.female : assets.bosses.human) : body === 'female' && assets.female ? assets.female.clips : assets.zombieClips) : skin === 'raptor' ? assets.raptorClips : assets.rexClips;
    const model = cloneSkinned(src);
    this.model = model;
    this.inner.add(model);
    this.anim = new Animator(model, clips);
    this.clips = clips;
    const own = new Map<unknown, LitMaterial>();
    const skinned: SkinnedMesh[] = [];
    model.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isMesh) return;
      const one = (srcMat: LitMaterial): LitMaterial => {
        let mat = own.get(srcMat);
        if (!mat) {
          mat = srcMat.clone();
          own.set(srcMat, mat);
          if (srcMat.name === 'eyes') {
            mat.emissive.set(skin === 'zombie' ? 0xd8ff7a : 0xffc04a);
            mat.emissiveIntensity = skin === 'zombie' ? 2.2 : 3;
            this.glow.push(mat);
          } else {
            (srcMat.name === 'cloth' ? this.cloth : this.mats).push(mat);
            if (srcMat.name === 'cloth') this.mats.push(mat);
          }
        }
        return mat;
      };
      mesh.material = Array.isArray(mesh.material) ? (mesh.material as LitMaterial[]).map(one) : one(mesh.material as LitMaterial);
      mesh.castShadow = castShadow;
      mesh.frustumCulled = true;
      if (skin === 'zombie') mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.7);
      else if (mesh.isSkinnedMesh) skinned.push(mesh);
    });
    // Dinos and mechs (review 2026-11-20: they were drawn in every pass even off screen): bounds of the
    // skinned rest pose (their geometry is in other units than the posed mesh), grown for strides,
    // lunges and the mechs' raised legs. Checked against every animated frame in a pack fight.
    // One sphere for all parts of a body (a mech's small parts swing far from their own rest bounds).
    if (skinned.length) {
      model.updateMatrixWorld(true);
      const all = new Sphere();
      for (const mesh of skinned) {
        mesh.skeleton?.update();
        mesh.computeBoundingSphere();
        const w = mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld);
        if (all.isEmpty()) all.copy(w);
        else all.union(w);
      }
      all.radius *= skin === 'mech' || skin === 'mechBig' ? 2 : 1.6;
      for (const mesh of skinned) mesh.boundingSphere = all.clone().applyMatrix4(mesh.matrixWorld.clone().invert());
    }
    if (skin === 'mech' || skin === 'mechBig') {
      // H3: gear sets per kind are built in the rest pose the body has now (`inRest`); the clock gear at once.
      model.traverse((o) => { if ((o as Bone).isBone) this.rest.push([o, o.position.clone(), o.quaternion.clone()]); });
      this.mechSets.set('clock', mechGear(this, model, skin));
      return;
    }
    if (skin !== 'zombie') {
      // The pack's dinosaurs have no eye geometry: two embers on the skull.
      model.updateMatrixWorld(true);
      const head = model.getObjectByName('Head');
      if (head) {
        const eye = materials.surface({ color: 0x401808, emissive: 0xffb040, emissiveIntensity: 3 });
        this.glow.push(eye);
        const k = body === 'rex' ? 1 : 0.36;
        const big = body === 'rex' ? 1.45 : 1;
        const p = head.getWorldPosition(new Vector3());
        for (const s of [-1, 1]) {
          const m = new Mesh(new SphereGeometry(0.075 * k, 8, 6), eye);
          m.position.set(p.x + s * EYE.x * k * big, p.y + EYE.y * k * (body === 'rex' ? 2.4 : 1), p.z + EYE.z * k * big);
          model.add(m);
          head.attach(m);
        }
      }
    }
    if (skin === 'zombie') {
      model.updateMatrixWorld(true);
      for (const names of Object.values(SHAPE)) for (const n of Object.keys(names)) {
        const b = model.getObjectByName(n);
        if (b) this.bones.set(n, b);
      }
    }
  }

  /**
   * Code-built bodies: their materials flash and glow like a skinned body's. The kit and the map's
   * materials are shared (the Weltzeituhr rig uses the map's own), so each body gets its own copies.
   */
  private collect(o: Object3D): void {
    const own = new Map<LitMaterial, LitMaterial>();
    o.traverse((q) => {
      const mesh = q as Mesh;
      if (!mesh.isMesh) return;
      const src = mesh.material as LitMaterial;
      // Unlit parts (the drum's dark underside) neither flash nor glow.
      if (!src.emissive) return;
      let m = own.get(src);
      if (!m) {
        m = src.clone();
        own.set(src, m);
        // Glowing parts (lamps, painted panels with their own glow) keep their light; the rest flash white when hit.
        if (m.emissiveMap || (m.emissiveIntensity > 1 && m.emissive.getHex() !== 0)) this.glow.push(m);
        else this.mats.push(m);
      }
      mesh.material = m;
    });
  }

  /** H3: the skeleton in its rest pose for building a gear set (as `inIdle` for the zombie), then back. */
  private inRest<T>(build: () => T): T {
    const now = this.rest.map(([b]) => [b.position.clone(), b.quaternion.clone()] as const);
    for (const [b, p, q] of this.rest) { b.position.copy(p); b.quaternion.copy(q); }
    this.model!.updateMatrixWorld(true);
    const out = build();
    this.rest.forEach(([b], i) => { b.position.copy(now[i]![0]); b.quaternion.copy(now[i]![1]); });
    return out;
  }

  /**
   * WP5 fix: gear is built upright in model space and handed to its bone, so it is aligned to the pose the
   * skeleton holds at that moment. Views are pooled per body, so that used to be whatever the last kind left
   * (often its death pose): helmets and shells came out tilted. Now the skeleton takes the first frame of the
   * idle clip for the build and goes back afterwards (the temporary mixer restores the bones when it stops).
   */
  private inIdle<T>(build: () => T): T {
    const clip = this.clips?.get('Zombie_Idle_Loop');
    if (!clip || !this.model) return build();
    const m = new AnimationMixer(this.model);
    m.clipAction(clip).play();
    m.update(0);
    // H3: an upright boss gets its gear fitted in the straightened pose it will stand in.
    if (this.upright) this.straighten(1, 1);
    this.model.updateMatrixWorld(true);
    const out = build();
    m.stopAllAction();
    m.uncacheRoot(this.model);
    return out;
  }

  /**
   * H3 (Johannes, 2026-11-19): the humanoid bosses lost the ghouls' hunch. The zombie and the upright clips share
   * one skeleton, so the hunch is only in the spine: per spine bone the turn from the first frame of
   * Zombie_Idle_Loop to the first frame of Idle_Loop, measured once, is applied after every animation update.
   * The gait of every zombie clip stays, the back stands up.
   */
  /** `arms`: weight of the arm fix (0..1); `k`: how much zombie clips drive the pose. */
  private straighten(arms: number, k: number): void {
    if (!this.straight) {
      this.straight = [];
      const zi = this.clips?.get('Zombie_Idle_Loop'), ui = this.clips?.get('Idle_Loop');
      if (!zi || !ui || !this.model) return;
      const sample = (clip: AnimationClip): Map<string, Quaternion> => {
        const m = new AnimationMixer(this.model!);
        m.clipAction(clip).play();
        m.update(0);
        const out = new Map<string, Quaternion>();
        for (const n of [...STRAIGHT, ...STRAIGHT_ARMS]) { const b = this.model!.getObjectByName(n); if (b) out.set(n, b.quaternion.clone()); }
        m.stopAllAction();
        m.uncacheRoot(this.model!);
        return out;
      };
      const z = sample(zi), u = sample(ui);
      for (const n of [...STRAIGHT, ...STRAIGHT_ARMS]) {
        const b = this.model.getObjectByName(n), qz = z.get(n), qu = u.get(n);
        if (b && qz && qu) this.straight.push({ bone: b, fix: qu.clone().multiply(qz.clone().invert()), arm: (STRAIGHT_ARMS as readonly string[]).includes(n), pre: new Quaternion(), post: new Quaternion(), set: false });
      }
    }
    for (const s of this.straight) {
      const q = s.bone.quaternion;
      // The mixer writes a bone only when its value changes (hitstop, held poses): a bone still holding last
      // frame's straightened value goes back to the mixer's value first, so the turn is never added twice (review fix).
      if (s.set && q.equals(s.post)) q.copy(s.pre);
      s.pre.copy(q);
      const w = k * (s.arm ? arms : 1);
      if (w >= 0.999) q.premultiply(s.fix);
      else if (w > 0.001) q.premultiply(qd.identity().slerp(s.fix, w));
      s.post.copy(q);
      s.set = true;
    }
  }

  /**
   * `neon`: the map's flavor is neon (Mitte), the plain bodies wear cables. `dress`: M16 `revue`, they wear 1920s
   * dress; M18 `fest` (Wedding), they are Zecher with a stained shirt and a mug.
   */
  assign(e: Enemy, neon = false, dress: 'revue' | 'fest' | null = null): void {
    this.id = e.id;
    this.kind = e.kind;
    this.flash = 0;
    this.zap = 0;
    this.status = 0;
    this.inner.rotation.set(0, 0, 0);
    this.inner.position.set(0, 0, 0);
    const b = BUILD[e.kind] ?? [1, 1];
    const s = e.def.scale * (e.elite ? 1.15 : 1);
    // M16: the Spiegelbild is her mirror image, left to right.
    this.root.scale.set(s * b[0] * (e.kind === 'spiegelbild' ? -1 : 1), s * b[1], s * b[0]);
    const tints = (this.ownBody && OWN_TINTS[e.kind]) || TINTS[e.kind];
    const tint = tints[Math.floor(this.seed * tints.length)] as number;
    // WP5 (Johannes): every normal ghoul looks a little different, skin and rags; bosses keep their colours.
    const vary = this.skin === 'zombie' && !e.def.boss;
    const r = (n: number): number => { const v = Math.sin((this.seed + e.id * 0.137) * 91.7 + n * 12.9) * 43758.5; return v - Math.floor(v) - 0.5; };
    for (const m of this.mats) {
      if (m.name === 'skin') {
        m.color.set(tint);
        // The Tee-Ifrit stays amber (his colour is the tea's).
        const own = e.kind === 'teeifrit' ? 0.2 : 1;
        if (vary) m.color.offsetHSL(r(1) * 0.12 * own, r(2) * 0.3 * own, r(3) * 0.22 * own);
      }
      m.emissive.setScalar(0);
      // H4: an own body in another colour (the Spiegelbild in cold frost glass; status glows own the emissive).
      if (this.ownBody && this.moves?.tint !== undefined) m.color.set(this.moves.tint);
    }
    const key: GearKey = this.opts.gdr && e.kind === 'walker' ? 'brigade' : e.kind;
    for (const m of this.cloth) {
      const own = key === 'brigade' ? CLOTH_BRIGADE : CLOTH[e.kind];
      m.color.set(own ?? (vary ? RAGS[Math.floor((r(4) + 0.5) * RAGS.length)]! : 0xffffff));
      if (vary) m.color.offsetHSL(r(5) * 0.08, r(6) * 0.2, r(7) * 0.2);
    }
    if (this.body === 'drone') {
      const big = e.kind === 'wachdrohne';
      const d = (big ? this.drones.big : this.drones.small) ?? buildDrone(this.materials, this.castShadow, big);
      if (big) this.drones.big = d; else this.drones.small = d;
      if (!d.model.parent) this.inner.add(d.model);
      for (const o of [this.drones.small, this.drones.big]) if (o) o.model.visible = o === d;
      this.drone = d;
      this.mats.length = 0;
      this.mats.push(...d.mats);
      this.glow.length = 0;
      this.glow.push(d.eyes);
      for (const m of this.mats) m.emissive.setScalar(0);
      this.inner.position.y = (big ? BOSS.wachdrohne.height : 1.8) / (this.root.scale.y || 1);
    }
    if ((this.skin === 'mech' || this.skin === 'mechBig') && this.model) {
      // H3: the Turmwächter wears his tower on Leela, every other mech the clock gear.
      const id = e.kind === 'waechter' && this.skin === 'mech' ? 'waechter' : 'clock';
      const scaled = (bones: Record<string, number>): void => {
        for (const n of Object.keys(TOWER_BONES)) this.model!.getObjectByName(n)?.scale.setScalar(bones[n] ?? 1);
      };
      let set = this.mechSets.get(id);
      if (!set) {
        // Fitted to the slimmed body; `attach` keeps the gear at full size on the scaled bones.
        scaled(TOWER_BONES);
        set = this.inRest(() => towerGear(this.model!, this.materials, this.castShadow));
        this.mechSets.set(id, set);
      }
      for (const o of this.mechSets.values()) for (const g of o.list) g.visible = o === set;
      scaled(set.bones);
      this.mechSet = set;
      this.shield = set.shield;
      this.key = set.key;
    }
    // P17: a pooled raptor body is a raptor or a Kompso; the clips carry no scale tracks, so the head keeps this.
    if (this.skin === 'raptor') this.model?.getObjectByName('Head')?.scale.setScalar(DINO_HEAD[e.kind] ?? 1);
    this.upright = this.skin === 'zombie' && !!UPRIGHT[e.kind];
    this.armK = 1;
    for (const st of this.straight ?? []) st.set = false;
    if (this.skin === 'zombie' && this.model) {
      // Proportions and gear of this kind; everything else back to plain.
      for (const bone of this.bones.values()) bone.scale.setScalar(1);
      // H4: an own body keeps the broader chest but not the smaller head (its helmet is part of the mesh).
      if (!this.ownBody || this.moves?.shape) for (const [n, v] of Object.entries(SHAPE[e.kind] ?? {})) if (!this.ownBody || n !== 'Head') this.bones.get(n)?.scale.setScalar(v);
      for (const list of this.gear.values()) for (const g of list) g.visible = false;
      // Bellies and throats are part of the body, not balls stuck onto it.
      sculpt(this.model, this.ownBody ? null : e.kind);
      // H4: an own body carries its uniform and helmet; only the weapon rack (below) stays.
      const keep = this.moves?.keep;
      let gear = this.ownBody && !keep ? [] : this.gear.get(key);
      if (!gear) {
        gear = this.inIdle(() => gearFor(key, this.model!, this.materials, this.castShadow, this.pulse ?? undefined, this.cloths()));
        // H4: on an own body only the gear on the `keep` bones stays.
        if (keep) gear = gear.filter((g, i) => { const on = keep.includes(`#${i}`) || (g.userData.tier ? keep.includes('tier') : keep.includes(g.parent?.name ?? '') && !g.userData.coat); if (!on) g.removeFromParent(); return on; });
        this.gear.set(key, gear);
      }
      for (const g of gear) g.visible = true;
      this.hanging = gear.filter((g) => g.userData.hang !== undefined);
      // Speaker heads start at rest size.
      for (const g of gear) g.scale.setScalar(g.userData.rest ??= g.scale.x);
      const cyber = neon && !!CYBER[e.kind];
      if (cyber && !this.cyber) this.cyber = this.inIdle(() => gearFor('cyber', this.model!, this.materials, this.castShadow, undefined, this.cloths()));
      for (const g of this.cyber ?? []) g.visible = cyber;
      // M16 revue maps: one dress per plain kind (the walker's by its id: tails or an usher's jacket); the
      // stagehand's apron replaces the Brocken's vest.
      // M18 fest maps: the Zecher overlay (the Brocken keeps his vest and only gets a mug).
      const dresses = dress === 'revue' ? REVUE[e.kind] : undefined;
      const wear: RevueKey | FestKey | undefined = dresses ? dresses[e.id % dresses.length]! : dress === 'fest' ? FEST[e.kind] : undefined;
      if (wear && !this.revue.has(wear)) this.revue.set(wear, this.inIdle(() => gearFor(wear, this.model!, this.materials, this.castShadow, undefined, this.cloths())));
      for (const [k, list] of this.revue) for (const g of list) g.visible = k === wear;
      if (dresses && e.kind === 'brute') for (const g of gear) g.visible = false;
      // Officers carry a saber.
      const armed = e.kind === 'feldwebel' || e.kind === 'hauptmann';
      if (armed && !this.rack) {
        this.rack = new WeaponRack(this.materials);
        this.rack.show('stahl', undefined);
        this.model.getObjectByName('hand_r')?.add(this.rack.group);
      }
      if (this.rack) this.rack.group.visible = armed;
      for (const m of this.glow) m.emissive.set(EYES[e.kind] ?? (e.def.boss ? 0xff5a2a : e.kind === 'spitter' || e.kind === 'wurzler' ? 0x97ff5a : neon ? 0xff4fa3 : 0xd8ff7a));
    }
    if (this.clock) {
      this.clock.rig.body.position.y = 0;
      this.clock.legGroup.scale.setScalar(0.01);
      this.spinDrum = this.spinOrbit = 0;
    }
    // M16: the Diva's fans float round her (built once per view).
    if (e.kind === 'diva' && !this.divaFans) {
      const k = gearKit(this.materials);
      const parts: Part[] = [];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2, r = 0.72;
        // Board: big open fans of glass blades (2026-11-19: larger, two more blades).
        for (const [g, m] of glassFan(9, 1.7, 0.44, 0.065)) parts.push([g.rotateY(a + Math.PI / 2).translate(Math.sin(a) * r, 1.15 + (i % 2) * 0.22, Math.cos(a) * r), m]);
      }
      this.divaFans = assemble(k, parts, false);
      this.inner.add(this.divaFans);
    }
    if (this.divaFans) this.divaFans.visible = e.kind === 'diva';
    // M18: the carpet under Sultan Nimmersatt (built once per view): ruby field, gold border, tassels at the corners.
    if (e.kind === 'sultan' && !this.carpet) {
      const k = gearKit(this.materials);
      const W = 0.62, D = 0.44;
      this.carpet = assemble(k, [
        [tf(new BoxGeometry(W * 2, 0.025, D * 2), 0, 0.012, 0), 'velvet'],
        ...[-1, 1].map((sd): Part => [tf(new BoxGeometry(W * 2 + 0.02, 0.03, 0.05), 0, 0.014, sd * (D - 0.02)), 'brass']),
        ...[-1, 1].map((sd): Part => [tf(new BoxGeometry(0.05, 0.03, D * 2), sd * (W - 0.02), 0.014, 0), 'brass']),
        [tf(new BoxGeometry(0.5, 0.03, 0.3), 0, 0.016, 0), 'emerald'],
        ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]): Part => [tf(new ConeGeometry(0.035, 0.14, 5), x! * (W + 0.03), -0.04, z! * (D + 0.03), Math.PI), 'brass']),
      ], false);
      this.inner.add(this.carpet);
    }
    if (this.carpet) this.carpet.visible = e.kind === 'sultan';
    // M18: Der Zugezogene's e-scooter (shown while he charges): deck, stem, bar, two small wheels, a teal light.
    if (e.kind === 'zugezogene' && !this.scooter) {
      this.scooter = assemble(gearKit(this.materials), [
        [tf(new BoxGeometry(0.16, 0.05, 0.8), 0, 0.1, 0), 'dark'],
        [tf(new CylinderGeometry(0.018, 0.018, 0.95, 6), 0, 0.55, 0.38, -0.12), 'steel'],
        [tf(new CylinderGeometry(0.014, 0.014, 0.42, 6), 0, 1.01, 0.44, 0, 0, Math.PI / 2), 'dark'],
        ...[-0.38, 0.38].map((z): Part => [tf(new CylinderGeometry(0.08, 0.08, 0.04, 12), 0, 0.08, z, 0, 0, Math.PI / 2), 'dark']),
        [tf(new SphereGeometry(0.025, 6, 4), 0, 0.9, 0.47), 'cyan'],
      ], false);
      this.inner.add(this.scooter);
    }
    if (this.scooter) this.scooter.visible = false;
    // M17: echoes stand on a pale dial with a frozen hand, Der Zeitwart on a dial in his era's colour.
    const dial = !!e.echo || e.kind === 'zeitwart';
    if (dial && !this.dial) { this.dial = buildDialMark(e.def.radius + 0.9); this.root.add(this.dial); }
    if (this.dial) this.dial.visible = dial;
    // M18: Der Ewige Bauherr is the Koloss slab under scaffold; a cement mixer turns where the clock ring was.
    if (this.koloss) {
      const own = e.kind === 'bauherr';
      if (own && !this.bauherr) this.bauherr = bauherrSet(this.materials, this.castShadow, this.koloss.slab);
      if (this.bauherr) this.bauherr.group.visible = own;
      this.koloss.ring.visible = !own;
    }
    if (this.rug) this.rug.model.visible = e.kind === 'teppich';
    this.root.visible = true;
  }

  /** This body's copy of the clothes' material (it flashes with the skin). */
  private cloths(): LitMaterial {
    if (!this.wool) { this.wool = wearCloth(this.materials); this.mats.push(this.wool); }
    return this.wool;
  }

  /** `shock`: the hit was lightning, the body strobes cyan after the white flash. */
  hit(shock = false): void {
    this.flash = FLASH_TIME;
    if (shock) this.zap = ZAP_TIME;
  }

  /** `host`: for the Spiegelbild, the body it reflects (it copies her animation outside its own specials). */
  update(e: Enemy, alpha: number, dt: number, frozen: boolean, skip: number, host?: Enemy): void {
    const ex = lerp(e.px, e.x, alpha);
    const ez = lerp(e.pz, e.z, alpha);
    this.root.position.set(ex, groundY(ex, ez), ez);
    this.root.rotation.y = lerpAngle(e.pfacing, e.facing, alpha);
    if (!frozen) this.time += dt;
    this.frameDt = frozen ? 0 : dt;
    if (this.dial?.visible) updateDialMark(this.dial, e, this.time);
    // White hit flash: full for half the time, then fading. Runs through hitstop.
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt);
      const k = Math.min(1, (this.flash / FLASH_TIME) * 2);
      for (const m of this.mats) m.emissive.copy(WHITE).multiplyScalar(k * 0.85);
      if (this.flash <= 0) this.status = -1;
    } else {
      // E1: shocked bodies strobe cyan, burning ones pulse orange, corroded ones green (set every frame);
      // open ones glow gold, slowed ones cold blue, elites faintly in their color (set once).
      if (this.zap > 0) this.zap = Math.max(0, this.zap - dt);
      const st = e.state === 'dead' ? 0 : this.zap > 0 ? 6 : e.burn > 0 ? 1 : e.acid > 0 ? 2 : e.open > 0 ? 3 : (e.slow ?? 0) > 0 ? 5 : e.elite ? 4 : e.echo ? 7 : 0;
      // M16 Tausch: both the real one and her reflection shimmer white while it winds up.
      const swap = (q: Enemy | undefined): number => (q && q.state === 'special' && q.sp?.kind === 'swap' && q.stateT < q.sp.wind ? q.stateT / q.sp.wind : 0);
      // M17: Der Zeitwart shimmers gold while he stands in the movement (untouchable, a gear hold).
      const shimmer = Math.max(swap(e), swap(host), e.zw?.hold ? 0.6 : 0);
      if (shimmer > 0) {
        this.status = -1;
        for (const m of this.mats) m.emissive.setScalar((0.25 + 0.35 * Math.sin(this.time * 30) ** 2) * shimmer);
      } else if (st === 6 || st === 1 || st === 2) {
        this.status = -1;
        const T = this.time;
        if (st === 6) {
          const k = (Math.sin(T * 75) > 0 ? 1 : 0.3) * Math.min(1, this.zap * 5);
          for (const m of this.mats) m.emissive.setRGB(0.22 * k, 0.62 * k, 1.0 * k);
        } else if (st === 1) {
          const k = 0.7 + 0.55 * Math.sin(T * 9 + this.seed * 6) ** 2;
          for (const m of this.mats) m.emissive.setRGB(0.4 * k, 0.09 * k, 0.01 * k);
        } else {
          const k = 0.7 + 0.45 * Math.sin(T * 5 + this.seed * 6) ** 2;
          for (const m of this.mats) m.emissive.setRGB(0.1 * k, 0.4 * k, 0.03 * k);
        }
      } else if (st !== this.status) {
        this.status = st;
        // M17: an echo is pale (a washed-out double of the boss).
        const hex = st === 3 ? 0x5a4408 : st === 5 ? 0x1c3866 : st === 4 ? new Color(ELITES[e.elite!].color).multiplyScalar(0.16).getHex() : st === 7 ? 0x4a5a6a : 0x000000;
        for (const m of this.mats) m.emissive.setHex(hex);
      }
    }
    const t = e.stateT + (frozen ? 0 : alpha * DT);
    // M11c hidden guards wait in a doorway. Playtest 2026-11-18: no longer invisible until they wake (they
    // seemed to pop in and strike at once); they stand still in sight until the hero comes close.
    this.root.visible = true;
    const dt2 = frozen ? 0 : dt;
    if (this.body === 'crow') poseCrow(this, e, t);
    else if (this.body === 'rat') poseRat(this, e, t);
    else if (this.body === 'drone') poseDrone(this, e, t);
    else if (this.rug) poseRug(this, e, t);
    else if (this.kern) poseKern(this, e, t);
    else if (this.koloss) poseKoloss(this, e, t, dt2);
    else if (this.clock) poseClock(this, e, t, dt2, alpha);
    else if (this.skin === 'zombie') {
      // M16: the reflection walks, strikes and winds up with her; its own Doppelpirouette is its own.
      const pe = e.kind === 'spiegelbild' && host && host.state !== 'dead' && e.state === 'chase' ? host : e;
      poseZombie(this, pe, pe === e ? t : pe.stateT + (frozen ? 0 : alpha * DT));
    }
    else if (this.skin === 'mech' || this.skin === 'mechBig') poseMech(this, e, t, MECH[this.skin], dt2);
    else poseDino(this, e, t, DINO_BITE[e.kind === 'kompso' ? 'kompso' : (this.skin as 'raptor' | 'rex')]);
    if (e.state === 'dead' && !this.clock) {
      // Sink into the ground before the body is removed (the Weltzeituhr settles on its base instead).
      const sink = Math.max(0, t - (SPAWN.corpseTime - 0.8)) / 0.8;
      this.root.position.y -= sink * (this.body === 'rex' || this.body === 'koloss' || this.body === 'mechBig' ? 1.6 : this.body === 'rat' || this.body === 'drone' ? 0.3 : 0.55);
    }
    if (!this.anim) return;
    // Distance LOD: far enemies update their skeleton every 2nd or 3rd frame with the summed time.
    this.pending += frozen ? 0 : dt;
    if (this.skip > 0 && this.flash <= 0 && e.state === 'chase') {
      this.skip--;
      return;
    }
    this.skip = skip;
    const step = this.pending;
    this.anim.update(this.pending);
    this.pending = 0;
    // Only as much as zombie clips drive the pose: the upright clips (heavy swing, dash, throw, hits, death) stand already (review fix).
    if (this.upright) {
      // The arm fix eases in and out with the clip fade (about 0.15 s), so the arms do not snap at a strike (review fix).
      this.armK += ((e.state === 'chase' ? 1 : 0) - this.armK) * Math.min(1, step / 0.15);
      this.straighten(this.armK, this.anim.weightOf('Zombie_'));
    }
    if (this.hanging.length) this.hangSkirts(e.state === 'dead');
  }

  /**
   * WP5 step 3: a long coat's skirt is rigid on the pelvis, so a clip that tips the pelvis far (the heavy swing)
   * threw it out flat. It follows only part of the pelvis' turn away from the pose it was built in and hangs
   * otherwise (fully follows once dead, so it falls with the body).
   */
  private hangSkirts(dead: boolean): void {
    for (const g of this.hanging) {
      const k = dead ? 1 : 1 - (g.userData.hang as number);
      modelQuat(g.parent!, this.model!, qa);
      qb.copy(g.userData.hangQ as Quaternion).invert().premultiply(qa);
      qc.identity().slerp(qb, k);
      g.quaternion.copy(qa).invert().multiply(qc);
    }
  }
}
