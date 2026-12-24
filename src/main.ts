import { AbilitiesUi } from './ui/abilities';
import { TradeUi } from './ui/trade';
import { heroLook } from './data/hero-look';
import { weaponModel } from './render/weapons';
import { InventoryUi } from './ui/inventory';
import { Menu } from './ui/menu';
import { CampUi } from './ui/camp';
import { IntroUi } from './ui/intro';
import { endExpedition } from './sim/camp';
import { startEndless } from './sim/director';
import { isUpgrade } from './sim/items';
// Game loop: fixed 60 Hz sim steps, interpolated rendering, input polled every frame. Loaded by
// boot.ts from the start screen (U3); `ready` resolves once the renderer is up.
import { gameAudio as audio, type FootSurface } from './audio/audio';
import { scoreForMap, titleMusic } from './audio/music';
import { Input } from './input/input';
import { GO_KEY, onSteamDeck, reloadWith, RESUME_KEY } from './options';
import { opts, settingHooks } from './ui/settings';
import { optionsScreen } from './ui/options-screen';
import { startScreen } from './ui/start';
import { LOOK } from './render/looks';
import { PROFILES } from './render/profile';
import { GameRenderer } from './render/renderer';
import { setLoadout } from './sim/loadout';
import { debugGear } from './sim/debug-gear';
import { createSim, stepSim } from './sim/sim';
import { DT, type Sim } from './sim/types';
import { Ui } from './ui/ui';
import { campPlaceAt } from './data/camp-map';
import { campOpen, stopName } from './data/lines';
import { NetBoard, type NetGo } from './ui/netboard';
import { STATIONS } from './data/camp';
import { siteLevel } from './sim/camp';
import { LiftCurtain } from './ui/turm-curtain';
import { EndingCard } from './ui/turm-ending';
import { skyFor, zoneSkies } from './render/sky';
import { MAP_SUB, wonLink, type MapId } from './ui/maps';
import { areaAt } from './data/map';
import { pickIsHere, titleNet } from './ui/title-net';
import { Minimap } from './ui/minimap';
import { keepBrokenSave } from './save';
import { Telemetry, VERSION } from './telemetry';
import { LootLabels } from './ui/loot-labels';
import { DamageNumbers } from './ui/damage-numbers';
import { groundY } from './render/ground';
import { spawnDebugDrops } from './sim/loot';
import { talkTo } from './sim/runcontent';
import { TalkPrompt } from './ui/talk';
import type { DifficultyId } from './data/difficulty';
import { cloudSave } from './cloud';
import { profileOf, simFromSave } from './sim/save';
// The orchestration layer (`src/game/`), imported last so the modules above keep their evaluation order.
import { firstBannerSub, selectSession, bossesFor, femalesFor, humansFor, mechsFor, mobsFor, type Phase } from './game/session';
import { checkpoint, SaveStore } from './game/persistence';
import { deathLine, RunStats } from './game/run-stats';
import { LootExit } from './game/loot-exit';
import { drainEvents as drain, type EventContext } from './game/events';
import { ExpeditionHud, liveMapSvg, perfText, readInput, SlowHint } from './game/hud';
import { RevealPause } from './game/reveal';
import { installGameHook } from './game/debug-hook';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const input = new Input(canvas);
// The Steam Deck plays with its controller: pad labels and aim assist from the start (Johannes, 2026-11-25).
if (onSteamDeck()) input.device = 'gamepad';
const abilitiesUi = new AbilitiesUi(input);
/** M13b: the trade screen of a Späti or a trader (layout C, tabs Waren, Segen, Verkaufen). */
const tradeUi = new TradeUi(input);
/** Starts a trade with whoever is in reach; the loop then pauses on `content.tradeOpen`. */
function talk(): void {
  if (isCamp) { campAct(); return; }
  if (phase === 'play' && !menu.isOpen && talkTo(sim)) { input.clear(); drainEvents(); }
}
const talkPrompt = new TalkPrompt(() => talk());
input.onTalk = talk;
abilitiesUi.onChoose = () => { input.clear(); saveNow(true); };
tradeUi.onClose = () => { input.clear(); saveNow(true); };

// What this page plays (`?map`, `?line`): map, level and the flags derived from them.
const session = selectSession(opts);
const { map, level, isTunnel, isCamp, line, mapId, winText, persist, mapName } = session;
const mapScore = { scene: scoreForMap(mapId, line), fighting: false, enemies: 0, boss: false };
/** M17: the dark cut of the lift ride, on the tower only. */
const liftCurtain = map?.def.decks ? new LiftCurtain() : null;
/** M17: the ending card after the choice at the main switch. */
const endingCard = map?.def.decks ? new EndingCard() : null;
/** The save: loaded here (a checkpoint of another map is set aside); every write goes through it. */
const saves = new SaveStore(persist, mapName, level);
// The start screen may have changed it before the game loaded; a waiting checkpoint keeps its own.
let difficulty: DifficultyId = saves.save?.run ? saves.save.difficulty : startScreen().difficulty;
// Cloud save (Q6/M6b): started by the boot on the title screen (`src/boot.ts`); the game only queues uploads.
saves.cloud = cloudSave();
const freshSim = (): Sim => saves.freshSim({ seed: opts.seed, stress: opts.stress, level, startAt: opts.startAt, spawn: opts.spawn }, difficulty);
let sim: Sim = freshSim();
let phase: Phase = 'title';
let wonFor = -1;
const lootUi = new LootLabels();
const dmgNums = new DamageNumbers();
/** The exit warning, the loot search and the chips of the freed map. */
const loot = new LootExit({ input, sim: () => sim, playing: () => phase === 'play', showWon, explore, again, toCamp, toNextMap });
const { exitChip } = loot;
/** The run's stat lines, the fight reward and the death summary. */
const stats = new RunStats();

