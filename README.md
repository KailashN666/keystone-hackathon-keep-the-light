# Keep the Light

![A lone figure holds a lantern on the veld at night, ember eyes crowding the edge of its light](docs/screenshot.png)

*A screenshot dropped at `docs/screenshot.png` shows here.*

Keep the last lantern lit through one night on the veld. Escape the skelms. You are a lone figure
on the Karoo after dark, and the skelms, shadow things with ember eyes, pour out of the night
toward you. Light burns them. The lantern burns oil, the embers of the burnt make you stronger, old
lamp posts can be lit along the way, and now and then a power stands waiting in the grass. Last
five minutes and the sun comes up. Let the light go out, or let them take you, and the night ends
there.

## How to play

- **Walk** with the arrow keys or WASD, or hold the mouse button or a finger anywhere and the
  figure walks toward it.
- **No aiming, no attack button.** The lantern burns whatever enters its light.
- **Begin** with a click, a tap, Enter or Space. After a night, "again", Enter or Space starts another.
- **Choose a card** on a level up by click or tap, or with 1, 2 or 3.
- **Pause** with Space, Escape or the small button at the top right. **M** mutes the sound.
- **Brightness and volume** are two sliders on the title and pause screens.

**The light.** Whatever stands in the lantern's light burns, and burns faster near the centre than
at the edge. The light reaches about 4 m. It is the only weapon there is: walk it into them and
keep them in it until they are embers.

**Oil.** The lantern burns oil. A full tank lasts about 90 seconds; under 40 the light shrinks and
dims, and at nothing it goes out and the night is over. A can of oil stands in a column of white
gold light with a ring on the ground: walk over it. The first lands in view at 0:15, the next at
0:35, then one every 20 seconds. While the oil is under 60, a dot at the edge of the screen points
at the nearest can.

**Embers and levels.** A skelm that burns away leaves an ember, and the light pulls embers in to
you. Enough of them make a level: the night slows to a crawl and three cards come up. Choose one.
Each level costs more embers than the last.

**Beacons.** Old lamp posts stand here and there on the veld. Stand by a dark one for two seconds
and it is lit for the rest of the night. A lit post burns the skelms that come near it, but your
oil burns faster in its light, so it is a place to fight from, not to wait at.

**Powers.** A power stands in a column of light of its own colour. Walk over it and it works at
once; there is nothing to carry. The first appears in view at 0:40, then one every 45 seconds. A
dot at the edge of the screen, in the power's colour, points at one that is out of view.

**The dawn.** The night lasts five minutes. Then the sun comes up over the veld and burns whatever
is left.

## The skelms

A skelm is a rascal; the word is South African. These ones are shadows: tall, stooped and near
black, with eyes that glow, and when the light takes one, fire climbs it from the hem and the
hands. The game names each kind as it first arrives.

- **Shamblers**, from the start: stooped shades with ember eyes.
- **Runners**, from 1:00: thin shapes with pale eyes, never alone.
- **Brutes**, from 2:00: broad and hunched, eyes like coals.
- **The Swell**, at 3:00: the night thickens.

What each of them does is yours to find out.

## Upgrades

Each level offers three of these, drawn from the ranks you have not yet taken.

| Upgrade | Ranks | What each rank does |
|---|---|---|
| Brighter | 4 | The light reaches 15 percent further, and burns oil 10 percent faster. |
| Hotter | 4 | The lantern burns 25 percent harder. |
| Vigour | 4 | 25 more health, and 25 healed on the spot. |
| Swift | 3 | You walk 10 percent faster. |
| Draw | 3 | Embers fly to you from 2 m further off. |
| Wisps | 3 | One more small flame circles you and burns what it touches. |
| Flare | 3 | Every 8 seconds (then 6.5, then 5) the lantern bursts to twice its reach for a moment and throws the skelms back. |
| Afterburn | 2 | A burnt skelm leaves a patch of fire for 3 seconds (wider and longer at rank 2). |
| Steady Hand | 1 | You take 30 percent less damage, and nothing can shove you. |
| Second Wind | 1 | Once a night, at zero health, the lantern flares, every skelm within 8 m burns and you stand up with a third of your health. |

## Powers

| Power | Its light | Lasts | What it does |
|---|---|---|---|
| Wildfire | red orange | 12 s | The light reaches twice as far, everything inside it is alight at once, and every skelm flees. |
| Frost | cyan | 8 s | Every skelm within 14 m freezes where it stands, and the frozen burn twice as fast. |
| Thunder | violet white | 5 s | A white flash throws back and stuns every skelm within 10 m; the Runners among them die outright. |
| Will-o'-the-wisp | green | 10 s | A green light drifts away from you and every skelm chases it; then it bursts and burns everything within 4 m of it. |

**No health pickups.** There are none, by design. Your health is enough for the night if you keep
the skelms in the light, and Vigour on a card is the only healing. What runs out is oil.

## Sound

Everything you hear is synthesised in the browser as you play: the wind, the whisper of the horde,
heard before it is seen, the lantern, the burning, a heartbeat when health is low, and the dawn. It
starts on your first click, tap or key. M mutes it, and the volume slider sits beside the
brightness slider.

## Records

The best night, the most burned, the highest level and the dawns reached are kept in the browser,
per device.

## Running it

```sh
npm install
npm run dev
npm run build
```

`npm run dev` serves the game locally; `npm run build` writes the site to `dist/`. The deployed
build uses Node 24.

Built with three.js and Vite; no assets, everything is generated in code, the sound included.

Made for the Keystone team hackathon, 4 December 2026. Version one.

Author: Kailash Nagasar (Kai).
