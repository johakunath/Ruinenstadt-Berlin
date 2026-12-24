# K8 Alexanderplatz light: two proposals [Claude · Opus high]

Of 24 fight places on six maps (2026-12-24), only Alexanderplatz reads as a single hue: the warm sun, warm haze and saturation of A tint grey stone olive. The board (`docs/style/alexanderplatz-pioneer.png`) has a warm sun with blue shadows.

| Variant | Link | Idea |
|---|---|---|
| A Goldene Stunde (default, Johannes 2026-11-18) | `?map=alex` | unchanged |
| D Gold und Blau (recommended) | `?map=alex&sky=d` | same low sun, shadows take the blue of the sky, stone reads grey |
| E Nach dem Gewitter | `?map=alex&sky=e` | storm sky, last hard sun, wet ground, lamps on |

Code: `ALEX_SKIES` in `src/render/sky.ts`. Cost: none (values only). Open: Johannes picks; then set the default in `skyFor` and row A9 in `docs/tasks/m15-alexanderplatz.md`.
