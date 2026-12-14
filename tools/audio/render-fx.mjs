// Original game effects and boss motifs, generated without third-party samples.
import path from 'node:path';
import fs from 'node:fs';
import { add, ambience, bowed, frames, membrane, noise, note, scrape, smooth, struck, tau, texture, track } from './dsp.mjs';
import { encode, pcm } from './encode.mjs';

const effects = new Map(), bosses = new Map();

function sweep(output, start, length, from, to, gain, pan = 0, rasp = .1, attack = .018) {
  let phase = 0, wide = 0, low = 0;
  add(output, start, length, gain, pan, t => {
    const mix = t / length;
    const f = from * (to / from) ** mix;
    phase += tau * f / 48000;
    const white = noise();
    wide += Math.min(.72, f / 4100 + .07) * (white - wide);
    low += .027 * (white - low);
    const envelope = smooth(t / attack) * smooth((length - t) / (length * .55));
    const air = (wide - low) * (1.3 + .28 * Math.sin(tau * (37 * t + 23 * t * t)));
    return envelope * (air + rasp * (Math.sin(phase) + .28 * Math.sin(2.07 * phase)));
  });
}

function impact(output, t, size, material, gain, balance = 0) {
  const values = {
    skin: [[178,.28],[339,.16],[471,.08]],
    iron: [[304,.28],[497,.18],[894,.13],[1417,.10]],
    wood: [[185,.31],[451,.22],[704,.13],[1147,.08]],
    glass: [[916,.25],[1757,.18],[2690,.12],[4922,.10]],
    stone: [[122,.24],[204,.17],[487,.15],[692,.08]],
  }[material];
  const length = Math.min(.80, .17 + size * .29);
  let grit = 0, bottom = 0;
  add(output, t, length, gain, balance, time => {
    const raw = noise();
    grit += .60 * (raw - grit);
    bottom += .046 * (raw - bottom);
    const debris = (grit - bottom) * (.79 * Math.exp(-time / .016) + .17 * Math.exp(-time / (.051 + size * .037)));
    let body = 0;
    for (const [freq, power] of values) {
      body += power * Math.sin(tau * freq / (.73 + size * .34) * time) * Math.exp(-time * Math.sqrt(freq) / (1.32 + size));
    }
    return smooth(time / .0008) * (body + debris);
  });
  membrane(output, t, 82 / (.5 + size), gain * .62, balance, size > .62);
}

function cue(id, duration, level, render, wet = .18, bank = effects) {
  const output = track(duration);
  render(output);
  if (wet) ambience(output, wet, bank === bosses ? .9 : .63);
  bank.set(id, { output, level });
}

function figure(output, notes, start = 0, step = .105, gain = 1, instrument = 'glass') {
  notes.forEach((midi, i) => {
    const t = start + i * step;
    const pan = [.02,-.31,.24,-.17,.49][i % 5];
    note(output, t, midi, .70, gain * (.78 + .09 * (i % 3)), pan, instrument);
  });
}

for (const [weapon, air, low, material, weight] of [
  ['blade', [340,1900,.14], 225, 'iron', .38],
  ['hammer', [145,680,.23], 92, 'stone', .89],
  ['spear', [550,2280,.12], 176, 'wood', .51],
  ['sling', [1050,3150,.09], 246, 'skin', .31],
]) {
  cue('swing-' + weapon, .29, weapon === 'hammer' ? .26 : .20, o => {
    sweep(o, 0, air[2], air[0], air[1], .45, -.12, .10, air[2] * .38);
    if (weapon === 'hammer') membrane(o, .10, low, .17, .08);
    if (weapon === 'sling') impact(o, .035, .24, 'wood', .11);
  });
  cue('hit-' + weapon, .37, weapon === 'hammer' ? .48 : .39, o => {
    impact(o, .002, weight, material, .61);
    if (weapon === 'blade') sweep(o, .009, .094, 2200, 1300, .22, .17, .24, .006);
    if (weapon === 'spear') impact(o, .032, .21, 'skin', .18, -.12);
  });
}

