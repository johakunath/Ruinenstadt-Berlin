import type { SfxId } from './sfx';
import { FX_INDEX } from './fx-index';
import gameUrl from '../../assets/audio/fx/game.ogg?url';
import bossUrl from '../../assets/audio/fx/bosses.ogg?url';

export type CueId = keyof typeof FX_INDEX;
type Bank = typeof FX_INDEX[CueId][0];
const banks: Record<Bank, string> = { game: gameUrl, bosses: bossUrl };

/** Recorded cue for each effect of `sfx.ts`; effects not named here have a cue of the same name. */
const renamed: Partial<Record<SfxId, CueId>> = {
  ignite: 'fire', horn: 'alert', lvl: 'reward', boom: 'explosion', glassChime: 'shatter', zap: 'electric',
  swing: 'swing-blade', heavy: 'swing-hammer', sling: 'swing-sling', hit: 'hit-blade', pick: 'loot-common',
};
export const recorded = (id: SfxId): CueId | undefined => renamed[id] ?? (id in FX_INDEX ? id as CueId : undefined);

const impactCues = new Set<CueId>(['hit-blade', 'hit-hammer', 'hit-spear', 'hit-sling', 'crit']);
const elements = new Set<CueId>(['fire', 'acid', 'electric', 'earth', 'pop', 'shatter', 'glassLow', 'roots', 'wood']);
const noPitchVariation = new Set<CueId>(['ui', 'legend', 'win', 'reward', 'death', 'bell', 'alert', 'heal', 'loot-magic', 'loot-rare', 'loot-set', 'ability-stand']);

function limit(cue: CueId): [key: string, seconds: number] | null {
  if (impactCues.has(cue)) return ['impact', .045];
  if (elements.has(cue)) return [cue, .13];
  if (cue === 'kill') return [cue, .07];
  if (cue === 'alert' || cue === 'bell') return [cue, .24];
  if (FX_INDEX[cue][0] === 'bosses') return ['boss-entry', .55];
  return null;
}

export class RenderedEffects {
  private readonly buffers = new Map<Bank, AudioBuffer>();
  private readonly loading = new Map<Bank, AbortController>();
  private readonly recent = new Map<string, number>();
  private readonly lastTake = new Map<CueId, number>();
  constructor(private readonly ctx: AudioContext, private readonly out: AudioNode) {}

  prepare(bank: Bank): void {
    if (this.buffers.has(bank) || this.loading.has(bank)) return;
    const controller = new AbortController();
    this.loading.set(bank, controller);
    void fetch(banks[bank], { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Effect bank request failed');
      return response.arrayBuffer();
    }).then(data => this.ctx.decodeAudioData(data)).then(buffer => {
      if (!controller.signal.aborted) this.buffers.set(bank, buffer);
    }).catch(() => {
      // The procedural effects remain available if a bank cannot be decoded.
    }).finally(() => { if (this.loading.get(bank) === controller) this.loading.delete(bank); });
  }

  /** False: the caller plays its fallback. */
  play(cue: CueId, pan: number, volume: number, pitch = 1): boolean {
    const [bank, takes] = FX_INDEX[cue];
    if (volume <= .005) return true;
    const buffer = this.buffers.get(bank);
    // Silent while the bank loads: the computed tones are only for a bank that fails. A boss entrance is tried again.
    if (!buffer) return bank !== 'bosses' && this.loading.has(bank);
    const now = this.ctx.currentTime;
    const throttle = limit(cue);
    if (throttle) {
      const [group, minimumGap] = throttle;
      if (now - (this.recent.get(group) ?? -Infinity) < minimumGap) return bank !== 'bosses';
      this.recent.set(group, now);
    }
    // Another take than last time, or the same recording twice in a row gives it away.
    let take = Math.floor(Math.random() * takes.length);
    if (take === this.lastTake.get(cue)) take = (take + 1) % takes.length;
    this.lastTake.set(cue, take);
    const [firstFrame, frameCount] = takes[take]!;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = pitch * (bank === 'bosses' || noPitchVariation.has(cue) ? 1 : .965 + Math.random() * .07);
    gain.gain.value = volume;
    source.connect(gain);
    if (pan) {
      const balance = this.ctx.createStereoPanner();
      balance.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(balance);
      balance.connect(this.out);
      source.onended = () => { source.disconnect(); gain.disconnect(); balance.disconnect(); };
    } else {
      gain.connect(this.out);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
    }
    source.start(now, firstFrame / 48000, frameCount / 48000);
    return true;
  }

  dispose(): void {
    for (const controller of this.loading.values()) controller.abort();
    this.loading.clear();
    this.buffers.clear();
  }
}
