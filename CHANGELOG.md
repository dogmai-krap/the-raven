# Changelog

Copyright (c) 2026 ph.d.park@gmail.com. All rights reserved.

## 2026-12-19 (1.8.2)
### Changed
- Top view: the formation fighters (`dart` V and swoop line, `saucer` snaking line) are drawn and hit-tested at 80% (`TOP_K` in `js/entities.js`), so the tight formations no longer overlap. Side view unchanged.

## 2026-12-19 (1.8.1)
### Changed
- Stage 1 top view: fighters and formation craft use the same olive jet as the side view, seen from above (`python3 art/make_jet_top.py` -> `assets/scene/jet_top.png`), as long as the side profile, so the two views match in design and size (the old wide pixel sprites were ~37 px across, the new planform is 25). Hit boxes follow the slimmer, longer shape.
- Player jet: main-wing span 1.3x wider (`SPAN` in `art/make_player.py`; top view and turn frames).
### Fixed
- Side view: the player jet's black underside showed the background through it. Its darkest body shade was exactly `#101018`, which `halfOutline` treats as an outline colour and thins to half pixels; the body shade is now `#13131c`.

## 2026-12-19 (1.8.0)
### Changed
- Stage 1 side view redrawn after the reference art (`art/ref-side.jpg` -> `python3 art/make_scene.py` -> `assets/scene/`): palm islands are pixel-art sprites (jungle mound, curved palms, rocks, sandy beach with foam; large / small, mirrored) instead of the procedural forest hills; the ground height (`floorH`) comes from each island's mound profile (`js/scenedata.js`), so tanks and the floor clamp follow the drawing. Fighters (`dart`) and formation craft (`saucer`) are the olive jet (national markings removed).
- Clouds (top and side view, stage 1 and the landing scene) are shaded cumulus sprites (small / medium / big) instead of white puffs.
- Stage 1 top view redrawn after a reference screenshot: instead of 16px tiles the coast is drawn per pixel from one height field (deep sea with short wave dashes and glints, turquoise shallows graded toward the shore, broken foam line, wet / dry sand, jungle carpeted with shaded palm crowns, boulders on the shoreline), cached in 128-row chunks built a few rows per frame ahead of the scroll. `tileAt` / `landAt` sample the same field.
- Player jet redesigned F-22-style in a raven paint scheme (gloss black, blue-violet sheen on leading edges, fin tips and chines, gold canopy): rendered from a low-poly model (`python3 art/make_player.py` -> `js/playerdata.js`) for the top view, side profile and the 7 U-turn frames. Engine flames moved to the new nozzles.
- Aircraft carrier redrawn after the stage-1 top-view reference. Top view: riveted grey deck in large panels, dark frame with equipment galleries and sponsons, two full-length yellow lines, white dashed centreline, arresting wires with sheave posts, a deck-edge elevator, and a long island superstructure on a sponson off the port edge (bridge windows, phased-array panel, funnel, radome, turning radar, beacon) casting a shadow on the deck; churned V wake and bow wave. The static deck is prerendered once. Side view: banded hull with hangar openings, portholes, sponsons, boot-topping above the red antifouling, catwalk rail and antennas, a large '07', and a taller island (base block, bridge tier with windows, funnel, lattice mast with yardarms, radar and beacon).
- Attack planes (fighters, formation craft, gunships) are drawn 1.3x larger, with matching hit boxes.
- Failed take-off: rolling off the bow below flying speed no longer banks around for another pass; the jet drops nose-first into the sea with a splash, then a new one comes up on the elevator (no life lost).
### Fixed
- Top view: tanks keep the whole hull on land as the curving coastline scrolls past (spawn needs all 9 hull points on land; a tank edges back onto firm ground if part of it is over water).

## 2026-12-19 (1.7.0)
### Changed
- Side view: bosses now use real left-facing profiles (`art/boss-src/side.jpg` -> `assets/boss/bossK_sS.png`) instead of the rotated top view, drawn upright. The art has the intact state only; battered / wrecked are synthesised (duller metal, soot, cracks, embers, chunks blown out). Parts (hit points, guns, craters, core glow) and the hull hit-test follow the profile in the side view (`bossView` swaps part offsets, extents and hover height when the view changes); the cockpit keeps the top-view art.
- Tanks aim, then fire: a reloaded tank waits until its gun points at the player and the shell leaves the muzzle along the barrel. Top view: the turret turns smoothly (no longer snapped to 16 directions). Side view: the gun is no longer baked into the profile; a barrel turns with the aim (`TANK_DATA` in `js/tankdata.js`, from `art/make_tanks.py`).
### Fixed
- Tanks no longer spawn on top of each other or drive through each other (top view: a tank turns back when another ground unit is in its way).

