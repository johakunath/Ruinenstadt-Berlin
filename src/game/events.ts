// Sim events to the outside: renderer, audio, telemetry, damage numbers, rumble, banners and toasts.
// Called by the frame loop after each sim step (and by paused screens that raise events); empties `sim.events`.
import type { GameAudio } from '../audio/audio';
import { HIT_FEEL } from '../data/combat';
import { INGREDIENTS, MATERIALS } from '../data/crafting';
import { ENEMIES } from '../data/enemies';
import { campOpen } from '../data/lines';
import { PERKS, SHRINES } from '../data/progression';
import type { Input } from '../input/input';
import type { GameRenderer } from '../render/renderer';
import { endExpedition } from '../sim/camp';
import { echoName } from '../sim/echo';
import { EVENT_TEXT } from '../sim/runcontent';
import type { Sim, SimEvent } from '../sim/types';
import type { Telemetry } from '../telemetry';
import type { DamageNumbers } from '../ui/damage-numbers';
import { SIGHT_TIPS, type IntroUi } from '../ui/intro';
import { rarityColor, type LootLabels } from '../ui/loot-labels';
import { opts } from '../ui/settings';
import type { EndingCard } from '../ui/turm-ending';
import type { LiftCurtain } from '../ui/turm-curtain';
import { tunnelNotice } from '../ui/tunnel-notice';
import type { Ui } from '../ui/ui';
import type { RunStats } from './run-stats';
import type { Session } from './session';

/** Everything the events reach; main.ts owns the state behind the accessors. */
export interface EventContext {
  session: Session;
  sim(): Sim;
  renderer(): GameRenderer | null;
  audio: GameAudio;
  telemetry: Telemetry;
  dmgNums: DamageNumbers;
  lootUi: LootLabels;
  ui: Ui;
  input: Input;
  intro: IntroUi;
  stats: RunStats;
  liftCurtain: LiftCurtain | null;
  endingCard: EndingCard | null;
  saveNow(withRun: boolean): void;
  saveProfile(): void;
  /** The run is won: the end screen follows after a while. */
  won(): void;
}

