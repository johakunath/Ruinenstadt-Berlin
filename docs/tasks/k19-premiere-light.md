# K19 Charlottenburg, Premierennacht: two brighter proposals [Claude · Opus high]

Found in the K18 walk (2026-12-24): away from the lamps this zone is almost black, and enemies are hard to see. The theatre fronts and lamps stay the main light in both proposals; the other three zones are unchanged.

| Variant | Link | Idea |
|---|---|---|
| A (default) | `?map=charlottenburg` | unchanged: black sky, only the bulbs light the street |
| B Blauviolett (recommended) | `?map=charlottenburg&sky=b` | shadows lifted to a deep blue-violet, stronger moon |
| C Neonglut | `?map=charlottenburg&sky=c` | red-violet glow of the city in low cloud; brick turns very red |

Code: `PREMIERE_LIGHTS` in `src/render/sky.ts`. Cost: none (values only). Open: Johannes picks; then put the values into `CHARLOTTENBURG_SKIES` and remove the other proposal.