cue('crit', .47, .55, o => {
  impact(o, 0, .78, 'iron', .78);
  struck(o, .012, 84, .32, .23, true);
  sweep(o, .015, .104, 1700, 5270, .20, -.23);
});
cue('kill', .46, .22, o => {
  impact(o, .018, .60, 'skin', .54);
  scrape(o, .071, .20, -.23, true);
});
cue('hurt', .43, .52, o => {
  impact(o, 0, .69, 'skin', .70);
  sweep(o, .018, .19, 650, 129, .35, .02, .38, .009);
});
cue('dash', .33, .29, o => {
  sweep(o, 0, .25, 560, 2070, .6, -.06, .04, .084);
  scrape(o, .09, .24, .35, false);
}, .08);
cue('fire', .69, .35, o => {
  sweep(o, 0, .45, 202, 1890, .53, 0, .08, .036);
  for (const [i, t] of [.045,.081,.14,.23,.33,.41].entries()) scrape(o, t, .19 - i * .018, i % 2 ? .4 : -.36, false);
});
cue('acid', .57, .33, o => {
  for (const [i, t] of [0,.037,.106,.153,.211,.299].entries()) {
    sweep(o, t, .13, 410 + 57 * i, 171 + i * 18, .35 / (1 + i * .21), i % 2 ? -.38 : .32, .73, .003);
  }
  sweep(o, .052, .38, 4100, 1600, .17, .03);
});
cue('electric', .37, .36, o => {
  for (const [i, t] of [0,.024,.079,.13].entries()) {
    sweep(o, t, .071, 8800 - 750 * i, 1100, .60 / (1 + i * .42), i % 2 ? -.29 : .34, .41, .002);
  }
  sweep(o, .034, .16, 178, 67, .35, 0, .71, .006);
});
cue('earth', .95, .53, o => {
  impact(o, 0, 1.14, 'stone', .74);
  impact(o, .068, .72, 'wood', .31, -.32);
  scrape(o, .124, .37, .27, true);
  sweep(o, .038, .56, 430, 135, .37, .02, .13);
}, .33);
cue('shatter', .68, .47, o => {
  impact(o, 0, .56, 'glass', .50);
  for (const [i, t] of [.008,.024,.059,.084,.144].entries()) struck(o, t, 95 - 4 * i, .16 / (1 + i * .4), i % 2 ? -.45 : .42, true);
});
cue('roots', .61, .35, o => {
  sweep(o, 0, .40, 260, 110, .40, 0, .62);
  for (const [i, t] of [.06,.112,.220].entries()) impact(o, t, .38 + .13 * i, 'wood', .35 - .07 * i, i % 2 ? .34 : -.26);
});
cue('explosion', .96, .55, o => {
  impact(o, 0, 1.15, 'stone', .86);
  sweep(o, .016, .60, 1700, 176, .58, .03, .15, .005);
  scrape(o, .112, .37, -.27, true);
}, .38);
for (const [surface, material, gain, grit] of [
  ['pavement', 'stone', .21, 2300], ['earth', 'wood', .21, 1400],
  ['wet', 'stone', .22, 3700], ['metal', 'iron', .20, 1900],
]) {
  cue('foot-' + surface, .26, gain, o => {
    impact(o, .001, .24, material, .45, -.07);
    impact(o, .047, .16, material, .24, .12);
    sweep(o, .027, .11, grit, grit * .47, surface === 'wet' ? .50 : .26, .07, .08, .004);
  }, .12);
}
cue('step-wood', .29, .23, o => impact(o, 0, .41, 'wood', .51));
cue('step-metal', .36, .27, o => impact(o, 0, .43, 'iron', .52));
cue('break-wood', .46, .46, o => {
  impact(o, .001, .65, 'wood', .58);
  impact(o, .043, .33, 'wood', .28, .38);
  impact(o, .107, .24, 'wood', .20, -.45);
});
cue('break-metal', .68, .47, o => {
  impact(o, .001, .63, 'iron', .58);
  impact(o, .062, .36, 'iron', .32, .38);
  scrape(o, .12, .34, -.33, true);
});
cue('gate', 1.02, .54, o => {
  sweep(o, .035, .54, 920, 164, .49, -.21, .53, .10);
  impact(o, .014, .94, 'iron', .69);
  impact(o, .49, .51, 'iron', .30, .34);
}, .44);
cue('fire-pot', .86, .51, o => {
  impact(o, 0, .52, 'glass', .53);
  sweep(o, .018, .61, 305, 2650, .69, .11, .13, .07);
  scrape(o, .129, .35, -.30, true);
});
cue('ability-fall', 1.20, .70, o => {
  // The preview's Fallhammer impact starts at the sim's release, after its separate wind-up.
  membrane(o, .006, 52, .68, 0, true);
  membrane(o, .022, 96, .29, -.17);
  impact(o, .006, 1.10, 'iron', .91, .08);
  for (const [delay, level, pan] of [[.045,.24,.40],[.091,.15,-.36],[.131,.12,.58],[.201,.087,-.49],[.278,.050,.33]]) {
    scrape(o, delay + .006, level, pan, false);
  }
}, .42);
cue('ability-abriss', 1.12, .65, o => {
  impact(o, 0, 1.27, 'stone', .84);
  for (const [i, t] of [.038,.081,.122,.179,.251].entries()) impact(o, t, .76 - .09 * i, 'stone', .42 - .05 * i, i % 2 ? .45 : -.39);
  sweep(o, .03, .61, 820, 158, .43, .18, .36);
}, .36);
cue('ability-stab', .74, .55, o => {
  impact(o, 0, .84, 'wood', .62);
  sweep(o, .011, .19, 1700, 364, .38, -.2, .26);
  membrane(o, .035, 66, .53, 0, true);
});
cue('ability-saege', .83, .48, o => {
  for (const [i, t] of [0,.16,.31,.47].entries()) sweep(o, t, .31, 390 + i * 90, 1600 + 100 * i, .44, i % 2 ? -.45 : .42, .62, .076);
});
cue('ability-fecht', .43, .43, o => {
  sweep(o, 0, .26, 550, 4180, .66, -.14, .20, .043);
  membrane(o, .06, 144, .27, .16);
});
cue('ability-saebel', .83, .56, o => {
  for (const [i, t] of [0,.10,.197].entries()) sweep(o, t, .27, 744, 3239 - 420 * i, .62 - .10 * i, (i - 1) * .49, .18, .046);
  struck(o, .28, 72, .24, -.1, true);
});
cue('ability-gully', .78, .51, o => {
  impact(o, 0, .93, 'iron', .71);
  for (const [i, t] of [.077,.146,.204,.259].entries()) membrane(o, t, 174 + i * 43, .33 - i * .062, i % 2 ? -.41 : .43);
});
cue('ability-nagel', .56, .48, o => {
  for (const [i, t] of [0,.021,.051,.080,.121].entries()) {
    sweep(o, t, .097, 850 + i * 175, 4500 - i * 220, .51 - i * .05, (i - 2) * .24, .16, .006);
    membrane(o, t + .005, 227 - 10 * i, .16, (i - 2) * .13);
  }
});
cue('ability-brand', .52, .36, o => {
  sweep(o, 0, .29, 430, 1740, .54, -.1, .10, .061);
  impact(o, .068, .24, 'glass', .22, .21);
});
cue('ability-sperr', .82, .42, o => {
  for (const [i, t] of [0,.073,.174,.259,.356].entries()) membrane(o, t, 105 + i * 13, .63 - i * .078, (i - 2) * .20);
  sweep(o, .051, .47, 580, 280, .27, .02, .31);
}, .26);
cue('ability-spiess', .61, .48, o => {
  sweep(o, 0, .345, 1440, 3560, .65, .12, .25, .040);
  impact(o, .017, .62, 'wood', .41, -.19);
});
cue('ability-stand', 1.11, .49, o => {
  impact(o, 0, .62, 'wood', .59);
  figure(o, [57,62,69], .056, .133, .44, 'brass');
}, .39);
cue('ability-wind', .46, .23, o => sweep(o, 0, .39, 130, 585, .44, -.06, .34, .14));

