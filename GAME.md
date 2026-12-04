# Keep the Light

## 1. The game

Keep the last lantern lit through one night on the veld. Escape the skelms. Skelms (one skelm, many
skelms: a word for rascals) are shadow things with ember eyes that pour out of the dark; light burns
them. The lantern burns oil, the embers of the burnt make you stronger, old lamp posts can be lit
along the way and now and then a power stands in a column of light in the grass. Survive until dawn, five minutes,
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
  pause screen carries three lines of help and the two sliders, brightness and volume.
- M mutes and unmutes the sound, in any state.
- Enter or Space begins from the title and plays again from the end screens.
- The title screen says "click or tap to begin" and, smaller, "arrows or hold the mouse to walk",
  and under those three small lines of how it works (see States).

### The start

On begin the title fades over 0.7 s while the camera sweeps up from the poster view to the play view.
Two lines sit in the lower third, one after the other, and say plainly what to do: "Hold to walk.
Make your light burn the skelms." for four seconds, then "Don't get cornered. Keep the lantern lit
until dawn."; the top bar fades in with the first and the clock ticks from the first second. The fourteen
skelms of the title crowd do not rush: for the first three seconds they back away from the light,
then they hunt. "Again" from an end screen goes straight back into play without the intro lines; the
Shamblers line comes one second in, and every other line as in any run.

### The lines

Everything the game says during play is one quiet line in the lower third, in the intro line's place
and style, held 3.5 s. Lines wait their turn, one on screen at a time, never under the upgrade cards;
the two about low oil go to the front. Each is said once a run, on every run, Again included.

| Line | When |
|---|---|
| "Hold to walk. Make your light burn the skelms." | on begin from the title, 4 s |
| "Don't get cornered. Keep the lantern lit until dawn." | straight after it |
| "Shamblers. Stooped shades with ember eyes." | when the intro lines have gone (1 s in after Again) |
| "Embers. Burn skelms, gather embers, grow stronger." | the first ember collected |
| "A full bar is a level." | the first time the level bar passes half |
| "Oil. Walk over it." | when the first can of oil lands, at 0:15 |
| "A power. Walk over it." | when the first power lands, at 0:40 |
| "A lamp post. Stand by it." | the first time the player comes within 6 m of an unlit lamp post |
| "Oil is running low." | the first time the oil falls under 40 |
| "The lantern is dying." | the first time the oil falls under 15 |
| "Runners. Thin shapes with pale eyes, never alone." | 1:20 |
| "Brutes. Broad and hunched, eyes like coals." | 2:20 |
| "The Swell." | 3:00 |
| "NightNight Ma. Taller than the windpumps, and too many eyes." | 4:00, at the front of the queue |

