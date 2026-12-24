// Run from the repository root with FFMPEG pointing to an FFmpeg build with libopus and libmp3lame.
import path from 'node:path';
import fs from 'node:fs';
import { ambience, bowed, frames, membrane, note, pulse, resetSeed, scrape, smooth, struck, texture, track } from './dsp.mjs';
import { chords, positions, rhythm, scores } from './themes.mjs';
import { encode, paddedLoop, pcm } from './encode.mjs';

const scoreDir = path.resolve('assets/audio/score');
const previewDir = process.env.AUDIO_PREVIEW_DIR;
fs.mkdirSync(scoreDir, { recursive: true });

const koepenickVoicings = [[50,57,64,65],[50,53,60,69],[50,55,58,65],[45,52,55,62],
  [48,57,62,64],[50,53,60,67],[50,55,58,64],[45,52,55,61]];
const pan = [-.52,.46,-.29,.34];
const leadGain = { felt: .148, glass: .116, brass: .123, reed: .124, pipe: .121, wire: .189, reel: .135, nylon: .179 };

function compose(key, theme) {
  const { bpm, meter, root, harmony, melody, lead, second, pad, drums, room, phrase, arp, groove } = theme;
  const beat = 60 / bpm;
  const bar = meter * beat;
  const seconds = 16 * bar;
  const exploration = track(seconds, true);
  const combat = drums && track(seconds, true);
  const boss = drums && track(seconds, true);
  const musicRoot = root + 24;

  for (let measure = 0; measure < 16; measure++) {
    const i = measure % 8;
    const t = measure * bar;
    const reprise = measure >= 8;
    const [offset, chord] = harmony[i];
    const bass = root + offset;
    const notes = key === 'koepenick' ? koepenickVoicings[i] : chords[chord].map(interval => bass + 12 + interval);
    const low = key === 'koepenick' && i === 4 ? 41 : bass;
    texture(exploration, t, bar + .8, key.startsWith('tunnel') ? .065 : .043, measure % 2 ? .54 : -.58);
    bowed(exploration, t, low - 12, bar + .65, .063, -.04, i * .12);
    notes.forEach((midi, n) => {
      const part = pad !== 'strings' && n % 2 === 1 ? 'strings' : pad;
      const voice = reprise && n === 1 && i > 1 && i < 7 ? midi + 12 : midi;
      note(exploration, t + n * .092, voice, bar + .74 - n * .07, [.056,.043,.031,.023][n], pan[n], part);
    });
    melody[i].forEach((degree, n) => {
      if (degree === null) return;
      const offset = positions[phrase][n];
      const instrument = reprise && i > 3 && n % 2 === 1 ? second : lead;
      const time = t + (offset + .018 * Math.sin(i * 3 + n)) * beat;
      const span = (positions[phrase][n + 1] ?? (meter + .17)) - offset;
      const duration = Math.min(1.75, (span + .32) * beat);
      const volume = leadGain[instrument] * [1,.75,.91,.72,.69,.79][n] * (i === 7 ? .84 : 1);
      const midi = musicRoot + degree - (reprise && n === 0 && (i === 2 || i === 6) ? 12 : 0);
      note(exploration, time, midi, duration, volume, n % 2 ? .24 : -.18, instrument);
    });
    if (reprise || i % 2 === 0) {
      const answer = notes[i % 3 + 1] + 12;
      note(exploration, t + bar * .36, answer, bar * .53, .044, -.59, second);
      note(exploration, t + bar * .79, notes[2] + (reprise ? 12 : 0), bar * .4, .037, .54, second);
    }
    if (key === 'lager') {
      note(exploration, t + beat * .95, notes[1], .75, .066, -.30, 'nylon');
      note(exploration, t + beat * 1.94, notes[3], .68, .052, .38, 'nylon');
    }
    // A moving figure over the chord, and a quiet beat, for themes that would stand still outside a fight.
    if (arp) {
      const step = bar / arp.steps.length;
      arp.steps.forEach((tone, n) => {
        if (tone === null || (measure < 2 && n % 2)) return;
        note(exploration, t + n * step + .006 * Math.sin(n * 5 + i), notes[tone % 4] + 12 + 12 * Math.floor(tone / 4), step * 2.4,
          arp.gain * (n % 4 === 0 ? 1 : n % 2 ? .62 : .78), .5 * Math.sin(n * 1.7), arp.instrument);
      });
    }
    for (const [strike, low, power] of (measure < 2 ? [] : groove ?? [])) {
      const when = t + strike * beat;
      if (low) membrane(exploration, when, 52, .11 * power, 0, true);
      else scrape(exploration, when, .035 * power, power > .8 ? .3 : -.34, false);
    }
    if (key.startsWith('tunnel')) {
      for (const [n, timing] of [.32, .44, .68, .79].entries()) {
        scrape(exploration, t + timing * bar, [.04,.022,.03,.021][n], n % 2 ? .56 : -.6, false);
      }
    }
    if (!combat || !boss) continue;
    const kit = rhythm[drums];
    const rhythmLength = ['frame', 'waltz'].includes(drums) ? meter : 4;
    const at = step => t + step / rhythmLength * bar;
    for (const [n, strike] of kit.kick.entries()) {
      membrane(combat, at(strike), kit.kickHz, .188 * (n === 0 ? 1 : .73), .02, true);
    }
    for (const [n, strike] of kit.snare.entries()) {
      const power = .60 + .35 * (n % 2);
      membrane(combat, at(strike), kit.skinHz + (n % 2) * 11, .130 * power, n % 2 ? .23 : -.22);
      if (drums !== 'frame') scrape(combat, at(strike) + .008, .119 * power, n % 2 ? .20 : -.17, true);
    }
    for (const [n, strike] of kit.metal.entries()) {
      scrape(combat, at(strike), .063 * (n % 2 ? .73 : 1), n % 2 ? -.43 : .38, false);
    }
    for (const [n, strike] of kit.kick.entries()) {
      const next = kit.kick[n + 1] ?? rhythmLength;
      const bassNote = n === 2 && (i % 2 || drums === 'club') ? bass + 7 : bass;
      pulse(combat, at(strike + .11), bassNote, Math.min(.60, (next - strike - .07) * bar / rhythmLength), .109, -.02);
    }
    for (const [n, position] of [.21,.45,.83].entries()) {
      note(combat, t + position * bar, notes[n] + (n === 2 ? 12 : 0), .54, .047, n % 2 ? .52 : -.39, second);
    }
    if (i === 3 || i === 7) {
      membrane(combat, t + bar - .42, kit.skinHz * .81, .105, -.49);
      membrane(combat, t + bar - .22, kit.skinHz * .68, .134, .40);
    }

    // Heavier instrumentation shares the map's key, metre and loop clock.
    const threat = theme.threat ? theme.threat : key === 'turm' || key === 'alex' ? 'brass' : key === 'charlottenburg' ? 'reed' :
      key === 'wedding' ? 'pipe' : key === 'mitte' ? 'wire' : 'strings';
    if (i % 2 === 0 || reprise) {
      note(boss, t + .23 * beat, bass + 12, bar * .83, .125, -.24, threat);
      note(boss, t + bar * .31, notes[1] + (key === 'turm' ? 12 : 0), bar * .74, .096, .34, threat);
    }
    for (const [index, position] of [0,.38,.70,.87].entries()) {
      membrane(boss, t + bar * position, kit.kickHz * (index ? 1.25 : .76), .150 / (1 + index * .21), [-.09,.45,-.45,.15][index], index === 0);
    }
    if (i % 2 === 1) struck(boss, t + bar * .59, notes[2] + 12, .077, .57, true);
    if (i === 7 || i === 3) texture(boss, t + bar * .45, bar * .86, .086, -.4);
  }

  ambience(exploration, .66, room);
  if (combat) ambience(combat, .34, room * .78);
  if (boss) ambience(boss, .58, room);
  return { exploration, combat, boss, bar };
}

