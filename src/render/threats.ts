// What enemies put into the world (M12): marked circles that fill until they go off, rush lines,
// shots, burning and acid ground, roar rings, the gold ring under an open body. Pooled, unlit,
// on the FX layer: no lights, no shadows, the same cost on both profiles. Everything that lies on the ground, also the
// arcs of normal blows, is one draw call together (`danger-marks.ts`); shots, searchlight beams and life bars are their own.
// M12c: the Wachdrohne's searchlight (a spot and a beam, at most two), the pink ring under a winding Boxenkopf,
// sparks over dazed drones. M15: hour sectors of the Weltzeituhr and its minute hand, green root circles and the
// roots round a held hero. WP5: the pink ring under a howling Heuler, its harmless howl ring, pink sparks over driven
// bodies. M16: white-violet glass bursts with a shard spray (pooled particles), the Diva's prism strips, a gold ring
// under a guarded Ringvater and a warm one under the real Spiegelpaar, the Conférencier's spotlight from above.
import {
  AdditiveBlending, ConeGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, Sprite, SpriteMaterial,
  Vector3,
} from 'three';
import { BOSS, THREAT } from '../data/enemies';
import { guarded } from '../sim/combat';
import { lerp, Rng } from '../sim/math';
import { sweepAngle } from '../sim/threats';
import type { Sim, SimEvent } from '../sim/types';
import type { Emitters } from './abilities';
import { groundY } from './ground';
import { DangerMarks, RING, STYLE, styleOf } from './danger-marks';
import { FX_LAYER } from './layers';
import { ownHeight } from './enemies';

const BARS = 18;
/** Where the life bar floats, per body. */
const BAR_Y = { zombie: 2.05, human: 2.05, female: 2, raptor: 1.55, rex: 3.9, crow: 2.2, rat: 0.6, drone: 2.4, mech: 2.3, mechBig: 4, kern: 1.25, koloss: 6.5, clock: 9, carpet: 2.3 } as const;
const SHOTS = 96, SPOTS = 2;
const ZONE_COLOR = {
  slam: 0xff4a1e, flame: 0xff7a1e, bomb: 0xff2a2a, tail: 0xff4a1e, acid: 0x8fe04a, shove: 0xffa03a, land: 0x43d1cf, root: 0x97c459, slab: 0xffa03a, hour: 0xff3a2a,
  // M16: white-violet shard bursts, the Logenbrecher's crimson blow, the prism ray, the gold applause.
  shard: 0xd8b8ff, faust: 0xff3a5a, prism: 0xbfe8ff, applause: 0xffc84a,
  // M18: the Tee-Ifrit's glass (tea amber), the Sultan's carpet strip (ruby).
  tea: 0xffa040, carpet: 0xd0284a,
} as const;
const up = new Vector3(0, 1, 0);
const dirV = new Vector3();
const m4 = new Matrix4();

function fx<T extends Mesh | InstancedMesh>(m: T, order = 3): T {
  m.layers.set(FX_LAYER);
  m.renderOrder = order;
  m.frustumCulled = false;
  return m;
}
const add = (color: number, opacity = 1): MeshBasicMaterial => new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, forceSinglePass: true, fog: false });

export class ThreatView {
  readonly group = new Group();
  private readonly rng = new Rng(11);
  /** Every filling mark on the ground, rush lines and burning ground: one draw call. */
  private readonly danger = new DangerMarks();
  private readonly beams: Mesh[] = [];
  private readonly globs: InstancedMesh;
  private readonly bossShots: InstancedMesh;
  private readonly bars: Array<{ back: Sprite; fill: Sprite }> = [];
  private time = 0;