## 2026-12-19 (1.6.0)
### Changed
- Every stage now has its own boss, drawn from new artwork with three damage states (intact / battered / wrecked, picked from the remaining hull): 1 STEEL MANTA, 2 ABYSS ANGLER, 3 STORM MEDUSA, 4 IRON HERMIT, 5 CRIMSON KRAKEN. The same sprites are used in the top view, the side view (world rotated, so the boss faces left) and the cockpit forward view; stages 1 and 2 sheets were rotated 180 degrees to face down. The MK2 re-skins are gone (stages 4-5 have new bosses with their own attack patterns).
- Boss hit-test uses the sprite silhouette (`inHull`) instead of a rectangle. Exposed cores pulse with a halo. Part craters / smoke / hit flash overlay is shared by all views (`drawBossDamage`).
- Build: `npm run web` also copies `assets/`.
- Tanks redrawn from new artwork (`art/tanks-src.jpg` -> `python3 art/make_tanks.py` -> `assets/tank/`): five designs (heavy grey, olive medium, green medium, sand infantry tank, camouflaged light tank), picked at random per tank. National markings (crosses, white and red stars) are painted out. Top view: hull + turret that turns towards the player; side view: profile with the gun forward. Old ASCII tank sprites and the procedural fallback are removed. Tank hit box is 1.5x longer (matches the longer hull).
### Fixed
- Tanks no longer appear on or drive into water (sea, shallows). They spawn only where the whole hull fits on land (`BG.groundSpot`: 3 tiles in a column in the top view, raised island ground in the side view, not a sand bar); with open sea ahead the spawn waits for land (up to ~10 s) instead of dropping a tank on the water. Moving tanks turn back when the leading side of the hull would reach water (`BG.landAt`). Side view: tanks sit only on islands, never on the sea floor line.

## 2026-12-18 (1.5.0)
### Changed
- Landing and refuelling missions are now a single attempt (no retry): a crash / splash / hard landing / wire snap, a drogue hit or a dropped connection ends the mission (`LANDING ABORTED` / `REFUELING ABORTED`, no bonus). Set `LAND.tries` / `REF.tries` to 3 to restore the old three tries.
- Refuelling mission: the U-turn works here too (hold the slow key at low speed; same animation as the carrier landing, shared code `uTurnStart/Step/End/Fx` + `drawTurnJet`). Missing the nozzle (flying past it) no longer costs anything: turn around and come back. After a turn the cockpit view no longer shows the tanker ahead.
- Player hit radius against enemy bullets 1.5 -> 2 px (`PLAYER_HIT_R`); bullets now connect at 4 px (normal) / 5 px (big) from the plane centre.
### Fixed
- Side-view nebula background left a black gap on the left when the scroll went negative (flying west in the landing / refuelling scenes).
- Cockpit forward view: boss damage now shows. The part being shot flashes white, destroyed parts (turrets / eyes / cannons / pods / core) stay as charred craters with embers and smoke, badly hurt parts smoke and spark, scorch marks spread as the hull weakens, a hull bar sits over the boss, and the boss shakes and blows up while dying (it used to be a static silhouette that vanished the moment it started dying).
### Added
- Carrier landing: U-turn. Hold the slow key (LEFT while flying east, RIGHT while flying west) below stall speed for ~0.5 s and the plane banks through a half circle (profile squashes edge-on, nose pitches up, wingtip vapour) and flies back the other way. The plane drifts to the trailing side of the screen, controls mirror, and the cockpit view shows the carrier from the bow end.
### Changed
- Carrier landing U-turn is now 3D-looking and traces a big U: seven new jet frames (22.5 / 45 / 67.5 / head-on 90 / 112.5 / 135 / 157.5 degrees, `PXART.playerT`, rendered from a low-poly model into the existing palette) replace the flat squash; the plane banks into the turn, swings out ahead and back while coming toward the camera (larger, lower on screen), the camera holds still during the turn, the gear is tucked away, and a vapour trail marks the path. Turn takes 84 frames (was 56).
- Carrier landing: a wave-off (flying past the stern) and a bolter no longer cost a try; you keep flying and turn around for another pass. Crashes still use up one of the 3 tries. Landing from the bow side is a crash (`WRONG WAY!`).
- Title screen BGM: the first 4 bars of Holst's "Mars, the Bringer of War" (public domain) as a 5/4 G ostinato. Brass theme not added yet; rhythm/pitches are approximate.
- Side view: the copper rainbow bars behind the title (and shop) now span the full screen width instead of stopping at 320 px (`drawCopper` uses `SW`).
- Title BGM: 4-bar crescendo (per-bar `dyn`) with stacking sustained low tones (`pad`: G, +C, +Db) so it builds instead of repeating flat.
- Web: BGM now unlocks on the first input of any kind (any key, mouse, pointer, touch). Before, only mapped keys such as V started the sound.
- Audio engine: songs may set `spb` (steps per bar) and `sub` (steps per beat); defaults stay 16 / 4.

