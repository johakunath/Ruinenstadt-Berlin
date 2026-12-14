import type { SfxId } from './sfx';
import { FX_INDEX } from './fx-index';
import gameUrl from '../../assets/audio/fx/game.ogg?url';
import bossUrl from '../../assets/audio/fx/bosses.ogg?url';

export type CueId = keyof typeof FX_INDEX;
type Bank = typeof FX_INDEX[CueId][0];
const banks: Record<Bank, string> = { game: gameUrl, bosses: bossUrl };

export const replacement: Partial<Record<SfxId, CueId>> = {
  crit: 'crit', kill: 'kill', hurt: 'hurt', dash: 'dash', ignite: 'fire',
  coin: 'coin', ui: 'ui', heal: 'heal', legend: 'legend', win: 'win',
  horn: 'alert', bell: 'bell', lvl: 'reward', boom: 'explosion',
  glassChime: 'shatter',
};

const impactCues = new Set<CueId>(['hit-blade', 'hit-hammer', 'hit-spear', 'hit-sling', 'crit']);
const elements = new Set<CueId>(['fire', 'acid', 'electric']);
const noPitchVariation = new Set<CueId>(['ui', 'legend', 'win', 'reward', 'death']);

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

  play(cue: CueId, pan: number, volume: number, pitch = 1): boolean {
    const [bank, firstFrame, frameCount] = FX_INDEX[cue];
    if (volume <= .005) return true;
    const buffer = this.buffers.get(bank);
    if (!buffer) return false;
    const now = this.ctx.currentTime;
    const throttle = limit(cue);
    if (throttle) {
      const [group, minimumGap] = throttle;
      if (now - (this.recent.get(group) ?? -Infinity) < minimumGap) return bank !== 'bosses';
      this.recent.set(group, now);
    }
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