/** Seconds between the last boss's fall and the end screen. */
const WON_DELAY = 6;
function showWon(): void {
  phase = 'won';
  wonFor = -1;
  saveNow(false); // loot collected after the last encounter and gear changes while exploring
  input.enabled = false;
  input.clear();
  ui.showWon(sim.kills);
  const fell = sim.player.state === 'dead';
  document.getElementById('won-stats')!.innerHTML = (fell ? '<div class="death-by">Nach dem Sieg gefallen</div>' : '') + stats.endStats(sim, level, true);
  (document.getElementById('won-endless') as HTMLButtonElement).hidden = !level || isTunnel || sim.run.endless !== undefined || fell;
  document.getElementById('won-explore')!.hidden = fell;
  document.getElementById('won-title')!.textContent = winText;
  const t = document.getElementById('won-tunnel')!, link = wonLink(mapId, line, sim.inventory.camp?.freed ?? []);
  t.hidden = !level || !link;
  if (link) t.innerHTML = link.html;
  showCampButtons();
  // Playtest 2026-11-18: the way on is the red button: the camp once it is open, else the next map;
  // Weiter erkunden comes after it, Nochmal is gone.
  const camp = document.getElementById('won-camp')!;
  camp.classList.toggle('primary', !camp.hidden);
  t.classList.toggle('primary', camp.hidden && !t.hidden);
  exitChip.hidden = true;
}
/** M19: the tunnel opens once Köpenick is freed; M15: Xhain once the tunnel is cleared; M20: the camp with the S3. */
function goMap(to: MapId, toLine = 0): void { saveProfile(); reloadWith({ map: to, line: toLine }); }
/** The map this victory opens (Köpenick when there is none). */
function toNextMap(): void {
  const link = wonLink(mapId, line, sim.inventory.camp?.freed ?? []);
  goMap(link?.to ?? 'koepenick', link?.line ?? 0);
}
/** M20: the camp is out of reach until the S3 is cleared (Johannes, 2026-11-18): no button leads there before. */
function showCampButtons(): void {
  const open = campOpen(sim.inventory.camp?.freed);
  for (const id of ['open-camp', 'won-camp', 'dead-camp']) document.getElementById(id)!.hidden = !open;
}
// Leaving the map from the victory screen: the same loot warning as Nochmal and Ins Lager (Codex review).
document.getElementById('won-tunnel')!.addEventListener('click', () => {
  if (loot.ask('map')) return;
  toNextMap();
});
/** M19/M15: the title's map buttons (tunnel after Köpenick, Xhain after the tunnel). */
function showTunnelButton(): void {
  // Layout 2A (Johannes 2026-11-18): the network map on the title replaces the map buttons.
  titleNet().show(sim.inventory.camp?.freed ?? []);
  startScreen().setTarget(titleNet().label() || null);
  showCampButtons();
}

for (const id of ['go-tunnel', 'go-xhain']) document.getElementById(id)!.addEventListener('click', (e) => goMap(((e.currentTarget as HTMLElement).dataset.to as MapId | undefined) ?? 'koepenick'));
/** Stay in the freed district: walk, loot, break things, test the build. */
function explore(): void {
  document.getElementById('won')!.hidden = true;
  document.getElementById('pause-finish')!.hidden = false;
  // Playtest 2026-11-18: a visible way out while exploring (the loot chip takes its place while searching).
  exitChip.hidden = loot.mode === 'search';
  phase = 'play';
  wonFor = -1;
  input.enabled = true;
  input.clear();
}
/** A new run through the district with the gear the hero has. */
function again(): void {
  loot.reset();
  sim = createSim({ difficulty: sim.difficulty, seed: (opts.seed += 1), stress: opts.stress, level, equipment: sim.equipment, statContext: profileOf(sim).statContext, inventory: sim.inventory });
  renderer?.reset(sim);
  start();
}
/** Everything back to the start: gear, Schrott, checkpoint. The telemetry id stays. */
export function newGame(): void {
  if (!renderer) return;
  // A wiped save keeps no other map's checkpoint either (Codex review).
  saves.wipe();
  sim = createSim({ seed: (opts.seed += 1), stress: opts.stress, level, difficulty });
  renderer.reset(sim);
  ui.setResume(null, difficulty);
  saves.writeFresh(sim);
  start();
}
/** U2 Expedition abbrechen: the run ends as a loss, back to the title; gear and Schrott stay. */
function abortRun(): void {
  optionsScreen().close();
  menu.close();
  if (isCamp) { goMap('koepenick'); return; }
  telemetry.end('quit');
  endExpedition(sim, false);
  saveNow(false);
  phase = 'title';
  input.enabled = false;
  input.clear();
  loot.reset();
  sim = createSim({ difficulty: sim.difficulty, seed: (opts.seed += 1), stress: opts.stress, level, equipment: sim.equipment, statContext: profileOf(sim).statContext, inventory: sim.inventory });
  renderer?.reset(sim);
  ui.setResume(resumeLabel(), difficulty);
  ui.showTitle(); showTunnelButton();
}
let deadFor = 0;
let renderer: GameRenderer | null = null;

