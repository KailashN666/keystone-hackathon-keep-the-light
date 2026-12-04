# Keep the Light

## 1. The game

Keep the last lantern lit through one night on the veld. The Hollow, shadow things with ember eyes,
pour out of the dark; light burns them. Survive until dawn, five minutes, and the sun rises; let the
light go out and the night takes you.

### Controls

- The arrow keys or WASD walk. Up on the keys is up on the screen. Both work from the first second:
  the key listeners sit on the window, the canvas takes focus on every click and on begin, and a key
  already held when focus arrives is picked up on its first repeat. Arrows and Space never scroll the
  page; every key is released when the window loses focus, so nothing sticks.
- Hold the mouse button or a finger anywhere and the figure walks toward the pointer. Release to stop.
- No aiming and no attack button: the lantern burns whatever enters its light, hotter near the centre.
- Space pauses. Escape pauses too, and so does a small pause button at the top right for phones.
  A tab in the background pauses the game on its own.
- Enter or Space begins from the title and plays again from the end screens.
- The title screen says "click or tap to begin" and, smaller, "arrows or hold the mouse to walk".

### The start

On begin the title fades over 0.7 s while the camera sweeps up from the poster view to the play view.
One line sits in the lower third for four seconds, "Hold to walk. Keep the lantern lit until dawn.",
then fades; the top bar fades in with it and the clock ticks from the first second. The fourteen
Hollow of the title crowd do not rush: for the first three seconds they back away from the light,
then they hunt. "Again" from an end screen goes straight back into play without the line.

### The player

A lone figure in a long coat and a hat, the lantern held out in front in the right hand. 100 health,
no regeneration. Walk speed 5 m/s. The figure turns to face the direction of travel; the lantern swings
with it, so the light always sits a little ahead. The coat is a dark brown lit by the moon and by the
figure's own lantern, with a warm rim at its edges, so it reads as a figure and not a cutout.

### The lantern

Warm amber light, radius 4 m. Damage per second inside it: 25 at the centre falling linearly to 10 at
the edge. It flickers softly all the time, dims for a moment when the player is hit, and goes out when
the player dies. Its pool on the ground is computed in the ground and grass shaders: a hot core under
the lantern, a soft inverse square falloff, clearly lit to about 4 m and gone by 6 m, so the burning
radius is roughly where the light gets dim. A point light carries the same warmth onto the props and
the mist, an additive glow sits in the air around the cage, a faint disc fills the ground, and the small
flame in the cage is bright enough to bloom.

### The Hollow

This run one kind, the Shambler. 30 health, speed 2.2 m/s, a little random drift mixed into the chase,
and a soft separation from each other (found on a uniform grid) so they flow around the light instead of
stacking. A tall stooped shade a little taller than the player: a ragged hem that hovers a hand above
the ground, narrow hips, rounded shoulders, a small head sunk forward, two long thin arms hanging to
the knees. It sways slowly and wobbles faintly like smoke, each one to its own phase. Near black, with
a faint cold rim from the moon and, inside the lantern's reach, a strong warm light from the lantern's
side; the two eyes are pinpricks of ember just above the bloom threshold, flickering slightly, so they
read as points with a small halo and fade into the fog with distance. Burning Hollow shed embers.
Touching the player costs 6 health, then that Hollow waits 0.8 s before it can hurt again. They never
walk through the player.

Death: a Hollow dissolves, shrinking away over 0.4 s in a burst of 20 to 40 embers that rise and fade,
and leaves one ember on the ground. Ground embers rest and pulse; within 1.5 m of the player they drift
to the figure and are counted on the HUD. They do nothing more yet.

### Spawning and the night

Hollow spawn on a ring around the player, 24 m out and pushed further out in 5 m steps until the point
is just outside the camera's view. For the first 20 seconds the rate is 0.4 a second, so the first
minute teaches instead of kills; then the curve: 1 a second at 0:00 rising linearly to 6 a second at
5:00. Never more than 350 alive. Reaching 5:00 ends the run as a win with a plain dawn screen and the
stats; the real dawn sequence comes later. Balance proper is a later run; these are the design's
second guess.

### States

- Title: the world alive behind it, fourteen Hollow drifting at the edge of the light, a low poster
  camera creeping in slowly. "click or tap to begin", "arrows or hold the mouse to walk".
- Playing: the HUD shows health, the clock to dawn, embers and kills (burned); the intro line for the
  first four seconds.
- Paused.
- Dead: "The light went out", time survived, burned, embers, "again". The camera sinks back to the
  poster view while the lantern dies.
- Dawn: the same stats under "You kept the light".

Every overlay is HTML over the canvas, sized for a phone.

### The look

A night on the Karoo veld that reads as a place. Everything is dark except the light sources; the
lantern is the only warm light.

The sky: a deep indigo dome falling to the fog colour at the horizon, with a slightly lighter band
just above the horizon so silhouettes have something to stand against, 5200 twinkling stars, nearly
half of them crowded along a faint mottled Milky Way with a dark rift that arches across the dome, a
huge low moon with maria and a soft halo that blooms, and every 20 to 40 seconds a flash of dry
lightning low on one side of the horizon, sometimes a double, that also lifts the fog colour for a
few frames (switchable in config).