cue('ui', .13, .15, o => {
  impact(o, .002, .19, 'wood', .37);
  struck(o, 0, 87, .081, .1);
}, 0);
cue('coin', .40, .27, o => {
  impact(o, .008, .22, 'iron', .41, -.19);
  struck(o, .051, 90, .32, .26, true);
  struck(o, .083, 95, .22, -.26, true);
});
cue('loot-common', .39, .24, o => figure(o, [67], .009, .07, .47, 'felt'));
cue('loot-magic', .55, .28, o => figure(o, [69,74], .009, .077, .50, 'glass'));
cue('loot-rare', .70, .31, o => figure(o, [69,74,78], .012, .080, .51, 'glass'));
cue('loot-set', .96, .40, o => figure(o, [64,69,74,81], .006, .091, .47, 'glass'), .36);
cue('legend', 2.50, .64, o => {
  const phrase = [[.015,69,.46,-.32],[.103,74,.66,.23],[.228,76,.58,-.16],
    [.384,81,.64,.27],[.386,74,.21,-.37],[.389,77,.22,-.11],[.573,86,.23,.49]];
  for (const [t, midi, volume, pan] of phrase) struck(o, t, midi, volume, pan, true);
  bowed(o, .215, 50, 1.51, .21, -.09, .3);
  bowed(o, .280, 57, 1.46, .15, .16, .8);
  texture(o, .05, 1.02, .10, .43);
}, .63);
cue('heal', .77, .31, o => {
  sweep(o, .007, .40, 570, 1430, .24, -.09, .23);
  figure(o, [65,69,74], .04, .101, .42, 'felt');
});
cue('reward', .80, .41, o => figure(o, [62,69,74,77], .014, .107, .54, 'glass'), .33);
cue('bell', .82, .39, o => {
  struck(o, .012, 66, .53, -.13, true);
  struck(o, .142, 73, .28, .29, true);
}, .37);
cue('alert', .83, .43, o => {
  note(o, .005, 46, .56, .58, -.20, 'brass');
  note(o, .055, 53, .61, .41, .27, 'brass');
  membrane(o, .065, 60, .51, .01, true);
}, .35);
cue('win', 1.77, .56, o => {
  figure(o, [62,69,74,78,81], .012, .14, .52, 'glass');
  bowed(o, .24, 50, 1.32, .52, -.25);
  bowed(o, .34, 57, 1.18, .33, .24);
}, .44);
cue('death', 1.56, .38, o => {
  membrane(o, .12, 42, .63, 0, true);
  bowed(o, .18, 45, 1.25, .43, -.32);
  bowed(o, .24, 46, 1.2, .22, .33);
  sweep(o, .084, 1.08, 700, 160, .32);
}, .33);
cue('boss-rage', 1.32, .56, o => {
  membrane(o, 0, 45, .68, 0, true);
  membrane(o, .098, 72, .51, -.18, true);
  sweep(o, .018, .91, 220, 1100, .6, .03, .62);
  note(o, .185, 49, .75, .41, .39, 'brass');
}, .41);

