# FIREBREAK — Pinecrest Valley

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![entry](https://make.fun/badge/best-flight-game-20261220-1200/GeMseN-Test/firebreak-pinecrest.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/GeMseN-Test/firebreak-pinecrest/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/GeMseN-Test/firebreak-pinecrest/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A 3D water-bomber flight game that plays offline in a desktop browser
from its own files — no network, no libraries.

Six wildfires are spreading through Pinecrest Valley: pine ridges, a
scoop lake, a village and a mountain runway under snowy peaks. You fly
the red twin-engine bomber in chase view: skim the lake to fill the
tank, aim with the predicted landing marker, and drop on every fire
before the four-minute clock runs out. Fires regrow and spread, hard
banking spills a full tank, and rough terrain bends the hull — throttle
and turn discipline turn each sortie into decisions.

## Play

Open `game/index.html` in desktop Chrome. Press **FLY**.

| Key | Action |
| --- | --- |
| W / S | dive / climb |
| A / D | bank |
| Shift / Ctrl | throttle up / down |
| Space | drop water |
| Mouse | steer |
| P | pause |
| R | restart |

The HUD shows speed and altitude gauges, heading, clock, fires left,
score, water and hull bars, fire distance tags and a live minimap.

## Screenshots

Real renders of the game's own code (`?scene=fire|lake|village`):

- `screenshots/1-fire.jpg` — water away over the first fire
- `screenshots/2-lake.jpg` — scooping the lake, fires on the horizon
- `screenshots/3-village.jpg` — over the village, four fires to go

## Layout

- `game/index.html` — page, HUD and start screen
- `game/js/world.js` — terrain heightfield, lake, forest, fires, runway
- `game/js/flight.js` — flight model, scoop/drop, fire spread, scoring
- `game/js/render.js` — chase-camera 3D renderer and minimap
- `game/js/main.js` — boot, input, HUD wiring, screenshot scenes
- `main.ts` — hand-in program (Node 22): copies game + screenshots to
  the output folder and writes the dossier
- `vendor/makefun-game.ts` — kit dossier builder, unchanged

MIT licensed. Original idea, art, names and sounds.