const telemetry = new Telemetry(opts.telemetry, opts.autostart);

/** Title › Spielen: a new run keeps the hero's gear but drops the old checkpoint. */
function playNow(): void {
  sim.difficulty = difficulty;
  if (saves.dropRun(difficulty)) ui.setResume(null, difficulty);
  // The run starts from the profile as it is now (camp purchases: garden, Lazarett, Funkmast act in createSim).
  sim = createSim({ difficulty, seed: (opts.seed += 1), stress: opts.stress, level, spawn: opts.spawn, equipment: sim.equipment, statContext: profileOf(sim).statContext, inventory: sim.inventory });
  renderer?.reset(sim);
  start();
}
const intro = new IntroUi(() => sim, () => { if (phase === 'title') saveProfile(); });
const ui = new Ui(opts, {
  onPlay: () => {
    if (!pickIsHere()) { if (titleNet().canRide()) { saveProfile(); titleNet().rideSelected(); } return; }
    // M17: the intro cards come once, before the first run.
    if (!intro.seen('intro') && !opts.autostart) { intro.showIntro(() => playNow()); return; }
    playNow();
  },
  onResume: () => {
    const save = saves.save;
    if (!save?.run) return;
    try { sim = simFromSave(save, { seed: save.run.rng, stress: 0, level }, true); } catch (err) {
      // The checkpoint does not load (the profile did, at start-up): keep its text, drop the run, hide the dead button.
      console.warn('Save unbrauchbar', err);
      keepBrokenSave();
      saves.dropRun(difficulty);
      ui.setResume(null, difficulty);
      return;
    }
    renderer?.reset(sim);
    start(true);
  },
  onDifficulty: (id) => {
    if (saves.save?.run) return;
    difficulty = id;
    sim.difficulty = id;
    ui.setDifficulty(id);
  },
  onRetry: () => {
    // Endless mode has no checkpoint: a fall ends it, the next run starts from the beginning.
    if (sim.run.endless !== undefined) { endExpedition(sim, false); again(); return; }
    sim = createSim({ difficulty: sim.difficulty, seed: (opts.seed += 1), stress: opts.stress, level, startAt: checkpoint(level, sim), equipment: sim.equipment, statContext: profileOf(sim).statContext, inventory: sim.inventory });
    renderer?.reset(sim);
    start();
  },
  onMenu: () => input.onMenu(),
}, input);

// U3: live effects of the settings (start screen and options screen share them, `ui/settings.ts`).
settingHooks.perf = (on) => ui.showPerf(on);
settingHooks.eco = (on) => { FRAME_MS = 1000 / (on ? 30 : 60); renderer?.setEco(on); };
settingHooks.telemetry = (on) => { telemetry.enabled = on; };
settingHooks.profile = (id) => {
  // Materials and render targets are built once, so a new profile needs a reload. In a run it goes
  // straight back in: the checkpoint is written (mid-fight the last one stays, as with Hauptmenü).
  if (phase === 'play' && persist) {
    if (sim.run.phase === 'fight' || sim.run.endless !== undefined) saveProfile(); else saveNow(true);
    try { sessionStorage.setItem(RESUME_KEY, '1'); } catch { /* lands on the title */ }
  }
  reloadWith({ profile: id });
};

