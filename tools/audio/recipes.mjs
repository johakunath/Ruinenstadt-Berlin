// Every effect as layers of recorded clips (Johannes, 2026-12-24: natural sounds, the Brocken's voice heavier).
// Several takes per cue keep repeated sounds from machine-gunning. Melodic cues use the instruments of the score.
import { ambience, bowed, noise, note, track } from './dsp.mjs';
import { finish, play, sub } from './samples.mjs';

/** `echt`: the recordings as they are. `wucht`: slower and deeper, more bass, a small dark room (the Brocken). */
const styles = {
  echt: { deep: 1, sub: .3, bass: .22, lp: 9500, drive: 1.5, wet: .10 },
  wucht: { deep: .84, sub: .55, bass: .34, lp: 6200, drive: 2.8, wet: .24 },
};

const random = (lo, hi) => lo + (hi - lo) * (.5 + .5 * noise());

/** Notes in a row. */
const tune = (o, notes, { at = 0, step = .1, gain = .4, by = 'felt', length = .7 } = {}) =>
  notes.forEach((midi, i) => note(o, at + i * step, midi, length, gain, [0, -.3, .25, -.15, .4][i % 5], by));

/** `count` short bits of the clips `names`, thinning out over `length` seconds. */
const crumbs = (o, L, names, { at = 0, length = .5, count = 12, gain = .2, even = false, ...opts }) => {
  for (let i = 0; i < count; i++) {
    const age = even ? (i + random(0, .5)) / count : random(0, 1) ** 1.6;
    L(o, names[i % names.length], { len: .14, ...opts, at: at + age * length, gain: gain * random(.5, 1) * (even ? 1 : 1 - .7 * age),
      rate: (opts.rate ?? 1) * random(.85, 1.2), pan: random(-.6, .6) });
  }
};

/**
 * Cue id → { len, loud, takes, wet?, style? }. `len` is the longest a take may run (silence at its end is cut), `loud`
 * its loudest 100 ms in dB as a tablet speaker plays it. A take gets the track, L (a clip) and S (weight under it).
 */
