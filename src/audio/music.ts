// The score is loaded by scene. Map layers share the same loop points and WebAudio clock.
import type { MapId } from '../ui/maps';
import { LOOP_PAD, joinLoop } from './loop';

const stems = ['base', 'combat', 'boss'] as const;
type Stem = typeof stems[number];
export type ScoreId = 'menu' | Exclude<MapId, 'tunnel'> | 'tunnel-0' | 'tunnel-1' | 'tunnel-2' | 'tunnel-3' | 'tunnel-4';
const tunnels = ['tunnel-0', 'tunnel-1', 'tunnel-2', 'tunnel-3', 'tunnel-4'] as const;
export const scoreForMap = (map: MapId, line: number): ScoreId => map === 'tunnel' ? tunnels[line] ?? tunnels[0] : map;

export interface MusicState {
  scene: ScoreId;
  fighting: boolean;
  enemies: number;
  boss: boolean;
  paused?: boolean;
}

export const titleMusic: MusicState = { scene: 'menu', fighting: false, enemies: 0, boss: false };

export const SCORE_URL = import.meta.glob('../../assets/audio/score/*.ogg', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;

export const scoreUrl = (scene: ScoreId, stem: Stem): string | undefined =>
  SCORE_URL['../../assets/audio/score/' + scene + '-' + stem + '.ogg'];

type Part = { source: AudioBufferSourceNode; gain: AudioParam; target: number };
interface ScoreVoice {
  scene: ScoreId;
  bus: GainNode;
  started: number;
  period: number;
  parts: Partial<Record<Stem, Part>>;
}

async function loadBuffer(ctx: AudioContext, url: string, signal: AbortSignal): Promise<AudioBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Score request failed');
  const data = await response.arrayBuffer();
  signal.throwIfAborted();
  return ctx.decodeAudioData(data);
}

export function scoreLevels(state: MusicState): Record<Stem, number> {
  const fighting = state.fighting;
  const energy = fighting ? .43 + .43 * Math.min(state.enemies / 12, 1) : 0;
  return { base: state.paused ? .50 : state.boss && fighting ? .73 : .88,
    combat: state.paused ? 0 : energy, boss: state.paused || !fighting || !state.boss ? 0 : .76 };
}

export class Music {
  private state = titleMusic;
  private active = false;
  private pending: AbortController | null = null;
  private voice: ScoreVoice | null = null;
  private readonly bus: GainNode;

  constructor(private readonly ctx: AudioContext, out: AudioNode) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 1;
    this.bus.connect(out);
  }

  start(): void {
    if (this.active) return;
    this.active = true;
    this.switchTo(this.state.scene);
  }

  stop(): void {
    this.active = false;
    this.pending?.abort();
    this.pending = null;
    this.fadeOut();
  }

  tick(state: MusicState): void {
    const changed = this.state.scene !== state.scene;
    this.state = state;
    if (changed && this.active) this.switchTo(state.scene);
    this.mix();
  }

  duck(duration: number): void {
    const now = this.ctx.currentTime;
    this.bus.gain.cancelScheduledValues(now);
    this.bus.gain.setTargetAtTime(.48, now, .06);
    this.bus.gain.setTargetAtTime(1, now + duration, .24);
  }

  private switchTo(scene: ScoreId): void {
    this.pending?.abort();
    this.pending = null;
    const previous = this.voice?.scene === scene ? this.voice : null;
    const url = scoreUrl(scene, 'base');
    if (!url) { this.fadeOut(); return; }

    const request = new AbortController();
    this.pending = request;
    const base = previous ? Promise.resolve(previous) : loadBuffer(this.ctx, url, request.signal).then(buffer => {
      if (request.signal.aborted || this.pending !== request) return null;
      const period = buffer.duration - LOOP_PAD * 2;
      if (period <= 0) throw new Error('Invalid score loop');
      this.fadeOut();
      const bus = this.ctx.createGain();
      const now = this.ctx.currentTime;
      bus.gain.setValueAtTime(0, now);
      bus.gain.linearRampToValueAtTime(1, now + .85);
      bus.connect(this.bus);
      const voice: ScoreVoice = { scene, bus, started: now + .025, period, parts: {} };
      this.voice = voice;
      this.attach(voice, 'base', buffer);
      return voice;
    }).catch(() => {
      if (this.pending === request) this.fadeOut();
      return null;
    });
    const layers = stems.slice(1).map(async stem => {
      const url = scoreUrl(scene, stem);
      if (!url || previous?.parts[stem]) return;
      try {
        const [voice, buffer] = await Promise.all([base, loadBuffer(this.ctx, url, request.signal)]);
        if (voice && this.voice === voice && !request.signal.aborted && Math.abs(buffer.duration - LOOP_PAD * 2 - voice.period) < .002) {
          this.attach(voice, stem, buffer);
        }
      } catch {
        // A missing layer leaves the base song running.
      }
    });
    void Promise.all([base, ...layers]).then(() => { if (this.pending === request) this.pending = null; });
  }

  private attach(voice: ScoreVoice, stem: Stem, buffer: AudioBuffer): void {
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    const target = scoreLevels(this.state)[stem];
    const when = Math.max(voice.started, this.ctx.currentTime + .025);
    joinLoop(buffer, voice.period);
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = LOOP_PAD;
    source.loopEnd = LOOP_PAD + voice.period;
    source.connect(gain);
    gain.connect(voice.bus);
    gain.gain.value = stem === 'base' ? target : 0;
    source.start(when, LOOP_PAD + (when - voice.started) % voice.period);
    if (stem !== 'base') gain.gain.setTargetAtTime(target, when, .27);
    voice.parts[stem] = { source, gain: gain.gain, target };
  }

  private mix(): void {
    const voice = this.voice;
    if (!voice || voice.scene !== this.state.scene) return;
    const levels = scoreLevels(this.state);
    for (const stem of stems) {
      const part = voice.parts[stem], target = levels[stem];
      if (!part || part.target === target) continue;
      const now = this.ctx.currentTime;
      part.gain.cancelScheduledValues(now);
      part.gain.setTargetAtTime(target, now, target > part.target ? .24 : .42);
      part.target = target;
    }
  }

  private fadeOut(): void {
    const voice = this.voice;
    if (!voice) return;
    this.voice = null;
    const now = this.ctx.currentTime;
    const gain = voice.bus.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(gain.value, now);
    }
    gain.linearRampToValueAtTime(0, now + .71);
    for (const part of Object.values(voice.parts)) {
      part.source.onended = () => { part.source.disconnect(); };
      part.source.stop(now + .75);
    }
    const base = voice.parts.base;
    if (base) base.source.onended = () => { base.source.disconnect(); voice.bus.disconnect(); };
  }
}