const inventory = new InventoryUi(() => sim);
// U1: one pause menu with tabs (2D layout). The sim does not step while it is open.
const menu = new Menu({
  sim: () => sim,
  inRun: () => phase === 'play',
  where: () => {
    const enc = level?.encounters[Math.min(sim.run.index, level.encounters.length - 1)];
    return level && enc ? `${level.zones[enc.zone]?.name ?? mapName} · Kampf ${Math.min(sim.run.index + 1, level.encounters.length)}/${level.encounters.length}` : mapName;
  },
  mapSvg: () => (map ? liveMapSvg(map, sim) : null),
  onToggle: (open) => {
    // Gear changes between fights are kept; during a wave they wait for its checkpoint.
    if (!open && phase === 'play' && sim.run.phase === 'travel') saveNow(true);
    else if (!open && sim.run.phase === 'won') saveNow(false);
    input.enabled = phase === 'play' && !open;
    input.clear();
  },
  options: () => optionsScreen().open(),
  blocked: () => optionsScreen().isOpen,
}, inventory);
optionsScreen().onClose = () => menu.resetPad();
// Optionen › Steuerung and the play screen labels show the same device, both ways (playtest 2026-11-25).
optionsScreen().currentDevice = () => !input.used ? null : input.device === 'gamepad' ? 'pad' : input.device === 'touch' ? 'touch' : 'key';
optionsScreen().onDevice = (d) => {
  if (d === 'pad') input.device = 'gamepad';
  else if (d === 'touch') input.device = 'touch';
  else if (input.device !== 'mouse') input.device = 'keyboard';
};
if (optionsScreen().picked) optionsScreen().onDevice(optionsScreen().picked!);
input.onInventory = () => { if (phase === 'play' && !tradeUi.open) menu.toggle('inv'); };
// M13: the camp between expeditions, from the title and the victory screen.
const camp = new CampUi(() => sim, () => { saveProfile(); ui.setResume(resumeLabel(), difficulty); if (isCamp && phase === 'play') { input.enabled = true; input.clear(); } });
document.getElementById('open-camp')!.addEventListener('click', () => { if (isCamp) startCamp(); else goMap('lager'); });
document.getElementById('won-camp')!.addEventListener('click', () => {
  // Leaving the freed district for the camp ends the run (same loot warning as Nochmal).
  if (loot.ask('camp')) return;
  toCamp();
});
/** Back to the title with the camp open: a fresh run waits, gear and Schrott stay. */
function toCamp(): void {
  // M20: the camp is its own page (the walkable station).
  if (!isCamp) { loot.mode = 'off'; goMap('lager'); return; }
  loot.reset();
  phase = 'title';
  input.enabled = false; input.clear();
  sim = createSim({ difficulty: sim.difficulty, seed: (opts.seed += 1), stress: opts.stress, level, equipment: sim.equipment, statContext: profileOf(sim).statContext, inventory: sim.inventory });
  renderer?.reset(sim);
  ui.setResume(resumeLabel(), difficulty);
  ui.showTitle(); showTunnelButton();
  camp.open();
}
// ---------------------------------------------------------------- M20 walkable camp
/** The ring the hero stands in. */
const campHere = (): ReturnType<typeof campPlaceAt> => (isCamp && map?.def.camp && phase === 'play' ? campPlaceAt(map.def.camp, sim.player.x, sim.player.z) : null);
const netBoard = new NetBoard((to: NetGo) => {
  // Straight into the run on the next page (boot presses Weiter or Losziehen there).
  try { sessionStorage.setItem(GO_KEY, 'play'); } catch { /* the title waits instead */ }
  goMap(to.map, to.map === 'tunnel' ? to.line : 0);
}, () => { input.enabled = phase === 'play'; input.clear(); });
function campAct(): void {
  const p = campHere();
  if (!p || menu.isOpen || camp.isOpen || netBoard.isOpen) return;
  input.clear();
  input.enabled = false;
  if (p.id === 'abfahrt') netBoard.open(sim.inventory.camp?.freed ?? []);
  else camp.open(p.id);
}
/** The prompt over the action arc: what the ring in reach opens. */
function campPrompt(): string | null {
  const p = campHere();
  if (!p) return null;
  if (p.id === 'abfahrt') return 'Zug · Netzplan';
  const st = STATIONS.find((t) => t.id === p.id)!;
  return siteLevel(sim, st.id) === 0 ? `${st.name} · Bauplatz` : st.name;
}
/** Enters the camp: no title, no fights; gear, Schrott and the camp's state come from the profile. */
function startCamp(): void {
  camp.close();
  phase = 'play';
  wonFor = -1;
  input.buffer.clear();
  input.enabled = true;
  ui.showGame();
  ui.setExpedition(false);
  ui.banner('S+U Warschauer Straße', 'Lager');
  audio.tick(0, mapScore);
  audio.start();
  if (opts.tp) { const p = sim.player; p.x = p.px = opts.tp.x; p.z = p.pz = opts.tp.z; }
}

