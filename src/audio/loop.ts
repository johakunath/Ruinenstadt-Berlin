// Rendered stems include the previous and next quarter-second (tools/audio/encode.mjs).
export const LOOP_PAD = .25;

/** Blend the loop's end into its matching head preroll, where the decoder ran continuously. */
export function joinLoop(buffer: AudioBuffer, period: number): void {
  const start = Math.round(LOOP_PAD * buffer.sampleRate);
  const end = start + Math.round(period * buffer.sampleRate);
  const blend = Math.round(.026 * buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < blend; i++) {
      const t = i / (blend - 1);
      const weight = t * t * (3 - 2 * t);
      const tail = end - blend + i;
      data[tail] = data[tail]! * (1 - weight) + data[start - blend + i]! * weight;
    }
  }
}
