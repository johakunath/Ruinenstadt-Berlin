# K15 What enemies shoot [Claude · Opus high]

Fifteenth part of the graphics pass (Johannes, 2026-12-24). Found in real boss fights run at speed: every enemy shot was a flat yellow or green ball. Speed, damage and hit circle are unchanged; the solid body of a round shot is as wide as its hit circle.

| Look | Who |
|---|---|
| Laser | drone, wachdrohne, waechter |
| Gear | uhrwerk, uhrwerkgross, volkskoloss, weltzeituhr, bauherr |
| Glass blade | scherbe, diva, spiegelpaar |
| Acid drop | spitter and other normal enemies, spreehexe, wurzelmutter, rattenmutter |
| Ember | every other boss |

- Code: `src/render/enemy-shots.ts` (table `LOOK`), used by `src/render/threats.ts`. A new enemy that shoots gets a row there. A shot keeps its look when its shooter dies.
- The arrows of the "open" ring under a staggered boss now grow with the ring (`danger-marks.ts`).
- Cost: one draw call for all shots (two before), measured with 20 shots on Qualität and Leistung.