input.onMap = () => { if (phase === 'play' && map && loot.mode !== 'search' && !optionsScreen().isOpen && !tradeUi.open) menu.toggle('karte'); };
document.getElementById('won-explore')!.addEventListener('click', explore);
// M18: endless waves around the hero after the district boss.
document.getElementById('won-endless')!.addEventListener('click', () => {
  document.getElementById('won')!.hidden = true;
  phase = 'play'; wonFor = -1;
  input.enabled = true; input.clear();
  startEndless(sim);
  ui.banner('Endlos', `Rekord: Welle ${sim.inventory.camp?.endlessBest ?? 0}`);
});
document.getElementById('dead-camp')!.addEventListener('click', () => { endExpedition(sim, false); toCamp(); });
document.getElementById('pause-finish')!.addEventListener('click', () => { optionsScreen().close(); menu.close(); showWon(); });
document.getElementById('version')!.textContent = `Ruinenstadt Berlin · ${VERSION}`;
// Hauptmenü (playtest 2026-11-16: the title was only reachable with F5): save, back to the title, Weiter resumes.
document.getElementById('to-title')!.addEventListener('click', () => {
  optionsScreen().close();
  menu.close();
  if (isCamp) { goMap('koepenick'); return; }
  // Mid-fight the last checkpoint stays; gear and Schrott are written with the profile.
  if (sim.run.phase === 'fight' || sim.run.endless !== undefined) saveProfile(); else saveNow(true);
  telemetry.end('quit');
  phase = 'title';
  input.enabled = false; input.clear();
  loot.reset();
  sim = freshSim();
  renderer?.reset(sim);
  ui.boss(null);
  ui.setResume(resumeLabel(), difficulty);
  ui.showTitle(); showTunnelButton();
});
// U2: abort the expedition as a loss after a second tap; gear and Schrott stay, the checkpoint goes.
{
  const b = document.getElementById('run-abort') as HTMLButtonElement;
  let armed = 0;
  b.addEventListener('click', () => {
    if (!armed || performance.now() - armed > 4000) { armed = performance.now(); b.textContent = 'Sicher? Erneut tippen'; return; }
    armed = 0; b.textContent = 'Abbrechen';
    abortRun();
  });
}
// "Ganz neu anfangen" asks once: the second click within a few seconds wipes the save.
{
  const b = document.getElementById('new-game') as HTMLButtonElement;
  let armed = 0;
  b.addEventListener('click', () => {
    const idle = '<b>Slot löschen</b><small>Nur dieser Slot: Ausrüstung, Schrott und Lager weg</small>';
    if (armed && performance.now() - armed < 4000) { b.innerHTML = idle; armed = 0; newGame(); return; }
    armed = performance.now();
    b.innerHTML = '<b>Wirklich? Slot löschen</b><small>Nochmal tippen</small>';
    setTimeout(() => { if (armed && performance.now() - armed >= 3900) { b.innerHTML = idle; armed = 0; } }, 4000);
  });
}
// Zoom in three levels (playtest 2026-11-17): Z cycles, the mouse wheel steps.
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'z' && !e.repeat && phase === 'play') renderer?.zoom(0); });
canvas.addEventListener('wheel', (e) => { if (phase === 'play') renderer?.zoom(Math.sign(e.deltaY)); }, { passive: true });
input.onZoom = (dir) => { if (phase === 'play') renderer?.zoom(dir); };
input.onMenu = () => {
  // The pad's Start while trading goes back like B (the trade screen is no pause).
  if (tradeUi.open) tradeUi.back();
  else if (optionsScreen().isOpen) optionsScreen().close();
  else if (menu.isOpen) menu.close();
  else if (phase === 'play') menu.open('inv');
  else if (phase === 'title' && startScreen().active()) optionsScreen().open();
};

const minimap = map ? new Minimap(map.def, map.lots, () => { if (phase === 'play') menu.open('karte'); }) : null;
/** Minimap, edge triangles, objective line and boss bar of an expedition. */
const hud = new ExpeditionHud(ui, minimap, winText, () => sim, () => renderer);

if (map) {
  ui.setExpedition(true);
  document.getElementById('title-sub')!.textContent = isTunnel && line > 0 ? `${map.def.name} · Richtung ${stopName(line + 1)}` : MAP_SUB[mapId];
} else {
  const sub = document.getElementById('title-sub');
  if (sub) sub.textContent = 'Köpenick · Hinterhof bei Nacht';
}

/** Wave checkpoint (B1) or, after the last encounter, the profile alone. */
function saveNow(withRun: boolean): void { saves.saveNow(sim, withRun); }
/** Camp changes at the title: the profile is written, a waiting checkpoint stays. */
function saveProfile(): void { saves.saveProfile(sim); }
function resumeLabel(): string | null { return saves.resumeLabel(); }
ui.setResume(resumeLabel(), difficulty);

function start(resumed = false): void {
  audio.tick(0, mapScore);
  audio.start();
  document.getElementById('pause-finish')!.hidden = true;
  exitChip.hidden = true;
  // Phones and tablets play in fullscreen (needs the tap that started the game; refused quietly elsewhere).
  if (matchMedia('(pointer: coarse)').matches && !document.fullscreenElement && !navigator.webdriver) void document.documentElement.requestFullscreen?.()?.catch(() => undefined);
  phase = 'play';
  deadFor = 0;
  wonFor = -1;
  loot.reset();
  ui.boss(null);
  if (level) {
    const enc = level.encounters[sim.run.index];
    const zone = enc ? level.zones[enc.zone] : undefined;
    if (zone) ui.banner(zone.name, resumed ? 'Weiter' : sim.run.index === 0 ? firstBannerSub(session) : 'Neustart', sim.wet ? 'Regen: Strom springt weiter, Feuer brennt kürzer.' : sim.shards ? 'Glas splittert: Wer zerspringt, trifft alle ringsum.' : '');
  }
  input.buffer.clear();
  input.enabled = true;
  ui.showGame();
  stats.markStart(sim);
  // Debug: ?tp=x,z beams the hero to a reported spot, ?god keeps her alive while looking.
  sim.god = opts.god;
  // Debug (WP4 step 5): ?gear= puts on legendaries and sets to look at their effects.
  if (opts.gear.length && !resumed) setLoadout(sim, { ...sim.equipment, ...debugGear(opts.gear) });
  if (opts.tp && !resumed) {
    const p = sim.player;
    p.x = p.px = opts.tp.x; p.z = p.pz = opts.tp.z;
  }
  // Debug: ?drops=N lays mixed drops round the hero (WP4 step 3 proof shots).
  if (opts.drops && !resumed) spawnDebugDrops(sim, opts.drops);
  // A checkpoint can resume mid-encounter (no encounterStart then): count the fight from here.
  stats.resetFight(sim);
  telemetry.begin(sim, { map: mapName, profile: opts.profile, scale: opts.mapScale, startAt: sim.run.index, input: input.device });
}

