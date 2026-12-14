import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { frames, rate } from './dsp.mjs';

// The encoder sees audio on both sides of the actual loop seam.
export const loopPad = .25;

export function pcm(size, sample) {
  const data = Buffer.allocUnsafe(size * 4);
  for (let i = 0; i < size; i++) {
    for (const [channel, byte] of [['l', 0], ['r', 2]]) {
      const value = sample(i, channel);
      if (!Number.isFinite(value) || Math.abs(value) >= 1) throw Error('Invalid PCM at frame ' + i);
      data.writeInt16LE(Math.round(value * 32767), i * 4 + byte);
    }
  }
  return data;
}

export function encode(file, data, bits = '96k') {
  const mp3 = file.endsWith('.mp3');
  const codec = mp3 ? ['-c:a', 'libmp3lame', '-b:a', bits] :
    ['-c:a','libopus','-b:a',bits,'-application','audio','-compression_level','10'];
  const ffmpeg = process.env.FFMPEG || 'ffmpeg';
  const suffix = mp3 ? '.mp3' : '.ogg';
  const temporary = file + '.rendering' + suffix;
  const output = spawnSync(ffmpeg, ['-hide_banner','-loglevel','error','-y','-f','s16le','-ac','2','-ar',String(rate),
    '-i','pipe:0', ...codec, temporary], { input: data });
  if (output.error) throw output.error;
  if (output.status !== 0) throw new Error(output.stderr.toString() || 'FFmpeg returned ' + output.status);
  fs.renameSync(temporary, file);
}

export function paddedLoop(file, size, sample, bits) {
  const pad = frames(loopPad);
  encode(file, pcm(size + 2 * pad, (i, channel) => sample((i - pad + size) % size, channel)), bits);
}