  constructor(private readonly emit: Emitters) {
    // Small life bars over hurt enemies (playtest 2026-11-17); bosses always, wider and gold (playtest 2026-11-20),
    // on top of the big bar in the HUD.
    for (let i = 0; i < BARS; i++) {
      const mk = (color: number, order: number): Sprite => {
        const sp = new Sprite(new SpriteMaterial({ color, depthTest: false, depthWrite: false, fog: false, transparent: true, opacity: 0.9 }));
        sp.center.set(0, 0.5);
        sp.layers.set(FX_LAYER);
        sp.renderOrder = order;
        sp.visible = false;
        this.group.add(sp);
        return sp;
      };
      this.bars.push({ back: mk(0x120c0a, 8), fill: mk(0xd8452e, 9) });
    }
    this.group.add(this.danger.mesh);
    for (let i = 0; i < SPOTS; i++) {
      // The beam from the lens to the spot: an open cone, tip at the top.
      const cone = new ConeGeometry(1, 1, 20, 1, true);
      cone.translate(0, -0.5, 0);
      const beam = fx(new Mesh(cone, add(0x9ff0ea, 0.045)), 4);
      beam.visible = false;
      this.group.add(beam);
      this.beams.push(beam);
    }
    const inst = (r: number, color: number): InstancedMesh => {
      const m = fx(new InstancedMesh(new SphereGeometry(r, 8, 6), new MeshBasicMaterial({ color, fog: false }), SHOTS), 5);
      m.count = 0;
      this.group.add(m);
      return m;
    };
    this.globs = inst(1, 0xc8ff7a);
    this.bossShots = inst(1, 0xffb060);
  }

  onEvent(ev: SimEvent): void {
    const E = this.emit;
    const R = this.rng;
    if (ev.type === 'zoneHit' && (ev.kind === 'shard' || ev.kind === 'applause' || ev.kind === 'prism' || ev.kind === 'carpet')) {
      // M16: a glass burst throws white-violet shards up and out; applause gold sparks; the prism ray a white flash.
      const y = groundY(ev.x, ev.z);
      const n = ev.kind === 'prism' || ev.kind === 'carpet' ? 10 : Math.round(16 + ev.r * 8);
      const [r, g, b] = ev.kind === 'applause' ? [5, 3.6, 1.2] : ev.kind === 'prism' ? [3, 4.2, 5] : ev.kind === 'carpet' ? [5, 1.6, 1.4] : [3.6, 3, 5];
      for (let i = 0; i < n; i++) {
        const a = R.range(0, Math.PI * 2), d = Math.sqrt(R.next()) * ev.r * 0.6, s = R.range(1.5, 5);
        E.glow(ev.x + Math.sin(a) * d, y + R.range(0.2, 1.2), ev.z + Math.cos(a) * d, Math.sin(a) * s, R.range(2, 6), Math.cos(a) * s, R.range(0.3, 0.7), R.range(0.05, 0.12), r, g, b, 14, 0.4);
      }
    } else if (ev.type === 'zoneHit') {
      const y = groundY(ev.x, ev.z);
      const fire = ev.kind === 'flame' || ev.kind === 'bomb' || ev.kind === 'tea';
      const n = Math.round(14 + ev.r * 8);
      for (let i = 0; i < n; i++) {
        const a = R.range(0, Math.PI * 2), d = Math.sqrt(R.next()) * ev.r;
        E.dust(ev.x + Math.sin(a) * d, y + 0.15, ev.z + Math.cos(a) * d, Math.sin(a) * R.range(0.5, 2.5), R.range(0.6, 2.4), Math.cos(a) * R.range(0.5, 2.5), R.range(0.4, 0.8), R.range(0.5, 1), 0.2, 0.18, 0.16);
        if (fire || i % 2 === 0) E.glow(ev.x + Math.sin(a) * d, y + 0.2, ev.z + Math.cos(a) * d, Math.sin(a) * R.range(0, 3), R.range(2, 7), Math.cos(a) * R.range(0, 3), R.range(0.2, 0.55), R.range(0.1, fire ? 0.5 : 0.18), 5, fire ? 2 : 3.2, fire ? 0.5 : 1.6, 12, 0.3);
      }
    } else if (ev.type === 'enemyShot') {
      const y = groundY(ev.x, ev.z) + 1.2;
      for (let i = 0; i < 6; i++) E.glow(ev.x, y, ev.z, R.range(-2, 2), R.range(0, 2), R.range(-2, 2), R.range(0.15, 0.35), 0.1, ev.boss ? 5 : 1.6, ev.boss ? 2.6 : 4.4, 0.6, 3);
    } else if (ev.type === 'summon' || ev.type === 'bossRage') {
      if (ev.type === 'summon') for (let i = 0; i < 16; i++) E.dust(ev.x + R.range(-1.6, 1.6), groundY(ev.x, ev.z) + 0.1, ev.z + R.range(-1.6, 1.6), 0, R.range(0.8, 2), 0, R.range(0.5, 0.9), R.range(0.5, 0.9), 0.2, 0.22, 0.16);
    }
  }