/** Sim events to renderer, audio, telemetry and the overlay (`game/events.ts`). */
const eventContext: EventContext = {
  session, sim: () => sim, renderer: () => renderer, audio, telemetry, dmgNums, lootUi, ui, input, intro, stats, liftCurtain, endingCard,
  saveNow, saveProfile, won: () => { wonFor = 0; },
};
function drainEvents(): void { drain(eventContext); }

let held = false;

// M11d landmark reveal: the game pauses on the landmark until a tap, key or pad button (`game/reveal.ts`).
const reveal = new RevealPause(input, () => renderer, () => phase === 'play');
let lastArea = '', areaAt0 = 0;
let footSurface: FootSurface = isTunnel || isCamp || mapId === 'turm' ? 'metal' : mapId === 'mitte' ? 'wet' : 'pavement';
let hotAt = 0;
let audioLast = performance.now();
const menuBtn = document.getElementById('menu-btn')!;
let last = performance.now();
let acc = 0;

/** Frame cap: 60 fps, 30 with Akkusparen. The sim steps at 60 Hz, so faster frames only heat the tablet (playtest 2026-11-15, 90+ fps on the Tab S9). */
let FRAME_MS = 1000 / (opts.eco ? 30 : 60);
/** Frames left until the next draw behind a still overlay (trade, blessing, cards). */
let stillSkip = 0;
// Deadline keeps the remainder, so 75, 90 and 144 Hz displays still average 60 fps (Codex review).
let nextAt = 0;