const motifs = {
  feldwebel: ['brass', [50,50,45], 'iron', .139],
  waechter: ['wire', [40,51,46], 'iron', .202],
  rex: ['strings', [38,39,33], 'skin', .210],
  hauptmann: ['brass', [48,55,49,43], 'wood', .162],
  schaffner: ['pipe', [57,60,54], 'iron', .185],
  grenzer: ['brass', [45,46,52], 'iron', .115],
  brandmeister: ['reed', [40,45,43], 'stone', .241],
  rattenmutter: ['wire', [57,58,50,53], 'wood', .132],
  spreehexe: ['strings', [59,62,58,53], 'glass', .204],
  tuersteher: ['reel', [35,35,47,38], 'iron', .147],
  wachdrohne: ['pipe', [64,70,72,61], 'iron', .109],
  dirigent: ['brass', [42,49,54,55], 'wood', .164],
  bassprediger: ['reel', [34,41,46,35], 'stone', .225],
  wurzelmutter: ['reed', [47,46,41,45], 'wood', .210],
  uhrwerkgross: ['glass', [57,57,63,58], 'iron', .144],
  volkskoloss: ['brass', [36,43,38], 'stone', .253],
  weltzeituhr: ['glass', [48,55,59,48], 'iron', .213],
  conferencier: ['reed', [53,56,60,58], 'wood', .116],
  ringvater: ['felt', [50,53,56,59], 'iron', .135],
  spiegelpaar: ['glass', [69,57,68,56], 'glass', .158],
  diva: ['strings', [63,67,71,64], 'glass', .204],
  zugezogene: ['nylon', [55,56,59,60], 'glass', .129],
  hauptgericht: ['reed', [43,46,43], 'iron', .193],
  bauherr: ['wire', [50,51,54,47], 'stone', .131],
  sultan: ['nylon', [50,51,54,57,58], 'wood', .160],
  zeitwart: ['glass', [48,55,60,59,48], 'iron', .195],
};
for (const [id, [instrument, pitches, material, step]] of Object.entries(motifs)) {
  cue(id, 1.82, .52, o => {
    impact(o, .004, .75, material, .56);
    figure(o, pitches, .039, step, .48, instrument);
    bowed(o, .115, pitches[0] - 12, 1.30, .37, -.14);
    if (instrument === 'glass' || material === 'iron') scrape(o, .022, .27, .37, true);
    if (material === 'wood' || material === 'stone') sweep(o, .06, .61, 267, 142, .36, .18, .36);
  }, .47, bosses);
}