const mix = (value, gain) => .70 * Math.tanh(value * gain / .70);
const medley = [];
for (const [i, [key, theme]] of Object.entries(scores).entries()) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(key)) continue;
  resetSeed(0x4ab0948 + 0x1261 * i);
  const { exploration, combat, boss, bar } = compose(key, theme);
  const layers = [['base', exploration, 1.84, '92k'], ['combat', combat, 1.73, '80k'], ['boss', boss, 1.71, '76k']];
  for (const [id, layer, gain, bits] of layers) {
    if (layer) paddedLoop(path.join(scoreDir, key + '-' + id + '.ogg'), layer.size, (sample, side) => mix(layer[side][sample], gain), bits);
  }
  if (previewDir) {
    const length = Math.min(+(process.env.AUDIO_PREVIEW_SECONDS || 9.8), 14 * bar);
    medley.push(pcm(frames(length + .24), (frame, side) => {
      const time = frame / 48000;
      const sample = frame % exploration.size;
      const action = smooth((time - length * .47) / .86);
      const threat = smooth((time - length * .68) / .9);
      const value = mix(exploration[side][sample], 1.84) +
        (combat ? .76 * action * mix(combat[side][sample], 1.73) : 0) +
        (boss ? .68 * threat * mix(boss[side][sample], 1.71) : 0);
      return value * smooth(time / .4) * smooth((length - time) / .67);
    }));
  }
  console.log(key, theme.title, (exploration.size / 48000).toFixed(2) + ' s');
}
if (medley.length) {
  fs.mkdirSync(previewDir, { recursive: true });
  encode(path.join(previewDir, 'Ruinenstadt-Berlin-Score-Preview.mp3'), Buffer.concat(medley), '168k');
}
