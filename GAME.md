# Keep the Light

## 1. The game

Keep the last lantern lit through one night on the veld. Escape the skelms. Skelms (one skelm, many
skelms: a word for rascals) are shadow things with ember eyes that pour out of the dark; light burns
them. The lantern burns oil, the embers of the burnt make you stronger, old lamp posts can be lit
along the way and now and then a power lies glinting in the grass. Survive until dawn, five minutes,
and the sun rises; let the light go out, or let them take you, and the night ends there.

The code calls the Skelms `hollow` (`hollow.js`, `hollowMesh.js`, the `hollow*` tunables); only the
player and this document say Skelm.

### Controls

- The arrow keys or WASD walk. Up on the keys is up on the screen. Both work from the first second:
  the key listeners sit on the window, the canvas takes focus on every click and on begin, and a key
  already held when focus arrives is picked up on its first repeat. Arrows and Space never scroll the
  page; every key is released when the window loses focus, so nothing sticks.
- Hold the mouse button or a finger anywhere and the figure walks toward the pointer. Release to stop.
- No aiming and no attack button: the lantern burns whatever enters its light, hotter near the centre.
- An upgrade card is chosen by click or tap, or with 1, 2, 3.
- Space pauses. Escape pauses too, and so does a small pause button at the top right for phones.
  A tab in the background pauses the game on its own. Nothing pauses while the cards are up. The
  pause screen carries three lines of help and the brightness slider.
- Enter or Space begins from the title and plays again from the end screens.
- The title screen says "click or tap to begin" and, smaller, "arrows or hold the mouse to walk".

### The start

On begin the title fades over 0.7 s while the camera sweeps up from the poster view to the play view.
One line sits in the lower third for four seconds, "Hold to walk. Keep the lantern lit until dawn.",
then fades; the top bar fades in with it and the clock ticks from the first second. The fourteen
skelms of the title crowd do not rush: for the first three seconds they back away from the light,
then they hunt. "Again" from an end screen goes straight back into play without the intro line; the
Shamblers line comes one second in, and every other line as in any run.

### The lines

Everything the game says during play is one quiet line in the lower third, in the intro line's place
and style, held 3.5 s. Lines wait their turn, one on screen at a time, never under the upgrade cards;
the two about low oil go to the front. Each is said once a run, on every run, Again included.

| Line | When |
|---|---|
| "Hold to walk. Keep the lantern lit until dawn." | on begin from the title, 4 s |
| "Shamblers. Stooped shades with ember eyes." | when the intro line has gone (1 s in after Again) |
| "Oil. Walk over it." | the first time a can of oil appears, at 0:20 |
| "A lamp post. Stand by it." | the first time the player comes within 6 m of an unlit lamp post |
| "Oil is running low." | the first time the oil falls under 40 |
| "The lantern is dying." | the first time the oil falls under 15 |
| "Runners. Thin shapes with pale eyes, never alone." | 1:00 |
| "Brutes. Broad and hunched, eyes like coals." | 2:00 |
| "The Swell." | 3:00 |

The pause screen has three lines of help under "space or tap to continue": "Skelms burn in your
light. Keep them in it.", "Oil cans glint amber. Walk over them.", "Stand by a lamp post to light
it.". All of these are in the config.

### The player

A lone figure in a long coat and a hat, the lantern held out in front in the right hand. 100 health,
no regeneration. Walk speed 5 m/s. The figure turns to face the direction of travel; the lantern swings
with it, so the light always sits a little ahead. The coat is a dark brown lit by the moon, by the
figure's own lantern and by any lit beacon, with a warm rim at its edges.

### The lantern

