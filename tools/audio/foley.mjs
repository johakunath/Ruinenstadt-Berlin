import { add, hz, noise, rate, smooth, tau } from './dsp.mjs';

const random = () => .5 + .5 * noise();

// Band-limited turbulence. Two moving poles keep the rush out of the treble.
export function rush(out, start, duration, gain, pan, from, to, attack) {
  let low = 0, high = 0, gust = 0;
  add(out, start, duration, gain, pan, t => {
    const progress = t / duration;
    const cutoff = from * (to / from) ** progress;
    const k = 1 - Math.exp(-tau * cutoff / rate);
    const white = noise();
    high += k * (white - high);
    low += k * .22 * (white - low);
    gust += .006 * (noise() - gust);
    const envelope = smooth(t / attack) * smooth((duration - t) / (duration - attack));
    return (high - low) / Math.sqrt(k) * envelope * (.94 + 6 * gust);
  });
}

// A strike excites several irregular modes. High modes die first.
const surfaces = {
  skin: [128, 196, 275, 405, 630],
  stone: [172, 263, 372, 531, 871, 1483],
  wood: [231, 488, 614, 1026, 1742],
  iron: [341, 778, 1127, 1889, 2913, 4256],
  glass: [1099, 1763, 2829, 3983, 5811],
};
const decay = { skin: .023, stone: .032, wood: .046, iron: .138, glass: .187 };

function ring(out, start, frequency, life, gain, pan) {
  add(out, start, life * 6, gain, pan, t =>
    Math.sin(tau * frequency * t) * smooth(t / .00045) * Math.exp(-t / life));
}

export function scatter(out, start, duration, count, material, gain) {
  const modes = surfaces[material];
  for (let i = 0; i < count; i++) {
    const age = random() ** 1.65;
    const t = start + age * duration;
    const volume = gain * (.25 + random()) * (1 - .8 * age);
    const pitch = modes[Math.floor(random() * modes.length)] * (1.1 + random());
    const pan = noise() * (.28 + .6 * age);
    rush(out, t, .005 + random() * .02, volume, pan, pitch * 2, pitch, .0003);
    ring(out, t, pitch, decay[material] * (.09 + .24 * random()), volume * .48, pan);
  }
}

export function impact(out, start, size, material, gain, pan = 0) {
  const scale = 1 / (.55 + .63 * size);
  const modes = surfaces[material];
  for (const [i, f] of modes.entries()) {
    const pitch = f * scale * (1 + noise() * .023);
    const life = decay[material] * Math.sqrt(modes[0] / f) / scale;
    ring(out, start, pitch, life, gain * .35 / Math.sqrt(i + 1), pan);
  }
  rush(out, start, .026, gain * .82, pan, modes.at(-1) * 2, 550, .0006);
  rush(out, start + .002, .063 + size * .09, gain * .63, pan, 440, 87, .004);
  if (material !== 'skin') scatter(out, start + .009, .14 * size, 12, material, gain * .22);
  if (size > .55) {
    // Short, saturated low-end pressure wave with harmonics for small speakers.
    add(out, start + .003, .42, gain * .72, pan, t => {
      const phase = tau * (56 * scale * t + 1.7 * (1 - Math.exp(-t / .011)));
      return Math.tanh(1.7 * Math.sin(phase)) * smooth(t / .005) * Math.exp(-t / (.073 * size));
    });
  }
}

export function droplets(out, start, duration, count, gain, pitch) {
  for (let i = 0; i < count; i++) {
    const age = random();
    const f = pitch * 2 ** (noise() * 1.35);
    const life = .013 * Math.sqrt(pitch / f);
    add(out, start + duration * age, life * 5, gain * (1 - .7 * age), noise() * .61, t =>
      Math.sin(tau * f * t * (1 + .21 * t / life)) * smooth(t / .001) * Math.exp(-t / life));
  }
}

export function step(out, surface) {
  rush(out, 0, .084, .56, 0, 315, 87, .004);
  rush(out, .049, .106, .31, .06, 470, 115, .009);
  switch (surface) {
    case 'wet':
      rush(out, .012, .16, .33, -.12, 3800, 880, .014);
      droplets(out, .022, .155, 48, .071, 1530);
      break;
    case 'metal':
      impact(out, .003, .41, 'iron', .44);
      ring(out, .055, 235, .053, .16, -.09);
      break;
    case 'earth':
      scatter(out, .011, .165, 84, 'wood', .10);
      rush(out, .031, .153, .24, .12, 1100, 460, .033);
      break;
    case 'pavement':
      impact(out, .002, .39, 'stone', .37);
      scatter(out, .045, .081, 15, 'stone', .13);
  }
}

// Uneven vocal pulses through a shifting pair of formants.
export function growl(out, start, duration, midi, gain) {
  let phase = 0, jitter = 0;
  const base = hz(midi);
  add(out, start, duration, gain, 0, t => {
    const u = t / duration;
    const breath = Math.sin(Math.PI * u);
    jitter += .014 * (noise() - jitter);
    const pitch = base * (1.26 - .55 * u + .08 * Math.sin(37 * t) + jitter);
    phase += pitch / rate;
    const pulse = (phase % 1) / pitch;
    const throat = Math.sin(tau * (327 + 223 * breath) * pulse) + .43 * Math.sin(tau * 1043 * pulse);
    return breath * (.36 * Math.sin(tau * phase) + throat * Math.exp(-pulse * 380) + .07 * noise());
  });
}