  update(s: Sim, alpha: number, dt: number): void {
    this.time += dt;
    const T = s.threats;
    const E = this.emit;
    const R = this.rng;

    // Marked circles, slices of a ring and strips: the fill grows to the border, then the mark goes off.
    const D = this.danger;
    D.begin(this.time);
    for (const z of T.zones) {
      const k = 1 - Math.max(0, z.t) / z.max, y = groundY(z.x, z.z) + 0.07, c = ZONE_COLOR[z.kind], style = styleOf(z.kind);
      if (z.line) D.ray(z.x, y + 0.02, z.z, Math.atan2(z.line.dx, z.line.dz), z.line.width / 2, z.line.half, k, z.t <= 0, style, c);
      else if (z.sector) D.sector(z.x, y, z.z, z.sector.a, z.sector.r0, z.r, k, c);
      else D.circle(z.x, y, z.z, z.r, k, style, c);
    }
    // The minute hand: faint while it is only shown, bright while it sweeps.
    for (const w of T.sweeps) {
      const t = w.t - w.wind + dt * alpha, yaw = sweepAngle(w, t), half = w.r / 2;
      D.ray(w.x + Math.sin(yaw) * half, groundY(w.x, w.z) + 0.09, w.z + Math.cos(yaw) * half, yaw, w.width, half, Math.min(1, w.t / w.wind), t >= 0, STYLE.blow, 0xff2a1e);
    }

    // Roots round a held hero (a Wurzler), or the pink ring of the Türsteher's grab, which closes as the hold runs out.
    const p = s.player;
    if (p.root > 0 && p.state !== 'dead') {
      const x = lerp(p.px, p.x, alpha), z = lerp(p.pz, p.z, alpha), y = groundY(x, z) + 0.09;
      if (p.rootBy === 0) D.ring(x, y, z, 0.62, RING.root, 0.95, Math.sin(this.time * 9) * 0.2, 0x97c459);
      else D.ring(x, y, z, 0.55 + 0.6 * p.root, RING.held, 0.75 + 0.25 * Math.sin(this.time * 18), this.time * 0.8, 0xff4fa3);
    }

    // Arcs of normal blows, rush lines while a pounce, lunge, dive or charge winds up, rings under bodies.
    for (const e of s.enemies) {
      if (e.state === 'dead') continue;
      const x = lerp(e.px, e.x, alpha), z = lerp(e.pz, e.z, alpha);
      const sp = e.sp;
      if (e.state === 'windup' || e.state === 'strike') {
        const strike = e.state === 'strike';
        D.arc(x, groundY(x, z) + 0.05, z, e.facing, e.def.reach, e.def.halfAngle, strike ? 1 : Math.min(1, e.stateT / e.def.windup), strike, 0xff4a1e);
      }
      // M16: a gold ring while the Ringvater's guard lives; a warm ring under the real Spiegelpaar (her reflection has none).
      const ring = e.kind === 'ringvater';
      if ((ring && guarded(s, e)) || e.kind === 'spiegelpaar') D.ring(x, groundY(x, z) + 0.085, z, e.def.radius * (ring ? 2.4 : 1.9), RING.guard, 0.75 + 0.25 * Math.sin(this.time * 4), this.time * 0.3, ring ? 0xf2d14b : 0xff6a7a);
      // M12c: a pink ring fills under a body that winds up a bass ring or a beat.
      if (e.state === 'special' && sp && (sp.kind === 'bass' || sp.kind === 'beat' || sp.kind === 'howl') && e.stateT < sp.wind) {
        const k = e.stateT / sp.wind;
        D.ring(x, groundY(x, z) + 0.09, z, e.def.radius * (1.4 + 1.6 * k), RING.build, 0.4 + 0.6 * k, 0, 0xff4fa3);
      }
      // WP5 Zünder: sparks fly off the burning fuse, a shower of them while it burns down.
      if (e.kind === 'zuender' && R.next() < dt * (e.state === 'special' && sp?.kind === 'fuse' ? 40 : 4)) {
        const y = groundY(x, z) + 1.3 * e.def.scale;
        E.glow(x + R.range(-0.1, 0.1), y, z + R.range(-0.1, 0.1), R.range(-1.2, 1.2), R.range(1, 2.6), R.range(-1.2, 1.2), R.range(0.2, 0.45), 0.05, 6, 3.4, 1, 6);
      }
      // H3: embers fly up off the Brandmeister's burning helmet.
      if (e.kind === 'brandmeister' && R.next() < dt * 14) {
        const y = groundY(x, z) + 1.95 * e.def.scale;
        E.glow(x + R.range(-0.2, 0.2), y, z + R.range(-0.2, 0.2), R.range(-0.5, 0.5), R.range(1.2, 2.8), R.range(-0.5, 0.5), R.range(0.4, 0.8), 0.06, 6, 2.6, 0.6, -1);
      }
      // Driven on by a howl or a bass ring: faint pink sparks rise off the body.
      if (e.buff > 0 && R.next() < dt * 5) E.glow(x + R.range(-0.3, 0.3), groundY(x, z) + R.range(0.8, 1.6), z + R.range(-0.3, 0.3), 0, R.range(0.6, 1.2), 0, R.range(0.4, 0.7), 0.08, 5, 1.4, 2.6, 0);
      // Dazed drones spark.
      if (e.kind === 'drone' && e.rest > 0 && R.next() < dt * 14) E.glow(x, groundY(x, z) + 0.6, z, R.range(-1.5, 1.5), R.range(0.5, 2.5), R.range(-1.5, 1.5), R.range(0.15, 0.3), 0.06, 3, 4.5, 6, 6);
      // M18: the Teppichschlinger's dive is marked (its line is locked at the start of the wind-up).
      if (e.state === 'special' && sp && sp.speed > 0 && (sp.kind !== 'dive' || e.kind === 'teppich') && e.stateT < sp.wind) {
        // The strip lies on the ground and runs from the body along the locked direction.
        D.rush(x, groundY(x, z) + 0.06, z, Math.atan2(sp.dx, sp.dz), e.def.radius, sp.speed * sp.go + e.def.radius, e.stateT / sp.wind, 0xff3a1e);
      }
      // Punish window: white, not yellow (playtest 2026-11-18: yellow reads as an NPC talk ring).
      if (e.open > 0) D.ring(x, groundY(x, z) + 0.08, z, e.def.radius * 2.1, RING.open, Math.min(1, e.open * 3), this.time * 1.6, 0xf4f1ea);
    }

    // M12c searchlights: white-cyan, brighter while the hero stands in it, red when it locks.
    this.beams.forEach((beam, i) => {
      const q = T.spots[i];
      beam.visible = !!q;
      if (!q) return;
      const x = lerp(q.px, q.x, alpha), z = lerp(q.pz, q.z, alpha), y = groundY(x, z);
      const lock = q.flash > 0, src = s.enemies.find((e) => e.id === q.src);
      // M16: the Conférencier's spotlight falls from high above the stage (warm white), not from a lens.
      const stage = src?.kind === 'conferencier';
      D.spot(x, y + 0.075, z, q.r, Math.min(1, q.inT / 0.6), lock, q.cool > 0 ? 0.4 : 1, lock ? (Math.sin(this.time * 40) > 0 ? 0xff2a2a : 0xff8060) : stage ? 0xffe6b0 : 0xb8f6f0);
      // Beam from the source's lens down to the spot.
      if (!src) { beam.visible = false; return; }
      const sx = stage ? x - 1.5 : lerp(src.px, src.x, alpha), sz = stage ? z - 1 : lerp(src.pz, src.z, alpha), sy = stage ? y + 9 : groundY(sx, sz) + 2.25;
      dirV.set(x - sx, y - sy, z - sz);
      const len = dirV.length();
      beam.position.set(sx, sy, sz);
      beam.quaternion.setFromUnitVectors(up, dirV.multiplyScalar(-1 / (len || 1)));
      beam.scale.set(q.r, len, q.r);
      (beam.material as MeshBasicMaterial).color.setHex(lock ? 0xff3a2a : stage ? 0xffe0a0 : 0x9ff0ea);
    });

    // Life bars: bosses first (the Spiegelbild cannot be hurt), then bodies that took damage, first come first served.
    let nbar = 0;
    const bosses = s.enemies.filter((e) => e.def.boss && e.kind !== 'spiegelbild');
    const list = [...bosses, ...s.enemies];
    for (let i = 0; i < list.length; i++) {
      if (nbar >= BARS) break;
      const e = list[i]!, boss = i < bosses.length;
      if (e.state === 'dead' || (!boss && (e.def.boss || e.hp >= e.maxHp))) continue;
      const b = this.bars[nbar++]!;
      const x = lerp(e.px, e.x, alpha), z = lerp(e.pz, e.z, alpha);
      const w = boss ? Math.min(2.6, 1.6 + e.def.radius * 0.5) : Math.min(1.5, 0.7 + e.def.radius * 0.6), y = (boss ? 0.25 : 0) + groundY(x, z) + BAR_Y[e.def.body] * (e.def.body === 'zombie' || e.def.body === 'human' || e.def.body === 'female' || e.def.body === 'mech' || e.def.body === 'raptor' ? e.def.scale * ownHeight(e.kind) : 1);
      b.back.visible = b.fill.visible = true;
      // Sprites face the camera; the left edge is the anchor, so shift half a width to the camera's left (screen x = world x here).
      b.back.position.set(x - w / 2, y, z);
      b.fill.position.set(x - w / 2 + 0.02, y, z);
      b.back.scale.set(w, boss ? 0.2 : 0.13, 1);
      b.fill.scale.set(Math.max(0.01, (w - 0.04) * (e.hp / e.maxHp)), boss ? 0.14 : 0.085, 1);
      (b.fill.material as SpriteMaterial).color.setHex(e.open > 0 ? 0xf4f1ea : boss ? 0xe0a03a : e.elite ? 0xc98cff : 0xd8452e);
    }
    for (let i = nbar; i < BARS; i++) this.bars[i]!.back.visible = this.bars[i]!.fill.visible = false;

    // Shots: acid globs wobble, boss shots are embers.
    let ng = 0, nb = 0;
    for (const q of T.shots) {
      const x = lerp(q.px, q.x, alpha), z = lerp(q.pz, q.z, alpha), y = groundY(x, z) + 1;
      const r = q.r * (1 + 0.15 * Math.sin(this.time * 18 + x));
      m4.makeScale(r, r, r).setPosition(x, y, z);
      if (q.boss) { if (nb < SHOTS) this.bossShots.setMatrixAt(nb++, m4); } else if (ng < SHOTS) this.globs.setMatrixAt(ng++, m4);
      if (R.next() < 0.6) E.glow(x, y, z, R.range(-0.3, 0.3), R.range(-0.4, 0.4), R.range(-0.3, 0.3), R.range(0.15, 0.35), q.r * 0.9, q.boss ? 5 : 1.4, q.boss ? 2.2 : 4.2, 0.5, 1.5, 0.2);
    }
    this.globs.count = ng;
    this.bossShots.count = nb;
    this.globs.instanceMatrix.needsUpdate = this.bossShots.instanceMatrix.needsUpdate = true;

    // Ground hazards: burning ground and acid pools.
    for (const h of T.hazards) {
      D.pool(h.x, groundY(h.x, h.z) + 0.06, h.z, h.r, Math.min(1, h.t * 1.5) * Math.min(1, (h.max - h.t) * 6 + 0.2), h.kind === 'fire');
      if (R.next() < dt * 5) E.glow(h.x + R.range(-h.r, h.r) * 0.6, groundY(h.x, h.z) + 0.1, h.z + R.range(-h.r, h.r) * 0.6, 0, R.range(1, 2.4), 0, R.range(0.3, 0.6), R.range(0.2, 0.4), h.kind === 'fire' ? 1.5 : 0.5, h.kind === 'fire' ? 0.6 : 1.6, 0.12, -1.2, 0.3);
    }
    // Roar rings.
    for (const w of T.waves) {
      if (w.r <= 0) continue;
      const r = Math.min(w.max, w.r + w.speed * dt * alpha), hurts = w.damage > 0 || w.floor > 0;
      // A harmless ring (the Heuler's howl) only shows its reach.
      D.wave(w.x, groundY(w.x, w.z) + 0.1, w.z, r, 1 - (r / w.max) ** 3, hurts, 0xff5a8a);
    }
    D.end();
  }
}

/** Camera shake a threat event asks for. */
export function threatShake(ev: SimEvent): number {
  if (ev.type === 'zoneHit') return ev.r >= BOSS.slam.radius ? 0.26 : ev.r >= THREAT.stomp.radius ? 0.16 : 0.1;
  if (ev.type === 'bossRage') return 0.3;
  if (ev.type === 'enemySpecial' && ev.phase === 'go' && (ev.kind === 'roar' || ev.kind === 'charge')) return 0.2;
  return 0;
}