Warm amber light, radius 4 m. Damage per second inside it: 25 at the centre falling linearly to 10 at
the edge. It flickers softly all the time, dims for a moment when the player is hit, and goes out when
the run ends. Its pool on the ground is computed in the ground and grass shaders from the lantern's
own position, taken again every frame and never smoothed: a hot core under the lantern, a soft
inverse square falloff, clearly lit to about 4 m and gone by 6 m. The pool keeps that shape as the
light grows or shrinks (upgrades, oil, powers). Grass inside the pool is lit on its faces, the normal
taken as facing the lantern, so the pool reads as light on grass. A point light carries the same
warmth onto the props and the mist, an additive glow sits in the air around the cage, a faint disc
fills the ground, and the small flame in the cage is bright enough to bloom. The dust in the glow is
shown only where the light falls on it, and the sparks born in the light are born a little ahead of a
runner, so the light's body stays on the lantern.

The lantern also speaks: the flame flares when a can of oil is poured in, when a beacon catches, and
on a kill streak. Five kills within four seconds make the flame flare and the light swell by 20
percent for a second. That feedback is never text.

### Skelms

They spawn on a ring around the player and hunt. All kinds share one body: a tall stooped shade, a
ragged hem that hovers a hand above the ground, narrow hips, rounded shoulders, a small head sunk
forward, two long thin arms hanging to the knees, near black with a faint cold rim from the moon. They
sway and wobble like smoke. A kind is a scale, an eye colour and a row of numbers. Their eyes are
bright enough (4.5 times their colour) to show as a wall of points at the fog line, and each stands
on a soft dark disc of shadow, so a skelm reads against lit ground.

| Kind | From | Look | Health | Speed | Touch | Cooldown | What it does |
|---|---|---|---|---|---|---|---|
| Shambler | 0:00 | stooped (1.0 to 1.3 times the body), ember eyes `#ff8a2a` | 32 | 2.2 m/s | 6 | 0.8 s | walks at you, a little drift in its step |
| Runner | 1:00 | thin and tall (0.7 across, 1.1 up), pale eyes `#ffd9a0` | 12 | 3.4 m/s | 5 | 0.6 s | comes in packs of four; every 3 s within 14 m it lunges for 1.2 s at 6.5 m/s, straight at where you were |
| Brute | 2:00 | broad and hunched (1.8 times the size), coal red eyes `#ff3a1a` | 180 | 1.6 m/s | 14 | 1.2 s | shoves you 2.5 m away over 0.3 s on contact; leaves 5 embers |

They push each other apart (a uniform grid finds neighbours) so they flow around the light instead of
stacking, and they are never inside the player: whoever moved, a skelm is kept at arm's length every
step, which is also why a shove can never end inside a Brute.

Burning is legible, and a burning skelm is still a shadow. Inside the lantern's reach a skelm takes
only a warm edge; its body stays near black. In the light it ignites: over 0.6 s fire rises from the
ragged hem and from the hands, yellow where it is thickest and orange where it thins, licking and
flickering with noise, climbing toward the chest as the ignite value rises, while the head and
shoulders stay dark. The embers it sheds (up to 5 a second) come off the fire. When its health is
gone the fire takes the whole body for an instant, a ball of fire swells where it stood, and it
shrinks away over 0.4 s in a burst of flames and 20 to 40 embers, leaving an ember on the ground.
Never a pale body: only the frozen die pale. Out of the light the fire dies back.

### Spawning, the phases and the night

Skelms spawn on a ring 24 m out, pushed further out in 5 m steps until the point is just outside the
camera's view. While the player moves faster than 1 m/s, 65 percent of spawns land within 50 degrees
of the direction of travel and the rest anywhere on the ring; standing still, anywhere. Running in a
straight line runs into them.

For the first 20 seconds the rate is 0.4 a second; then 1.5 a second at 0:00 rising linearly to 8 a
second at 5:00. Never more than 350 alive.

| Phase | From | What changes | Announced as |
|---|---|---|---|
| Shamblers | 0:00 | only Shamblers | "Shamblers. Stooped shades with ember eyes." |
| Runners | 1:00 | one spawn in seven is a pack of four Runners | "Runners. Thin shapes with pale eyes, never alone." |
| Brutes | 2:00 | one Brute per seven spawns, rising to one per three by 5:00 | "Brutes. Broad and hunched, eyes like coals." |
| The Swell | 3:00 | the spawn rate times 1.5 for the rest of the night, a Runner pack one spawn in five, the mist half as thick again, the moon 40 percent dimmer under cloud | "The Swell." |