export const recipes = {
  // Weapons
  'swing-blade': { len: .32, loud: -29, takes: ['swosh-17', 'swosh-16', 'swosh-12'].map((s, i) => (o, L) => {
    L(o, s, { gain: 1 }); L(o, 'sfx100v2_air_03', { gain: .16, lp: 5200, rate: 1 + i * .06 });
  }) },
  'swing-hammer': { len: .42, loud: -28, takes: ['swosh-03', 'swosh-05', 'swosh-13'].map(s => (o, L) => {
    L(o, s, { gain: 1, rate: .88 }); L(o, 'swosh-15', { at: .03, gain: .45, rate: .8 });
  }) },
  'swing-spear': { len: .32, loud: -29, takes: ['swosh-20', 'swosh-22', 'swosh-11'].map(s => (o, L) => {
    L(o, s, { gain: 1, rate: 1.12 }); L(o, 'cloth2', { gain: .2, lp: 3500 });
  }) },
  'swing-sling': { len: .3, loud: -28, takes: ['swosh-16', 'swosh-20', 'swosh-11'].map((s, i) => (o, L) => {
    L(o, ['handleSmallLeather', 'handleSmallLeather2', 'handleSmallLeather'][i], { gain: .5, lp: 4500, rate: 1.2 }); L(o, s, { at: .03, gain: 1, rate: 1.35 });
  }) },
  'hit-blade': { len: .38, loud: -19, takes: [['hit10', 'slime_04'], ['hit12', 'slime_07'], ['hit14', 'slime_02']].map(([body, wet]) => (o, L, S) => {
    L(o, body, { at: .012, hit: true, gain: .9, len: .3 }); L(o, wet, { at: .012, gain: .28, lp: 5200, len: .2 });
    L(o, 'chop', { at: .008, gain: .34, lp: 4200 }); S(o, .012, 120, 58, .16, .5);
  }) },
  'hit-hammer': { len: .5, loud: -17, takes: ['hit35', 'hit33', 'hit21'].map(body => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: 1, len: .4 }); L(o, 'qubodupImpactStone', { at: .012, gain: .5, rate: .8 });
    L(o, 'bfh1_hit_07', { at: .012, gain: .4, rate: .8 }); S(o, .012, 95, 42, .3, .8);
  }) },
  'hit-spear': { len: .36, loud: -19, takes: [['hit11', 'slime_05'], ['hit16', 'slime_08'], ['hit13', 'slime_11']].map(([body, wet]) => (o, L, S) => {
    L(o, 'knifeSlice', { at: .012, hit: true, lead: .03, gain: .22, lp: 5000, len: .12 }); L(o, body, { at: .014, hit: true, gain: .85, len: .26 });
    L(o, wet, { at: .016, gain: .36, lp: 4800, len: .2 }); L(o, 'wood_hit_01', { at: .012, gain: .16, lp: 3500 }); S(o, .012, 125, 64, .12, .4);
  }) },
  'hit-sling': { len: .32, loud: -20, takes: [['hit09', 'wood_hit_04'], ['hit25', 'wood_hit_01'], ['hit32', 'wood_hit_06']].map(([body, tick]) => (o, L, S) => {
    L(o, body, { at: .012, hit: true, gain: .9, len: .22 }); L(o, tick, { at: .008, gain: .3, lp: 4500, len: .1 }); S(o, .012, 130, 70, .1, .3);
  }) },
  crit: { len: .6, loud: -16, takes: ['hit34', 'hit07'].map(body => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: 1, len: .45 }); L(o, 'chop', { at: .01, gain: .6, lp: 5000, rate: .85 });
    L(o, 'sword_clash.8', { at: .012, hit: true, gain: .13, lp: 5000, rate: .7, len: .22 });
    L(o, 'slime_10', { at: .03, gain: .45 }); S(o, .012, 105, 38, .38, 1);
  }) },
  kill: { len: .6, loud: -21, takes: [['hit29', 'wood_cracking_02'], ['hit28', 'wood_cracking_04'], ['hit24', 'wood_cracking_03']].map(([body, bone]) => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: .9, len: .35 }); L(o, bone, { at: .02, gain: .3, lp: 4200, rate: .8 });
    L(o, 'slime_10', { at: .05, gain: .5 }); L(o, 'dropLeather', { at: .16, gain: .4, rate: .8 }); S(o, .012, 90, 40, .25, .5);
  }) },
  hurt: { len: .5, loud: -17, takes: [['hit30', 'hurt_01'], ['hit36', 'cough_01']].map(([body, voice]) => (o, L, S) => {
    L(o, body, { at: .014, hit: true, gain: 1, len: .35 }); L(o, 'armor-light', { at: .02, gain: .2, lp: 4000 });
    L(o, voice, { at: .05, gain: .3, rate: 1.05, lp: 3400 }); S(o, .012, 110, 50, .22, .6);
  }) },
  dash: { len: .45, loud: -26, takes: ['swosh-05', 'swosh-14'].map((s, i) => (o, L) => {
    L(o, s, { gain: 1 }); L(o, i ? 'cloth3' : 'cloth1', { at: .02, gain: .3, lp: 4500 });
  }) },

  // Elements and blasts
  fire: { len: 1, loud: -24, takes: ['spell_fire_02', 'spell_fire_06'].map(s => (o, L, S) => {
    L(o, 'spell_fire_07', { gain: .9 }); L(o, s, { gain: .5, lp: 3600, len: .9, fade: .4 }); S(o, .05, 80, 45, .4, .35);
  }) },
  acid: { len: .75, loud: -24, takes: [['splash_12', 'mud_16'], ['splash_02', 'mud_09']].map(([splash, mud]) => (o, L) => {
    L(o, splash === 'splash_02' ? 'water-splash-slime-sfx/splash_02' : splash, { gain: .8, lp: 5000, rate: .9 }); L(o, mud, { gain: .5, lp: 4000 });
    L(o, 'spell_fire_03', { at: .08, gain: .3, hp: 2200, lp: 6500, len: .6, fade: .4 }); L(o, 'bubble_01', { at: .1, gain: .4 });
  }) },
  electric: { len: .55, loud: -23, takes: ['sfx_13a', 'sfx_13b', 'sfx_13c'].map((s, i) => (o, L, S) => {
    L(o, s, { gain: .7, lp: 6500, rate: .8 }); L(o, 'bfh1_breaking_02', { gain: .5, lp: 5200, rate: 1.1 });
    crumbs(o, L, ['wood_cracking_01', 'wood_cracking_03'], { at: .02, length: .28, count: 8, gain: .45, len: .05, lp: 7000 });
    L(o, 'bang_08', { gain: .45, len: .25, rate: 1.1 + i * .05 }); S(o, .004, 110, 60, .14, .3);
  }) },
  earth: { len: .95, loud: -20, takes: ['bfh1_rock_falling_01', 'bfh1_rock_falling_03'].map(s => (o, L, S) => {
    L(o, 'qubodupImpactStone', { gain: .9, rate: .8 }); L(o, 'hit22', { at: .012, hit: true, gain: .7, len: .4 });
    L(o, s, { at: .07, gain: .35, lp: 4200 }); S(o, .008, 85, 36, .5, .8);
  }) },
  shatter: { len: .85, loud: -23, takes: ['bfh1_glass_breaking_01', 'bfh1_glass_breaking_03'].map(s => (o, L) => {
    L(o, s, { gain: 1, lp: 7000, rate: .85 }); L(o, 'qubodupImpactWood', { gain: .35 }); L(o, 'bfh1_glass_falling_03', { at: .16, gain: .3, lp: 6500, rate: .9 });
  }) },
  glassLow: { len: 1.1, loud: -21, takes: ['bfh1_glass_breaking_01', 'bfh1_glass_breaking_03'].map(s => (o, L, S) => {
    L(o, s, { gain: 1, lp: 5200, rate: .62 }); L(o, 'slam_02', { gain: .6 }); L(o, 'bfh1_glass_falling_02', { at: .25, gain: .3, lp: 5500, rate: .75 }); S(o, .008, 90, 45, .3, .5);
  }) },
  roots: { len: .8, loud: -23, takes: ['bfh1_wood_breaking_01', 'bfh1_wood_breaking_03'].map(s => (o, L, S) => {
    L(o, 'wood_squeak_01', { gain: .4, rate: .6, lp: 3500 }); L(o, s, { at: .04, gain: .7, lp: 4500, rate: .75 });
    L(o, 'stones_02', { at: .06, gain: .5, lp: 3600, rate: .85 }); L(o, 'wood_hit_05', { at: .05, gain: .4 }); S(o, .04, 90, 50, .25, .4);
  }) },
  explosion: { len: 1.5, loud: -16, takes: ['cannon_01', 'cannon_04'].map(boom => (o, L, S) => {
    L(o, boom, { gain: 1, rate: .85 }); L(o, 'explosion', { gain: .5, rate: .7 });
    L(o, 'bfh1_rock_falling_01', { at: .22, gain: .24, lp: 3800 }); S(o, .01, 85, 30, .8, 1);
  }) },
  'fire-pot': { len: 1.2, loud: -19, takes: ['bfh1_glass_breaking_01', 'bfh1_glass_breaking_03'].map(s => (o, L, S) => {
    L(o, s, { gain: .55, lp: 6000, rate: .9, len: .5 }); L(o, 'spell_fire_07', { at: .03, gain: .9 });
    L(o, 'spell_fire_01', { at: .05, gain: .6, lp: 4200, fade: .4 }); L(o, 'explosion', { at: .02, gain: .5, rate: .85 }); S(o, .03, 90, 40, .5, .6);
  }) },
  pop: { len: .4, loud: -25, takes: ['hit26', 'hit37'].map(s => (o, L, S) => {
    L(o, s, { at: .01, hit: true, gain: .9, len: .28 }); L(o, 'plop_01', { gain: .3 }); S(o, .008, 110, 55, .16, .4);
  }) },
  fuse: { len: .9, loud: -24, takes: [(o, L) => {
    L(o, 'spell_fire_04', { gain: .8, hp: 900, lp: 6500, len: .85, fade: .1, attack: .05 }); crumbs(o, L, ['wood_cracking_01', 'wood_cracking_04'], { length: .8, count: 14, gain: .35, len: .05, even: true });
  }] },

  // Feet and things
  'foot-pavement': { len: .24, loud: -30, wet: 0, takes: ['footstep05', 'footstep00', 'footstep02', 'footstep07'].map(s => (o, L) => {
    L(o, s, { gain: 1, lp: 3800 }); L(o, 'gravel', { gain: .12, lp: 3500, len: .12 });
  }) },
  'foot-earth': { len: .3, loud: -30, wet: 0, takes: [['footstep01', 'leaves01'], ['footstep03', 'leaves02'], ['footstep08', 'leaves01'], ['footstep06', 'leaves02']].map(([s, leaf], i) => (o, L) => {
    L(o, s, { gain: 1, lp: 2600, rate: .9 }); L(o, leaf, { gain: .22, lp: 4500, len: .2, rate: 1 + i * .07 });
  }) },
  'foot-wet': { len: .32, loud: -30, wet: 0, takes: ['sfx100v2_footstep_wet_01', 'sfx100v2_footstep_wet_02', 'sfx100v2_footstep_wet_03', 'sfx100v2_footstep_wet_01'].map((s, i) => (o, L) => {
    L(o, s, { gain: .7, lp: 4800, rate: i === 3 ? 1.1 : .95 }); L(o, ['footstep05', 'footstep00', 'footstep02', 'footstep07'][i], { gain: .7, lp: 2500 });
  }) },
  'foot-metal': { len: .32, loud: -30, wet: 0, takes: ['metal_08', 'metal_09', 'metal_10', 'metal_08'].map((s, i) => (o, L) => {
    L(o, ['footstep05', 'footstep00', 'footstep02', 'footstep07'][i], { gain: .8, lp: 3000 }); L(o, s, { gain: .4, lp: 2600, len: .22, rate: i === 3 ? 1.12 : 1 });
  }) },
  'step-wood': { len: .32, loud: -24, takes: ['wood_hit_08', 'wood_hit_03', 'wood_slam_01'].map(s => (o, L) => {
    L(o, s, { gain: 1, lp: 4500 }); L(o, 'wood_cracking_02', { at: .01, gain: .2, lp: 4500 });
  }) },
  'step-metal': { len: .45, loud: -24, takes: ['bfh1_metal_hit_05', 'metal_hit_03', 'bfh1_metal_hit_04'].map(s => (o, L) => {
    L(o, s, { gain: 1, lp: 3800, rate: .9 }); L(o, 'slam_06', { gain: .5 });
  }) },
  'break-wood': { len: .9, loud: -20, takes: ['wood_breaking_01', 'wood_falling_01'].map(s => (o, L, S) => {
    L(o, 'wood_slam_04', { gain: .9, rate: .85 }); L(o, 'bfh1_wood_breaking_03', { gain: .5, lp: 5000, rate: .8 });
    L(o, '100-CC0-wood-metal-SFX/' + s, { at: .08, gain: .4, lp: 4500 }); S(o, .008, 110, 60, .2, .4);
  }) },
  'break-metal': { len: 1.1, loud: -20, takes: ['bfh1_metal_falling_01', 'bfh1_metal_falling_02'].map(s => (o, L, S) => {
    L(o, 'metal_slam_01', { gain: .9, rate: .95, lp: 4500 }); L(o, 'metal_sheet_06', { gain: .5, lp: 4200, rate: .85 });
    L(o, s, { at: .1, gain: .4, lp: 4500, rate: .9 }); S(o, .008, 110, 60, .2, .4);
  }) },
  gate: { len: 1.7, loud: -19, takes: [(o, L, S) => {
    L(o, 'metal_open_01', { gain: .5, lp: 4200, rate: .75 }); L(o, 'metal_04', { at: .1, gain: .4, lp: 3000, rate: .8 });
    L(o, 'metal_slam_01', { at: .52, gain: 1, rate: .75, lp: 4000 }); L(o, 'slam_02', { at: .52, gain: .8, rate: .8 }); L(o, 'bfh1_metal_falling_01', { at: .66, gain: .22, lp: 3800 }); S(o, .52, 85, 40, .4, .7);
  }] },
  wood: { len: .4, loud: -24, takes: ['wood_hit_05', 'wood_hit_08'].map(s => (o, L) => {
    L(o, s, { gain: 1, lp: 4000 }); L(o, 'wood_cracking_04', { gain: .25, lp: 4500 });
  }) },
  crash: { len: 1, loud: -19, takes: [(o, L, S) => {
    L(o, 'bfh1_breaking_01', { gain: .7, lp: 5000, rate: .85 }); L(o, 'slam_02', { gain: .9 }); L(o, 'bfh1_metal_falling_02', { at: .12, gain: .35, lp: 4200 }); S(o, .008, 95, 45, .3, .6);
  }] },

  // Powers: what the hero does, heard
  // Kreissäge: 1.2 s of spinning, the blade comes round five times.
  'ability-saege': { len: 1.3, loud: -20, takes: [(o, L) => {
    for (let i = 0; i < 5; i++) L(o, ['swosh-17', 'swosh-22', 'swosh-15'][i % 3], { at: i * .21, gain: 1 - i * .08, rate: 1 + i * .05, pan: i % 2 ? .5 : -.5 });
    L(o, 'saw', { gain: .22, lp: 4000, len: 1.2, attack: .1, fade: .3, rate: 1.3 }); L(o, 'sfx100v2_air_01', { gain: .2, lp: 3000, len: 1.2, attack: .15, fade: .4 });
  }] },
  // Fechtsprung: a leap through the enemy, blade first.
  'ability-fecht': { len: .55, loud: -21, takes: [(o, L, S) => {
    L(o, 'swosh-14', { gain: 1, rate: 1.1 }); L(o, 'drawKnife2', { at: .01, gain: .2, lp: 5000 }); L(o, 'cloth2', { gain: .3, lp: 4000 });
    L(o, 'knifeSlice', { at: .15, hit: true, lead: .06, gain: .3, lp: 5000, len: .2 }); S(o, .14, 120, 70, .12, .3);
  }] },
  'ability-saebel': { len: .85, loud: -20, takes: [(o, L) => {
    for (const [i, s] of ['swosh-17', 'swosh-22', 'swosh-15'].entries()) {
      L(o, s, { at: i * .12, gain: 1, pan: (i - 1) * .5, rate: 1 + i * .06 });
      L(o, 'knifeSlice', { at: i * .12 + .02, hit: true, lead: .05, gain: .14, lp: 5000, len: .16, pan: (i - 1) * .5 });
    }
  }] },
  'ability-fall': { len: 1.6, loud: -14, takes: [(o, L, S) => {
    L(o, 'cannon_01', { gain: .9, rate: .75 }); L(o, 'metal_slam_01', { at: .004, gain: .6, rate: .72, lp: 3500 });
    L(o, 'hit35', { at: .012, hit: true, gain: .8 }); L(o, 'bfh1_rock_breaking_01', { at: .04, gain: .4, lp: 4200, rate: .85 });
    L(o, 'bfh1_rock_falling_02', { at: .3, gain: .22, lp: 4000 }); S(o, .008, 80, 27, 1.1, 1.2);
  }] },
  'ability-gully': { len: 1.1, loud: -18, takes: [(o, L, S) => {
    L(o, 'metal_07', { gain: 1, rate: .85, lp: 4000 }); L(o, 'metal_slam_01', { gain: .7, rate: .9, lp: 4200 });
    L(o, 'metal_04', { at: .19, gain: .5, lp: 3500, rate: .9 }); L(o, 'metal_10', { at: .36, gain: .25, lp: 3500 }); S(o, .01, 95, 48, .3, .4);
  }] },
  'ability-abriss': { len: 1.5, loud: -14, takes: [(o, L, S) => {
    L(o, 'bfh1_rock_breaking_01', { gain: .8, lp: 5000, rate: .8 }); L(o, 'slam_02', { gain: .9, rate: .8 });
    L(o, 'stones_01', { at: .12, gain: .35, lp: 4500, rate: .85 }); L(o, 'bfh1_rock_falling_03', { at: .25, gain: .3, lp: 4200 });
    S(o, .01, 75, 32, .7, .9);
  }] },
  // Nagelsturm: nine nails leave the hand as a fan.
  'ability-nagel': { len: .6, loud: -21, takes: [(o, L) => {
    L(o, 'swosh-16', { gain: .9, rate: 1.1 }); crumbs(o, L, ['tools_05', 'tools_09'].map(s => '100-CC0-wood-metal-SFX/' + s), { length: .16, count: 9, gain: .28, len: .08, lp: 5500, even: true });
    for (let i = 0; i < 5; i++) L(o, ['swosh-20', 'swosh-11'][i % 2], { at: .02 + i * .03, gain: .5, rate: 1.5 + i * .08, pan: (i - 2) * .3 });
  }] },
  // Brandsatz: the bottle is lit and thrown; it breaks as `fire-pot`.
  'ability-brand': { len: .7, loud: -23, takes: [(o, L) => {
    L(o, 'spell_fire_07', { gain: .6, rate: 1.2, len: .45 }); L(o, 'swosh-15', { at: .04, gain: 1 }); L(o, 'bottle', { gain: .25, lp: 3500 });
  }] },
  // Sperrfeuer: the volley goes up; the impacts sound on their own.
  'ability-sperr': { len: .95, loud: -18, takes: [(o, L, S) => {
    for (let i = 0; i < 6; i++) {
      L(o, ['hit36', 'hit26', 'hit31'][i % 3], { at: .012 + i * .085, hit: true, gain: .8, len: .16, pan: (i - 2.5) * .2 });
      L(o, ['swosh-16', 'swosh-20'][i % 2], { at: .02 + i * .085, gain: .6, rate: 1.2 + i * .05, pan: (i - 2.5) * .2 });
    }
    S(o, .01, 100, 55, .5, .5);
  }] },
  // Spießrute: a heavy throw, wood through the air.
  'ability-spiess': { len: .7, loud: -20, takes: [(o, L, S) => {
    L(o, 'swosh-03', { gain: 1, rate: 1.05 }); L(o, 'swosh-20', { at: .05, gain: .8, rate: 1.2 }); L(o, 'wood_hit_03', { gain: .3, lp: 3500 });
    L(o, 'swosh-29', { at: .1, gain: .4, rate: 1.2 }); S(o, .01, 110, 60, .15, .3);
  }] },
  // Stabhochsprung: the landing.
  'ability-stab': { len: 1, loud: -16, takes: [(o, L, S) => {
    L(o, 'hit33', { at: .014, hit: true, gain: 1, len: .4 }); L(o, 'wood_slam_04', { gain: .7, rate: .85 }); L(o, 'qubodupImpactStone', { gain: .5 });
    L(o, 'stones_02', { at: .1, gain: .3, lp: 4200 }); S(o, .01, 90, 40, .45, .8);
  }] },
  // Standarte: the pole is rammed into the ground, the cloth unfolds, a short call.
  'ability-stand': { len: 1.5, loud: -19, takes: [(o, L, S) => {
    L(o, 'wood_slam_04', { gain: 1, rate: .8 }); L(o, 'qubodupImpactStone', { gain: .5 }); L(o, 'cloth1', { at: .12, gain: .7, rate: .8 }); L(o, 'cloth-heavy', { at: .3, gain: .5 });
    S(o, .01, 90, 45, .35, .6); tune(o, [50, 57], { at: .1, step: .16, gain: .3, by: 'brass', length: 1 });
  }] },
  // Drawing the heavy powers back.
  'ability-wind': { len: .55, loud: -28, takes: [(o, L) => {
    L(o, 'swosh-29', { gain: 1, rate: 1.15 }); L(o, 'cloth1', { gain: .4, rate: .9 });
  }] },
  spin: { len: .5, loud: -25, takes: [(o, L) => { L(o, 'swosh-17', { gain: 1 }); L(o, 'swosh-22', { at: .13, gain: .8, rate: 1.1 }); }] },

  // Menu, loot, run: real objects, and the score's soft instruments for the melody
  ui: { len: .12, loud: -37, wet: 0, takes: [(o, L) => L(o, 'sfx100v2_switch_02', { gain: 1, lp: 3500, len: .1 })] },
  coin: { len: .5, loud: -28, wet: .5, takes: ['item_coins_01', 'item_coins_02', 'handleCoins2'].map(s => (o, L) => L(o, s, { gain: 1, lp: 6000, rate: .9 })) },
  'loot-common': { len: .4, loud: -28, wet: .5, takes: ['handleSmallLeather', 'dropLeather'].map(s => (o, L) => { L(o, s, { gain: 1, lp: 4500 }); L(o, 'clothBelt2', { gain: .25, lp: 4500, len: .25 }); }) },
  'loot-magic': { len: 1, loud: -26, takes: [(o, L) => { L(o, 'handleSmallLeather2', { gain: .6, lp: 4500 }); tune(o, [62, 69], { at: .05, step: .09, gain: .45 }); }] },
  'loot-rare': { len: 1.2, loud: -25, takes: [(o, L) => { L(o, 'item_coins_02', { gain: .35, lp: 5000, rate: .85 }); tune(o, [62, 69, 74], { at: .04, step: .09, gain: .45 }); }] },
  'loot-set': { len: 1.5, loud: -24, takes: [(o, L) => {
    L(o, 'chainmail2', { gain: .3, lp: 4500 }); tune(o, [57, 64, 69, 74], { at: .04, step: .1, gain: .42 }); bowed(o, .1, 57, 1.3, .25, 0, .3);
  }] },
  legend: { len: 2.8, loud: -20, takes: [(o, L, S) => {
    L(o, 'gong_02', { gain: .5, rate: .8, lp: 3000 }); S(o, .01, 80, 45, .6, .5);
    tune(o, [50, 57, 62, 66, 69, 74], { at: .06, step: .12, gain: .42, length: 1.6 }); bowed(o, .2, 50, 2.4, .3, -.2, .3); bowed(o, .35, 57, 2.3, .22, .2, .8); bowed(o, .7, 66, 1.9, .14, .1, .5);
  }] },
  heal: { len: 1.1, loud: -26, takes: [(o, L) => {
    L(o, 'cloth2', { gain: .5 }); L(o, 'bubble3', { at: .05, gain: .25 }); tune(o, [57, 62, 66], { at: .06, step: .11, gain: .4 });
  }] },
  reward: { len: 1.5, loud: -23, takes: [(o) => { tune(o, [50, 57, 62, 69], { step: .11, gain: .45 }); bowed(o, .15, 50, 1.3, .25, 0, .3); }] },
  bell: { len: 1.4, loud: -24, takes: [(o, L) => { L(o, 'gong_02', { gain: .35, rate: 1.1, lp: 2500 }); tune(o, [57, 64], { step: .14, gain: .45 }); }] },
  alert: { len: 1.5, loud: -21, takes: [(o, L, S) => {
    L(o, 'bfh1_hit_02', { gain: .7 }); S(o, .01, 75, 45, .4, .6); note(o, .01, 45, 1.2, .55, -.2, 'brass'); note(o, .06, 52, 1.1, .4, .25, 'brass'); note(o, .01, 57, 1.1, .16, 0, 'brass');
  }] },
  win: { len: 2.6, loud: -20, takes: [(o, L, S) => {
    L(o, 'bfh1_hit_02', { gain: .4 }); S(o, .01, 75, 45, .4, .4); tune(o, [50, 57, 62, 66, 69], { step: .14, gain: .45, length: 1.6 });
    bowed(o, .2, 50, 2.2, .4, -.25); bowed(o, .3, 57, 2.1, .28, .24); note(o, .56, 62, 1.6, .2, 0, 'brass');
  }] },
  death: { len: 2.4, loud: -20, takes: [(o, L, S) => {
    L(o, 'hit20', { at: .014, hit: true, gain: .9, len: .6, rate: .8 }); L(o, 'dropLeather', { at: .32, gain: .5, rate: .7 }); S(o, .01, 70, 32, .9, .9);
    bowed(o, .2, 45, 2.1, .45, -.3); bowed(o, .3, 48, 2, .28, .3); bowed(o, .7, 41, 1.6, .3, 0);
  }] },
  beat: { len: .5, loud: -27, wet: 0, takes: [(o, L, S) => {
    for (const [t, g] of [[0, 1], [.17, .7]]) { L(o, 'hit22', { at: t + .012, hit: true, gain: g, len: .14, lp: 900, rate: .8 }); S(o, t + .008, 75, 48, .14, g); }
  }] },
  register: { len: .9, loud: -23, takes: [(o, L) => {
    L(o, 'metalLatch', { gain: .5, lp: 5000 }); L(o, 'doorClose_4', { at: .06, gain: .6 }); L(o, 'bell_01', { at: .1, gain: .4, rate: .55, lp: 5000 }); L(o, 'handleCoins', { at: .2, gain: .35, lp: 5000 });
  }] },

  // Voices of the enemies at their wind-up
  growlWalker: { len: 1, loud: -24, takes: [['mnstr1', .72], ['mnstr7', .66], ['ogre2', .74]].map(([s, rate]) => (o, L) => {
    L(o, s, { gain: 1, rate, lp: 3200 }); L(o, 'grunt_01', { gain: .45, rate: .85, lp: 3000 });
  }) },
  growlRunner: { len: .7, loud: -24, takes: [['mnstr10', 1.05], ['mnstr12', 1], ['mnstr2', 1.05]].map(([s, rate]) => (o, L) => {
    L(o, s, { gain: 1, rate, lp: 4000 }); L(o, 'creature_monster_01', { gain: .25, lp: 4000 });
  }) },
  growlBrute: { style: 'wucht', len: 1.3, loud: -21, takes: [['ogre3', .62], ['giant5', .7]].map(([s, rate]) => (o, L) => {
    L(o, s, { gain: 1, rate, lp: 3000 }); L(o, 'monster_07', { gain: .45, rate: .9, lp: 3000 });
  }) },
  growlCrow: { len: .5, loud: -26, takes: [['alien_02', 1.3], ['alien_03', 1.4]].map(([s, rate]) => (o, L) => { L(o, s, { gain: 1, rate, lp: 4500 }); L(o, 'cloth2', { gain: .4, rate: 1.2 }); }) },
  growlRaptor: { len: .9, loud: -23, takes: [['mnstr13', 1.05], ['shade14', 1.1], ['mnstr8', 1.15]].map(([s, rate]) => (o, L) => {
    L(o, s, { gain: 1, rate, lp: 4500 }); L(o, 'scream_02', { at: .02, gain: .3, rate: 1.1, lp: 4500, len: .5, fade: .2 });
  }) },
  growlSpitter: { len: .8, loud: -24, takes: ['mud_19', 'burble_01'].map((s, i) => (o, L) => { L(o, 'mnstr14', { gain: .8, rate: .9, lp: 3200, len: .6, fade: .2 }); L(o, s, { gain: .6, rate: 1 + i * .1 }); }) },
  growlRat: { len: .35, loud: -29, takes: [['hurt_02', 1.35], ['creature_misc_02', 1]].map(([s, rate]) => (o, L) => L(o, s, { gain: 1, rate, lp: 5500 })) },
  growlBoss: { len: 1, loud: -20, takes: [['giant1', .82], ['giant3', .8], ['giant4', .85]].map(([s, rate]) => (o, L) => { L(o, s, { gain: 1, rate, lp: 3400 }); L(o, 'monster_07', { gain: .35, lp: 2800, len: .8, fade: .3 }); }) },
  growlGrenzer: { len: .8, loud: -21, takes: [['giant3', .95], ['ogre1', .9]].map(([s, rate]) => (o, L) => { L(o, s, { gain: 1, rate, lp: 3400 }); L(o, 'chainmail1', { gain: .2, lp: 4000 }); }) },
  growlBrand: { len: 1, loud: -20, takes: [(o, L) => { L(o, 'giant1', { gain: 1, rate: .75, lp: 3200 }); L(o, 'spell_fire_07', { at: .05, gain: .6 }); L(o, 'spell_fire_06', { at: .1, gain: .25, lp: 3500, fade: .4 }); }] },
  growlMutter: { len: 1.1, loud: -20, takes: [(o, L) => {
    L(o, 'mnstr5', { gain: 1, rate: .75, lp: 3400 }); for (const [t, r] of [[.15, 1.3], [.3, 1.5], [.42, 1.35]]) L(o, 'hurt_02', { at: t, gain: .25, rate: r, lp: 5000, pan: r - 1.4 });
  }] },
  growlHexe: { len: 1.3, loud: -21, takes: [(o, L) => { L(o, 'shade10', { gain: 1, rate: .95, lp: 3600 }); L(o, 'burble_02', { at: .1, gain: .4, rate: .8 }); L(o, 'breath', { gain: .4 }); }] },
  growlBass: { len: 1.2, loud: -21, takes: [(o, L, S) => {
    for (const t of [0, .28, .56]) { L(o, 'bfh1_hit_02', { at: t, gain: .7, rate: 1.1, len: .3, lp: 2500 }); S(o, t + .006, 80, 52, .22, .8); }
    L(o, 'mnstr4', { gain: .6, rate: .62, lp: 2600 });
  }] },
  growlTuer: { len: .8, loud: -20, takes: [['giant4', .92], ['ogre4', .85]].map(([s, rate]) => (o, L) => { L(o, s, { gain: 1, rate, lp: 3400 }); L(o, 'cloth-heavy', { gain: .3 }); }) },
  growlUhr: { len: .95, loud: -23, takes: [(o, L) => {
    for (const [i, t] of [0, .14, .28].entries()) L(o, i % 2 ? 'metalClick' : 'metal_close_01', { at: t, gain: .8, len: .13, lp: 3800, rate: .75 });
    L(o, 'metal_spring_01', { at: .02, gain: .3, lp: 3500, rate: .7 }); L(o, 'spell_fire_03', { at: .36, gain: .35, hp: 1200, lp: 5000, len: .5, fade: .35 });
  }] },
  growlWurz: { len: 1.1, loud: -22, takes: [['creak1', .55], ['creak2', .6]].map(([s, rate]) => (o, L) => { L(o, s, { gain: .6, rate, lp: 2600 }); L(o, 'mnstr6', { gain: .8, rate: .62, lp: 2800 }); L(o, 'bfh1_wood_breaking_04', { at: .2, gain: .3, lp: 4000, rate: .8 }); }) },
  growlKern: { len: .5, loud: -25, takes: [['plop_02', 'cute_08'], ['plop_01', 'creature_misc_01']].map(([a, b]) => (o, L) => { L(o, b, { gain: .8, rate: .9, lp: 3500 }); L(o, a, { at: .06, gain: .8 }); }) },
  growlKoloss: { style: 'wucht', len: 1.6, loud: -19, takes: [(o, L, S) => {
    L(o, 'metal_open_01', { gain: .5, rate: .6, lp: 2800 }); L(o, 'giant2', { gain: .8, rate: .62, lp: 2800 }); L(o, 'stones_03', { at: .1, gain: .4, rate: .6, lp: 3000 }); S(o, .02, 70, 45, .6, .5);
  }] },
  growlHowl: { len: 1.3, loud: -22, takes: [(o, L) => { L(o, 'scream_02', { gain: .8, rate: .72, lp: 3200 }); L(o, 'shade11', { gain: .7, rate: 1.1, lp: 3000 }); }] },
  growlZeit: { len: 1.8, loud: -20, takes: [(o, L, S) => {
    L(o, 'gong_01', { gain: .9, rate: .6, lp: 3000 }); L(o, 'gong_02', { at: .02, gain: .6, rate: .7, lp: 2500 }); S(o, .01, 80, 52, .6, .5);
    for (const t of [.3, .6, .9]) L(o, 'metal_close_01', { at: t, gain: .3, len: .12, lp: 3500, rate: .7 });
  }] },
  roar: { len: 1.7, loud: -18, takes: [(o, L, S) => { L(o, 'giant2', { gain: 1, rate: .7, lp: 3400 }); L(o, 'mnstr9', { gain: .7, rate: .6, lp: 3200 }); L(o, 'creature_roar_03', { gain: .5, rate: .85, lp: 3400 }); S(o, .02, 75, 42, .7, .4); }] },
  'boss-rage': { len: 1.9, loud: -16, takes: [(o, L, S) => {
    L(o, 'giant2', { gain: 1, rate: .6, lp: 3400 }); L(o, 'creature_roar_03', { gain: .7, rate: .75, lp: 3600 });
    L(o, 'mnstr9', { gain: .5, rate: .55, lp: 3000 }); L(o, 'cannon_01', { gain: .4, rate: .75 }); S(o, .01, 70, 36, .8, .5);
  }] },

  // Their specials
  // A run-up: a foot scrapes back, a snort.
  charge: { len: 1, loud: -20, takes: [(o, L, S) => { L(o, 'gravel', { gain: .7, lp: 3500, rate: .7 }); L(o, 'ogre4', { at: .12, gain: 1, rate: .72, lp: 3200 }); L(o, 'hit22', { at: .02, hit: true, gain: .5, len: .3 }); S(o, .01, 80, 50, .3, .4); }] },
  crackle: { len: .7, loud: -24, takes: [(o, L) => {
    L(o, 'sfx_13b', { gain: .5, rate: .65, lp: 5000 }); crumbs(o, L, ['wood_cracking_01', 'wood_cracking_03', 'wood_cracking_04'], { length: .55, count: 16, gain: .5, len: .05, lp: 7000, even: true }); L(o, 'mnstr12', { gain: .4, rate: .9, lp: 3000 });
  }] },
  thump: { len: .9, loud: -17, takes: [(o, L, S) => { L(o, 'bfh1_hit_02', { gain: 1, rate: .85 }); L(o, 'bang_08', { gain: .7, rate: .75 }); S(o, .008, 85, 38, .5, 1.2); }] },
  spit: { len: .55, loud: -25, takes: ['spit_01', 'spit_02', 'spit_03'].map((s, i) => (o, L) => { L(o, s, { gain: 1, lp: 4500, rate: .85 }); L(o, ['slime_06', 'slime_04', 'slime_06'][i], { gain: .5 }); }) },
  lockBeep: { len: .5, loud: -25, takes: [(o, L) => { L(o, 'interface1', { gain: 1, rate: .9 }); L(o, 'interface1', { at: .14, gain: 1, rate: 1.2 }); L(o, 'switch_02', { gain: .4 }); }] },
  laser: { len: .6, loud: -22, takes: [(o, L, S) => { L(o, 'sfx_14b', { gain: 1, rate: .85, lp: 5000 }); L(o, 'sfx_15a', { gain: .6 }); S(o, .004, 130, 70, .12, .3); }] },
  tap: { len: .25, loud: -25, takes: ['wood_hit_07', 'wood_hammer_01'].map(s => (o, L) => { L(o, s, { gain: 1, lp: 4000, rate: 1.2 }); L(o, '80-CC0-RPG-SFX_0/wood_01', { gain: .3, lp: 5000 }); }) },
  whirr: { len: .85, loud: -24, takes: [(o, L) => {
    for (let i = 0; i < 4; i++) L(o, ['swosh-20', 'swosh-22'][i % 2], { at: i * .12, gain: .7 + i * .1, rate: 1.2 + i * .08, pan: i % 2 ? .4 : -.4 });
    L(o, 'bfh1_glass_falling_02', { gain: .15, lp: 6000, len: .6, fade: .3 });
  }] },
  creak: { len: 1.2, loud: -23, takes: [['creak1', .6], ['creak2', .65]].map(([s, rate]) => (o, L) => { L(o, s, { gain: .8, rate, lp: 3000 }); L(o, 'wood_squeak_01', { at: .05, gain: .5, rate: .6, lp: 3200 }); L(o, 'grunt_01', { gain: .5, rate: .7 }); }) },
  whisper: { len: 1.2, loud: -25, takes: [['shade8', 1.25], ['shade9', 1.25]].map(([s, rate]) => (o, L) => { L(o, 'breath', { gain: .8, hp: 700, lp: 5000 }); L(o, s, { gain: .6, rate, lp: 4000, hp: 500 }); }) },
  drumroll: { len: 1.2, loud: -21, takes: [(o, L, S) => {
    for (let i = 0; i < 24; i++) L(o, ['bfh1_hit_10', 'bfh1_hit_05'][i % 2], { at: i * .038, gain: .35 + .5 * i / 24 + random(-.06, .06), len: .09, rate: .7, lp: 4200 });
    L(o, 'hit36', { at: .95, hit: true, gain: 1, len: .25 }); S(o, .94, 110, 60, .2, .5);
  }] },
  applause: { len: 1.8, loud: -23, takes: [(o, L) => {
    for (const [n, g, lp] of [[70, .5, 5500], [60, .28, 3000]]) crumbs(o, L, ['100-CC0-SFX_0/hit_01', '100-CC0-SFX_0/hit_02', 'bfh1_hit_03'], { at: .02, length: 1.6, count: n, gain: g, len: .06, rate: 1.25, lp, even: true });
  }] },
  // A mirror trick: glass stirred, air drawn in.
  shimmer: { len: 1.1, loud: -26, takes: [(o, L) => {
    L(o, 'bfh1_glass_falling_03', { gain: .5, rate: .7, lp: 5500 }); L(o, 'bfh1_glass_falling_01', { at: .2, gain: .35, rate: .8, lp: 5500 }); L(o, 'sfx100v2_air_02', { gain: .5, lp: 3500, attack: .3, fade: .3, len: 1 });
  }] },
  prismRise: { len: 1.1, loud: -23, takes: [(o, L) => {
    L(o, 'sfx100v2_air_02', { gain: .5, lp: 4000, attack: .5, len: .9, fade: .15 }); for (let i = 0; i < 5; i++) L(o, 'sfx100v2_glass_02', { at: .1 + i * .13, gain: .2 + i * .08, rate: .6 + i * .1, lp: 5000, len: .35, fade: .2 });
  }] },
  curtain: { len: 1.2, loud: -20, takes: [(o, L, S) => { L(o, 'cloth1', { gain: 1, rate: .6 }); L(o, 'cloth-heavy', { at: .1, gain: .8, rate: .7 }); L(o, 'slam_02', { at: .35, gain: .9, rate: .8 }); S(o, .35, 75, 40, .5, .7); }] },
};

