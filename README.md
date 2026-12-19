# THE RAVEN — vertical/horizental shooter (prototype)

An **original** vertical/horizental-scrolling shooter inspired by the Amiga flavour
(a biomechanical stage, a shop between stages, copper bars, chorus chiptunes).
HTML5 Canvas + plain JavaScript, no dependencies. Logical resolution 240x320 (portrait), integer-scaled.

Live build: https://dogmai-krap.github.io/the-raven/

## Copyright and license

Copyright (c) 2026 ph.d.park@gmail.com. All rights reserved.
The copyright and the license for this game are held by **ph.d.park@gmail.com** — contact that address for any use, redistribution or licensing terms.

## Running

```bash
./run.sh                 # local server (port 8765) + default browser (Linux and macOS)
# or simply
firefox index.html
```

## Controls

| Key | Action |
|---|---|
| Arrow keys / WASD | Move |
| Z / Space (hold) | Fire |
| X | Bomb (damages everything on screen, clears bullets, brief invulnerability) |
| V | Switch view: TOP (vertical scroll) <-> SIDE (left-to-right scroll). Also the VIEW button at the top right of the title screen; the game always starts in TOP view |
| P / Esc | Pause |
| M / F | Mute / fullscreen |
| 1..5 on the title | Start at that stage (testing) |
| 9 during play | Warp to the boss (debug) |
| 8 during play | Jump to the landing mission (debug) |

Touch: drag = relative movement + auto-fire, BOMB button at the bottom right, tap items in the shop to buy.

## Game flow

**Take-off (start of every stage):** the plane rises on the carrier elevator -> **hold Space (or touch) to accelerate** -> at or above take-off speed (110 KT) press **Up (or swipe up)** to lift off. Too slow = TOO SLOW. The runway is longer than the screen and the camera follows; Down brakes (aircraft cannot reverse). If you roll off the end of the deck without taking off, the jet drops nose-first into the sea (splash) and a new one comes up on the elevator (no life lost). The landing gear is down before take-off, retracts right after, and drops automatically on landing when speed falls below about 190 KT. Stages 2 and 3 (cave / space) take off over the sea and then fade into the stage background.

**Landing mission (after every stage, always side view):** watch the speedometer (KT); **Left = slow down / Right = speed up**, **Up/Down = pitch** to glide in.
Touch down on the arresting-wire section (rear of the deck) at a safe speed of 120-170 KT. Too fast: the wire snaps and you fall into the sea. Excess sink rate = HARD LANDING, below the stern = RAMP STRIKE, touching down past the wires = BOLTER.
Three attempts; success bonus 20000 (-5000 per failure); a PERFECT (145 +/- 12 KT, gentle touchdown) adds +10000. The HUD GLIDE HIGH / LOW / ON indicator is the glide-path guide. The deck has **five** arresting wires.

**Aerial refuelling (after stages 3 and 4, instead of carrier landing):** a tanker flies with its hose drogue trailing. Match the tanker speed (130 KT) with Left/Right and altitude with Up/Down, and plug the nose probe into the drogue.
Contact within +/-10 KT relative speed = CONNECTED; too fast = DROGUE HIT; miss = MISSED. Stay inside the window to take on fuel, otherwise DISCONNECTED. Three attempts, bonus 20000 (-5000 per failure), flawless PERFECT +10000, +1 bomb. Set with `STAGES[i].land: 'tanker'`.

Title -> STAGE intro -> waves (~70 s) -> WARNING -> boss (destroy parts -> core opens) -> STAGE CLEAR tally
-> **SUPPLY DEPOT shop** (spend coins dropped by enemies) -> next stage ... -> ending -> LOOP 2 (harder)

| Stage | Theme | Boss |
|---|---|---|
| 1 CORAL COAST | Sea and islands, cloud parallax, ground tanks | STEEL MANTA (winged gunship: 2 wing turrets + reactor) |
| 2 BIO HIVE | Xenon 2-style living cave walls, wall polyps, spores | ABYSS ANGLER (2 arm cannons + plasma lure + core, spiral shots) |
| 3 ORBITAL CITADEL | Space station + star parallax, mines, cratered planet | STORM MEDUSA (cyber jellyfish: 2 cannons + 2 mine pods + core) |
| 4 MAGMA HIVE | Stage 2 background reused (red tint, other seed), tighter waves | IRON HERMIT (hermit crab: 2 claws + 2 shell cannons + core) |
| 5 OMEGA CITADEL | Stage 3 background reused (purple tint, red planet), final | CRIMSON KRAKEN (final: mechanical octopus, 2 cannons + 2 claws + core) |