Each line appears once a run (see The lines). They say how a kind looks, never what it does. The
lines and the mix are in the config.

Reaching 5:00 wins the run, and the sun comes up: see Dawn.

### Embers and levels

Embers are the experience of a run. An ember on the ground rests and pulses; within the pull of the
light it flies to the figure with a short trail, and the ember count on the HUD pulses once. The
pull is measured from the centre of the lantern's light and reaches the light's current radius plus
0.5 m, never less than 3.5 m, so whatever dies in the light feeds the player (a Brute's five lie
close together and come in the same way); Draw adds to it. Embers burnt elsewhere, by a beacon or a
wisp, wait to be walked to. A level bar, labelled with the level, sits under the clock. Level 2 costs 10 embers and each next level 1.35 times the last, rounded:
10, 14, 19, 26, 35, 47, 63, 85, 115.

On a level up the simulation slows to a twentieth of its speed (one multiplier on the fixed step: the
cards, the HUD and the camera run on real time, the flicker and the particles slow with the world),
nothing can hurt, the frame loses most of its colour and three cards fade in, a name and a line each.
One is chosen by click or tap, or 1, 2, 3; then the world snaps back over 0.3 s. The three are drawn
without repeats from the ranks still open.

| Upgrade | Ranks | Each rank |
|---|---|---|
| Brighter | 4 | light radius +15 percent, and the oil burns 10 percent faster |
| Hotter | 4 | lantern damage +25 percent |
| Vigour | 4 | max health +25, and 25 healed on the pick |
| Swift | 3 | walk speed +10 percent |
| Draw | 3 | ember pull radius +2 m |
| Wisps | 3 | one more small flame orbiting at 2.5 m; it burns what it touches at the edge rate |
| Flare | 3 | every 8 s (6.5, then 5) the lantern bursts to twice its radius for 0.4 s, burning at the centre rate and throwing skelms back 3 m |
| Afterburn | 2 | a burnt skelm leaves a patch of fire 1.5 m across for 3 s that burns at the edge rate (rank 2: wider and 4.5 s) |
| Steady Hand | 1 | damage taken minus 30 percent, and nothing shoves you |
| Second Wind | 1 | once a run, at zero health, the lantern flares, every skelm within 8 m burns and you stand up with a third of your health |

The effects live in one place, `upgrades.js`, which writes the live values the systems read on top of
the base numbers in the config; `?debug` always shows and edits the base numbers.

### Oil

The lantern burns oil: a tank of 100 that lasts 90 s at the base burn. Below 40 the light's radius and
brightness fall linearly, to 55 percent at nothing; at nothing the lantern gutters out and the run
ends. The death screen says "The light went out" either way; its second line says which it was, "The
oil ran dry." or "The skelms took you.". The oil gauge sits under the health bar, amber, and pulses
under 25. The game says so twice, once each a run: "Oil is running low." under 40 and "The lantern is
dying." under 15.

Oil cans: a small dark can under a bright amber glint in a wide soft halo, with a small flame
standing over it, so it reads at a glance. One appears every 20 s from 0:20, 8 to 14 m from the
player (the camera shows about ten metres around the figure) and never inside the light or within
8 m of a lit beacon. The first can of a run lands on screen wherever the player is looking, with the
line "Oil. Walk over it."; after that, seven times in ten a can lies somewhere behind the direction
of travel. At most three in the world, and one left 30 m behind is gone, so there is always room for
the next one near the player. Touched, it gives 40 oil
and the flame flares. Brighter costs oil, so a wide light is paid for.

