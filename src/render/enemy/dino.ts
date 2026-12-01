// Dinosaur bodies (raptor, Kompso, Rex): head size and the clip pose.

import { DINO_BITE } from '../../data/combat';
import type { EnemyKind } from '../../data/enemies';
import { lerp } from '../../sim/math';
import type { Enemy } from '../../sim/types';
import type { EnemyView } from '../enemies';

/** Where the bite lands in the Attack clip and how far the clips carry the body per second (`DINO_BITE`, src/data/combat.ts). */
type DinoClips = (typeof DINO_BITE)['raptor'];
/** P17: the Kompso's head on the raptor body, a little bigger (a young animal); every other dinosaur keeps 1. */
export const DINO_HEAD: Partial<Record<EnemyKind, number>> = { kompso: 1.3 };

/** The view fields the function below uses. */
type DinoView = Pick<EnemyView, 'anim' | 'inner' | 'time'>;
export function poseDino(v: DinoView, e: Enemy, t: number, k: DinoClips): void {
  const a = v.anim!;
  const def = e.def;
  const lean = v.inner.rotation;
  let pitch = 0;
  let spin = 0;
  switch (e.state) {
    case 'chase':
      // P17: the clips' stride shrinks with the body (the Kompso at half size runs with quicker steps).
      if (e.speed > 3.4 * def.scale) a.loop('Run', 0.15, Math.min(2.2, e.speed / (k.run * def.scale)));
      else if (e.speed > 0.2) a.loop('Walk', 0.2, Math.min(3, Math.max(0.7, e.speed / (k.walk * def.scale))));
      else a.loop('Idle', 0.25);
      if (e.open > 0) pitch = 0.22;
      break;
    case 'windup':
      a.pose('Attack', lerp(0, k.hit, Math.min(1, t / def.windup)), 0.12);
      break;
    case 'strike':
      a.pose('Attack', k.hit + k.swipe * Math.min(1, t / def.active), 0.03);
      break;
    case 'recover':
      a.pose('Attack', lerp(k.hit + k.swipe, a.duration('Attack'), Math.min(1, t / def.recovery)), 0.05);
      break;
    case 'special': {
      const sp = e.sp;
      if (!sp) break;
      const w = Math.min(1, t / sp.wind);
      const g = Math.min(1, Math.max(0, (t - sp.wind) / sp.go));
      const going = t >= sp.wind;
      if (sp.kind === 'pounce') {
        // Crouch, then the jump clip carries the leap.
        const len = a.duration('Jump');
        a.pose('Jump', going ? lerp(len * 0.3, len * 0.85, g) : lerp(0, len * 0.3, w), 0.06);
        if (!going) pitch = 0.18 * w;
      } else if (sp.kind === 'charge') {
        if (going) a.loop('Run', 0.06, 2);
        else {
          // Paws the ground, head low.
          a.loop('Walk', 0.15, 0.01);
          pitch = 0.3 * w;
        }
      } else if (sp.kind === 'roar') {
        a.pose('Attack', lerp(0.1, k.hit, going ? 1 : w), 0.15);
        pitch = going ? -0.28 + 0.05 * Math.sin(v.time * 40) : -0.2 * w;
      } else if (sp.kind === 'tail') {
        a.loop('Idle', 0.1);
        // The whole body whips around once.
        spin = going ? Math.PI * 2 * g : -0.5 * w;
      } else a.loop('Idle', 0.15);
      break;
    }
    case 'stagger':
      a.loop('Idle', 0.05);
      pitch = -0.2 * Math.max(0, 1 - t / Math.max(0.01, e.staggerDur));
      break;
    case 'dead':
      a.pose('Death', t * 1.1, 0.06);
      break;
  }
  lean.x += (pitch - lean.x) * 0.3;
  lean.y = spin;
}