## 2026-12-17 (1.4.1)
### Changed
- Touch drag: the plane moved 1.3x the finger travel (too fast on phones); now 0.8x (`TOUCH_GAIN`).
- Android app: follows the phone's orientation (landscape = SIDE view, portrait = TOP view; `screenOrientation=fullSensor`). Browser keeps the V toggle.
- SIDE view fills wide screens: the world widens with the window (320 up to 560 logical px, 16:9 ~ 530) instead of leaving bars.
- Carrier island moved to the port (left) side in the top view and the landing cockpit view, so the side view (seen from starboard) never has it in front of the plane.
### Fixed
- Top view cockpit/gyro pitch was inverted: moving up the screen now pitches the nose up (horizon drops), matching the side view and landing.
- Landing/refuel scenes in portrait (TOP) view: the extra band above the scene now matches the stage backdrop (sea sky, bio-hive, or space) instead of always being blue sky.
### Changed
- Version 1.3.0 (versionCode 5, VERSION 1217A).

## 2026-12-16 (c)
### Changed
- Richer 16-bit look: warm-highlight / cool-shadow sprite shading with a dithered gradient, additive glow on bullets and sparks, multi-blob explosions with shockwave, embers and smoke.
- Space stage: dithered two-colour nebula (parallax), three twinkling star layers, shaded gas-giant planet. Sea stage: shaded clouds and sparkling sun glints on the water. New `js/vfx.js`.
- Hive: dark membrane haze; motes are dim and no longer glow (they were mistaken for enemy shots). Removed the neon pod glow.
- Coast: removed the dark cloud-shadow layer; sea-only effects (top: depth + sparse wave crests; side: depth-ramped sea, sun glitter path, brighter crests near the horizon). Sky, hills/islands and clouds are back to the original flat look.
- Ground relief on every stage: dithered shadow/highlight maps locked to the scrolling ground (top view), depth-shaded hills, cavern walls and hull plating with dithered band edges (side view).
- Clouds: small puffs and medium rows in both views; big towering cumulus only in side view, as the farthest backdrop drifting very slowly behind the islands (also on take-off, landing and refuelling).
- Clouds billow: every puff slowly breathes in size and drifts a pixel or two on its own phase (more for the big cumulus), so the shapes keep changing.
- Coast side view: layered mountains (hazy blue far ridge, craggy teal rock, forested foothills) behind the sea, and dappled-foliage forest hills as the terrain; also seen on take-off, landing and refuelling.
- Side view: moving up/down now pitches the cockpit horizon and gyroscope (no more left/right roll); the nose follows that pitch and vulcan, laser and missiles now leave along the nose direction at the moment of firing; shots are drawn along their own heading.
- Take-off now happens inside each stage's own backdrop: the carrier sits in the bio-hive cavern (stages 2 and 4) and in the orbital station (stages 3 and 5) instead of open sea, with stern thrusters in space; no more black cut when lifting off.
- Title: press 1-5 (or the numpad) to start at that stage, no Shift needed; the game always starts in TOP view.
- Cockpit: the sky palette and altitude now follow the stage's backdrop (stage 4 showed the space palette over the hive).
- Landing and aerial-refuelling missions use the stage's own backdrop (sea and sky, bio-hive cavern, orbital station, with the stage tint), the landing carrier and the cockpit palette match it.
- Top-view carrier: the flight deck now ends in a flat, squared-off bow with chamfered corners instead of a pencil point.
- Sprite outlines are now truly half as thick: sprites are stored at 2x and each outline pixel keeps only the half facing the body (planes, enemies, tanks, bullets).
- Banking: the player aircraft follows the cockpit horizon roll (top view: planform narrows and the lowered wing shades; side view: nose pitches with the cockpit).
- Take-off, landing and refuelling scenes: dithered sea/sky with sun glitter and far clouds, shaded carrier (deck, hull, island, glowing lights and beacon), hull shadow, arrestor-wire sparks, afterburner glow, tanker contrails and connection glow.
- Carrier: arrest-wire stopping distance 4x the original (trap phase lasts 140 frames); take-off acceleration tuned so lift-off speed is reached at ~77% of the deck.