Edge markers: while the oil is under 60 the nearest can, and every pickup for as long as it lies
there, is pointed at by a small soft dot in its colour at the edge of the screen, in its direction.
The dot fades with distance (never below a third), is gone when the thing itself is on screen, and
the oil's dot pulses while the gauge does.

### Beacons

Old lamp posts stand in the prop field, in about one cell in nine (cells are 24 m), seeded by the cell
like everything else there, never within 10 m of the start. Unlit: a dark post with a dead lamp.
Stand within 2.5 m for 2 s, a thin ring filling around the post, and it lights for the rest of the
run: the lamp glows and blooms, it throws its own pool on the ground and the grass, and it burns
skelms within 5 m at the lantern's edge rate. The eight lit beacons nearest the player feed the
shaders. The HUD counts them, "beacons 3". The first time the player comes within 6 m of an unlit
post the game says "A lamp post. Stand by it.".

A beacon is a place to fight from, not to wait at: inside a lit beacon's 5 m the lantern burns oil
1.5 times as fast, and no can of oil is ever put down within 8 m of one.

### Pickups

Timed powers, touched to use, no inventory. One appears every 45 s from 0:40, 10 to 16 m from the
player, at most two in the world; each is a large glint that blooms in its own colour, pointed at by
an edge marker while it is off screen, and a timer bar under the top bar runs while it lasts.

| Pickup | Glint | Lasts | What it does |
|---|---|---|---|
| Wildfire | gold | 12 s | the light's radius doubles, everything inside is alight at once, and every skelm flees |
| Frost | pale blue | 8 s | every skelm within 14 m freezes: still, eyes dim, body pale; the frozen burn at double rate and die in pale shards; a pale disc of frost fades on the ground |
| Thunder | white | 5 s | a white flash; every skelm within 10 m is thrown back 6 m over 0.4 s and stunned for 5 s, Runners among them die outright; a dark scorch fades over 10 s |
| Will-o'-the-wisp | green | 10 s | a green light drifts away from the player at 3 m/s and every skelm chases it; then it bursts and burns everything within 4 m of it |

### Events

The game emits named events on a small bus (`events.js`) and listens to none of them: sound attaches
there without touching gameplay.

| Event | Payload | When |
|---|---|---|
| `burn` | `kind` | a skelm ignites |
| `kill` | `kind`, `x`, `z` | a skelm burns away (also those the sunrise burns, which are not counted) |
| `hit` | `kind`, `damage` | the player is touched |
| `levelup` | `level` | a level is reached |
| `upgrade` | `id`, `rank` | a card is picked |
| `pickup` | `which` | `wildfire`, `frost`, `thunder` or `wisp` is touched |
| `oil` | `oil` | a can is collected |
| `beacon` | `count` | a beacon is lit |
| `phase` | `which`, `index` | `shamblers`, `runners`, `brutes`, `swell` |
| `lowoil` | `oil` | once each time the gauge falls under 25 |
| `death` | `cause`, `time` | `skelms` or `oil` |
| `dawn` | `time` | the night is survived: fired at the start of the sunrise |

Kinds are 0 Shambler, 1 Runner, 2 Brute.

### States

- Title: the world alive behind it, fourteen skelms drifting at the edge of the light, a low poster
  camera creeping in slowly. "Keep the last lantern lit through one night on the veld. Escape the
  skelms.", "click or tap to begin", "arrows or hold the mouse to walk".
- Playing: the HUD (below), the lines, the timer of a power, the edge markers, the cards.
- Paused: "Paused", "space or tap to continue", the three lines of help, the brightness slider.
- Dead: "The light went out", the line that says why, time survived, skelms burned, embers, level,
  beacons, "again". The camera sinks back to the poster view while the lantern dies.
- Dawning: the twelve seconds of sunrise after a night survived. Nothing can be done and nothing
  can hurt.
- Dawn: the same stats under "You kept the light" and "Dawn on the veld.", and "again".

Every overlay is HTML over the canvas.

### The HUD