The ground: a dry grass and earth texture at a daylight albedo, straw over red earth with faint
stones and sparse pale blades, tiled every 9 m under a large variation noise (110 m) that hides the
tile and makes bare patches, lit in its own shader by the moon (a cold directional light from 30
degrees up and a dim sky ambient) and by the lantern. Under the moon it is a dark blue grey with
visible texture; inside the pool it is warm. Over it, about 8000 tufts of dry grass: alpha tested
crossed quads with a tuft drawn on a canvas, random height, yaw, width and tint, swaying in a wind
from the vertex shader, lit cool by the moon with lighter tips and warm by the lantern, fogged. The
field is a grid of 6 m cells around the player, refilled ahead as the player moves and seeded by cell,
so it never ends and never repeats within view; the tufts shrink toward the field's edge so no line
shows, bare patches of the ground have fewer tufts, and the count halves on screens under 700 px.

Two layers of low mist, lit like the ground so the lantern warms them, drift slowly on wispy canvas
noise and read as layers. Dust motes float in the glow. Embers drift up everywhere, most of them
inside the pool. Linear fog from 22 m to 66 m from the camera, in the colour of the horizon.

Props are silhouettes against the sky and in the fog, all built from primitives and all instanced:
Karoo windpumps (a lattice tower and a bladed wheel that turns slowly), aloes, dead trees, kraals of
low stone wall. They stand in an endless field of 24 m cells around the player, each cell seeded by
its coordinates so the same windpump is always on the same rise: most cells hold an aloe or two, a
third a dead tree, about one in eight a kraal, one in ten a windpump, so three to six silhouettes are
in the play camera's frame at any time and more in the poster view. The start is a clearing. The two
windpumps the title camera frames and the one far farmhouse with two warm windows are fixed. The
windows are fogged like the house, starting bright so they still glow at the title distance; unfogged
they floated alone as a small pale square once the house had dissolved.

Post processing is always on: ACES tone mapping at exposure 1.15 and sRGB output through the
composer's output pass, bloom with a threshold of 1.0 so only emissives bloom (eyes, embers, moon,
flame, the windows), a small radius so a pinprick stays a pinprick, then a finishing pass with a
vignette, fine film grain and a touch of chromatic aberration confined to the outer third of the
frame, which also carries the red edge pulse on a hit. The pixel ratio is capped at 1.5 and bloom
runs at half resolution. There are no shadow maps.

Camera: in play, three quarter top down, 16 m up and 10 m back, looking at a point a little ahead of
the player in the direction of travel and following with a soft lag; a short shake on damage. On the
title and the end screens a low poster camera behind and to the side of the figure, with the moon,
the farmhouse and two windpumps in frame, pushing in slowly. The two poses blend over 1.8 s.

### Debug

Open the game with `?debug` in the URL for a panel with fps, Hollow alive, draw calls and triangles
from the renderer, a button that spawns 350 at once, and every tunable as a live input.

## 2. Tunables

Everything lives in `src/game/config.js`, one object with a comment per entry. Hot values (speeds,
damage, spawn rates, camera offsets, post settings) are read every step or frame; the rest are pushed
into the live objects when a debug input changes.

- The night: `nightLength`.
- Player: `playerHealth`, `playerSpeed`, `playerTurnRate`, `figureColor`.
- Lantern: `lanternRadius`, `lanternDamageCentre`, `lanternDamageEdge`, where it is held, the point
  light (`lanternIntensity`, `lanternDistance`, `lanternDecay`), flicker, the shader pool
  (`lanternPoolStrength`, `lanternPoolFalloff`, `lanternPoolReach`, `lanternPoolCore`), glow and disc
  sizes and opacities, `lanternDimOnHit`, colours.
- Hollow: health, speed, drift and wander, separation radius and force, contact damage, cooldown and
  range, scale range, dissolve time, shed rate, body and rim colours, `hollowRimStrength`,
  `hollowWarmStrength`, eye colour, intensity and radius, the title crowd (`hollowTitleCount`,
  `hollowTitleRadius`), `hollowFleeTime`.
- Spawning: `spawnGraceTime`, `spawnGraceRate`, `spawnRateStart`, `spawnRateEnd`, `spawnMax`,
  `spawnRadius`, `spawnRadiusStep`.
- Embers: pull radius and speed, collect radius, colours and intensity, burst size, ambient and dust
  rates, `dustSize`.
- Camera: fov and the minimum half width kept visible on narrow screens, the play offsets and lag,
  shake, blend time, the title pose and push in.
- World: fog near and far, sky, horizon band and moon colours, `milkyWay`, moon position and size, the
  moon light, ambient, star count, ground size, tile and macro repeat, mist, lightning (`lightning`,
  `lightningMinGap`, `lightningMaxGap`), prop colour, cell, field and density, window colour and
  intensity, windpump spin.
- Grass: `grassCount`, `grassCell`, `grassField`, `grassHeight`, `grassWind`, `grassColor`, `grassTint`.
- Post: `pixelRatioMax`, bloom strength, radius and threshold, vignette, grain, aberration, the damage
  pulse, exposure.

## 3. Planned

Not in yet, in rough order:

- Balance from the first playtests; the numbers in config are the design's second guess, and the
  late night (six spawns a second) is untested.
- Levels and upgrades: embers as the currency of a run; a level bar; a pick of three upgrades per
  level (a wider light, a hotter centre, faster feet, a second lantern on the ground, a flare).
- More Hollow: Runners (fast, frail, in packs) and Brutes (slow, heavy, push through the light).
- The dawn sequence: the sky warming, the fog lifting, the last Hollow burning in the sun.
- Sound: wind, the windpump creak, the lantern's hiss, the Hollow's whisper, embers.
- A second beauty pass: a better figure, textured kraal stone, the farmhouse smoke, shooting stars,
  the Hollow's eyes flickering each to its own rhythm.
- Collisions with props, and a world that wraps or bounds so a long run never leaves the veld.
