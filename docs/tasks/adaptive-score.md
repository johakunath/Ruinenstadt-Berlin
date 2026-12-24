# Adaptive score and game cues [Codex · GPT-6]

Status: built. Listening review on PC and Galaxy Tab S9 is in [Playtest](pt-hardware-checks.md).

Each playable map has a sixteen-bar piece with a base arrangement, combat rhythm and boss layer. Layer intensity follows the living, awake enemies. The menu and Warschauer Straße camp have their own cues. Audio initializes after the browser registers a user gesture. Maps load their own score on demand.

| Medley | Scene | Track | Sound |
| --- | --- | --- | --- |
| 0:00 | Hauptmenü | Die Stadt erinnert sich | Felt keys and bowed strings |
| 0:10 | Köpenick | Lichter an der Dahme | The preview melody with a second phrase and a deeper combat arrangement |
| 0:20 | Hinterhof | Hinter der Brandwand | Struck wire over a six-pulse rhythm |
| 0:30 | Xhain | Unter dem Viadukt | Post-punk bass and asymmetric drums |
| 0:40 | Alexanderplatz | Spieluhr am Weltzeitplatz | Music box in six over a felt figure and a ticking clock (Johannes, 2026-12-24; replaced the brass march "Vier Schläge für den Alex") |
| 0:50 | Mitte | Strom unter Beton | Filtered synths and a four-on-the-floor combat beat |
| 0:59 | Charlottenburg | Walzer im blinden Spiegel | Reeds, felt piano and a ruined revue waltz |
| 1:07 | Wedding | Tee auf kaltem Stein | Plucked strings, reeds and a seven-pulse rhythm |
| 1:17 | Fernsehturm | Die letzte Unruh | Bell and organ in five, with low brass for bosses |
| 1:27 | Lager | Die Wärme im Bahnhof | Warm plucked strings and a slow triple metre |
| 1:37 | S3 | Rummelsburg ohne Licht | Pipe notes and rail clatter |
| 1:47 | U8 | Unter Heinrich-Heine | Glass notes and a five-beat tunnel rhythm |
| 1:57 | U2 Ost | Die Sektoren der Klosterstraße | Struck wire and clockwork percussion |
| 2:06 | U2 West | Letzter Zug ab Bülowstraße | A distant piano waltz |
| 2:15 | U9 | Westhafen, tief unten | Pipes and a broken frame-drum pattern |

## Recorded effects (2026-12-24) [Claude]

Johannes, playtest 2026-12-24: the computed effects are tinny and do not fit the attacks; music great, Alexanderplatz boring. He compared both on a listening page and picked natural recordings for everything, the heavier version for the Brocken's voice, and the music box for Alexanderplatz.

- `tools/audio/recipes.mjs`: every effect as layers of CC0 clips, 100 cues and 26 boss entrances. Swings, hits, footsteps, crates and voices have two to four takes; the game never plays the same take twice in a row.
- Each cue has a loudness (`loud`: loudest 100 ms above 250 Hz, what a tablet speaker plays), so the mix is a list of numbers. Louder or quieter: change the number, run `node tools/audio/render-fx.mjs`.
- To exchange a sound: `tools/audio/fetch-sounds.sh`, change the clip names in the recipe, render. The other cues stay as they are apart from their place in the bank.
- All effects of `src/audio/sfx.ts` have a recording now (enemy voices, specials, loot). The computed ones only play when a bank fails to load; nothing plays while it loads.
- New in the events: a run-up (`charge`, `lunge`) scrapes and snorts instead of the horn, the Zünder's fuse burns instead of the electric crackle.
- Cost: no draw calls. Download 2.1 MB instead of 1.2 MB; about 73 MB of decoded sound on a map instead of about 35 MB, less the computed takes that are no longer prepared at the start.
- Nobody but a listener can judge the result: it was checked by measurement only (ringing, bass share, loudness, start delay).

## Handover

- Reused the 2D intensity concept, Alexanderplatz march, Mitte kick, event timings for combat feedback, distance curve and procedural cues as fallbacks. Continued the melodic and instrumental direction of the Köpenick preview.
- Until 2026-12-24 original computed effects covered the four weapons, all twelve powers, fire/acid/electricity, footsteps, props, loot, healing, and game cues. Each of the 26 bosses has an entrance motif. Boss dialogue triggers and recordings are retained, and the score ducks while a line plays.
- Build the assets from the repo root with `node tools/audio/render-score.mjs` and `node tools/audio/render-fx.mjs`. Set `FFMPEG` if the executable is outside PATH. The encoder needs libopus. Set `AUDIO_PREVIEW_DIR` for MP3 previews, which also need libmp3lame.
- The score uses up to three synchronized WebAudio loops, with no render draw calls. The game assets are shipped as Ogg Opus and only the active scene's music is retained after a transition.
- Verified all 41 encoded stems and 82 cues. Chromium playback covered the title, Köpenick, the Rex entrance and camp. The phone trade test passed after deferring audio initialization until browser activation.