function frame(now: number): void {
  // Audio has its own clock: it ticks on every callback, before the 60 fps cap skips any (Codex review).
  const audioDt = Math.min(.1, Math.max(0, (now - audioLast) / 1000));
  audioLast = now;
  const playing = phase === 'play' && !isCamp;
  const paused = menu.isOpen || optionsScreen().isOpen || tradeUi.open || abilitiesUi.open || intro.isOpen || !!endingCard?.isOpen;
  let enemies = 0, boss = false, droneD = Infinity;
  if (playing) for (const enemy of sim.enemies) {
    if (enemy.state === 'dead' || enemy.sleep || enemy.mirrorOf !== undefined) continue;
    enemies++;
    boss ||= !!enemy.def.boss;
    if (!paused && enemy.def.body === 'drone') droneD = Math.min(droneD, Math.hypot(enemy.x - sim.player.x, enemy.z - sim.player.z));
  }
  audio.tick(audioDt, phase === 'title' ? titleMusic : {
    scene: mapScore.scene, fighting: playing && (enemies > 0 || sim.run.phase === 'fight'), enemies, boss, paused,
  }, sim.player.state === 'dead' ? 1 : sim.player.hp / sim.stats.maxHp);
  audio.rotors(droneD);
  requestAnimationFrame(frame);
  if (now < nextAt - 1) return;
  nextAt = Math.max(nextAt + FRAME_MS, now - FRAME_MS);
  const frameMs = now - last;
  last = now;
  const dt = Math.min(0.1, frameMs / 1000);
  if (!renderer) return;
  renderer.perf.frame(frameMs);
  input.poll(dt, sim.hitstop > 0);
  // M11c: the area name when the hero walks into another area (2D area message).
  if (map && phase === 'play' && now > areaAt0) {
    areaAt0 = now + 400;
    const a = areaAt(map.def, sim.player.x, sim.player.z);
    if (!isTunnel && !isCamp && mapId !== 'turm') {
      footSurface = a && /^(grass|forest|jungle)$/.test(a.ground) ? 'earth' : sim.wet ? 'wet' : 'pavement';
    }
    if (a && a.id !== lastArea) { if (lastArea !== '') lootUi.toast(`<span style="color:#ef9f27">${a.name}</span>`, 2.5); lastArea = a.id; }
  }
  menu.pollPad(now);
  camp.pollPad(now);
  netBoard.pollPad(now);
  if (now > hotAt) { hotAt = now + 500; const hot = phase === 'play' && sim.inventory.bag.some(i => isUpgrade(i, sim.equipment[i.slot])); menuBtn.classList.toggle('hot', hot); }

  // The tutorial card blocks the blessing pad; it is polled after, so its closing press is not a pick (Codex review).
  abilitiesUi.update(sim, phase === 'play' && !menu.isOpen && !tradeUi.open, intro.isOpen);
  tradeUi.update(sim, phase === 'play' && !menu.isOpen, intro.isOpen);
  intro.pollPad();
  endingCard?.pollPad();
  // After the others: a press that opens one of them is then not seen as new there (U3).
  startScreen().pollPad(now);
  optionsScreen().pollPad(now);
  if (abilitiesUi.open && persist && phase === 'play' && !intro.isOpen && !intro.seen('perk')) intro.showTip('perk');
  if (abilitiesUi.open || tradeUi.open) input.clear();
    reveal.step(dt);
  const running = !intro.isOpen && !abilitiesUi.open && !sim.content.tradeOpen && phase !== 'title' && !menu.isOpen && !held && loot.mode !== 'ask' && !renderer?.reveal?.active && !camp.isOpen && !netBoard.isOpen;
  // Johannes 2026-11-21: the first fall to a quarter of life pauses once and shows how to roll away.
  if (persist && phase === 'play' && running && sim.player.state !== 'dead' && sim.player.hp <= sim.stats.maxHp * 0.25 && !intro.seen('dodge')) intro.showTip('dodge', () => input.clear());
  const simStart = performance.now();
  let walked = 0, moved = false;
  if (running) {
    acc += dt;
    let steps = 0;
    while (acc >= DT && steps < 5) {
      // E and Y (power) talk instead while a trader is in reach: no enemies are near then.
      if (sim.content.talk != null && input.buffer.has('power')) { input.buffer.consume('power'); talk(); break; }
      if (isCamp) {
        // The camp is peaceful: E/Y opens the ring in reach, powers and consumables wait for the next run.
        if (input.buffer.has('power') && campHere()) { input.buffer.consume('power'); campAct(); break; }
        for (const a of ['power', 'ultimate', 'verband', 'molotow'] as const) input.buffer.consume(a);
      }
      const { x, z, state } = sim.player;
      stepSim(sim, readInput(sim, input, renderer));
      moved = true;
      if (state === 'move' && sim.player.state === 'move') {
        const distance = Math.hypot(sim.player.x - x, sim.player.z - z);
        if (distance < .5) walked += distance;
      }
      if (sim.consumed.attack) input.buffer.consume('attack');
      if (sim.consumed.dodge) input.buffer.consume('dodge');
      if (sim.consumed.power) input.buffer.consume('power');
      if (sim.consumed.ultimate) input.buffer.consume('ultimate');
      if (sim.consumed.verband) input.buffer.consume('verband');
      if (sim.consumed.molotow) input.buffer.consume('molotow');
      if (sim.content.tradeOpen) { input.clear(); drainEvents(); break; }
      if (sim.abilities.offers.length) input.clear();
      drainEvents();
      acc -= DT;
      steps++;
    }
    // Too far behind (tab was hidden, slow device): drop the backlog instead of spiraling.
    if (steps === 5) acc = 0;
  }
  if (moved || !running || phase !== 'play') audio.walk(phase === 'play' && running ? walked : 0, footSurface);
  renderer.perf.simMs = performance.now() - simStart;
  if (isCamp) talkPrompt.say(campPrompt(), running && phase === 'play' && !camp.isOpen && !netBoard.isOpen, input.device);
  else talkPrompt.update(sim.content.talk, running && phase === 'play', input.device);
  // Paused screens (trade, camp, menu) can still raise events, e.g. the coin of a purchase (A2).
  if (!running && sim.events.length) drainEvents();

  // The hero fell: the loot search ends with them (review 2026-11-20).
  loot.endOnDeath(sim);
  if (phase === 'play' && sim.player.state === 'dead' && sim.run.phase === 'won' && sim.run.endless === undefined) {
    // Fallen after the victory (review 2026-11-20): the run stays won (telemetry already sent 'win'), so the
    // end screen follows after the fall, never the death screen or a retry of the boss.
    input.enabled = false;
    exitChip.hidden = true;
    if (wonFor < WON_DELAY - 1.4) wonFor = WON_DELAY - 1.4;
  } else if (phase === 'play' && sim.player.state === 'dead') {
    phase = 'dead';
    // A fall ends the expedition (2D): the meal is eaten, the retry starts without it.
    endExpedition(sim, false);
    saveProfile();
    input.enabled = false;
    telemetry.died(stats.died(sim, sim.stats.maxHp));
    telemetry.end('dead');
  }
  // Telemetry gets the real frame time; `dt` is clamped for the sim and would hide slow frames.
  if (phase === 'play' && running) telemetry.frame(frameMs / 1000, sim, renderer.perf, input.device);
  if (phase === 'dead') {
    deadFor += dt;
    if (deadFor > 1.4 && deadFor - dt <= 1.4) {
      const zone = level ? level.zones[level.encounters[checkpoint(level, sim)]?.zone ?? 0] : undefined;
      const endless = sim.run.endless !== undefined;
      ui.retryHint(endless ? '' : zone ? `Neustart: ${zone.name}` : '');
      ui.showDead(sim.kills);
      document.getElementById('dead-stats')!.innerHTML = deathLine(stats.lastDeath) + stats.endStats(sim, level, false);
      document.getElementById('retry')!.textContent = endless ? 'Neue Expedition' : 'Ab Kontrollpunkt';
    }
  }
  if (wonFor >= 0 && phase === 'play' && !endingCard?.isOpen) {
    wonFor += dt;
    if (wonFor > WON_DELAY && !abilitiesUi.open && !menu.isOpen) showWon();
  }
  loot.tickArmed(dt);
  loot.updateSearch(sim, input.device === 'gamepad');
  if (level && !isCamp) hud.update(dt, level, phase === 'play', loot.mode === 'search');
  else if (isCamp) { minimap?.show(phase === 'play' && !camp.isOpen && !netBoard.isOpen); minimap?.update(dt, sim.player, [], []); }
  liftCurtain?.update(sim, dt);
  loot.pollPad();
  // Heights are above the local ground (hills and terraces).
  const screenOf = (x: number, y: number, z: number) => renderer!.screenOf(x, y + groundY(x, z), z);
  lootUi.update(sim, dt, screenOf, phase === 'play' && !menu.isOpen);
  dmgNums.update(sim, dt, screenOf, phase === 'play' && !menu.isOpen && opts.damageNumbers);

  // Behind a still overlay (trade, blessing choice, cards) the world only idles: draw at about 10 fps
  // instead of full rate (playtest 2026-11-17: the tablet runs hot). The open menu draws nothing.
  // The reveal swing runs on real time while the sim waits for it.
  const still = !running && phase === 'play' && (abilitiesUi.open || tradeUi.open || intro.isOpen);
  const draw = !menu.isOpen && (!still || --stillSkip <= 0);
  if (still && draw) stillSkip = Math.max(1, Math.round(100 / FRAME_MS));
  if (draw) renderer.render(sim, running ? acc / DT : 1, running ? dt : Math.min(dt, renderer.reveal?.active ? 0.1 : 1 / 30));
  // Q1: dynamic resolution judges only frames of the running game (overlays draw at 10 fps on purpose).
  if (draw && running) {
    renderer.frameTime(frameMs, FRAME_MS);
    slowHint.frame(frameMs, !!renderer);
  }
  ui.hud(sim.player.hp, sim.stats.maxHp, sim.kills);
  if (opts.showPerf) {
    ui.setPerf(perfText(renderer.perf, sim));
  }
}

