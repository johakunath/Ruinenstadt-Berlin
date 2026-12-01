// The zombie rig's pose (ghouls, dressed bosses, own bodies) and its gear animation.

import { Quaternion, Vector3 } from 'three';
import { THREAT } from '../../data/enemies';
import { lerp } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';
import { gearKit } from './kit';
import { BUILD, HUNCH } from './tables';

/** Death01 starts with a long stagger; skip into it. */
const DEATH_FROM = 0.35;
/** Clip time of Zombie_Scratch at which the claw lands. */
const SCRATCH_HIT = 0.55;
const SCRATCH_SWIPE = 0.16;
const WALK_CLIP_SPEED = 1.15;
/** M12c Türsteher grab: Zombie_Scratch at the end of the swipe, hunched with both hands in front (clutching), held while the hero is caught. */
const GRAB_HOLD = 0.68;
/** M12c shove: Shield_Dash with the arms out in front (from the clip sheet), reached when the circle goes off. */
const SHOVE_PUSH = 0.25;
const SPIT_Q = new Quaternion(), SPIT_AXIS = new Vector3(0, 1, 0);

/** The view fields the function below uses. */
type ZombieView = Pick<EnemyView, 'anim' | 'carpet' | 'divaFans' | 'frameDt' | 'gear' | 'inner' | 'kind' | 'materials' | 'moves' | 'ownBody' | 'pulse' | 'root' | 'scooter' | 'seed' | 'spitT' | 'time'>;
export function poseZombie(v: ZombieView, e: Enemy, t: number): void {
  const a = v.anim!;
  // M11c: playing dead on the ground, then getting up (Death01 backwards) when the hero comes close.
  if (e.pose === 'lying' && e.state !== 'dead') {
    const end = a.duration('Death01');
    if (e.sleep) { a.pose('Death01', end, 0.01); return; }
    // Posed from the sim's get-up timer (P22), so the body is up exactly when it can strike.
    if (e.rise) { const k = 1 - e.rise / THREAT.rise; a.pose('Death01', DEATH_FROM + (end - DEATH_FROM) * (1 - k), 0.04); return; }
  }
  const def = e.def;
  const lean = v.inner.rotation;
  let pitch = 0;
  let spin = 0;
  switch (e.state) {
    case 'chase':
      // M16: the Diva glides (stands in her pose while she moves); M18: the Sultan floats on his carpet the same way.
      // H4 (Johannes): an own body marches upright and stands at sabre guard. Walk_Formal_Loop has the zombie
      // walk's stride and cycle (0.69 m per 1.33 s, measured), so the same speed constant keeps the feet planted;
      // its legs are also `BUILD` taller.
      const legs = def.scale * (v.ownBody ? BUILD[e.kind]?.[1] ?? 1 : 1);
      const mv = v.moves;
      if (e.speed > 0.2 && def.ai !== 'diva') a.loop(mv?.walk ?? 'Zombie_Walk_Fwd_Loop', 0.2, Math.min(2.8, Math.max(0.8, e.speed / (WALK_CLIP_SPEED * legs))));
      else a.loop(mv?.idle ?? (def.ai === 'diva' ? 'Idle_Loop' : 'Zombie_Idle_Loop'), 0.25);
      // Open: bent over, catching breath.
      if (e.open > 0) pitch = 0.32;
      break;
    case 'windup':
      if (v.moves) { const b = v.moves.blow; a.pose(b.clip, lerp(b.start, b.swing, Math.min(1, t / def.windup)), 0.12); }
      else a.pose('Zombie_Scratch', lerp(0.05, SCRATCH_HIT, Math.min(1, t / def.windup)), 0.12);
      break;
    case 'strike':
      if (v.moves) { const b = v.moves.blow; a.pose(b.clip, lerp(b.swing, b.hit, Math.min(1, t / def.active)), 0.03); }
      else a.pose('Zombie_Scratch', SCRATCH_HIT + SCRATCH_SWIPE * Math.min(1, t / def.active), 0.03);
      break;
    case 'recover': {
      if (v.moves) { const b = v.moves.blow; a.pose(b.clip, lerp(b.hit, b.end, Math.min(1, t / def.recovery)), 0.05); break; }
      const from = SCRATCH_HIT + SCRATCH_SWIPE;
      a.pose('Zombie_Scratch', lerp(from, a.duration('Zombie_Scratch'), Math.min(1, t / def.recovery)), 0.05);
      break;
    }
    case 'special': {
      const sp = e.sp;
      if (!sp) break;
      const w = Math.min(1, t / sp.wind);
      const g = Math.min(1, Math.max(0, (t - sp.wind) / sp.go));
      const going = t >= sp.wind;
      switch (sp.kind) {
        case 'spit': case 'fan':
          // Rears back while the throat swells, then snaps forward.
          a.loop('Zombie_Idle_Loop', 0.1);
          pitch = going ? lerp(0.5, 0, g) : -0.38 * w;
          break;
        case 'slam': case 'stomp': case 'bossSlam': case 'flame': case 'faust':
          // M16 Faustschlag: the Brocken's overhead blow over the longer 1.1 s wind-up (clip sheet: the arm is up from
          // about 0.7 of the wind-up and comes down at its end, when the circle goes off).
          a.pose('Sword_Heavy_Combo', going ? lerp(2.66, 2.95, g) : lerp(2.3, 2.66, w * w), 0.1);
          break;
        case 'pirouette':
          // M16 Scherbentänzerin: rises on the wind-up, then the dash clip with two full turns while she spins.
          if (going) { a.pose('Shield_Dash', lerp(0, 0.3, g), 0.05); spin = g * Math.PI * 4; } else { a.pose('Zombie_Scratch', lerp(0.05, 0.3, w), 0.12); pitch = -0.15 * w; }
          break;
        case 'fuse':
          // Zünder: stands hunched over the bundle and shakes while the fuse burns.
          a.loop('Zombie_Idle_Loop', 0.1);
          pitch = 0.22 * w;
          v.inner.position.x = Math.sin(v.time * 55) * 0.025 * w;
          break;
        case 'howl':
          // Heuler: throws the head back while the throat swells, then howls forward.
          a.loop('Zombie_Idle_Loop', 0.1);
          pitch = going ? lerp(-0.55, 0.1, g) : -0.55 * w;
          break;
        case 'bass':
          // Boxenkopf: rears back while the speaker swells, then thumps forward.
          a.loop('Zombie_Idle_Loop', 0.1);
          pitch = going ? lerp(0.3, 0, g) : -0.25 * w;
          break;
        case 'grab':
          // Caught: arms out, holding on (Zombie_Scratch at the reach).
          if (sp.hit) { a.pose('Zombie_Scratch', GRAB_HOLD, 0.08); pitch = 0.12; break; }
          if (going) a.pose('Shield_Dash', lerp(0, 0.3, g), 0.05);
          else { a.pose('Zombie_Scratch', lerp(0.05, 0.35, w), 0.12); pitch = 0.3 * w; }
          break;
        case 'shove':
          // Coils with the arms spread, then pushes: the arms are out in front when the circle goes off.
          if (going) a.pose('Shield_Dash', lerp(SHOVE_PUSH, 0.3, g), 0.05);
          else if (w < 0.7) a.pose('Zombie_Scratch', lerp(0.05, 0.3, w / 0.7), 0.12);
          else a.pose('Shield_Dash', lerp(0, SHOVE_PUSH, (w - 0.7) / 0.3), 0.04);
          break;
        case 'lunge': case 'charge': case 'pounce': case 'leap':
          if (going) a.pose('Shield_Dash', lerp(0, 0.3, g), 0.05);
          // H4: an own body raises the sabre overhead instead of the ghouls' crouch.
          else if (v.moves) a.pose(v.moves.blow.clip, lerp(v.moves.blow.start, v.moves.blow.swing, w), 0.12);
          else {
            a.pose('Zombie_Scratch', lerp(0.05, 0.35, w), 0.12);
            pitch = 0.3 * w;
          }
          break;
        case 'barrage':
          a.pose('OverhandThrow', going ? lerp(0.37, 0.7, g) : lerp(0.1, 0.37, w), 0.1);
          break;
        case 'tail':
          // M18 Hauptgericht: the spit arm swings round once with the whole body (the Rex keeps its own tail clip).
          a.pose('Sword_Heavy_Combo', going ? lerp(2.66, 2.95, g) : lerp(2.3, 2.66, w), 0.1);
          if (going) spin = g * Math.PI * 2;
          break;
        case 'molotov':
          // M18 Tee-Ifrit: the glass is thrown overhand early in the wind-up (it flies the rest); the Brandmeister calls.
          if (e.kind === 'teeifrit') a.pose('OverhandThrow', lerp(0.1, 0.7, Math.min(1, w * 2.5)), 0.1);
          else { a.pose('Spell_Simple_Shoot', Math.min(0.49, t * 0.5), 0.12); pitch = going ? 0 : -0.12 * w; }
          break;
        default:
          // Summon, ring: the arm goes out, a command.
          a.pose('Spell_Simple_Shoot', Math.min(0.49, t * 0.5), 0.12);
          pitch = going ? 0 : -0.12 * w;
          break;
      }
      break;
    }
    case 'stagger':
      if (e.staggerDur > 0.4) a.pose('Hit_Knockback', (t / e.staggerDur) * a.duration('Hit_Knockback'), 0.04);
      else a.pose('Hit_Chest', t, 0.03);
      break;
    case 'dead':
      a.pose('Death01', DEATH_FROM + t * 1.3, 0.06);
      break;
  }
  if (e.state !== 'dead') pitch += HUNCH[v.kind] ?? 0;
  lean.x += (pitch - lean.x) * 0.35;
  lean.y = spin;
  // M16: the Souffleur hovers 0.3 m (render only; walls stop him in the sim), the Diva floats a little.
  // M18: the Sultan floats 0.3 m on his carpet, the Tee-Ifrit bobs on its samovar.
  const hover = v.kind === 'souffleur' ? 0.3 + 0.05 * Math.sin(v.time * 2.2 + v.seed * 6) : v.kind === 'diva' ? 0.08 + 0.04 * Math.sin(v.time * 1.6)
    : v.kind === 'sultan' ? 0.3 + 0.05 * Math.sin(v.time * 1.4) : v.kind === 'teeifrit' ? 0.04 * Math.sin(v.time * 2.6 + v.seed * 6) : 0;
  v.inner.position.y = e.state === 'dead' ? 0 : hover / (Math.abs(v.root.scale.y) || 1);
  // M12c speakers swell while a ring winds up and throb with the bass otherwise.
  if (v.pulse) {
    const sp = e.state === 'special' ? e.sp : null;
    const ring = sp && e.stateT < sp.wind && (sp.kind === 'bass' || sp.kind === 'roar' || sp.kind === 'beat' || sp.kind === 'charge') ? e.stateT / sp.wind : 0;
    const beat = 0.5 + 0.5 * Math.sin(v.time * 8 + v.seed * 6);
    v.pulse.emissiveIntensity = e.state === 'dead' ? 0.3 : 1.1 + 0.6 * beat + 3 * ring;
    if (v.kind === 'bass' || v.kind === 'bassprediger') {
      const head = v.gear.get(v.kind)?.[0];
      if (head) head.scale.setScalar((head.userData.rest as number) * (1 + 0.22 * ring + 0.025 * beat));
    }
  }
  if (!(e.state === 'special' && e.sp?.kind === 'fuse')) v.inner.position.x = 0;
  // WP5: the Zünder's spark flickers and flares while the fuse burns; the Heuler's throat swells to howl;
  // the Schildträger's shield swings aside while the guard stands open.
  if (v.kind === 'zuender') {
    const spark = v.gear.get('zuender')?.[0];
    const lit = e.state === 'special' && e.sp?.kind === 'fuse' ? Math.min(1, e.stateT / e.sp.wind) : 0;
    if (spark) {
      // A flickering flame on the fuse that flares up while the fuse burns down.
      const f = 0.85 + 0.3 * Math.sin(v.time * 31 + v.seed * 9) ** 2 + 0.15 * Math.sin(v.time * 53);
      const k = e.state === 'dead' ? 0.01 : f + 1.6 * lit;
      spark.scale.set(k * (1 - 0.15 * Math.sin(v.time * 47)), k * (1 + 0.25 * Math.sin(v.time * 37)), k);
      spark.rotation.z = 0.15 * Math.sin(v.time * 23);
    }
  } else if (v.kind === 'brandmeister') {
    // WP5 step 3: the helmet fire flickers like the Zünder's fuse and flares while he spits flame.
    const fire = v.gear.get('brandmeister')?.[0];
    if (fire) {
      const sp = e.state === 'special' ? e.sp : null;
      const flare = sp && (sp.kind === 'flame' || sp.kind === 'ring') ? Math.min(1, e.stateT / sp.wind) : 0;
      const f = 0.9 + 0.18 * Math.sin(v.time * 17 + v.seed * 9) ** 2 + 0.1 * Math.sin(v.time * 41);
      const k = e.state === 'dead' ? 0.01 : f + 0.45 * flare;
      fire.scale.set(k * (1 - 0.08 * Math.sin(v.time * 29)), k * (1 + 0.28 * Math.sin(v.time * 23) + 0.12 * Math.sin(v.time * 61)), k);
      // H3 (Johannes): the fire glows and licks: it sways and its glow pulses (one boss at a time, so the shared kit material is fine).
      fire.rotation.z = 0.12 * Math.sin(v.time * 9 + v.seed) + 0.05 * Math.sin(v.time * 27);
      const kit = gearKit(v.materials);
      kit.helmFire.emissiveIntensity = e.state === 'dead' ? 0.4 : 2.8 + 1.6 * Math.abs(Math.sin(v.time * 13 + v.seed * 5)) + 2 * flare;
      kit.helmFlame.emissiveIntensity = e.state === 'dead' ? 0.4 : 3.5 + 2 * Math.abs(Math.sin(v.time * 19)) + 2 * flare;
    }
  } else if (v.kind === 'heuler') {
    const sac = v.gear.get('heuler')?.[0];
    const sp = e.state === 'special' ? e.sp : null;
    sac?.scale.setScalar(sp?.kind === 'howl' ? 1 + 0.8 * Math.min(1, e.stateT / sp.wind) : 1 + 0.05 * Math.sin(v.time * 3));
  } else if (v.kind === 'schild' || v.kind === 'loge' || v.kind === 'baklava') {
    // M16: the Logenbrecher's glass front also swings aside while he stands open after his blow. M18: the Baklava tray.
    const sh = v.gear.get(v.kind)?.[0];
    const down = (e.guardOpen ?? 0) > 0 || e.state === 'dead' || (v.kind === 'loge' && e.open > 0);
    if (sh) sh.rotation.z += ((down ? 1.0 : 0) - sh.rotation.z) * 0.25;
  } else if (v.kind === 'diva' || v.kind === 'sultan') {
    // M16: a gown tier is gone once it broke; the fans circle slowly. M18: the Sultan's dish of a course is eaten.
    for (const g of v.gear.get(v.kind) ?? []) if (g.userData.tier) g.visible = (g.userData.tier as number) > (e.still ?? 0);
    if (v.divaFans) v.divaFans.rotation.y = v.time * 0.45;
    if (v.carpet) v.carpet.rotation.z = 0.04 * Math.sin(v.time * 2.1);
  } else if (v.kind === 'zugezogene') {
    // M18: he rides the e-scooter through the charge (stands on it from the wind-up on).
    if (v.scooter) v.scooter.visible = e.state === 'special' && e.sp?.kind === 'charge';
  } else if (v.kind === 'hauptgericht') {
    // M18: the meat spit turns on the arm, faster while the sweep winds up.
    const spit = v.gear.get('hauptgericht')?.[0];
    if (spit) {
      // About the spit's own axis (model up in the rest pose it was built in), after the bone's turn.
      const q0 = (spit.userData.q0 ??= spit.quaternion.clone()) as Quaternion;
      v.spitT += (e.state === 'special' && e.sp?.kind === 'tail' ? 9 : 2.5) * Math.min(0.1, v.frameDt);
      spit.quaternion.copy(q0).multiply(SPIT_Q.setFromAxisAngle(SPIT_AXIS, v.spitT));
    }
  }
  // The spitter's throat swells while it winds up.
  if (v.kind === 'spitter') {
    const sac = v.gear.get('spitter')?.[0];
    const swell = e.state === 'special' && e.sp && e.stateT < e.sp.wind ? 1 + 0.7 * (e.stateT / e.sp.wind) : 1 + 0.06 * Math.sin(v.time * 4);
    sac?.scale.setScalar(swell);
  }
}