One bar across the top. Its icons are inline SVG drawn by hand on a 16 pixel grid.

- Left, two rows that cannot be mistaken for each other: a figure in a hat and the health bar in
  rose (`#e0665a`), then a lantern and the oil bar in amber (`#e8a84a`). On screens wider than
  700 px each bar has its small caps label, "health" and "oil". The oil row pulses under 25.
- Middle: the clock to dawn, and under it the level bar labelled "level 1".
- Right: a flame and "embers 12", a lamp post and "beacons 3", two eyes and "skelms burned 19". On
  narrow screens the words go and the icons and numbers stay.
- Under the bar, the timer of a power while one lasts. At the screen's edge, the markers.

Brightness is the only setting: a slider labelled "brightness", 0.6 to 1.8, default 1.0, on the pause
screen and small in a corner of the title. It multiplies the finished frame before the vignette. It
is kept between visits in the browser's local storage; where there is no storage the game runs the
same and the choice lasts for the visit.

Fear: under 30 health the red pulse of a hit does not quite fade. The edge of the frame keeps a
faint red and the vignette breathes, about once in three seconds, until the player is healed above 30.

### Dawn

The ending is the reward. One value, 0 for night to 1 for day, drives all of it; the sky, the fog,
the lights and the finishing pass read it, and everything they show is computed afresh from that
value and the config, so "again" brings the night back exactly.

- From 4:40 the eastern sky begins to pale: the value climbs to 0.18 by 5:00.
- At 5:00 the run is won and the `dawn` event fires. The player is immune, the skelms stop where
  they are, the camera sinks to the poster view, which looks east, and the HUD fades out.
- Over the next 12 s the value climbs to 1. The horizon and the fog warm through rose to amber, the
  east glows and the sun's disc climbs over it a little left of centre, the stars, the Milky Way and
  the moon fade, the moon's light turns into the sun's and brightens, the ambient rises, the mist
  thins and warms, the vignette opens.
- A wave of sunlight crosses the veld from east to west at 8 m/s, starting 36 m east of the player:
  a bright crest on the ground and the grass with daylight behind it. Every skelm it passes catches
  fire as it nears and bursts into embers as it arrives. Those are the sun's: they are not counted.
- Then the card: the night's stats under "You kept the light" and "Dawn on the veld.", and "again".

`dawnSequence` 0 switches the sunrise off and shows the card at once over the night sky. In `?debug`
the "to dawn" button jumps a run to 4:38.

### The look

A night on the Karoo veld that reads as a place. Everything is dark except the light sources; the
lantern, the beacons and fire are the only warm light.

The sky: a deep indigo dome falling to the fog colour at the horizon, with a slightly lighter band
just above the horizon so silhouettes have something to stand against, 5200 twinkling stars, nearly
half of them crowded along a faint mottled Milky Way with a dark rift that arches across the dome, a
huge low moon with maria and a soft halo that blooms, and every 20 to 40 seconds a flash of dry
lightning low on one side of the horizon, sometimes a double, that also lifts the fog colour for a
few frames (switchable in config).

The ground: a dry grass and earth texture at a daylight albedo, straw over red earth with faint
stones and sparse pale blades, tiled every 9 m under a large variation noise (110 m) that hides the
tile and makes bare patches, lit in its own shader by the moon, the lantern and the beacons. Over it,
about 6000 tufts of dry grass: alpha tested crossed quads with a tuft drawn on a canvas, random
height, yaw, width and tint, swaying in a wind from the vertex shader, lit cool by the moon with
lighter tips and warm on their faces by the lantern and the beacons, fogged. The field is a grid of
6 m cells around the player, refilled ahead as the player moves and seeded by cell, so it never ends
and never repeats within view; the count halves on screens under 700 px.

Two layers of low mist, lit like the ground so the lantern warms them, drift slowly on wispy canvas
noise. Dust motes float in the glow. Embers drift up everywhere, most of them inside the pool. Linear
fog from 22 m to 66 m from the camera, in the colour of the horizon.