export function drainEvents(c: EventContext): void {
  const sim = c.sim();
  const renderer = c.renderer();
  const { ui, lootUi } = c;
  const def = c.session.map?.def;
  for (const ev of sim.events) {
    renderer?.onEvent(ev, sim);
    c.audio.onEvent(ev, sim);
    c.telemetry.event(ev);
    if (opts.damageNumbers) c.dmgNums.onEvent(ev, sim);
    c.stats.onEvent(ev, sim);
    // M20 tunnel: gratings opening, the generator and its power (2D messages).
    tunnelNotice(ev, def, { banner: (t, s) => ui.banner(t, s), toast: (h, s) => lootUi.toast(h, s) });
    if (rumble(c.input, ev)) continue;
    switch (ev.type) {
      case 'playerHit':
        ui.flashHurt();
        if (opts.rumble) c.input.rumble(1, 120);
        break;
      case 'waveStart':
        waveBanner(c, ev);
        break;
      case 'encounterClear': {
        const r = c.stats.fightReward(sim, ev.heal);
        ui.banner(r.title, r.line);
        break;
      }
      case 'zoneClear': {
        const zone = c.session.level?.zones[ev.zone];
        // M17: a won deck opens the lift (T2).
        if (def?.decks && c.session.level?.lifts.some((l) => l.after === sim.run.index - 1)) ui.banner('Aufzug frei', 'Zum Aufzug an der Kerntür');
        else if (zone && ev.zone < 3) ui.banner(`${zone.name} befreit`, 'Weiter zum nächsten Ziel');
        break;
      }
      case 'gearHold':
        // M17 (T9): Der Zeitwart stands in the movement; the gear goes in while the hero holds the seat.
        ui.banner('Zahnrad einsetzen', 'Halte den Ring am Werk');
        break;
      case 'gear':
        ui.banner('Zahnrad eingesetzt', ev.phase === 2 ? 'Morgen · die Zeiger rasen' : 'Mauerzeit');
        break;
      case 'choiceOpen':
        // M17 (T10): two rings at the main switch.
        ui.banner('Die Unruh ist dein', 'Uhr stellen oder stehen lassen?');
        break;
      case 'ending':
        // M17 (T10): the card first; the victory screen waits until it is closed (`wonFor` holds while it is open).
        c.input.enabled = false;
        c.input.clear();
        c.endingCard?.show(ev.choice, () => { c.input.enabled = true; c.input.clear(); });
        break;
      case 'lift': {
        // Lift i joins deck i and deck i + 1.
        const D = def?.decks, from = D?.[ev.index], to = D?.[ev.index + 1];
        if (from && to) { c.liftCurtain?.ride(from.height, to.height); ui.banner(to.name, to.height); }
        break;
      }
      case 'checkpoint':
        c.saveNow(true);
        break;
      case 'restEnter': {
        const rest = c.session.level?.rests[ev.index];
        if (rest && ev.first) ui.banner(rest.name, 'Rast · hier heilst du');
        break;
      }
      case 'victory':
        // Playtest 2026-11-17: no dialog over the falling boss. The run counts as won now; the
        // end screen follows after a while and offers to stay. The loot warning comes when leaving.
        // 2D tunWin: the first S3 opens the camp at its end.
        if (c.session.isTunnel && c.session.line === 0 && !campOpen(sim.inventory.camp?.freed)) lootUi.toast('<span style="color:#ef9f27">S+U Warschauer Straße</span> ist jetzt dein Lager', 6);
        endExpedition(sim, true, c.session.freedId);
        c.saveNow(false);
        c.telemetry.end('win');
        ui.banner(c.session.winText);
        c.won();
        break;
      case 'scrap':
        if (ev.amount > 0) lootUi.float(`+${ev.amount} Schrott`, '#a8957d', ev.x, 1.2, ev.z);
        break;
      case 'legendary':
        ui.banner('Legendär!');
        break;
      case 'pickup':
        pickup(c, sim, ev);
        break;
      case 'ability':
        if (ev.ultimate) lootUi.float(ev.name, '#f2d14b', sim.player.x, 2.4, sim.player.z);
        if (opts.rumble) c.input.rumble(ev.ultimate ? 0.8 : 0.4, ev.ultimate ? 120 : 50);
        break;
      case 'note':
        lootUi.float(ev.text, ev.color, ev.x, 2.2, ev.z);
        break;
      case 'secondWind':
        ui.banner('Zweiter Atem');
        break;
      case 'bossRage':
        ui.banner(`${ev.name} tobt`);
        if (opts.rumble) c.input.rumble(1, 220);
        break;
      case 'blessing': {
        const perk = PERKS.find((p) => p.id === ev.id);
        if (perk) lootUi.toast(`Segen: <span style="color:#ef9f27">${perk.name}</span>`);
        break;
      }
      case 'streak':
        lootUi.toast(`Serie ${ev.kills} · <span style="color:#ef9f27">+${ev.scrap} Schrott</span>`);
        break;
      case 'shrine':
        lootUi.toast(`Litfaßsäule · <span style="color:#7dd3ff">${SHRINES[ev.id].name}</span>: ${SHRINES[ev.id].description} (60 s)`, 4);
        break;
      case 'runEvent':
        runEvent(c, ev);
        break;
      case 'spawn':
        sightTip(c, sim, ev);
        break;
      case 'fund':
        // 2D #14, #27: a Fund is kept for good, so the profile is written at once (the checkpoint stays).
        ui.banner(ev.title, ev.line);
        c.saveProfile();
        break;
      case 'kodex':
        lootUi.toast(`Neu im Kodex · <span style="color:#ef9f27">${ev.name}</span>`);
        break;
      case 'endlessWave':
        if (ev.done) ui.banner(`Welle ${ev.n} geschafft`, ev.n >= (sim.inventory.camp?.endlessBest ?? 0) ? 'Neuer Rekord' : '');
        else ui.banner(`Endlos · Welle ${ev.n}`, ev.n % 5 === 0 ? 'Endgegner' : '');
        if (ev.done) c.saveNow(false);
        break;
      case 'bagFull':
        lootUi.toast('<span style="color:#c23a2e">Rucksack voll</span> · Beute bleibt liegen');
        break;
      default:
        break;
    }
  }
  c.sim().events.length = 0;
}

