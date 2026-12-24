# K8 Alexanderplatz light: two proposals [Claude · Opus high]

Of 24 fight places on six maps (2026-12-24), only Alexanderplatz reads as a single hue: the warm sun, warm haze and saturation of A tint grey stone olive. The board (`docs/style/alexanderplatz-pioneer.png`) has a warm sun with blue shadows.

| Variant | Link | Idea |
|---|---|---|
| A Goldene Stunde (default from 2026-11-18 to 2026-12-24) | `?map=alex&sky=a` | unchanged |
| **D Gold und Blau (picked by Johannes, 2026-12-24; default)** | `?map=alex` | same low sun, shadows take the blue of the sky, stone reads grey |
| E Nach dem Gewitter (removed) | | storm sky, last hard sun, wet ground, lamps on |

Code: `ALEX_SKIES` in `src/render/sky.ts`. Cost: none (values only). Done: D is the default in `skyFor`; the trailer tool still uses `sky=a`.