Props are silhouettes against the sky and in the fog, all built from primitives and all instanced:
Karoo windpumps, aloes, dead trees, kraals of low stone wall, and the lamp posts. They stand in an
endless field of 24 m cells around the player, each cell seeded by its coordinates. The start is a
clearing. The two windpumps the title camera frames and the one far farmhouse with two warm windows
are fixed.

Glints (oil cans, pickups, the glow of lit lamps, wisps, patches of fire, the ball of fire of a
death) are soft points with a hot core, each its own colour, drawn additively in one call so they
bloom; the same call draws the small flame over a can.

The frame is brighter than it was: the moon's light is 1.4 times and the ambient 1.3 times their
first values, and the exposure is 1.3.

Post processing is always on: ACES tone mapping at exposure 1.3 and sRGB output, bloom with a
threshold of 1.0 so only emissives bloom, then a finishing pass with the brightness setting, a
vignette, fine film grain, a touch of chromatic aberration at the frame's edge, the red edge pulse on
a hit and the breathing of fear, the loss of colour while the cards are up and the white flash of
thunder. There are no shadow maps; the skelms' contact shadows are soft discs.

Camera: in play, three quarter top down, 13 m up and 8.5 m back, looking at a point a little ahead of
the player in the direction of travel and following with a soft lag; a short shake on damage, a
longer one from a Brute. At least 10 m stays visible either side of the player on narrow screens. On
the title and the end screens a low poster camera behind and to the side of the figure. The two poses
blend over 1.8 s.

### Adaptive quality

The pixel ratio is capped at 1.5 and bloom runs at half resolution. A watchdog measures the frame
rate: an average under 48 fps over three seconds halves the grass (once); under it again in a later
three seconds, the pixel ratio drops to 1.0 (once); never lower than that. The steps taken are listed
in the `?debug` panel.

### Debug

Open the game with `?debug` in the URL for a panel with fps, skelms alive, draw calls and triangles
from the renderer, the level, the oil, the pixel ratio and the quality steps taken, a button that
spawns 350 Shamblers at once, and every tunable as a live input (the base numbers).

## 2. Tunables

Everything lives in `src/game/config.js`, one object with a comment per entry. Hot values are read
every step or frame; the rest are pushed into the live objects when a debug input changes. The run's
upgrades are applied on top at run time and never written back.

- The night: `nightLength`.
- Text: `textTagline`, `textIntro`, `textDeathSkelms`, `textDeathOil`, `textDawn`, the hints
  (`textOilCan`, `textOilLow`, `textOilDying`, `textLampPost`), the help (`textHelp1` to `textHelp3`),
  the four `announce*` lines, `announceHold`, `announceFirst`, `announceAgain`, and when the hints
  are said: `hintOilLow`, `hintOilDying`, `hintLampPost`.
- Player: `playerHealth`, `playerSpeed`, `playerTurnRate`, `figureColor`.
- Lantern: `lanternRadius`, `lanternDamageCentre`, `lanternDamageEdge`, where it is held, the point
  light, flicker, the shader pool (`lanternPoolStrength`, `lanternPoolFalloff`, `lanternPoolReach`,
  `lanternPoolCore`), `grassLanternLow` and `grassLanternTip` (the light on a blade), glow and disc,
  `lanternDimOnHit`, colours.
- Skelms: the Shambler's `hollow*` entries (health, speed, drift, separation, contact, scale,
  `hollowShadow`, dissolve, shed rate, colours, eyes, the title crowd, `hollowFleeTime`); `runner*`;
  `brute*`; `swell*`.
- Spawning: the grace, `spawnRateStart`, `spawnRateEnd`, `spawnMax`, `spawnRadius`, `spawnRadiusStep`,
  `spawnBias`, `spawnBiasArc`, `spawnBiasSpeed`; the mix: `runnerFrom`, `runnerPackSize`,
  `runnerPackChance`, `runnerPackChanceSwell`, `bruteFrom`, `bruteEveryStart`, `bruteEveryEnd`,
  `swellFrom`, `swellRate`, `swellMist`, `swellMoon`.
