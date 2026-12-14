// Offline instruments and stereo room, developed from the Köpenick audio preview.
export const rate = 48000;
export const tau = 2 * Math.PI;
export const frames = seconds => Math.round(seconds * rate);
export const hz = note => 440 * 2 ** ((note - 69) / 12);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
let seed = 0x4ab0948;
export function noise() {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 2147483648 - 1;
}

export function track(seconds, circular = false) {
  const size = frames(seconds);
  return { size, circular, l: new Float32Array(size), r: new Float32Array(size) };
}

export function add(track, start, duration, gain, pan, render) {
  const length = frames(duration);
  let frame = frames(start);
  if (track.circular) frame = ((frame % track.size) + track.size) % track.size;
  const left = gain * Math.cos((pan + 1) * Math.PI / 4);
  const right = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < length; i++, frame++) {
    if (frame >= track.size) {
      if (!track.circular) break;
      frame = 0;
    }
    const value = render(i / rate, i) * smooth((length - i) / 140);
    track.l[frame] += left * value;
    track.r[frame] += right * value;
  }
}

export function ambience(track, level, scale = 1) {
  // Early wall reflections and sparse, damped late reflections.
  const echoes = [[.039,.26], [.061,.19], [.087,.17], [.112,.17], [.143,.14], [.191,.12],
    [.237,.102], [.299,.084], [.367,.073], [.449,.056], [.527,.045], [.643,.029],
    [.771,.020], [.917,.013], [1.067,.008], [1.241,.005]];
  const dryL = track.l.slice();
  const dryR = track.r.slice();
  for (const [index, [time, gain]] of echoes.entries()) {
    const delay = frames(time * scale);
    const cross = index % 2 ? .77 : .24;
    const damp = .22 / (1 + index * .43);
    let filteredL = 0;
    let filteredR = 0;
    const warmup = track.circular ? 1200 : 0;
    const start = track.circular ? -delay - warmup : 0;
    for (let i = start; i < track.size - delay; i++) {
      const current = i < 0 ? i + track.size : i;
      filteredL += damp * (dryL[current] - filteredL);
      filteredR += damp * (dryR[current] - filteredR);
      if (i + delay < 0) continue;
      track.l[i + delay] += level * gain * ((1 - cross) * filteredL + cross * filteredR);
      track.r[i + delay] += level * gain * ((1 - cross) * filteredR + cross * filteredL);
    }
  }
}

export function bowed(track, start, note, duration, gain, pan, phase = 0) {
  const f = hz(note);
  add(track, start, duration, gain, pan, t => {
    const vibrato = .13 * Math.sin(tau * (4.4 * t + phase));
    const s = tau * f * t + vibrato;
    const envelope = smooth(t / .52) * smooth((duration - t) / 1.45);
    const bow = Math.sin(s) * .66 + Math.sin(s * 2 + phase) * .17 +
      Math.sin(s * 3 - .4) * .10 + Math.sin(s * 4 + .9) * .045 +
      Math.sin(s * 5 + 2.2) * .035 + Math.sin(s * 7 - 1) * .018;
    const breath = .88 + .10 * Math.sin(tau * (.68 * t + phase));
    return bow * envelope * breath;
  });
}

export function struck(track, start, note, gain, pan, bright = false) {
  const f = hz(note);
  const modes = bright
    ? [[1, .52, 1.05], [2.002, .22, .58], [2.76, .12, .29], [4.08, .10, .17], [5.43, .06, .09]]
    : [[1, .62, .68], [1.999, .20, .32], [3.001, .10, .22], [4.01, .05, .13], [6.82, .035, .08]];
  let previous = 0;
  add(track, start, bright ? 2.2 : 1.9, gain, pan, t => {
    let voice = 0;
    for (const [ratio, amount, decay] of modes) {
      voice += amount * Math.exp(-t / decay) * Math.sin(tau * f * ratio * t);
    }
    const next = noise();
    const hammer = (next - previous) * .09 * Math.exp(-t / .011);
    previous = next;
    return (voice + hammer) * smooth(t / .003);
  });
}

export function texture(track, start, duration, gain, pan) {
  let hollow = 0;
  let wind = 0;
  let air = 0;
  add(track, start, duration, gain, pan, t => {
    const sample = noise();
    hollow += .014 * (sample - hollow);
    wind += .0011 * (sample - wind);
    air += .075 * (sample - air);
    const motion = smooth(t / .9) * smooth((duration - t) / 1.4);
    const spill = .54 + .23 * Math.sin(tau * .39 * t) + .11 * Math.sin(tau * 1.17 * t);
    return motion * (3.4 * (hollow - wind) * spill + 1.5 * (air - hollow) * .25);
  });
}

