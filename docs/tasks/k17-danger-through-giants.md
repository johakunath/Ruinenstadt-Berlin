# K17 Danger marks through giant bosses [Claude · Opus high]

Seventeenth part of the graphics pass (Johannes, 2026-12-24), follows K16. Danger marks (and the hero's own marks) that a giant's body hides from the camera now shine through it, fainter than in the open. Areas and timing are unchanged.

- Code: `DangerMarks.through` in `src/render/danger-marks.ts`: the same instances once more with the depth test turned round, only where the line of sight crosses a giant's box (`giantBox` in `hero-outline.ts`). Buildings still hide marks as before.
- Cost: one draw call, only while a giant lives and a mark is on the ground.
- Not covered: smaller enemies behind a giant, and loot on the ground.