function renderClip({ l, r, size }, level) {
  let peak = 0;
  for (let i = 0; i < size; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
  if (!Number.isFinite(peak) || peak < .02) throw Error('Silent or invalid effect');
  return pcm(size, (i, side) => (side === 'l' ? l[i] : r[i]) * (level / peak) * smooth((size - i) / frames(.044)));
}

const root = path.resolve('assets/audio/fx');
const cueIndex = {};
fs.mkdirSync(root, { recursive: true });
for (const [name, bank] of [['game', effects], ['bosses', bosses]]) {
  // Gaps stop the encoder and short playback variations from bleeding into other cues.
  const pad = frames(.10);
  let frame = pad;
  const clips = [Buffer.alloc(pad * 4)];
  for (const [id, { output, level }] of bank) {
    const { size } = output;
    cueIndex[id] = [name, frame, size];
    clips.push(renderClip(output, level));
    clips.push(Buffer.alloc(pad * 4));
    frame += size + pad;
  }
  encode(path.join(root, name + '.ogg'), Buffer.concat(clips), '116k');
  console.log(name, bank.size, 'cues');
}
fs.writeFileSync('src/audio/fx-index.ts', '// Generated by tools/audio/render-fx.mjs. Offsets and lengths in 48 kHz frames.\nexport const FX_INDEX = {\n' +
  Object.entries(cueIndex).map(([id, value]) => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(value) + ',').join('\n') + '\n} as const;\n');


const previewDir = process.env.AUDIO_PREVIEW_DIR;
if (previewDir) {
  const audible = ['swing-blade','hit-blade','ability-fall','fire','acid','electric','shatter',
    'legend','schaffner','wachdrohne','sultan','zeitwart','win'];
  const gap = Buffer.alloc(frames(.38) * 4);
  const audition = audible.flatMap(id => {
    const { output, level } = effects.get(id) ?? bosses.get(id);
    return [renderClip(output, level), gap];
  });
  fs.mkdirSync(previewDir, { recursive: true });
  encode(path.join(previewDir, 'Ruinenstadt-Berlin-Effects-Preview.mp3'), Buffer.concat(audition), '168k');
}