## 2026-12-16 (b)
### Changed
- Tall screens: the cockpit panel grows to cover all spare height, so the game fills the whole phone display (large canopy view on top, status and instruments below).
- Touch take-off: keep the finger down to accelerate, then drag it ~12px up to rotate (down to brake). No fast flick needed.

## 2026-12-16
### Added
- Damage model: the fighter has a hull (100%) and four systems (engine, guns, left/right wing). Enemy shots do 20%, collisions 40%; the ship only explodes when the hull reaches 0. Damaged engines slow the ship, damaged guns fire slower, a damaged wing drags the ship sideways.
- Cockpit panel under the playfield: system damage + hull bar, canopy front view (horizon, contacts ahead, cracked glass), artificial horizon and altimeter.
- REPAIR item in the shop; the hull is also fully repaired after landing and on respawn.

## 2026-12-15 (b)
### Changed
- Phones: the screen now fills the display (no whole-number zoom on touch devices), requests fullscreen on the first touch, and tracks the visual viewport / rotation.

## 2026-12-15 (VER 1215A)

### Removed
- The extra graphics quality modes (keys 1/2/3, the GFX button, the on-screen toast and the quality labels) and all of their code (`js/hd.js`, `js/hd2.js`, glow / vignette / HD sprite builders). The game now has a single pixel-art look. The vector aircraft and boss art from earlier today remains in git history (commits `f7c6e7c`, `0cae437`) if it is ever needed again.

### Added
- Mechanically plausible aircraft art, top and side views: player fighter, interceptor, armoured gunship, alien strike craft, item transport and strike jet (intakes with bleed slots, rotary-cannon muzzles, petal-ring afterburner nozzles, wing hardpoints with missiles / rocket pods / bombs, flap and aileron hinges, canted fins, framed canopies with seats).
- Boss hardware overhaul: twin-barrel armoured turrets (coil railguns on the Citadel), Iron Leviathan VLS cells / CIWS / flak mounts / three main engines, Hive Queen acid-spitter organs and mandibles, Overmind Citadel thruster banks / shield dishes / docking bay.
- Copyright line on the title screen and the ending screen; `@` glyph in the bitmap font.
- `README.md` rewritten in English with the copyright / license notice; this changelog.

### Changed
- Version label moved to the top left of the title screen; "ORIGINAL GAME" line removed.
- The deck now has a fifth arresting wire (`WIRES = [16, 30, 44, 58, 72]`).

## 2026-12-14

### Added
- Vector bosses for the high-quality graphics modes (hull cached, parts drawn live: tracking turrets, eyes, maw, mine pods, cores).
- Game retitled **The Raven** (title screen, page title, README).

### Changed
- Colours are vivid again: the muted "comfort" palette is off (`COMFORT = false`) because it made the picture hazy.
- High-quality graphics are now the default for new visitors (saved choice still wins).
- Brighter sea palette with long whitecap crests; whiter clouds.
- Enemy outlines about 40% thinner and lighting / glints weaker than the player jet.

### Fixed
- Dark horizontal seams between background chunks.

### Removed
- Unused `sprites_png/` export folder.

### Infrastructure
- Repository made public and published on GitHub Pages: https://dogmai-krap.github.io/the-raven/
- Birds added to the stage 1 sea background.

## 2026-12-11 (VER 1211G)

- Graphics quality levels 1 / 2 / 3 (keys 1-3, saved); vector art for enemies, tanks and terrain at the higher levels.
- Side view (V), carrier take-off, landing mission after each stage, low-glare palette.

## 2026-11-17

- First playable prototype: title -> stages -> bosses -> tally -> shop -> ending -> LOOP 2, game over / continue.
- Fixed bosses not dying (hull absorbed bullets before parts) and debug warp key 9 not advancing `stageT`.