/** A boss entrance: what the boss is made of, over the low strings of the score and a short motif. */
const boss = (pitches, by, step, scene) => ({ len: 2.3, loud: -17, takes: [(o, L, S) => {
  scene(o, L, S);
  tune(o, pitches, { at: .12, step, gain: .34, by, length: 1 }); bowed(o, .1, pitches[0] - 12 < 36 ? pitches[0] : pitches[0] - 12, 2, .3, -.14);
}] });
const hitAt = (o, L, S, t, g = 1) => { L(o, 'hit35', { at: t + .012, hit: true, gain: g, len: .5 }); L(o, 'slam_02', { at: t, gain: g * .6, rate: .8 }); S(o, t + .01, 75, 36, .5, g * .8); };

export const bosses = {
  feldwebel: boss([50, 50, 45], 'brass', .16, (o, L, S) => { hitAt(o, L, S, 0); for (const t of [.25, .5, .75]) L(o, 'footstep04', { at: t, gain: .8, rate: .7 }); L(o, 'chainmail1', { at: .1, gain: .35, lp: 4000 }); L(o, 'giant3', { at: .5, gain: .6, rate: .8, lp: 3200 }); }),
  waechter: boss([40, 45, 46], 'brass', .22, (o, L, S) => { L(o, 'metal_slam_01', { gain: 1, rate: .65, lp: 3500 }); L(o, 'metal_open_01', { at: .3, gain: .5, rate: .7, lp: 3500 }); L(o, 'metal_slam_01', { at: .9, gain: .7, rate: .7, lp: 3200 }); S(o, .01, 75, 38, .6, .8); }),
  rex: boss([38, 39, 45], 'strings', .22, (o, L, S) => { hitAt(o, L, S, 0); L(o, 'giant2', { at: .12, gain: 1, rate: .55, lp: 3400 }); L(o, 'mnstr9', { at: .12, gain: .8, rate: .5, lp: 3200 }); L(o, 'scream_01', { at: .2, gain: .3, rate: .6, lp: 3400 }); }),
  hauptmann: boss([48, 55, 52, 43], 'brass', .17, (o, L, S) => { hitAt(o, L, S, 0, .8); L(o, 'sword-unsheathe', { at: .18, gain: .35, lp: 5000, rate: .85 }); L(o, 'giant1', { at: .55, gain: .6, rate: .85, lp: 3200 }); L(o, 'chainmail2', { at: .05, gain: .25, lp: 4000 }); }),
  schaffner: boss([57, 60, 54], 'pipe', .2, (o, L, S) => { L(o, 'rolling', { gain: .8, rate: .8 }); for (const t of [0, .16, .62, .78]) L(o, 'metal_hit_03', { at: t, gain: .5, lp: 3000, rate: .7 }); L(o, 'doorClose_1', { at: 1, gain: .7, rate: .8 }); S(o, .01, 75, 45, .6, .5); }),
  grenzer: boss([45, 46, 52], 'brass', .14, (o, L, S) => { hitAt(o, L, S, 0, .8); L(o, 'barking_02', { at: .25, gain: .7, rate: .85 }); L(o, 'barking_01', { at: .55, gain: .6, rate: .8 }); L(o, 'chain_03', { at: .1, gain: .25, lp: 4500 }); }),
  brandmeister: boss([40, 45, 43], 'brass', .24, (o, L, S) => { L(o, 'cannon_02', { gain: .8, rate: .85 }); L(o, 'spell_fire_07', { gain: .8, rate: .8 }); L(o, 'spell_fire_03', { at: .1, gain: .55, lp: 3800, len: 1.8, fade: .8 }); S(o, .02, 80, 38, .7, .8); }),
  rattenmutter: boss([57, 58, 50, 53], 'strings', .15, (o, L) => { L(o, 'mnstr5', { gain: 1, rate: .62, lp: 3200 }); crumbs(o, L, ['hurt_02', 'creature_misc_02'], { at: .1, length: 1.4, count: 12, gain: .3, len: .2, rate: 1.35, lp: 5000, even: true }); crumbs(o, L, ['leaves01', 'gravel'], { length: 1.5, count: 14, gain: .25, lp: 4000, even: true }); }),
  spreehexe: boss([59, 62, 58, 53], 'strings', .21, (o, L, S) => { L(o, 'splash_04', { gain: .9, rate: .8 }); L(o, 'loop_water_02', { gain: .5, len: 2, attack: .2, fade: .8 }); L(o, 'shade12', { at: .3, gain: .8, rate: .9, lp: 3400 }); S(o, .01, 85, 45, .5, .5); }),
  tuersteher: boss([45, 45, 47, 38], 'reel', .15, (o, L, S) => { L(o, 'metal_slam_01', { gain: .9, rate: .8, lp: 3800 }); for (const t of [0, .36, .72, 1.08]) { L(o, 'bfh1_hit_02', { at: t, gain: .7, lp: 1800, len: .3 }); S(o, t + .006, 85, 48, .22, .9); } L(o, 'giant4', { at: .5, gain: .6, rate: .8, lp: 3000 }); }),
  wachdrohne: boss([52, 58, 60, 49], 'reel', .12, (o, L) => { L(o, 'sfx_06b', { gain: .7, rate: 1.1, lp: 3800, fade: .5 }); L(o, 'machine_10', { gain: .5, lp: 3500, rate: .9, attack: .2, fade: .4 }); for (const t of [.7, .85]) L(o, 'interface1', { at: t, gain: .5 }); }),
  dirigent: boss([42, 49, 54, 55], 'strings', .18, (o, L, S) => { for (const t of [0, .16, .32]) L(o, 'wood_hammer_01', { at: t, gain: .6 }); hitAt(o, L, S, .55); note(o, .55, 42, 1.5, .4, -.2, 'brass'); note(o, .55, 54, 1.5, .25, .2, 'strings'); }),
  bassprediger: boss([34, 41, 46, 35], 'reel', .23, (o, L, S) => { for (const t of [0, .3, .6, .75, .9]) { L(o, 'bang_08', { at: t, gain: .8, rate: .8, len: .28 }); S(o, t + .006, 90, 44, .26, 1.1); } L(o, 'giant2', { at: .35, gain: .6, rate: .65, lp: 2800 }); }),
  wurzelmutter: boss([47, 46, 41, 45], 'strings', .22, (o, L, S) => { L(o, 'creak1', { gain: .6, rate: .45, lp: 2600 }); L(o, 'bfh1_wood_breaking_03', { at: .1, gain: .7, rate: .6, lp: 4000 }); L(o, 'stones_03', { at: .15, gain: .5, rate: .7, lp: 3400 }); L(o, 'mnstr9', { at: .4, gain: .7, rate: .5, lp: 2800 }); S(o, .1, 75, 40, .7, .6); }),
  uhrwerkgross: boss([45, 45, 51, 46], 'brass', .16, (o, L, S) => { hitAt(o, L, S, 0, .8); for (let i = 0; i < 8; i++) L(o, i % 2 ? 'metalClick' : 'metal_close_01', { at: .15 + i * .16, gain: .6, len: .14, lp: 3600, rate: .65 }); L(o, 'spell_fire_03', { at: 1.2, gain: .35, hp: 1000, lp: 4800, len: .9, fade: .5 }); }),
  volkskoloss: boss([36, 43, 38], 'brass', .26, (o, L, S) => { hitAt(o, L, S, 0); hitAt(o, L, S, .75, .9); L(o, 'bfh1_rock_falling_03', { at: .1, gain: .4, lp: 3600, rate: .7 }); L(o, 'metal_open_01', { at: .3, gain: .5, rate: .55, lp: 2800 }); }),
  weltzeituhr: boss([48, 55, 52, 48], 'felt', .22, (o, L, S) => { L(o, 'gong_01', { gain: 1, rate: .5, lp: 2800 }); L(o, 'gong_02', { gain: .7, rate: .6 }); for (let i = 0; i < 6; i++) L(o, 'metal_close_01', { at: .3 + i * .25, gain: .4, len: .14, lp: 3400, rate: .65 }); S(o, .01, 75, 45, .8, .6); }),
  conferencier: boss([53, 56, 60, 58], 'reed', .13, (o, L, S) => { for (let i = 0; i < 16; i++) L(o, ['bfh1_hit_10', 'bfh1_hit_05'][i % 2], { at: i * .04, gain: .25 + .4 * i / 16, len: .09, rate: .7, lp: 4000 }); hitAt(o, L, S, .68, .8); crumbs(o, L, ['100-CC0-SFX_0/hit_01', '100-CC0-SFX_0/hit_02'], { at: .8, length: 1.2, count: 50, gain: .3, len: .06, rate: 1.25, lp: 5000, even: true }); }),
  ringvater: boss([50, 53, 56, 59], 'felt', .16, (o, L, S) => { L(o, 'doorClose_4', { gain: .9, rate: .8 }); L(o, 'door', { gain: .4, rate: .8, lp: 3500 }); L(o, 'handleCoins', { at: .35, gain: .5, lp: 5000, rate: .85 }); L(o, 'giant1', { at: .7, gain: .6, rate: .8, lp: 3200 }); S(o, .01, 80, 45, .4, .7); }),
  spiegelpaar: boss([57, 56, 60, 56], 'strings', .18, (o, L) => { L(o, 'bfh1_glass_breaking_01', { gain: .8, rate: .7, lp: 5500, pan: -.5 }); L(o, 'bfh1_glass_breaking_03', { at: .28, gain: .8, rate: .7, lp: 5500, pan: .5 }); L(o, 'shade8', { at: .3, gain: .6, rate: 1.1, lp: 3500 }); L(o, 'slam_02', { gain: .6 }); }),
  diva: boss([51, 55, 59, 63], 'strings', .22, (o, L, S) => { L(o, 'cloth1', { gain: .7, rate: .6 }); L(o, 'bfh1_glass_breaking_01', { at: .2, gain: .7, rate: .6, lp: 5200 }); L(o, 'bfh1_glass_falling_02', { at: .5, gain: .35, rate: .75, lp: 5500 }); L(o, 'slam_02', { at: .2, gain: .7, rate: .8 }); S(o, .2, 80, 42, .6, .7); note(o, .25, 63, 1.6, .22, .2, 'strings'); }),
  zugezogene: boss([55, 56, 59, 60], 'nylon', .15, (o, L, S) => { L(o, 'doorClose_3', { gain: .8, rate: .85 }); L(o, 'keys_03', { at: .25, gain: .35, lp: 4500 }); L(o, 'giant3', { at: .5, gain: .6, rate: .9, lp: 3400 }); S(o, .01, 85, 50, .3, .6); }),
  hauptgericht: boss([43, 46, 43], 'reed', .21, (o, L, S) => { L(o, 'metalPot1', { gain: .7, rate: .7, lp: 4000 }); L(o, 'mud_19', { at: .1, gain: .6, rate: .7 }); L(o, 'burp', { at: .3, gain: .9, rate: .7, lp: 2800 }); L(o, 'water_boiling', { at: .1, gain: .5, len: 1.9, attack: .2, fade: .6 }); S(o, .01, 80, 42, .4, .7); }),
  bauherr: boss([50, 51, 54, 47], 'brass', .16, (o, L, S) => { hitAt(o, L, S, 0); L(o, 'bfh1_rock_breaking_01', { gain: .6, rate: .7, lp: 4000 }); for (const t of [.5, .7, .9]) L(o, 'hammer_04', { at: t, gain: .5, rate: .7, lp: 4000 }); L(o, 'bfh1_falling_04', { at: .9, gain: .35, rate: .8, lp: 3800 }); }),
  sultan: boss([50, 51, 54, 57, 58], 'nylon', .17, (o, L, S) => { for (const t of [0, .34, .51, .85]) { L(o, 'wooden_01', { at: t, gain: .7, rate: .8 }); S(o, t + .006, 100, 62, .18, .6); } L(o, 'metalPot3', { at: .1, gain: .3, lp: 4000 }); L(o, 'giant2', { at: .7, gain: .6, rate: .7, lp: 3000 }); }),
  zeitwart: boss([48, 55, 51, 50, 48], 'strings', .21, (o, L, S) => { L(o, 'gong_01', { gain: 1, rate: .45, lp: 2600 }); for (let i = 0; i < 9; i++) L(o, i % 2 ? 'metalClick' : 'metal_close_01', { at: .1 + i * .2 - i * i * .004, gain: .35 + i * .03, len: .12, lp: 3500, rate: .65 }); hitAt(o, L, S, 1.6, .8); }),
};

/** Renders one take of a cue. */
export function render({ len, takes, wet = 1, style = 'echt' }, take, room = .5) {
  const look = styles[style], output = track(len / look.deep);
  const L = (o, name, opts = {}) => play(o, name, { ...opts, rate: (opts.rate ?? 1) * look.deep });
  const S = (o, at, from, to, length, gain) => sub(o, at, from * (.5 + look.deep / 2), to * (.5 + look.deep / 2), length, gain * look.sub);
  takes[take](output, L, S);
  finish(output, look);
  if (wet) ambience(output, look.wet * wet, room);
  return output;
}