export function membrane(track, start, pitch, strength, pan, deep = false) {
  const modes = deep ? [[1,.8,.123],[1.592,.15,.062],[2.14,.095,.044]] :
    [[1,.61,.077],[1.592,.24,.055],[2.137,.14,.037],[2.31,.10,.043]];
  const dive = deep ? 51 : 34;
  let filtered = 0;
  add(track, start, .46, strength, pan, t => {
    const phase = tau * (pitch * t + dive * .022 * (1 - Math.exp(-t / .022)));
    let body = 0;
    for (const [ratio, gain, decay] of modes) body += gain * Math.sin(phase * ratio) * Math.exp(-t / decay);
    const raw = noise();
    filtered += .23 * (raw - filtered);
    return smooth(t / .002) * (body + .32 * filtered * Math.exp(-t / .026));
  });
}

export function scrape(track, start, strength, pan, sharp) {
  let lower = 0;
  let upper = 0;
  const rattle = sharp ? [[532,.13],[943,.09],[1548,.09],[2570,.065],[3531,.04]] :
    [[973,.14],[1727,.10],[2821,.075],[4151,.05],[6379,.06]];
  add(track, start, sharp ? .36 : .22, strength, pan, t => {
    const n = noise();
    lower += .045 * (n - lower);
    upper += (sharp ? .31 : .58) * (n - upper);
    const pulse = .76 + .24 * Math.sin(tau * (sharp ? 54 : 86) * t);
    let iron = 0;
    for (const [f, gain] of rattle) iron += gain * Math.sin(tau * f * t) * Math.exp(-t * f / 190);
    return (iron + (upper - lower) * pulse * Math.exp(-t / (sharp ? .045 : .022))) * smooth(t / .002);
  });
}

export function pulse(track, start, note, duration, gain, pan) {
  const f = hz(note);
  add(track, start, duration, gain, pan, t => {
    const s = tau * f * t;
    const edge = Math.exp(-t / .115);
    const envelope = smooth(t / .016) * smooth((duration - t) / .16);
    return envelope * (.62 * Math.sin(s) + .20 * Math.sin(s * 2) +
      edge * (.18 * Math.sin(s * 3) + .10 * Math.sin(s * 5) + .042 * Math.sin(s * 7)));
  });
}



export function resetSeed(value) { seed = value; }

export function note(track, start, midi, duration, level, pan, instrument) {
  if (instrument === 'felt' || instrument === 'glass') {
    struck(track, start, midi, level, pan, instrument === 'glass');
    return;
  }
  if (instrument === 'strings') {
    bowed(track, start, midi, duration, level, pan, .27 + midi * .14);
    return;
  }
  const f = hz(midi);
  const modes = {
    reel: [[1,.68],[2,.20],[3,.08],[5,.025]],
    reed: [[1,.56],[2,.13],[3,.18],[5,.073],[7,.028]],
    wire: [[1,.58],[2.002,.20],[3.015,.12],[4.12,.075],[5.3,.037]],
    brass: [[1,.37],[2,.28],[3,.18],[4,.10],[6,.046],[8,.025]],
    nylon: [[1,.70],[2.003,.16],[3.015,.09],[4.04,.048],[5.06,.027]],
    pipe: [[1,.58],[2,.29],[3,.09],[5.44,.044]],
  }[instrument];
  if (!modes) throw new Error('Unknown instrument ' + instrument);
  const pluck = instrument === 'nylon' || instrument === 'wire';
  const attack = pluck ? .008 : instrument === 'brass' ? .062 : .14;
  let breath = 0;
  add(track, start, duration, level, pan, t => {
    const vibrato = Math.sin(tau * (4.8 + (midi % 4) * .17) * t) * (pluck ? .035 : .16);
    const flutter = instrument === 'reel' ? .46 * Math.sin(tau * .9 * t) + .09 * Math.sin(tau * 6.4 * t) : 0;
    const phase = tau * f * t + vibrato + flutter;
    let value = 0;
    for (const [ratio, weight] of modes) {
      const color = pluck ? Math.exp(-t * ratio * .39) :
        .75 + .25 * Math.sin(tau * (.8 * t + midi * .13) + ratio * .3);
      if (f * ratio < rate * .45) value += weight * color * Math.sin(ratio * phase);
    }
    breath += .23 * (noise() - breath);
    const particle = pluck ? Math.exp(-t * 54) * .16 : .04 + .025 * Math.sin(tau * 8 * t);
    const envelope = smooth(t / attack) * smooth((duration - t) / (pluck ? .35 : Math.min(.38, duration * .42)));
    return (value + breath * particle) * envelope;
  });
}