/** Events that only shake the pad; true when handled. */
function rumble(input: Input, ev: SimEvent): boolean {
  switch (ev.type) {
    case 'hit': {
      const feel = HIT_FEEL[ev.weight];
      if (opts.rumble) input.rumble(feel.rumble, feel.rumbleMs + (ev.killed ? 40 : 0));
      return true;
    }
    case 'dodge':
      if (opts.rumble) input.rumble(0.25, 30);
      return true;
    case 'shock':
      if (opts.rumble) input.rumble(ev.kind === 'earth' ? 1 : 0.5, ev.kind === 'earth' ? 160 : 70);
      return true;
    case 'zoneHit':
      if (ev.hit && opts.rumble) input.rumble(1, 160);
      return true;
    default:
      return false;
  }
}

function waveBanner(c: EventContext, ev: Extract<SimEvent, { type: 'waveStart' }>): void {
  const enc = c.session.level?.encounters[ev.index];
  if (!enc) return;
  const boss = enc.waves[ev.wave]?.bosses[0];
  if (boss) c.ui.banner(echoName(ENEMIES[boss].name, enc.waves[ev.wave]?.echo), enc.name);
  else c.ui.banner(ev.waves > 1 ? `Welle ${ev.wave + 1}/${ev.waves}` : enc.name, ev.waves > 1 ? enc.name : '');
}

function pickup(c: EventContext, sim: Sim, ev: Extract<SimEvent, { type: 'pickup' }>): void {
  const { lootUi } = c;
  if (ev.what === 'item' && c.session.persist && !c.intro.seen('loot')) c.intro.showTip('loot', () => c.input.clear());
  if (ev.what === 'item') lootUi.toast(`<span style="color:${rarityColor(ev.rarity, ev.set)}">${ev.name}</span>${ev.upgrade ? ' <span style="color:#8fd16a">▲</span>' : ''}`);
  else if (ev.what === 'food') lootUi.toast('<span style="color:#f2a04b">Satt</span> · +10% Schaden · 30 s');
  else if (ev.ingredient) lootUi.float(`+1 ${INGREDIENTS[ev.ingredient].name}`, INGREDIENTS[ev.ingredient].color, sim.player.x, 1.8, sim.player.z);
  else if (ev.material) lootUi.float(`+1 ${MATERIALS[ev.material].name}`, MATERIALS[ev.material].color, sim.player.x, 1.8, sim.player.z);
}

function runEvent(c: EventContext, ev: Extract<SimEvent, { type: 'runEvent' }>): void {
  const { ui, lootUi } = c;
  const T = EVENT_TEXT[ev.kind];
  if (ev.phase === 'start') {
    if (ev.kind === 'ambush' || ev.kind === 'horde') ui.banner(T.title);
    else lootUi.toast(`<span style="color:${T.color}">${T.title}</span>${T.sub ? ` · ${T.sub}` : ''}`, 4);
  } else if (ev.phase === 'done') {
    lootUi.toast(ev.kind === 'rescue' ? `<span style="color:#8fd16a">${ev.text ?? 'Befreit'}</span>` : { cache: 'Versteck gefunden', zone: 'Signal gehalten', crate: 'Nachschub geborgen', trader: '', ambush: '', horde: '', rescue: '' }[ev.kind], 4);
    if (ev.kind === 'rescue') { ui.banner('Befreit'); c.saveNow(true); }
  } else {
    lootUi.toast({ cache: 'Das Versteck ist verloren', zone: 'Das Signal ist verloren', crate: 'Der Nachschub ist verloren', trader: 'Der Händler ist weitergezogen', ambush: '', horde: '', rescue: '' }[ev.kind]);
  }
}

/** M12c: a one-line tip the first time a kind shows up (2D `tip`). */
function sightTip(c: EventContext, sim: Sim, ev: Extract<SimEvent, { type: 'spawn' }>): void {
  const kind = sim.enemies.find((e) => e.id === ev.id)?.kind;
  const tip = kind && SIGHT_TIPS[kind];
  const tips = (sim.inventory.tips ??= {});
  if (tip && kind && !tips[`sight:${kind}`]) { tips[`sight:${kind}`] = 1; c.lootUi.toast(`<span style="color:#7dd3ff">Tipp</span> · ${tip}`, 5); }
}
