// Recorded CC0 clips (assets-src/audio, tools/audio/fetch-sounds.sh) as layers for the effect renderer.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { add, frames, rate, smooth, tau } from './dsp.mjs';

const root = path.resolve('assets-src/audio');
const files = new Map();
for (const file of fs.readdirSync(root, { recursive: true })) {
  const base = path.basename(file);
  if (base.startsWith('._') || !/\.(ogg|wav|flac)$/i.test(base)) continue;
  const pack = file.split(path.sep)[0];
  const key = pack + '/' + base.replace(/(\.mp3)?\.\w+$/, '');
  if (!files.has(key) || base.endsWith('.flac')) files.set(key, path.join(root, file));
}

const cache = new Map();
/** Mono clip at 48 kHz, peak 1, with the frames of its onset and its loudest 5 ms. */
export function clip(name) {
  if (cache.has(name)) return cache.get(name);
  const matches = [...files.keys()].filter(key => key === name || key.split('/')[1] === name);
  if (matches.length !== 1) throw Error(`Clip ${name}: ${matches.length} matches ${matches}`);
  const run = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-i', files.get(matches[0]), '-f', 'f32le', '-ac', '1', '-ar', String(rate), '-'],
    { maxBuffer: 1 << 28 });
  if (run.status !== 0) throw Error(run.stderr.toString());
  const data = new Float32Array(run.stdout.buffer.slice(run.stdout.byteOffset, run.stdout.byteOffset + (run.stdout.length & ~3)));
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < data.length; i++) data[i] /= peak;
  const w = 240, energy = [];
  for (let i = 0; i + w <= data.length; i += w) {
    let sum = 0;
    for (let j = i; j < i + w; j++) sum += data[j] ** 2;
    energy.push(sum);
  }
  const loudest = Math.max(...energy);
  const result = { data, onset: energy.findIndex(e => e > loudest * .0025) * w, peak: energy.indexOf(loudest) * w };
  cache.set(name, result);
  return result;
}

/** Butterworth low or high pass over a copy. */
function biquad(input, hz, high) {
  const w = tau * Math.min(hz, rate * .45) / rate, c = Math.cos(w), alpha = Math.sin(w) / Math.SQRT2, a0 = 1 + alpha;
  const b1 = (high ? -(1 + c) : 1 - c) / a0, b0 = (high ? (1 + c) / 2 : (1 - c) / 2) / a0, a1 = -2 * c / a0, a2 = (1 - alpha) / a0;
  const out = new Float32Array(input.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i], y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    out[i] = y; x2 = x1; x1 = x; y2 = y1; y1 = y;
  }
  return out;
}

/**
 * Puts a clip into a track. `at`: when its onset sounds, or its loudest point with `hit: true` (then `lead` seconds
 * before it are kept). `rate` below 1 is slower and deeper, `lp`/`hp` cut in Hz, `len` seconds are kept.
 */
export function play(track, name, { at = 0, gain = 1, rate: speed = 1, lp, hp, len, pan = 0, hit = false, lead = .012, fade = .05, attack = .001, from = 0 } = {}) {
  const source = clip(name);
  const first = Math.max(0, hit ? source.peak - frames(lead * speed) : source.onset) + frames(from);
  let data = source.data.subarray(first);
  if (lp) data = biquad(data, lp, false);
  if (hp) data = biquad(data, hp, true);
  const start = Math.max(0, hit ? at - lead : at);
  const length = Math.min(len ?? Infinity, data.length / rate / speed - .001, track.size / rate - start);
  let peak = 1e-6;
  for (let i = 0; i < Math.min(data.length, length * speed * rate); i++) peak = Math.max(peak, Math.abs(data[i]));
  add(track, start, length, gain * Math.SQRT2 / peak, pan, (t, i) => {
    const p = i * speed, k = Math.floor(p);
    const value = data[k] + ((data[k + 1] ?? 0) - data[k]) * (p - k);
    return value * smooth(t / attack) * smooth((length - t) / fade);
  });
}

/** A sine falling from `from` to `to` Hz: weight under a recorded impact. */
export function sub(track, at, from, to, length, gain) {
  let phase = 0;
  add(track, at, length, gain * Math.SQRT2, 0, t => {
    phase += tau * (to + (from - to) * Math.exp(-t / (length * .22))) / rate;
    // Driven, so its overtones (three and five times the pitch) carry on tablet speakers too.
    return Math.tanh(2.6 * Math.sin(phase)) * smooth(t / .004) * Math.exp(-t / (length * .32));
  });
}

/**
 * Mastering of one cue: no rumble below 55 Hz, less below 170 Hz (`bass` 0 to 1: tablet speakers cannot play it, it
 * only eats level), no edge above `lp`, then soft clipping glues the layers and turns bass into audible overtones.
 */
export function finish(track, { lp = 9000, drive = 1, bass = .4 } = {}) {
  for (const side of ['l', 'r']) {
    const full = biquad(biquad(track[side], lp, false), 55, true), low = biquad(biquad(full, 170, false), 170, false);
    const data = full.map((v, i) => v - (1 - bass) * low[i]);
    let peak = 1e-6;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < data.length; i++) track[side][i] = Math.tanh(data[i] / peak * drive) / Math.tanh(drive);
  }
}

/** Loudest 100 ms in dB (0 = full-scale square wave) as a tablet speaker plays it: nothing below 250 Hz. */
export function loudness({ l, r, size }) {
  const sides = [biquad(l, 250, true), biquad(r, 250, true)], window = frames(.1), hop = frames(.02);
  let loudest = 1e-9;
  for (let from = 0; from === 0 || from + window <= size; from += hop) {
    let sum = 0;
    for (const side of sides) for (let i = from; i < Math.min(size, from + window); i++) sum += side[i] ** 2;
    loudest = Math.max(loudest, sum / 2 / window);
  }
  return 10 * Math.log10(loudest);
}
