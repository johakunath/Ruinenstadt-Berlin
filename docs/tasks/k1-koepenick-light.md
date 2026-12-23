# K1 Light, streets and wet ground on every map [Claude · Opus high]

Status: built on all maps, waits for Johannes' playtest and the fps check. Graphics pass of 2026-12-23.

Johannes, 2026-12-23: Köpenick gets variant B (Blaue Stunde), every map its own light, then the other maps one after another. The three Köpenick variants he chose from: `docs/proof/k1-light/variants.jpg`.

## Light per map (`src/render/sky.ts`)

| Map | Light |
|---|---|
| Köpenick | Blaue Stunde: bright blue-violet sky, amber lamps and windows |
| Xhain | Mondnebel (variant C): silver moon, fog banks, few warm islands |
| Alexanderplatz | Golden afternoon as before, now with dusty sun shafts |
| Mitte | Neon rain as before, now with violet mist and lamp halos |
| Charlottenburg | Its four zone skies, each with its own air (Blaue Stunde, Premierennacht, Mondnacht, Morgengrauen) |
| Wedding | Emerald and gold as before, now with lantern halos and green mist |
| Fernsehturm | Its five deck skies, each with its own air |
| Tunnels, camp | Lamp haze, no shafts; the camp is the warmest light |

`Sky.air` and the grade tints follow the zone blend (`mixAir`). The Köpenick `?sky=` switch and variant A are gone.

## Ground and water (`src/render/map/wear.ts`)

One shader patch on the asphalt, cobbles, ground and water materials, placed in world metres:

- Puddles (`Sky.puddles` = how many), rain rings while it rains in the zone, damp rims. They replace the dark puddle decals.
- Asphalt: cracks, tar patches, potholes down to the old cobbles. Darker gutters along every kerb.
- Water: two drifting wave fields, foam on the banks (distance to the bank from a small map texture).
- `src/render/mirror.ts` (Qualität): puddles and water mirror lamps, facades, hero and enemies in screen space. The ground writes the mirror strength into the alpha of the beauty image.

The camp and the tower decks keep their dry floors.

## Streets with life

- Weeds, leaves and rubbish along the kerbs (`kerbLife` in `src/render/map/streets.ts`), render only.
- Roadside scenes (`ROAD_SCENES` in `src/data/map-props.ts`): checkpoint, crash, overgrown wreck, dump. They stand between fights, hold nothing breakable, and leave a 2 m lane (`src/data/road-scenes.test.ts`).

## Cost

| Profile | Cost |
|---|---|
| Qualität | Air pass (20 shadow map reads for the shafts), mirror pass (up to 28 steps, only on wet pixels), up to 5 more texture reads on ground pixels |
| Ausgewogen | Air pass without shafts, 3 to 5 more texture reads on ground pixels, no mirror, no rain rings |
| Leistung | No air, no mirror, no cracks: 1 to 2 more texture reads on ground pixels |

## Next

1. fps on real hardware: rows 76 and 77 in `docs/tasks/pt-hardware-checks.md`.
2. Johannes' playtest (Playtest table).