/** Q1: on Ausgewogen, after 20 s of play under 40 fps, one hint per session. */
const slowHint = new SlowHint((html, secs) => lootUi.toast(html, secs));

/** Hook for the smoke test and the headless perf run. Not used by the game itself. */
installGameHook({ phase: () => phase, sim: () => sim, renderer: () => renderer, start: () => start(), hold: (on) => { held = on; }, drainEvents });

// The map switch shows on the first title too (a save with Köpenick freed, or the tunnel page).
showTunnelButton();

// M15: Alexanderplatz is the daylight district (`?sky=a` to `c` shows the older afternoon variants); Mitte has its neon night.
// M16: Charlottenburg blends one sky per zone (`?sky=one`: the Premierennacht everywhere).
const skyParam = new URLSearchParams(location.search).get('sky');
const sky = skyFor(opts.map, skyParam);
export const ready: Promise<boolean> = GameRenderer.create(canvas, {
  profile: PROFILES[opts.profile], look: { ...LOOK, ...sky.look }, sky, debugHit: opts.debugHit, debugFlow: opts.debugFlow, cam: opts.cam, boxShadows: opts.boxShadows, cut: opts.cut, lid: opts.lid, lamp: opts.lamp, reveal: opts.reveal,
  zoneSkies: zoneSkies(opts.map, skyParam),
  map: map ? { def: map.def, lots: map.lots, props: map.props, breakables: map.level.breakables } : undefined,
  mechs: mechsFor(session, opts.spawn),
  humans: humansFor(session, opts.spawn),
  females: femalesFor(session, opts.spawn),
  bosses: bossesFor(session, opts.spawn),
  mobs: mobsFor(session, opts.spawn),
})
  .then((r) => {
    renderer = r;
    r.setEco(opts.eco);
    r.reset(sim);
    // H1 step 5: the live, turnable hero replaces the painted portrait in the inventory doll.
    const preview = r.heroPreview(() => ({ look: heroLook(sim.equipment), weapon: weaponModel(sim.stats.kind, sim.equipment.w?.base ?? 'rohr', sim.equipment.w?.set), element: sim.stats.elements[0] }));
    void preview.warm().then(() => inventory.setPortrait(preview));
    window.addEventListener('resize', () => r.resize());
    ui.loaded();
    if (isCamp) startCamp();
    else if (opts.autostart) start();
    return true;
  })
  .catch((err: unknown) => {
    console.error(err);
    ui.failed('Start fehlgeschlagen. WebGL 2 nötig.');
    return false;
  });
requestAnimationFrame(frame);