- Burning: `igniteTime`, `igniteGlow`, `igniteHot`, `igniteCool`, `deathFlash`, `frostBurn`, the streak
  (`streakKills`, `streakWindow`, `streakSwell`, `streakTime`).
- Embers and levels: `emberPullRadius` (the floor of the pull), `emberPullPad`, pull speed, collect
  radius, colours, burst size, ambient and dust rates; `levels`, `levelFirst`, `levelGrowth`,
  `levelTimeScale`, `levelSnapBack`, `levelDesaturate`.
- Upgrades: `upBrighter`, `upBrighterOil`, `upHotter`, `upVigour`, `upSwift`, `upDraw`, `wisp*`,
  `flare*`, `afterburn*`, `upSteady`, `secondWind*`.
- Oil: `oil`, `oilTank`, `oilSeconds`, `oilDimBelow`, `oilDimTo`, `oilLow`, `oilBeaconBurn`, `oilCan*`
  (`oilCanBeaconGap` among them), `itemMinDist` and `itemMaxDist` for cans, `powerMinDist` and
  `powerMaxDist` for pickups, `itemTouch`, `itemDespawn`; the markers: `markers`, `markerOilBelow`,
  `markerMargin`, `markerFar`.
- Beacons: `beacons`, `beaconChance`, `beaconKeepOut`, `beaconTouch`, `beaconCharge`, `beaconRadius`.
- Pickups: `powers`, `powerFrom`, `powerEvery`, `powerMax`, `wildfire*`, `frost*`, `thunder*`,
  `scorchTime`, `willowisp`, `decoy*`.
- Camera: fov and the minimum half width, `cameraUp`, `cameraBack`, look ahead, lag, shake, blend
  time, the title pose and push in.
- World: fog, sky, moon, ambient, stars, ground, mist, lightning, props, windows, windpumps.
- Grass: `grassCount`, `grassCell`, `grassField`, `grassHeight`, `grassWind`, `grassColor`, `grassTint`.
- Quality: `adaptiveQuality`, `qualityMinFps`, `qualityWindow`, `pixelRatioMax`.
- Post: bloom strength, radius and threshold, vignette, grain, aberration, the damage pulse, exposure,
  `fearBelow`, `fear`.
- Dawn: `dawnSequence`, `dawnPaleTime`, `dawnPale`, `dawnTime`, `dawnAzimuth`, `dawnWaveStart`,
  `dawnWaveSpeed`, `dawnRose`, `dawnAmber`, `dawnZenith`, `dawnSunColor`, `dawnSunIntensity`,
  `dawnAmbientColor`, `dawnAmbientIntensity`.

`oil`, `beacons`, `powers`, `levels`, `willowisp`, `lightning`, `adaptiveQuality`, `markers` and
`dawnSequence` are switches: 1 is on, 0 is off.

## 3. Planned

Not in yet, in rough order:

- Sound, attached to the event bus: wind, the windpump creak, the lantern's hiss, a skelm catching
  fire, the ember chime, the level up, thunder, and the dawn.
- A phone layout: the top bar is built for a wide screen and only shrinks on a narrow one; the
  cards, the markers and the slider have not been tried under a thumb.
- Balance from people. The numbers have only been tried by scripted test players that walk in a
  fixed way: how long a tank lasts, how thick the skelms come, the cost of a level, the Runner's
  lunge, the Brute's health, the Swell.
- NightNight Ma at 4:00, as an idea: one great skelm that the night has been building toward.
- A second beauty pass: a better figure, textured kraal stone, the farmhouse smoke, shooting stars,
  each skelm's eyes flickering to its own rhythm, a body of its own for each kind.
- Collisions with props, and a world that wraps or bounds so a long run never leaves the veld.