These are the words that explain the game. The two intro lines say the two plain things: make
your light burn the skelms, and do not get cornered. The loop a player would otherwise find by
accident is taught in three steps, each once a run: the first ember ("Embers. Burn skelms, gather
embers, grow stronger."), the bar at half ("A full bar is a level."), and the first cards, which
come up under the header "Level 2. Choose one." with one more line under it, "Every level, one
choice. Burn more, level faster.". Every later set of cards keeps the header, with its own level.

The pause screen has three lines of help under "space or tap to continue": "Skelms burn in your
light. Don't get cornered: keep them in it.", "Oil cans stand in a column of light. Walk over
them.", "Stand by a lamp post to light it.". All of these are in the config.

### The player

A lone figure in a long coat and a hat, the lantern held out in front in the right hand. 100 health,
no regeneration.

There are no health pickups and there will be none: that is a decision, not a gap. A hundred health
is enough for the night for a player who keeps the skelms in the light, and Vigour on a card (25
more health, 25 healed on the pick) is the only healing there is. What runs out is oil; the thing
the player goes looking for is always the same thing, and it is never mistaken for anything else.

Walk speed 5 m/s. The figure turns to face the direction of travel; the lantern swings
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
| Shambler | 0:00 | stooped (1.0 to 1.3 times the body, one in twelve a tall one at 1.5), ember eyes `#ff8a2a` | 30 | 2.2 m/s | 6 | 0.8 s | lurches at you, a little drift in its step; one in five stops to stare, then rushes |
| Runner | 1:20 | thin and tall (0.7 across, 1.1 up), pale eyes `#ffd9a0` | 12 | 3.4 m/s | 4 | 0.6 s | comes in packs of four; every 3 s within 14 m it lunges for 1.2 s at 6 m/s, straight at where you were |
| Brute | 2:20 | broad and hunched (1.8 times the size), coal red eyes `#ff3a1a` | 180 | 1.6 m/s | 14 | 1.2 s | shoves you 2.5 m away over 0.3 s on contact; leaves 5 embers |

They push each other apart (a uniform grid finds neighbours) so they flow around the light instead of
stacking, and they are never inside the player: whoever moved, a skelm is kept at arm's length every
step, which is also why a shove can never end inside a Brute.

How they move. Nothing glides evenly, and nothing comes silently (see Sound):

- Shamblers lurch. A Shambler's speed swings between 0.5 and 1.5 times its base, each to its own
  phase, about 1.1 s a swing; the mean is unchanged. Now and then its head is thrown to one side
  and back, a fifth of a second.
- One Shambler in five is a starer. In sight of the player (within 12 m, further than 3 m), every 6
  to 10 s, it stops dead for 0.6 s with its eyes twice as bright, then rushes at 1.4 times its
  speed for 1 s.
- One Shambler in twelve is a tall one, 1.5 times the body. It is a look, not another kind: the
  same health and touch.
- Every kind leans toward the player as it closes: from 9 m in, up to 0.24 rad more at arm's
  length.
- Every pair of eyes flickers to its own rhythm, 30 percent either side of its brightness: an
  eighth of the instances take a new value each frame, a different eighth each time, on top of
  the slight flicker they all share.
- A Brute's walk has a beat: a footfall every 0.85 s, the body dipping with each. Within 10 m a
  footfall is heard; within 8 m the camera gives a small low rumble, stronger the nearer it is.

`lurch` 0 turns all of this off and they glide as they did.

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

For the first 20 seconds the rate is 0.4 a second; then 1.2 a second at 0:00 rising linearly to 7 a
second at 5:00. Never more than 350 alive.

| Phase | From | What changes | Announced as |
|---|---|---|---|
| Shamblers | 0:00 | only Shamblers | "Shamblers. Stooped shades with ember eyes." |
| Runners | 1:20 | one spawn in nine is a pack of four Runners | "Runners. Thin shapes with pale eyes, never alone." |
| Brutes | 2:20 | one Brute per seven spawns, rising to one per three by 5:00 | "Brutes. Broad and hunched, eyes like coals." |
| The Swell | 3:00 | the spawn rate times 1.5 for the rest of the night, a Runner pack one spawn in six, the mist half as thick again, the moon 40 percent dimmer under cloud | "The Swell." |
| NightNight Ma | 4:00 | she arrives (see NightNight Ma) | "NightNight Ma. Taller than the windpumps, and too many eyes." |

Each line appears once a run (see The lines). They say how a kind looks, never what it does. The
lines and the mix are in the config.

Reaching 5:00 wins the run, and the sun comes up: see Dawn.

The second minute. Two good first runs ended at 1:45 and 1:46 at level 6 with a sound build: the
second minute was too hard. The target is 2:00 to 3:00 for a first run and the dawn within reach
on a third. So the Runners come at 1:20 instead of 1:00, in fewer packs (one spawn in nine, one
in six from the Swell, where it was seven and five), lunge at 6 m/s instead of 6.5 and touch for
4 instead of 5; the Brutes come at 2:20 instead of 2:00; the spawn curve runs from 1.2 to 7 a
second instead of 1.5 to 8; a Shambler has 30 health instead of 32. 

Measured with the scripted test players (20 nights each for the careful one, 8 for the others):
standing still dies at a median of 0:34, a straight line at 1:27, and the careful player, whose
median night was 2:50 before, ends at 3:14 and 3:19 on two different seeds. The Brutes' 2:20 is
the one number moved to land that: at 2:10 the same player's median was 2:55 to 3:09. It never
reaches the dawn, on these numbers or any others tried: the Brutes end its night about a minute
after they arrive whatever the rest is, and with no Brutes at all it reaches the dawn in 12
nights of 20, past NightNight Ma. A person walks away from a Brute where the script stands and
fights; whether the dawn is within reach on a third night is for people to say.

### NightNight Ma

One great skelm that the night has been building toward. `nightnightMa` 0 is a night without her.

Arrival, 60 seconds before dawn (4:00 of a five minute night; `maLead`): cloud halves the moon's
light for as long as she lives, one flash of dry lightning strikes on the eastern horizon, the
`phase` event fires with `ma`, a long low horn sounds, and the line "NightNight Ma. Taller than the
windpumps, and too many eyes." goes to the front of the queue. She appears 24 m east of the
player, in the fog, and walks straight at them at 1.2 m/s. She does not chase the
Will-o'-the-wisp and does not flee Wildfire.

How she looks: the skelm body at four times its size (eight and a half metres), with more sides
and, in place of the ragged hem that hovers, a wide skirt that spreads over the ground, five
metres across. The skirt's lowest edge stays five centimetres above the ground, is ragged
outward and never downward, and she never leans, so it cannot fight with the ground. Nine eyes
at different heights down her face and chest, instanced spheres in the Brute's red on the
skelms' own eye material, so they bloom and flicker exactly as theirs do; a faint violet rim
(`#8a5cff`) where the others have the moon's cold one; mist curling at her hem; a soft contact
shadow seven metres across; a slow sway. The camera hangs lower than she stands: where she comes
between it and the figure, every other pixel of her is left out, so the figure is still seen
through her (`maCut`).

While she lives a dark red bar with her name sits under the clock and the level.

| | |
|---|---|
| Health | 900 times (1 + 0.08 times the player's level), read once, as she arrives |
| The lantern | burns her only where the inner half of its radius reaches her skirt (2.2 m from her centre), at the centre rate (Hotter is in that rate) |
| Beacons, the light's edge, patches of Afterburn, Second Wind, the wisp's burst | nothing |
| Wildfire | the lantern burns her three times as fast (and reaches twice as far) |
| Frost | holds her still for 4 s; she neither walks nor touches |
| Thunder | throws her back 3 m; never stuns her |
| Flare | the burst is the lantern at twice its radius: it reaches her from further off, at the centre rate |
| Wisps (the upgrade) | each burns her at the edge rate while it passes through her |
| Within 10 m of her | the lantern's radius is scaled by 0.7 |
| Every 4 s | she sheds a Shambler from her hem, on the player's side, within the cap of 350 |
| Her touch | within 2 m of her centre: 25 damage (Steady Hand takes its share) and a 4 m shove over 0.35 s, the same slide along the ground as a Brute's (and none with Steady Hand); 2 s before she can touch again. Nobody walks through her |
| Powers | one every 25 s while she lives, instead of every 45 |

Burning shows on her as on any skelm: fire climbs from the skirt and the hands.

On her death she burns away over 1.6 s in bursts of fire; every skelm within 25 m burns (and is
counted); 120 embers fly to the player from where she stood; the light swells for two seconds;
the moon's light returns; the spawn rate is halved for 20 s; the `kill` event fires with kind
3; she counts as one skelm burned.

If she lives at 5:00 the dawn burns her like the rest as its wave reaches her, and she is the
sun's. The end cards carry one line about her, and the records keep whether she was ever burned:

| Line | When |
|---|---|
| "NightNight Ma: burned" | the player burned her |
| "NightNight Ma: fled the dawn" | she was still walking when the sun came up |
| "NightNight Ma: met" | she was still walking when the light went out (the one case the three above leave open) |
| "NightNight Ma: not met" | the night ended before she came |

### Mercy

Hidden, and never mentioned anywhere in the game. After two deaths under 1:30 in one sitting,
the next night begins more gently: the spawn grace lasts 40 s instead of 20, and everything in
the first minute spawns 25 percent slower. It stays so, night after night, until a night
reaches 3:00, which clears it. The count is kept in local storage, in try and catch, with the
time of the last early death; a sitting ends half an hour after it, so the count survives a
reload and is forgotten by the next day. Without storage it lasts for the visit. `mercy` 0
switches it off.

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

Oil cans: a small dark can standing in a column of white gold light with a soft ring on the ground
under it (see Items), under its own glint and small flame. The first lands at 0:15, the next at
0:35, then one every 20 s. Touched, a can gives 40 oil and the flame flares. At most three in the
world, and one left 30 m behind is gone, so there is always room for the next one near the player.
Brighter costs oil, so a wide light is paid for.

Until the player has collected a can this run, every can is shown to them: it lands on screen
wherever they are looking, near (5.5 to 8.5 m away, never inside the light), inside a wide circle
3 m across that breathes for 12 s or until the can is taken, and the dot at the screen's edge
points at it whatever the oil level, pulsing. The first of them brings the line "Oil. Walk over
it.". Once a can has been collected the cans go back to the veld: 8 to 14 m from the player, seven
times in ten somewhere behind the direction of travel, never within 8 m of a lit beacon.

Edge markers: while the oil is under 60 (and until the first can has been collected, whatever the
oil) the nearest can, and every pickup for as long as it lies there, is pointed at by a small soft
dot in its own colour at the edge of the screen, in its direction. The dot fades with distance
(never below a third), is gone when the thing itself is on screen, and the oil's dot pulses while
the gauge does.

### Items

A can of oil and the four powers are the things lying on the veld that are walked over. The fault
they answer: a small glint among ember eyes and burning skelms is one more amber point, and the
player cannot tell an item from an enemy. So every item has a shape no skelm has and a colour no
skelm wears.

- A column of light stands over it: 3 m tall, 0.4 m wide at the foot and narrowing to a quarter of
  that at the top, bright along its axis with a soft halo beside it, thinning out upward, pulsing
  slowly. It is additive, tested against the depth buffer and never written to it, drawn after
  the mist, and fogged only lightly (45 percent at the fog's far end), so it carries. All the
  beams are one instanced mesh of quads that turn about their own foot to face the camera.
- A soft ring lies on the ground under it, 1.4 m across, in the same colour: a second instanced
  mesh, which also draws the wide circle of an item not yet learned.
- The glint stays, and a can keeps its small flame.

| Item | Colour | |
|---|---|---|
| Oil | white gold | `#ffe6a0` |
| Wildfire | red orange | `#ff5a1a` |
| Frost | cyan | `#7fdcff` |
| Thunder | violet white | `#c9b8ff` |
| Will-o'-the-wisp | green | `#8cff7a` |

The beam, the ring, the glint, the edge marker and (for a power) the timer bar and its effect on
the ground all take the one colour. Skelms are ember orange, pale and coal red; fire is yellow and
orange.

Nothing is ever put down in the strip of the view the top bar covers (110 px), within 1.5 m of a
prop or a lamp post, or inside the light. A place that fails any of these is tried again, up to
32 times, and then a second later.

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

Timed powers, touched to use, no inventory. One appears every 45 s from 0:40, at most two in the
world; each stands in a column of light of its own colour over a ring and a large glint (see
Items), is pointed at by an edge marker while it is off screen, and a timer bar under the top bar
runs while it lasts. Until the player has taken a power this run, each one lands on screen, near,
in the wide circle, exactly as the first cans do, and the first brings the line "A power. Walk
over it."; after that they lie 10 to 16 m from the player.

| Pickup | Colour | Lasts | What it does |
|---|---|---|---|
| Wildfire | red orange | 12 s | the light's radius doubles, everything inside is alight at once, and every skelm flees |
| Frost | cyan | 8 s | every skelm within 14 m freezes: still, eyes dim, body pale; the frozen burn at double rate and die in pale shards; a pale disc of frost fades on the ground |
| Thunder | violet white | 5 s | a white flash; every skelm within 10 m is thrown back 6 m over 0.4 s and stunned for 5 s, Runners among them die outright; a dark scorch fades over 10 s |
| Will-o'-the-wisp | green | 10 s | a green light drifts away from the player at 3 m/s and every skelm chases it; then it bursts and burns everything within 4 m of it |

### Events

The game emits named events on a small bus (`events.js`) and listens to none of them: sound
(`audio.js`) attaches there without touching gameplay.

| Event | Payload | When |
|---|---|---|
| `burn` | `kind` | a skelm ignites |
| `kill` | `kind`, `x`, `z` | a skelm burns away (also those the sunrise burns, which are not counted) |
| `hit` | `kind`, `damage` | the player is touched (kind 3 is NightNight Ma's touch) |
| `levelup` | `level` | a level is reached |
| `upgrade` | `id`, `rank` | a card is picked |
| `pickup` | `which` | `wildfire`, `frost`, `thunder` or `wisp` is touched |
| `oil` | `oil` | a can is collected |
| `beacon` | `count` | a beacon is lit |
| `phase` | `which`, `index` | `shamblers`, `runners`, `brutes`, `swell`, and `ma` (index 4) as NightNight Ma arrives |
| `lowoil` | `oil` | once each time the gauge falls under 25 |
| `death` | `cause`, `time` | `skelms` or `oil` |
| `dawn` | `time` | the night is survived: fired at the start of the sunrise |
| `streak` | none | a kill streak: the lantern flares |
| `lunge` | `dist` | a Runner begins a lunge, `dist` metres from the player |
| `step` | `dist` | a Brute's footfall within 10 m, `dist` metres from the player |

Kinds are 0 Shambler, 1 Runner, 2 Brute, 3 NightNight Ma.

### Sound

All of it is synthesised in the browser with WebAudio as the game is played; there is no audio
file. `audio.js` listens on the event bus and is handed a little of the run each frame (the
state, the skelms within 12 m, health, oil, the phase, how far through the night and the dawn,
the distance to the nearest windpump, lit beacon and Will-o'-the-wisp, what is left of Wildfire,
whether NightNight Ma lives). Nothing in the game waits on it: where there is no WebAudio, or if
anything in it ever throws, the game plays on in silence.

The mix. The first sound was four layers of filtered noise (wind, whisper, crackle, hiss) that
together buried everything: "it just makes a shh shsh noise". It was remixed on two rules. The
beds are quiet and the events are loud. And nothing is continuous noise: every event has a tonal
body, so it reads as a thing that happened. The level of every layer is one number in the config,
in the one object `mix`: its peak before the master, where 1 is full scale. The numbers are live
in `?debug`.

- A browser lets no page make a sound before the player has touched it, so nothing is built
  until the first click, tap or key, which is usually the title's begin. The context is resumed
  on any later touch that finds it asleep and when the tab comes back; a tab in the background is
  silent.
- One graph is built once and never added to: the layers below, pooled voices for the pitched
  and the unpitched parts of an event and for a Runner's shriek, a master gain and a soft
  limiter so stacked sounds never clip. Oscillators are started once and left running at no
  level: a sound is an envelope on a gain that is already there. Every level moves by a time
  constant, so nothing clicks; every event sound is rate limited; nothing is allocated per frame.
- The volume slider is the master gain, 0 to 1, 0.8 to begin with; M mutes. Paused, everything
  falls to 30 percent. While the upgrade cards are up the world is heard through a low pass at
  460 Hz, which opens again on the pick; the bell rings clear of it.

| Layer | `mix` | Heard | What it is |
|---|---|---|---|
| Wind | `wind` 0.1 | always | band passed noise around 300 to 500 Hz (to 600 in the Swell) with a slow random swell every 4 to 9 s; never above a sixth of full scale, whatever the mix says |
| Drone | `drone` 0.16 | all night | two sines at 55 and 110 Hz slowly detuning against each other; quiet but felt, rising through the night |
| Insects | `insects` 0.1 | at night | tonal chirps: three short bursts of a sine between 4 and 6 kHz; every 2 s or so at 0:00, thinning to every 8 s |
| Windpump | `pump` 0.2 | within 20 m of one | a pitch bent tone, a creak every 4 to 5 s, louder the nearer |
| The horde | `whisper` 0.25 | skelms within 12 m | a low breathy murmur, band passed 150 to 400 Hz, rising with their count (ten give two thirds); never above a quarter of full scale |
| Lantern | `lantern` 0.22 | while it burns | one click every 0.3 to 0.8 s, a 10 ms filtered burst; under 15 oil the clicks come quicker and harder |
| Whoosh | `whoosh` 0.6 | a can of oil; a kill streak | a quick low pass sweep on noise and a sine that drops through it, the streak's shorter and brighter; at most one in 0.3 s |
| Burn | `burn` 0.55 | a skelm catches fire | "fsst, pop": 120 ms of band passed noise sweeping downward, ending on a 180 Hz sine pop; a Runner's higher, a Brute's lower; at most eight a second |
| Kill | `kill` 0.5 | a skelm burns away | a soft low thump; at most ten a second. NightNight Ma's is the same thump, vast |
| Hit | `hit` 0.9 | the player is touched | a dull thud at 70 Hz with a click |
| Shove | `shove` 1 | a Brute's shove, NightNight Ma's touch | a heavier, longer thud |
| Heart | `heart` 0.8 | health under 30 | two 60 Hz thumps of 80 ms; 70 beats a minute at 30 health rising to 120 at 5 |
| Shriek | `shriek` 0.75 | a Runner lunges | an FM sweep from 1800 to 600 Hz over 0.3 s, quieter with distance; at most one in 0.3 s |
| Footfall | `step` 0.7 | a Brute's step within 10 m | a 50 Hz thump with a short click, louder the nearer |
| Bell | `bell` 0.6 | a level | one struck bell, 440 Hz with partials, gone in a second and a half |
| Wildfire | `wildfire` 0.6 | while it lasts | a roar: low passed noise swelling over a sub, fading over its 12 s |
| Frost | `frost` 0.45 | on the pick | three high bell notes, rising |
| Thunder | `thunder` 1 | on the pick | a sharp crack of noise, then a 40 Hz boom |
| Will-o'-the-wisp | `wisp` 0.25 | while it drifts | a 220 Hz hum with vibrato that follows it, fainter as it goes |
| Beacon | `beacon` 0.5 | lit; and within 15 m of a lit one | a 2 kHz clink and a warm 110 Hz hum as it catches; then the hum, faint, near it |
| A phase | `phase` 0.45 | Runners, Brutes, the Swell | three distant shrieks; four beats of a distant drum; for the Swell the wind rises to 1.6 times itself and stays risen |
| Horn | `horn` 0.6 | NightNight Ma | a long low horn as she arrives, returning every 14 to 20 s while she lives |
| Dawn | `dawn` 0.35, `birds` 0.25 | from 5:00 | the drone resolves into a chord of sines (220, 277, 330, 440) that swells over ten seconds; birds, sine glides between 2 and 4 kHz at random, a few before the sun and many after; the wind calms |
| Death | `death` 0.5 | the run ends | everything cuts to one 55 Hz tone and the wind |

Nothing sounds for the UI; `upgrade` and `lowoil` are counted on the board and make no sound.
Every shape, pitch and timing is a named constant at the top of `audio.js`; `sound` 0 in the
config is silence.

The sound board, in `?debug`: a row of buttons, one per sound (30 of them), each of which plays
its sound once at the current mix through the very voices the game uses, so each can be judged
by ear alone; a layer with no end of its own is held for a few seconds. Under the buttons, a
count of every event that has arrived on the bus, so it can be seen that the events fire.

### States

- Title: the world alive behind it, fourteen skelms drifting at the edge of the light, a low poster
  camera creeping in slowly. "Keep the last lantern lit through one night on the veld. Escape the
  skelms.", then three small lines of lore under it: "On the veld, when the last fire dies, the
  skelms come.", "You have one lantern and one night.", "Keep the light.". "click or tap to
  begin", "arrows or hold the mouse to walk", then three small lines of how it works: "Skelms
  burn in your light. Don't let them corner you.", "Embers level you up: one choice each level.",
  "Oil keeps the light. Survive until dawn."; and under those, once there is one, the best night
  played in this browser (see Records). The two sliders small in the bottom right corner,
  "version one" small in the bottom left.
- Playing: the HUD (below), the lines, the timer of a power, the edge markers, the cards.
- Paused: "Paused", "space or tap to continue", the three lines of help, the brightness and volume
  sliders.
- Dead: "The light went out", the line that says why, time survived, skelms burned, embers, level,
  beacons, "new best" under each record beaten, the line about NightNight Ma, the build taken as one line ("Brighter 2 · Wisps 1
  · Hotter 3", in the order each was first taken; an upgrade with one rank is named without a
  number), "again". The camera sinks back to the poster view while the lantern dies.
- Dawning: the twelve seconds of sunrise after a night survived. Nothing can be done and nothing
  can hurt.
- Dawn: the same stats, marks and build under "You kept the light" and "Dawn on the veld.", and
  "again".

Every overlay is HTML over the canvas.

### The HUD

One bar across the top. Its icons are inline SVG drawn by hand on a 16 pixel grid.

- Left, two rows that cannot be mistaken for each other: a figure in a hat and the health bar in
  rose (`#e0665a`), then a lantern and the oil bar in amber (`#e8a84a`). On screens wider than
  700 px each bar has its small caps label, "health" and "oil". The oil row pulses under 25.
- Middle: the clock to dawn, and under it the level bar labelled "level 1"; under that, while
  NightNight Ma lives, her name over a dark red bar of her health.
- Right: a flame and "embers 12", a lamp post and "beacons 3", two eyes and "skelms burned 19". On
  narrow screens the words go and the icons and numbers stay.
- Under the bar, the timer of a power while one lasts. At the screen's edge, the markers.
- The cards of a level up stand under a header, "Level 2. Choose one."; the first of a run have
  one more line under it (see The lines).

### The phone

On a screen under 700 px wide, or under 500 px tall (a phone on its side), the same HTML is laid
out for a thumb:

- The top bar at thumb size: 20 px icons, 13 px bars, the words beside them dropped. Upright,
  the bar is laid out in rows; on its side it stays one row.
- The pause button is 48 px.
- The cards are stacked as big buttons that fill the width, the whole card tappable, over a
  dimmed frame; on its side they are strips.
- The two sliders have a tall hit area and a large thumb, on the pause screen and in the
  title's corner.
- The safe area is respected everywhere with `env(safe-area-inset-*)`: the top bar, the
  overlays, the lines, the corners. The page asks for `viewport-fit=cover`.
- The edge markers stay inside the safe area: the game reads the four insets from an invisible
  element whose paddings they are, at every resize and turn of the screen, and the markers' box
  is drawn inside them and clear of the taller bar. Nothing is put down under the bar either.
- The lines wrap and stay inside the safe area; the end cards and the pause help scroll rather
  than clip on a small screen on its side.
- Upright and on its side both work; the camera already keeps 10 m visible either side of the
  figure on a narrow screen.

There are two settings, side by side on the pause screen and small in a corner of the title. A
slider labelled "brightness", 0.6 to 1.8, default 1.0, multiplies the finished frame before the
vignette. A slider labelled "volume", 0 to 1, default 0.8, sets the master level of the sound; M
mutes, and the label reads "muted" while it does. Both are kept between visits in the browser's
local storage (the mute is not: every visit starts with sound); where there is no storage the game
runs the same and the choices last for the visit.

### Records

Kept per browser, in local storage, in try and catch like the settings: the longest night
survived, the most skelms burned in one night, the highest level reached, the number of dawns
reached, and whether NightNight Ma was ever burned. A night counts when it ends, either way.

- The title shows one small line under the cue, "best night 3:42 · 212 burned", with " · 2 dawns"
  after it once a dawn has been reached and " · NightNight Ma burned" once she has been. It is
  absent until a night has been played.
- On an end card "new best" stands under the time, the skelms burned or the level when that
  number beat the record. The first night ever sets the records and beats none.

`records` 0 switches both off. Without storage the records last for the visit.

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
the "to dawn" button jumps a run to 4:38, and so past NightNight Ma if she has not yet come: she
arrives only in the second in which her time comes. The "to ma" button jumps to three seconds
before it.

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
bloom; the same call draws the small flame over a can. The columns of light over the items and the
rings under them are two more draw calls (see Items).

The frame is brighter than it was: the moon's light is 1.4 times and the ambient 1.3 times their
first values, and the exposure is 1.3.

Post processing is always on: ACES tone mapping at exposure 1.3 and sRGB output, bloom with a
threshold of 1.0 so only emissives bloom, then a finishing pass with the brightness setting, a
vignette, fine film grain, a touch of chromatic aberration at the frame's edge, the red edge pulse on
a hit and the breathing of fear, the loss of colour while the cards are up and the white flash of
thunder. There are no shadow maps; the skelms' contact shadows are soft discs.

Camera: in play, three quarter top down, 13 m up and 8.5 m back, looking at a point a little ahead of
the player in the direction of travel and following with a soft lag; a short shake on damage, a
longer one from a Brute, and a small low rumble at a Brute's footfall within 8 m. At least 10 m stays visible either side of the player on narrow screens. On
the title and the end screens a low poster camera behind and to the side of the figure. The two poses
blend over 1.8 s.

### Adaptive quality

The pixel ratio is capped at 1.5 and bloom runs at half resolution. A watchdog measures the frame
rate: an average under 48 fps over three seconds halves the grass (once); under it again in a later
three seconds, the pixel ratio drops to 1.0 (once); never lower than that. The steps taken are listed
in the `?debug` panel.

### Debug

Open the game with `?debug` in the URL for a panel with fps, skelms alive, draw calls and triangles
from the renderer, the level, the oil, the pixel ratio and the quality steps taken, NightNight
Ma's health and distance while she lives, a button that spawns 350 Shamblers at once, the "to ma"
and "to dawn" buttons, the sound board with its counts (see Sound) and every tunable as a live
input (the base numbers; the entries of `mix` appear as `mix.wind` and so on).

## 2. Tunables

Everything lives in `src/game/config.js`, one object with a comment per entry. Hot values are read
every step or frame; the rest are pushed into the live objects when a debug input changes. The run's
upgrades are applied on top at run time and never written back.

- The night: `nightLength`.
- Text: `textTagline`, the lore (`textLore1` to `textLore3`), `textVersion`, `textIntro`, `textIntro2`,
  `introHold`, the teaching lines (`textEmber`, `textHalfBar`, `textCards`, `textCardsSub`), how it
  works (`textHow1` to `textHow3`), NightNight Ma's (`announceMa`, `textMaBurned`, `textMaFled`,
  `textMaMet`, `textMaNotMet`),
  `textDeathSkelms`, `textDeathOil`, `textDawn`, the hints (`textOilCan`, `textPower`, `textOilLow`,
  `textOilDying`, `textLampPost`), the help (`textHelp1` to `textHelp3`), the four `announce*`
  lines, `announceHold`, `announceFirst`, `announceAgain`, and when the hints are said:
  `hintOilLow`, `hintOilDying`, `hintLampPost`.
- Player: `playerHealth`, `playerSpeed`, `playerTurnRate`, `figureColor`.
- Lantern: `lanternRadius`, `lanternDamageCentre`, `lanternDamageEdge`, where it is held, the point
  light, flicker, the shader pool (`lanternPoolStrength`, `lanternPoolFalloff`, `lanternPoolReach`,
  `lanternPoolCore`), `grassLanternLow` and `grassLanternTip` (the light on a blade), glow and disc,
  `lanternDimOnHit`, colours.
- Skelms: the Shambler's `hollow*` entries (health, speed, drift, separation, contact, scale,
  `hollowShadow`, dissolve, shed rate, colours, eyes, the title crowd, `hollowFleeTime`); `runner*`;
  `brute*` (`bruteStepEvery`, `bruteStepHear`, `bruteRumbleRange` and `bruteRumble` among them);
  `swell*`.
- How they move: `lurch`, `lurchDepth`, `lurchPeriod`, `twitchAngle`, `twitchRate`, `stareShare`,
  `stareMinGap`, `stareMaxGap`, `stareRange`, `stareTime`, `stareEyes`, `rushSpeed`, `rushTime`,
  `leanClose`, `leanFrom`, `eyeFlicker`, `tallShare`, `tallScale`; `whisperRadius` (the skelms
  counted for the whisper of the horde).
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
- Items: where one that must be seen lands (`itemSeeMin`, `itemSeeMax`), where nothing lands
  (`itemTopBar`, `itemPropGap`), the wide circle (`itemHailTime`, `itemHailRing`), the ring
  (`itemRing`), the column of light (`beams`, `beamHeight`, `beamWidth`, `beamTop`, `beamGain`,
  `beamPulse`, `beamFog`); the colours are `oilCanColor`, `wildfireColor`, `frostColor`,
  `thunderColor` and `decoyColor`.
- Sound and records: `sound`, `soundVolume`, `mix` (one object, a level per layer), `records`.
  The shapes and timings of the sounds themselves are named constants at the top of `audio.js`.
- NightNight Ma: `nightnightMa`, `maLead`, `maFromDist`, `maSpeed`, `maScale`, `maHealth`,
  `maHealthPerLevel`, `maSkirt`, `maBurnInner`, `maWildfire`, `maFrostHold`, `maThunderThrow`,
  `maDim`, `maDimRange`, `maShedEvery`, `maTouch`, `maReach`, `maShove`, `maShoveTime`,
  `maTouchCooldown`, `maPowerEvery`, `maMoon`, `maBurnRadius`, `maEmbers`, `maSwellTime`,
  `maSpawnEase`, `maSpawnEaseTime`, `maDissolveTime`, `maEyeRadius`, `maRimColor`, `maRim`,
  `maShadow`, `maMist`, `maCut`.
- Mercy: `mercy`, `mercyDeaths`, `mercyUnder`, `mercyGrace`, `mercySlow`, `mercyMinute`,
  `mercyClear`, `mercySitting`.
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

`oil`, `beacons`, `powers`, `levels`, `willowisp`, `lightning`, `adaptiveQuality`, `markers`,
`dawnSequence`, `beams`, `lurch`, `sound`, `records`, `nightnightMa`, `maCut` and `mercy` are switches:
1 is on, 0 is off.

## 3. Version two

Version one is finished. A list for a version two, and no promise:

- Balance from people. The numbers have been tried by scripted test players and by one person.
- Sound placed left and right by where it comes from; a voice for each kind of skelm; music, if
  the night wants any.
- A body of its own for each kind, a better figure, textured kraal stone, the farmhouse smoke.
- Collisions with props, and a world that wraps or bounds so a long run never leaves the veld.
- More cards and more powers; nights of other lengths; a record shared by the team.
