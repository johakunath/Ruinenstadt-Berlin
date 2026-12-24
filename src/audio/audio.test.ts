import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameAudio } from './audio';
import { FX, MELODIC_IDS, renderEffect, SoundEffects, Synth } from './sfx';
import { Music, SCORE_URL, scoreForMap, scoreLevels, scoreUrl, titleMusic } from './music';
import { joinLoop } from './loop';
import { FX_INDEX } from './fx-index';
import { RenderedEffects, recorded } from './rendered-effects';
import { ENEMIES } from '../data/enemies';
import { LINES } from '../data/lines';
import { POWER_BY_ID } from '../data/powers';
import { MAP_NAME, type MapId } from '../ui/maps';
import type { SimEvent } from '../sim/types';

// Minimal WebAudio graph fake: verify routing/lifecycle without pretending to hear the output.
function audioContext(): AudioContext {
  const param = () => ({ value: 0, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), cancelAndHoldAtTime: vi.fn() });
  const node = () => {
    const n = { connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), gain: param(), frequency: param(), Q: param(), detune: param(), playbackRate: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), pan: param() };
    n.connect.mockImplementation(() => n);
    return n;
  };
  return {
    currentTime: 0, sampleRate: 8000, state: 'running', destination: node(),
    createGain: vi.fn(node), createBiquadFilter: vi.fn(node), createOscillator: vi.fn(node), createBufferSource: vi.fn(node),
    createDynamicsCompressor: vi.fn(node), createConvolver: vi.fn(node), createStereoPanner: vi.fn(node),
    createBuffer: vi.fn((channels: number, length: number) => {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (c: number) => data[c], length };
    }), decodeAudioData: vi.fn(async () => ({ duration: 40.5 })), resume: vi.fn(() => Promise.resolve()), close: vi.fn(() => Promise.resolve()),
  } as unknown as AudioContext;
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('2D audio port', () => {
  it.each(Object.keys(FX) as (keyof typeof FX)[])('renders %s to finite non-silent bounded PCM', id => {
    const data = renderEffect(FX[id], 44100);
    expect(data.length).toBeGreaterThan(100);
    expect(data.every(Number.isFinite)).toBe(true);
    expect(data.some(n => Math.abs(n) > .01)).toBe(true);
    expect(data.every(n => Math.abs(n) <= 1)).toBe(true);
    expect(Math.abs(data[data.length - 1]!)).toBeLessThan(.01);
  });

  it('renders all exported effects and melodic cues; caches three takes or one on Leistung', () => {
    const ctx = audioContext(), master = ctx.createGain(), send = ctx.createGain();
    const effects = new SoundEffects(new Synth(ctx, master, send));
    const spy = vi.mocked(ctx.createBuffer);
    spy.mockClear();
    effects.play('swing'); expect(spy).toHaveBeenCalledTimes(3);
    effects.play('swing'); expect(spy).toHaveBeenCalledTimes(3);
    effects.setEco(true); effects.play('swing'); expect(spy).toHaveBeenCalledTimes(4);
    for (const id of [...Object.keys(FX), ...MELODIC_IDS] as Parameters<SoundEffects['play']>[0][]) expect(() => effects.play(id)).not.toThrow();
    expect(() => effects.play('pick', 3)).not.toThrow();
  });

  it('maps each sound-bearing event without moving its timing', () => {
    const audio = new GameAudio(), play = vi.spyOn(audio, 'play').mockImplementation(() => {}), growl = vi.spyOn(audio, 'growl');
    const hit = { type: 'hit', id: 1, x: 0, z: 0, dx: 1, dz: 0, weight: 'light', killed: true, damage: 1 } as const;
    const cases: [SimEvent, string[]][] = [
      [{ type: 'swing', attack: 'light1', weight: 'light' }, ['swing']],
      [{ type: 'swing', attack: 'light3', weight: 'heavy' }, ['heavy']],
      [hit, ['hit', 'kill']], [{ ...hit, critical: true }, ['crit', 'kill']], [{ ...hit, killed: false }, ['hit']],
      [{ type: 'dodge' }, ['dash']],
      [{ type: 'playerHit', x: 0, z: 0, dx: 1, dz: 0, damage: 1, hp: 99, by: '' }, ['hurt']],
      [{ type: 'encounterStart', index: 0, hp: 100 }, ['horn']], [{ type: 'waveStart', index: 0, wave: 0, waves: 1 }, ['horn']],
      [{ type: 'encounterClear', index: 0, heal: 30 }, ['bell', 'heal']], [{ type: 'encounterClear', index: 0, heal: 0 }, ['bell']],
      [{ type: 'zoneClear', zone: 0 }, ['bell']], [{ type: 'victory' }, ['win']],
    ];
    for (const [event, expected] of cases) { play.mockClear(); audio.onEvent(event); expect(play.mock.calls.map(c => c[0])).toEqual(expected); }
    audio.onEvent({ type: 'enemyWindup', id: 1 }); expect(growl).toHaveBeenCalledOnce();
    play.mockClear(); audio.onEvent({ type: 'playerDie' }); expect(play).not.toHaveBeenCalled(); // Without the rendered bank only the fatal hit plays.
  });

  it('falls back to the original effects for elemental cues and times the Fallhammer at release', () => {
    const audio = new GameAudio(), play = vi.spyOn(audio, 'play').mockImplementation(() => {});
    audio.onEvent({ type: 'ability', id: 'fall', name: 'Fallhammer', ultimate: false });
    expect(play.mock.calls.map(call => call[0])).toEqual(['heavy']);
    audio.onEvent({ type: 'abilityFire', id: 'fall', x: 0, z: 0 });
    audio.onEvent({ type: 'bolt', x0: 0, z0: 0, x1: 1, z1: 1 });
    audio.onEvent({ type: 'shock', kind: 'acid', x: 0, z: 0, radius: 2 });
    audio.onEvent({ type: 'ignite', id: 1, x: 0, z: 0 });
    expect(play.mock.calls.map(call => call[0])).toEqual(['heavy', 'boom', 'zap', 'spit', 'ignite']);
  });

  it('keeps mute, music toggles, start and dispose independent; computed tones only once the bank failed', async () => {
    vi.useFakeTimers();
    const ctx = audioContext();
    const userActivation = { hasBeenActive: false };
    vi.stubGlobal('window', { AudioContext: function () { return ctx; }, navigator: { userActivation } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
    const musicStart = vi.spyOn(Music.prototype, 'start'), musicStop = vi.spyOn(Music.prototype, 'stop');
    const effectsPlay = vi.spyOn(SoundEffects.prototype, 'play');
    const audio = new GameAudio();
    audio.setMusic(false); audio.setEco(true);
    audio.start();
    expect(ctx.createGain).not.toHaveBeenCalled();
    userActivation.hasBeenActive = true;
    audio.start();
    expect(musicStart).not.toHaveBeenCalled();
    audio.play('swing'); expect(effectsPlay).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(0);
    audio.play('swing'); expect(effectsPlay).toHaveBeenCalledOnce();
    audio.setMusic(true); expect(musicStart).toHaveBeenCalledOnce();
    audio.setVolume(0); expect(musicStop).toHaveBeenCalled();
    audio.play('swing'); expect(effectsPlay).toHaveBeenCalledOnce();
    audio.setVolume(.5); expect(musicStart).toHaveBeenCalledTimes(2);
    audio.start(); expect(ctx.resume).toHaveBeenCalledOnce();
    audio.dispose(); expect(ctx.close).toHaveBeenCalledOnce(); expect(vi.getTimerCount()).toBe(0);
  });
});

describe('authored score and effects', () => {
  it('ships a separate score for every playable map, tunnel route, and the menu', () => {
    const maps = (Object.keys(MAP_NAME) as MapId[]).filter(map => map !== 'tunnel').map(map => scoreForMap(map, 0));
    const scenes = ['menu' as const, ...maps, ...LINES.map((_, line) => scoreForMap('tunnel', line))];
    expect(new Set(scenes).size).toBe(scenes.length);
    for (const scene of scenes) {
      expect(scoreUrl(scene, 'base')).toBeTruthy();
      for (const part of ['combat', 'boss'] as const) {
        expect(!!scoreUrl(scene, part)).toBe(scene !== 'menu' && scene !== 'lager');
      }
    }
    expect(Object.keys(SCORE_URL)).toHaveLength(scenes.length * 3 - 4);
  });

  it('has a cue for each boss and every active power', () => {
    const bosses = Object.values(ENEMIES).filter(def => def.boss).map(def => def.kind).sort();
    const stings = Object.entries(FX_INDEX).filter(([, [bank]]) => bank === 'bosses').map(([id]) => id).sort();
    expect(stings).toEqual(bosses);
    for (const power of Object.keys(POWER_BY_ID)) expect('ability-' + power in FX_INDEX).toBe(true);
  });

  it('has a recording for every effect, with several takes where a sound repeats quickly', () => {
    for (const id of [...Object.keys(FX), ...MELODIC_IDS] as Parameters<typeof recorded>[0][]) expect(recorded(id), id).toBeTruthy();
    for (const cue of ['swing-blade', 'swing-hammer', 'swing-spear', 'swing-sling', 'hit-blade', 'hit-hammer', 'hit-spear', 'hit-sling', 'kill',
      'foot-pavement', 'foot-earth', 'foot-wet', 'foot-metal', 'growlWalker', 'growlRunner'] as const) expect(FX_INDEX[cue][1].length, cue).toBeGreaterThan(2);
    // No two takes share a stretch of their bank.
    const ends: Record<string, number> = {};
    for (const [bank, takes] of Object.values(FX_INDEX)) for (const [first, count] of takes) {
      expect(first).toBeGreaterThan(ends[bank] ?? 0);
      ends[bank] = first + count;
    }
  });

  it('never plays the same take twice in a row', async () => {
    const ctx = audioContext(), rendered = new RenderedEffects(ctx, ctx.createGain());
    vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(4))));
    rendered.prepare('game');
    await vi.waitFor(() => { rendered.play('swing-blade', 0, 1); expect(ctx.createBufferSource).toHaveBeenCalled(); });
    for (let i = 0; i < 30; i++) rendered.play('swing-blade', 0, 1);
    const starts = vi.mocked(ctx.createBufferSource).mock.results.map(result => vi.mocked(result.value.start).mock.calls[0]![1]);
    expect(starts.length).toBeGreaterThan(30);
    for (let i = 1; i < starts.length; i++) expect(starts[i]).not.toBe(starts[i - 1]);
  });

  it('announces a run-up and a fuse with their own sound', () => {
    const audio = new GameAudio(), play = vi.spyOn(RenderedEffects.prototype, 'play').mockReturnValue(true);
    vi.stubGlobal('window', { AudioContext: function () { return audioContext(); } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
    audio.start();
    for (const kind of ['charge', 'lunge', 'fuse', 'summon'] as const) audio.onEvent({ type: 'enemySpecial', id: 1, kind, phase: 'wind' } as SimEvent);
    expect(play.mock.calls.map(call => call[0])).toEqual(['charge', 'charge', 'fuse', 'alert']);
    audio.dispose();
  });

  it('opens the combat and boss layers independently and softens the score on overlays', () => {
    const state = { ...titleMusic, scene: 'mitte' as const, fighting: true, enemies: 5 };
    expect(scoreLevels({ ...state, fighting: false })).toEqual({ base: .88, combat: 0, boss: 0 });
    expect(scoreLevels(state)).toMatchObject({ boss: 0 });
    expect(scoreLevels(state).combat).toBeGreaterThan(.45);
    expect(scoreLevels({ ...state, boss: true })).toMatchObject({ base: .73, boss: .76 });
    expect(scoreLevels({ ...state, boss: true, paused: true })).toEqual({ base: .50, combat: 0, boss: 0 });
  });

  it('joins a lossy stem to its decoded head preroll at the loop point', () => {
    const sampleRate = 1000, data = new Float32Array(1500);
    data.fill(.125, 224, 251);
    data.fill(.5, 1200, 1250);
    joinLoop({ sampleRate, numberOfChannels: 1, getChannelData: () => data } as unknown as AudioBuffer, 1);
    expect(data[1224]).toBe(.5);
    expect(data[1249]).toBe(data[250]);
  });

  it('aligns a late layer to the base clock and replaces the scene without stopping effects', async () => {
    const ctx = audioContext(), master = ctx.createGain(), music = new Music(ctx, master);
    let resolveCombat!: (response: Response) => void;
    const combatFetch = new Promise<Response>(resolve => { resolveCombat = resolve; });
    const fetch = vi.fn(async (url: string) => url === scoreUrl('hof', 'combat') ? combatFetch : new Response(new Uint8Array(4)));
    vi.stubGlobal('fetch', fetch);

    music.tick({ scene: 'hof', enemies: 5, fighting: true, boss: true });
    music.start(); music.start();
    await vi.waitFor(() => expect(ctx.createBufferSource).toHaveBeenCalledTimes(2));
    expect(fetch).toHaveBeenCalledTimes(3);
    const [base] = vi.mocked(ctx.createBufferSource).mock.results.map(result => result.value);
    expect(base?.start).toHaveBeenCalledWith(.025, .25);
    expect(base?.loopStart).toBe(.25);
    expect(base?.loopEnd).toBe(40.25);

    Object.defineProperty(ctx, 'currentTime', { value: 3, configurable: true });
    resolveCombat(new Response(new Uint8Array(4)));
    await vi.waitFor(() => expect(ctx.createBufferSource).toHaveBeenCalledTimes(3));
    const combat = vi.mocked(ctx.createBufferSource).mock.results[2]!.value;
    expect(combat.start).toHaveBeenCalledWith(3.025, 3.25);

    music.tick(titleMusic);
    await vi.waitFor(() => expect(ctx.createBufferSource).toHaveBeenCalledTimes(4));
    expect(base?.stop).toHaveBeenCalledWith(3.75);
    expect(master.disconnect).not.toHaveBeenCalled();
    music.stop();
  });

  it('does not let a pending score restart after music is toggled off', async () => {
    const ctx = audioContext(), music = new Music(ctx, ctx.createGain());
    let release!: (response: Response) => void;
    const fetch = vi.fn(() => new Promise<Response>(resolve => { release = resolve; }));
    vi.stubGlobal('fetch', fetch);
    music.start();
    music.stop();
    release(new Response(new Uint8Array(4)));
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(ctx.decodeAudioData).not.toHaveBeenCalled();
    expect(ctx.createBufferSource).not.toHaveBeenCalled();
    expect(fetch.mock.calls).toHaveLength(1);
  });
});

it('attenuates distant enemy cues and keeps stereo pan bounded', async()=>{
  const {spatialAudio}=await import('./audio');
  expect(spatialAudio(0,0)).toEqual({volume:1,pan:0});
  expect(spatialAudio(8,0).volume).toBeCloseTo((1-8/(650/30))**2);
  expect(spatialAudio(650/30,0).volume).toBe(0);
  expect(spatialAudio(50,0)).toEqual({volume:0,pan:.6});
  expect(spatialAudio(-8,0).pan).toBeLessThan(0);
});

it('beats under 30 % life every 0.9 s (2D heartbeat)', async()=>{
  const {heartbeat}=await import('./audio');
  expect(heartbeat(0,.1,.5).beat).toBe(false);
  let t=0,n=0;
  for(let i=0;i<180;i++){const h=heartbeat(t,1/60,.2);t=h.timer;if(h.beat)n++;}
  expect(n).toBe(4);
});

describe('S3 boss voices', async () => {
  const { pickVoice, markVoice, voiceMemory, voiceTrigger, SIGNATURE, VOICE_URL, VOICE_TRIGGERS, VOICE_GAP, START_WINDOW } = await import('./voices');
  const wind = (kind: string, id = 1): SimEvent => ({ type: 'enemySpecial', id, kind: kind as never, phase: 'wind', x: 0, z: 0 });
  const go = (kind: string, id = 1): SimEvent => ({ type: 'enemySpecial', id, kind: kind as never, phase: 'go', x: 0, z: 0 });
  const windup = (id = 1): SimEvent => ({ type: 'enemyWindup', id });
  const rage = (id = 1): SimEvent => ({ type: 'bossRage', id, name: '' });
  const ready = () => true;

  it('has all three clips for every boss with a signature special, and no stray clips', () => {
    const kinds = Object.keys(SIGNATURE);
    expect(kinds.length).toBe(17); // M17: Der Zeitwart
    expect(Object.keys(VOICE_URL).sort()).toEqual(kinds.flatMap(k => VOICE_TRIGGERS.map(t => `${k}-${t}`)).sort());
  });

  it('asks for start on the first act, then the signature special in its phase, rage once', () => {
    expect(voiceTrigger(windup(), 'tuersteher', new Set())).toBe('start');
    expect(voiceTrigger(wind('summon'), 'tuersteher', new Set())).toBe('start');
    const said = new Set(['start'] as const);
    expect(voiceTrigger(wind('summon'), 'tuersteher', said)).toBeNull(); // Spoken with the note on `go`.
    expect(voiceTrigger(go('summon'), 'tuersteher', said)).toBe('special');
    expect(voiceTrigger(go('shove'), 'tuersteher', said)).toBeNull();
    expect(voiceTrigger(wind('charge'), 'schaffner', said)).toBe('special');
    expect(voiceTrigger(rage(), 'tuersteher', said)).toBe('rage');
    expect(voiceTrigger(rage(), 'tuersteher', new Set(['start', 'rage'] as const))).toBeNull();
    expect(voiceTrigger({ type: 'spawn', id: 1 }, 'tuersteher', new Set())).toBeNull();
  });

  it('keeps 4 s per boss, one line at a time, each trigger once', () => {
    const m = voiceMemory();
    expect(pickVoice(m, 1, 'grenzer', windup(), 0, ready)).toBe('start'); markVoice(m, 1, 'start', 0, 1.5);
    expect(pickVoice(m, 1, 'grenzer', go('summon'), 2, ready)).toBeNull(); // Under VOICE_GAP.
    expect(pickVoice(m, 2, 'tuersteher', windup(2), 1, ready)).toBeNull(); // Another boss still speaking.
    expect(pickVoice(m, 2, 'tuersteher', windup(2), 1.6, ready)).toBe('start'); markVoice(m, 2, 'start', 1.6, 1.4);
    expect(pickVoice(m, 1, 'grenzer', go('summon'), VOICE_GAP, ready)).toBe('special'); markVoice(m, 1, 'special', VOICE_GAP, 1);
    expect(pickVoice(m, 1, 'grenzer', go('summon'), 20, ready)).toBeNull(); // Said once.
    expect(pickVoice(m, 1, 'grenzer', windup(), 20, ready)).toBeNull();
    expect(pickVoice(m, 1, 'grenzer', rage(), 21, ready)).toBe('rage');
  });

  it('retries a line that could not play; drops a late start; skips clips not loaded', () => {
    const m = voiceMemory();
    expect(pickVoice(m, 1, 'dirigent', windup(), 0, () => false)).toBeNull(); // Clip still loading.
    expect(pickVoice(m, 1, 'dirigent', windup(), START_WINDOW + 0.1, ready)).toBeNull(); // Start too late now.
    expect(pickVoice(m, 1, 'dirigent', go('roar'), START_WINDOW + 0.2, ready)).toBe('special');
    expect(pickVoice(m, 3, 'feldwebel', { type: 'spawn', id: 3 }, 0, ready)).toBeNull();
    expect(pickVoice(m, 3, 'feldwebel', windup(3), 30, ready)).toBe('start'); // The window opens at the first act, not the spawn.
  });
});