`STAGES[i].bg/boss/tint/variant` select background, boss and tint. Boss artwork: `art/boss-src/*.jpg` -> `python3 art/make_bosses.py` -> `assets/boss/*.png` (3 damage states each) + `js/bossdata.js`; side-view profiles from `art/boss-src/side.jpg` (`bossK_sS.png`). Tank artwork: `art/tanks-src.jpg` -> `python3 art/make_tanks.py` -> `assets/tank/*.png` + `js/tankdata.js` (gun geometry). Stage 1 side-view props (palm islands, olive jet, clouds): `art/ref-side.jpg` -> `python3 art/make_scene.py` -> `assets/scene/` + `js/scenedata.js` (island ground profiles); the same jet from above: `python3 art/make_jet_top.py` -> `assets/scene/jet_top.png`. Stage 1 top view: the coast is drawn per pixel from one height field (`coastField` / `COAST` in `js/world.js`: deep sea with wave dashes, turquoise shallows, foam, sand, palm jungle, shoreline rocks), which `tileAt` / `landAt` also sample. Player jet (F-22-style, raven paint): low-poly model in `art/make_player.py` -> `js/playerdata.js` (top, side and 7 turn frames). You start with 6 bombs (max 9).

Items: **P** (red = Vulcan spread / blue = Laser focus, colour cycles, same colour levels up), **M** (homing missiles), **B** (bomb), **$** (coin).
1UP at 100,000 points, then every 200,000.

## Code layout

```
index.html        canvas + script loader
js/gfx.js         palette, ASCII sprites, pixel shapes, 5x5 bitmap font, copper bars
js/audio.js       WebAudio effects + step sequencer (stage / boss / shop music)
js/world.js       procedural tile backgrounds per stage + parallax
js/entities.js    enemy definitions / behaviour, wave scripts (SCRIPTS), items, effects, bosses
js/playerdata.js  player jet sprites (generated by art/make_player.py)
js/px.js          hand-authored pixel sprites (enemies) + tank drawing (PNG sprites)
js/game.js        state machine, player, input (keyboard / touch), view switch, take-off / landing, HUD, shop, render, main loop (fixed 60 Hz)
```

**View model:** the simulation always runs in portrait coordinates (240x320, forward = -y). SIDE view draws the same world rotated 90 degrees onto a 320x240 screen (`inSim()` transform; `upright()` stands sprites and text back up), so wave / boss / bullet code is shared by both views.
Side-only: profile sprites (`SPR.*S`), side backgrounds (`BG.drawSide`, floor / ceiling `floorH/ceilH` keep ground units on the floor and the player inside the terrain), the IRON LEVIATHAN side drawing.

**Graphics:** one look only — hand-authored pixel art. The canvas keeps logical 240x320 coordinates and only the back buffer is `RES` (2-4) times larger via `setTransform`, so pixels stay crisp. Sprites are built from ASCII rows (`sprite()`, `px.js`) with a distance-map shading pass (`shade16()`); enemies and tanks are drawn 1.5x (`ESCALE`).
`gfx.js` also has an optional muted "comfort" palette (`COMFORT`, `softColor()`); it is **off** because it made the picture look hazy.

**Cache note:** the title screen shows `VER xxxx` (top left) so you can confirm which build loaded. `index.html` appends `?t=<time>` to every script, so stale browser caches never run old code. Just bump `VERSION` in `game.js` when you change code. `run.sh` serves with no-store headers.

Stage content lives in `SCRIPTS` in `entities.js` (`[second, wave, args...]`).

## Android plan

1. Create an Android Studio project (gradle 8.7, JDK 17) and copy this folder into `assets/www/`.
2. Full-screen, portrait-locked Activity + `WebView` (`javaScriptEnabled`, `WebViewAssetLoader` serving `https://appassets.androidplatform.net/`).
3. Touch input, portrait resolution and audio unlock are already handled on the web side.
4. Later if needed: vibration (JS interface), high-score storage, pause on `onPause` (`G.state='pause'`).

## Status / resume notes (updated 2026-12-15)

**Done**
- Full prototype flow: title -> 5 stages -> bosses -> tally -> shop -> ending -> LOOP 2, game over / continue; take-off, landing, refuelling; side view.
- Headless auto-play (take-off -> combat -> boss -> landing -> shop) runs without runtime errors in both views.
- Published on GitHub Pages (see the link at the top).

**Not verified**
- Hand-played feel, sound and difficulty balance in a real browser; take-off / landing difficulty.

**Next candidates**
1. Balance pass after hands-on play (boss HP: `BOSSES` in `entities.js`; waves: `SCRIPTS`; shop prices: `SHOP` in `game.js`).
2. PWA (manifest + service worker). High scores are localStorage only; a global ranking needs a backend (Cloudflare Workers + D1 / Supabase).
3. Android WebView wrapper (see "Android plan").

**Automated test recipe:** open `index.html` with playwright / puppeteer and call, inside `page.evaluate`, things like `P.inv=999; keys.KeyZ=true; update()` repeatedly to run the whole game quickly (globals `G`, `P`, `keys`, `pressed`, `update`, `startGame` are reachable). For screenshots: `startGame(n); G.launch=null; G.carrier=null; G.phase='fight'; P.entering=false;`.
