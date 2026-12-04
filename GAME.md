# Keep the Light

## 1. The game

Keep the last lantern lit through one night on the veld. The Hollow, shadow things with ember eyes,
pour out of the dark; light burns them. Survive until dawn, five minutes, and the sun rises; let the
light go out and the night takes you.

### Controls

- WASD or the arrow keys walk. Up on the keys is up on the screen.
- Hold the mouse button or a finger anywhere and the figure walks toward the pointer. Release to stop.
- No aiming and no attack button: the lantern burns whatever enters its light, hotter near the centre.
- Space pauses. Escape pauses too, and so does a small pause button at the top right for phones.
  A tab in the background pauses the game on its own.
- Enter or Space begins from the title and plays again from the end screens.

### The player

A lone figure in a long coat and a hat, the lantern held out in front in the right hand. 100 health,
no regeneration. Walk speed 5 m/s. The figure turns to face the direction of travel; the lantern swings
with it, so the light always sits a little ahead.

### The lantern

Warm amber light, radius 4 m. Damage per second inside it: 25 at the centre falling linearly to 8 at
the edge. It flickers softly all the time, dims for a moment when the player is hit, and goes out when
the player dies. Its only companions are an additive glow, a faint disc of light on the grass and the
small flame in the cage, which is bright enough to bloom.

### The Hollow

This run one kind, the Shambler. 30 health, speed 2.2 m/s, a little random drift mixed into the chase,
and a soft separation from each other (found on a uniform grid) so they flow around the light instead of
stacking. Taller than the player, slightly stooped, near black with two small ember eyes that glow and
bloom; inside the light they take a warm rim and shed embers. Touching the player costs 10 health, then
that Hollow waits 0.6 s before it can hurt again. They never walk through the player.

Death: a Hollow dissolves, shrinking away over 0.4 s in a burst of 20 to 40 embers that rise and fade,
and leaves one ember on the ground. Ground embers rest and pulse; within 1.5 m of the player they drift
to the figure and are counted on the HUD. They do nothing more yet.

### Spawning and the night

Hollow spawn on a ring around the player, 24 m out and pushed further out in 5 m steps until the point
is just outside the camera's view. The rate is 1 a second at 0:00 rising linearly to 6 a second at 5:00.
Never more than 350 alive. Reaching 5:00 ends the run as a win with a plain dawn screen and the stats;
the real dawn sequence comes later.

### States

- Title: the world alive behind it, fourteen Hollow drifting at the edge of the light, a low poster
  camera creeping in slowly. "click or tap to begin".
- Playing: the HUD shows health, the clock to dawn, embers and kills (burned).
- Paused.
- Dead: "The light went out", time survived, burned, embers, "again". The camera sinks back to the
  poster view while the lantern dies.
- Dawn: the same stats under "You kept the light".

Every overlay is HTML over the canvas, sized for a phone.

### The look

A night on the Karoo veld. A deep indigo sky falling to black at the horizon, a huge moon low on the
horizon with a soft halo, a dense field of twinkling stars. The ground is dry grass and bare earth drawn
on a canvas, read as silhouette and faint moonlit texture under a cold directional moon and a very dim
sky ambient. Linear fog from 22 m to 62 m in the colour of the horizon, so the world dissolves and
there is no horizon line. The only warm light is the lantern. Two layers of ground mist, lit like the
ground, drift slowly on scrolling canvas noise.

Props are silhouettes against the sky and in the fog, all built from primitives: six Karoo windpumps
(a lattice tower and a bladed wheel that turns slowly), 48 aloes, 16 dead trees, five kraals of low
stone wall, and one far farmhouse with two warm windows that glow through the fog. They are scattered
on a seeded layout, so the veld is the same every run, and the player starts in a clearing. Repeated
props are instanced; the rest are merged into one draw call each.

Embers drift up everywhere, denser near the lantern. Dust motes float in the glow. Burning Hollow shed
embers; dying ones burst.

Post processing is always on: ACES tone mapping and sRGB output through the composer's output pass,
bloom with a threshold of 1.0 so only emissives bloom (eyes, embers, moon, flame, the farmhouse
windows), then a finishing pass with a vignette, fine film grain and a touch of chromatic aberration at
the edges, which also carries the red edge pulse on a hit. The pixel ratio is capped at 1.5 and bloom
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
- Player: `playerHealth`, `playerSpeed`, `playerTurnRate`.
- Lantern: `lanternRadius`, `lanternDamageCentre`, `lanternDamageEdge`, where it is held, the point
  light (`lanternIntensity`, `lanternDistance`, `lanternDecay`), flicker, glow and disc sizes and
  opacities, `lanternDimOnHit`, colours.
- Hollow: health, speed, drift and wander, separation radius and force, contact damage, cooldown and
  range, scale range, dissolve time, shed rate, body, rim and eye colours, eye intensity, the title
  crowd (`hollowTitleCount`, `hollowTitleRadius`).
- Spawning: `spawnRateStart`, `spawnRateEnd`, `spawnMax`, `spawnRadius`, `spawnRadiusStep`.
- Embers: pull radius and speed, collect radius, colours and intensity, burst size, ambient and dust
  rates.
- Camera: fov and the minimum half width kept visible on narrow screens, the play offsets and lag,
  shake, blend time, the title pose and push in.
- World: fog near and far, sky and moon colours, moon position and size, the moon light, ambient,
  star count, ground size and tile, mist, prop and window colours, windpump spin.
- Post: `pixelRatioMax`, bloom strength, radius and threshold, vignette, grain, aberration, the damage
  pulse, exposure.

## 3. Planned

Not in yet, in rough order:

- Levels and upgrades: embers as the currency of a run; a level bar; a pick of three upgrades per
  level (a wider light, a hotter centre, faster feet, a second lantern on the ground, a flare).
- More Hollow: Runners (fast, frail, in packs) and Brutes (slow, heavy, push through the light).
- The dawn sequence: the sky warming, the fog lifting, the last Hollow burning in the sun.
- Sound: wind, the windpump creak, the lantern's hiss, the Hollow's whisper, embers.
- The beauty pass: grass blades near the lantern, a better figure, textured kraal stone, the farmhouse
  smoke, shooting stars.
- Collisions with props, and a world that wraps or bounds so a long run never leaves the veld.
- Balance from the first playtests; the numbers in config are the design's first guess.
