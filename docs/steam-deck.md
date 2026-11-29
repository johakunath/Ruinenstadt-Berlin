# Steam Deck

How the web game runs on the Deck in Game Mode (playtest 2026-11-25). Not a native build: Chrome as a non-Steam game.

| Step | Setting |
|---|---|
| Browser | Google Chrome from Discover, then "Add to Steam". Firefox in Game Mode has a broken Fullscreen API (Mozilla bug 1867649) and its Flatpak did not see the Deck pad (bug 1784381) |
| Launch options | Keep Steam's text, append `--force-device-scale-factor=1.25` (optional `--kiosk "<game URL>"`). Chrome runs the 7" 1280×800 screen (about 210 px per inch) at scale 1, so the UI is tiny. 1.25 (page 1024×640) fits every screen without scrolling; 1.5 (853×533, tablet size) scrolls the inventory. Tested 2026-11-25 at Deck size in a cloud browser; Johannes plays at 1.5 (2026-11-26). A CSS `zoom` inside the page does not work: media queries ignore it and `vh` grows with it |
| Controller | Steam › the shortcut › controller layout › a **Gamepad** template (the stick must be a pad, not a mouse). For real touch instead of a mouse: Edit Layout › Action Sets › gear › Add Always-On Command › System › **Touchscreen Native Support** (community reports, mixed results; untested by us). Without it, Steam sends a finger as a mouse: the game scrolls lists on a mouse drag (`src/ui/drag-scroll.ts`) |
| Pad in menus | B closes, LB/RB switch tabs, Y opens Optionen from the pause menu (the cog shows a Y), the right stick scrolls long screens |

In code: `onSteamDeck` (`src/options.ts`) starts the Deck on Leistung and with the controller (pad labels, aim assist, Optionen › Steuerung on Controller, pad line on the start screen); `activePad` (`src/input/pad.ts`) reads the pad that moves when the browser lists several; a connected pad switches the play labels to pad buttons.

## Johannes' notes (2026-11-29)

| Point | Note |
|---|---|
| Layout | A controller-and-trackpad template with the trackpad click as left mouse works. After switching to it, a tap on the touchscreen stopped working until a restart; changing the controller settings in Steam fixed it again. Cause unknown (Steam Input); the game only sees the events Steam sends |
| Heat | Warm in the middle after 20 min on Leistung at about 45 fps. Try Optionen › Akkusparen (30 fps, pixel ratio 1) and, outside the game, Steam's Quick Access › Performance: frame limit 30 or 40 and a lower TDP limit. Hardware check row in `docs/tasks/pt-hardware-checks.md` |

