// Every effect as layers of recorded clips. Several takes per cue keep repeated sounds from machine-gunning.
import { ambience, track } from './dsp.mjs';
import { finish, play, sub } from './samples.mjs';

/** A "echt": the recordings as they are. B "wucht": everything slower and deeper, more bass, a small dark room. */
export const styles = {
  echt: { deep: 1, sub: .3, bass: .22, lp: 9500, drive: 1.5, wet: .10 },
  wucht: { deep: .84, sub: .55, bass: .34, lp: 6200, drive: 2.8, wet: .24 },
};

/** Cue id → { len, level, wet?, takes: [(o, L) => void] }; L plays a clip in the chosen style. */
export const recipes = {
  'swing-blade': { len: .32, level: .24, takes: ['swosh-17', 'swosh-16', 'swosh-12'].map((s, i) => (o, L) => {
    L(o, s, { gain: 1 }); L(o, 'sfx100v2_air_03', { gain: .16, lp: 5200, rate: 1 + i * .06 });
  }) },
  'swing-hammer': { len: .42, level: .30, takes: ['swosh-03', 'swosh-05', 'swosh-13'].map(s => (o, L) => {
    L(o, s, { gain: 1, rate: .88 }); L(o, 'swosh-15', { at: .03, gain: .45, rate: .8 });
  }) },
  'hit-blade': { len: .38, level: .50, takes: [['hit10', 'slime_04'], ['hit12', 'slime_07'], ['hit14', 'slime_02']].map(([body, wet]) => (o, L, S) => {
    L(o, body, { at: .012, hit: true, gain: .9, len: .3 }); L(o, wet, { at: .012, gain: .28, lp: 5200, len: .2 });
    L(o, 'chop', { at: .008, gain: .34, lp: 4200 }); S(o, .012, 120, 58, .16, .5);
  }) },
  'hit-hammer': { len: .5, level: .58, takes: ['hit35', 'hit33', 'hit21'].map(body => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: 1, len: .4 }); L(o, 'qubodupImpactStone', { at: .012, gain: .5, rate: .8 });
    L(o, 'bfh1_hit_07', { at: .012, gain: .4, rate: .8 }); S(o, .012, 95, 42, .3, .8);
  }) },
  crit: { len: .6, level: .62, takes: ['hit34', 'hit07'].map(body => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: 1, len: .45 }); L(o, 'chop', { at: .01, gain: .6, lp: 5000, rate: .85 });
    L(o, 'sword_clash.8', { at: .012, hit: true, gain: .13, lp: 5000, rate: .7, len: .22 });
    L(o, 'slime_10', { at: .03, gain: .45 }); S(o, .012, 105, 38, .38, 1);
  }) },
  kill: { len: .6, level: .42, takes: [['hit29', 'wood_cracking_02'], ['hit28', 'wood_cracking_04']].map(([body, bone]) => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: .9, len: .35 }); L(o, bone, { at: .02, gain: .3, lp: 4200, rate: .8 });
    L(o, 'slime_10', { at: .05, gain: .5 }); L(o, 'dropLeather', { at: .16, gain: .4, rate: .8 }); S(o, .012, 90, 40, .25, .5);
  }) },
  dash: { len: .45, level: .32, takes: ['swosh-05', 'swosh-14'].map((s, i) => (o, L) => {
    L(o, s, { gain: 1 }); L(o, i ? 'cloth3' : 'cloth1', { at: .02, gain: .3, lp: 4500 });
  }) },
  explosion: { len: 1.5, level: .66, takes: ['cannon_01', 'cannon_04'].map(boom => (o, L, S) => {
    L(o, boom, { gain: 1, rate: .85 }); L(o, 'explosion', { gain: .5, rate: .7 });
    L(o, 'bfh1_rock_falling_01', { at: .22, gain: .24, lp: 3800 }); S(o, .01, 85, 30, .8, 1);
  }) },
  fire: { len: 1, level: .40, takes: ['spell_fire_02', 'spell_fire_06'].map(s => (o, L, S) => {
    L(o, 'spell_fire_07', { gain: .9 }); L(o, s, { gain: .5, lp: 3600, len: .9, fade: .4 }); S(o, .05, 80, 45, .4, .35);
  }) },
  'ability-fall': { len: 1.6, level: .74, takes: [(o, L, S) => {
    L(o, 'cannon_01', { gain: .9, rate: .75 }); L(o, 'metal_slam_01', { at: .004, gain: .6, rate: .72, lp: 3500 });
    L(o, 'hit35', { at: .012, hit: true, gain: .8 }); L(o, 'bfh1_rock_breaking_01', { at: .04, gain: .4, lp: 4200, rate: .85 });
    L(o, 'bfh1_rock_falling_02', { at: .3, gain: .22, lp: 4000 }); S(o, .008, 80, 27, 1.1, 1.2);
  }] },
  'ability-abriss': { len: 1.5, level: .68, takes: [(o, L, S) => {
    L(o, 'bfh1_rock_breaking_01', { gain: .8, lp: 5000, rate: .8 }); L(o, 'slam_02', { gain: .9, rate: .8 });
    L(o, 'stones_01', { at: .12, gain: .35, lp: 4500, rate: .85 }); L(o, 'bfh1_rock_falling_03', { at: .25, gain: .3, lp: 4200 });
    S(o, .01, 75, 32, .7, .9);
  }] },
  'ability-saebel': { len: .85, level: .52, takes: [(o, L) => {
    for (const [i, s] of ['swosh-17', 'swosh-22', 'swosh-15'].entries()) {
      L(o, s, { at: i * .12, gain: 1, pan: (i - 1) * .5, rate: 1 + i * .06 });
      L(o, 'knifeSlice', { at: i * .12 + .02, hit: true, lead: .05, gain: .14, lp: 5000, len: .16, pan: (i - 1) * .5 });
    }
  }] },
  'ability-gully': { len: 1.1, level: .56, takes: [(o, L, S) => {
    L(o, 'metal_07', { gain: 1, rate: .85, lp: 4000 }); L(o, 'metal_slam_01', { gain: .7, rate: .9, lp: 4200 });
    L(o, 'metal_04', { at: .19, gain: .5, lp: 3500, rate: .9 }); L(o, 'metal_10', { at: .36, gain: .25, lp: 3500 }); S(o, .01, 95, 48, .3, .4);
  }] },
  'foot-pavement': { len: .24, level: .17, wet: 0, takes: ['footstep05', 'footstep00', 'footstep02', 'footstep07'].map(s => (o, L) => {
    L(o, s, { gain: 1, lp: 3800 }); L(o, 'gravel', { gain: .12, lp: 3500, len: .12 });
  }) },
  'break-wood': { len: .9, level: .50, takes: ['wood_breaking_01', 'wood_falling_01'].map(s => (o, L, S) => {
    L(o, 'wood_slam_04', { gain: .9, rate: .85 }); L(o, 'bfh1_wood_breaking_03', { gain: .5, lp: 5000, rate: .8 });
    L(o, '100-CC0-wood-metal-SFX/' + s, { at: .08, gain: .4, lp: 4500 }); S(o, .008, 110, 60, .2, .4);
  }) },
  growlWalker: { len: 1, level: .34, takes: [['mnstr1', .72], ['mnstr7', .66], ['ogre2', .74]].map(([s, rate]) => (o, L) => {
    L(o, s, { gain: 1, rate, lp: 3200 }); L(o, 'grunt_01', { gain: .45, rate: .85, lp: 3000 });
  }) },
  growlBrute: { len: 1.3, level: .44, takes: [['ogre3', .62], ['giant5', .7]].map(([s, rate]) => (o, L) => {
    L(o, s, { gain: 1, rate, lp: 3000 }); L(o, 'monster_07', { gain: .45, rate: .9, lp: 3000 });
  }) },
  'boss-rage': { len: 1.9, level: .66, takes: [(o, L, S) => {
    L(o, 'giant2', { gain: 1, rate: .6, lp: 3400 }); L(o, 'creature_roar_03', { gain: .7, rate: .75, lp: 3600 });
    L(o, 'mnstr9', { gain: .5, rate: .55, lp: 3000 }); L(o, 'cannon_01', { gain: .4, rate: .75 }); S(o, .01, 70, 36, .8, .5);
  }] },
};

/** Renders one take of a cue in a style. */
export function render(id, take, styleId) {
  const { len, takes, wet = 1 } = recipes[id], style = styles[styleId];
  const output = track(len / style.deep);
  const L = (o, name, opts = {}) => play(o, name, { ...opts, rate: (opts.rate ?? 1) * style.deep });
  const S = (o, at, from, to, length, gain) => sub(o, at, from * (.5 + style.deep / 2), to * (.5 + style.deep / 2), length, gain * style.sub);
  takes[take](output, L, S);
  finish(output, style);
  if (wet) ambience(output, style.wet * wet, .5);
  return output;
}
