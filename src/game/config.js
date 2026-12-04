// Every tunable of Keep the Light, in one object. Units are metres, seconds, metres per second
// and hit points unless the comment says otherwise. Colours are CSS hex strings.
// With ?debug in the URL every entry appears as a live input. These are the base numbers: the
// upgrades of a run are applied on top of them at run time (upgrades.js), never written back here.
export const CONFIG = {
  // ---- the night
  nightLength: 300, // seconds of play until dawn

  // ---- the words the player reads (the code calls the Skelms hollow)
  textTagline: 'Keep the last lantern lit through one night on the veld. Escape the skelms.',
  textIntro: 'Hold to walk. Make your light burn the skelms.', // the two lines a new player reads on begin, one after the other
  textIntro2: 'Don\'t get cornered. Keep the lantern lit until dawn.',
  textDeathSkelms: 'The skelms took you.', // second line of the death screen when health ran out
  textDeathOil: 'The oil ran dry.', // and when the lantern guttered out
  textDawn: 'Dawn on the veld.', // the line on the dawn card
  textLore1: 'On the veld, when the last fire dies, the skelms come.', // three small lines under the tagline on the title
  textLore2: 'You have one lantern and one night.',
  textLore3: 'Keep the light.',
  textVersion: 'version one', // small in a corner of the title
  textOilCan: 'Oil. Walk over it.', // the quiet lines, each once a run, in the intro line's place
  textPower: 'A power. Walk over it.', // when the first power of a run lands
  textOilLow: 'Oil is running low.',
  textOilDying: 'The lantern is dying.',
  textLampPost: 'A lamp post. Stand by it.',
  textEmber: 'Embers. Burn skelms, gather embers, grow stronger.', // the loop, taught once a run: on the first ember collected
  textHalfBar: 'A full bar is a level.', // when the level bar first passes half
  textCards: 'Choose one.', // the header over the cards, after the level: "Level 2. Choose one."
  textCardsSub: 'Every level, one choice. Burn more, level faster.', // under it, on the first cards of a run
  textHow1: 'Skelms burn in your light. Don\'t let them corner you.', // three small lines of how it works, under the controls on the title
  textHow2: 'Embers level you up: one choice each level.',
  textHow3: 'Oil keeps the light. Survive until dawn.',
  textHelp1: 'Skelms burn in your light. Don\'t get cornered: keep them in it.', // the three lines of help on the pause screen
  textHelp2: 'Oil cans stand in a column of light. Walk over them.',
  textHelp3: 'Stand by a lamp post to light it.',
  announceShamblers: 'Shamblers. Stooped shades with ember eyes.', // each kind, the first time it appears
  announceRunners: 'Runners. Thin shapes with pale eyes, never alone.',
  announceBrutes: 'Brutes. Broad and hunched, eyes like coals.',
  announceSwell: 'The Swell.',
  announceMa: 'NightNight Ma. Taller than the windpumps, and too many eyes.',
  textMaBurned: 'NightNight Ma: burned', // the line about her on the end cards
  textMaFled: 'NightNight Ma: fled the dawn', // she was still walking when the sun came up
  textMaMet: 'NightNight Ma: met', // she was still walking when the light went out
  textMaNotMet: 'NightNight Ma: not met',
  introHold: 4.8, // seconds the first intro line takes, fade in and out; the second follows it
  announceHold: 3.5, // seconds an announcement is held
  announceFirst: 5.2, // seconds into the night for the first one, after the intro line has gone
  announceAgain: 1, // and after Again, which has no intro line
  hintOilLow: 40, // the oil under which "running low" is said
  hintOilDying: 15, // and "the lantern is dying"
  hintLampPost: 6, // metres from an unlit lamp post at which it is pointed out

  // ---- player
  playerHealth: 100, // starting health, no regeneration
  playerSpeed: 5, // walk speed
  playerTurnRate: 9, // how fast the figure turns to face the walk direction (per second)
  figureColor: '#4a3b2e', // the coat and hat, a dark brown that the lantern can warm

  // ---- lantern
  lanternRadius: 4, // radius of the burning light
  lanternDamageCentre: 25, // damage per second at the centre of the light
  lanternDamageEdge: 10, // damage per second at the edge, linear in between
  lanternHeight: 1.05, // how high the lantern is carried
  lanternForward: 0.7, // how far in front of the figure it is held
  lanternSide: 0.22, // how far to the figure's right it is held
  lanternIntensity: 14, // point light intensity, for the Lambert props and the mist
  lanternDistance: 12, // point light cutoff distance
  lanternDecay: 1, // point light decay exponent (1 reaches further than the physical 2)
  lanternFlicker: 0.12, // flicker depth as a fraction of intensity
  lanternPoolStrength: 3, // the warm light on the ground and the grass, computed in their shaders
  lanternPoolFalloff: 0.16, // 1 / (1 + distance squared times this): lower reaches further
  lanternPoolReach: 6, // the pool has faded to nothing at this distance from the light
  lanternPoolCore: 1.6, // extra brightness of the hot core right under the lantern
  lanternGlowSize: 8, // diameter of the additive glow sprite
  lanternGlowOpacity: 0.6, // opacity of the glow sprite
  lanternDiscSize: 10, // diameter of the faint light disc on the grass
  lanternDiscOpacity: 0.14, // opacity of that disc; the real pool is the shader light above
  lanternDimOnHit: 0.3, // intensity fraction the lantern drops to when the player is hit
  lanternColor: '#ffa844',
  flameColor: '#ffd27a',
  grassLanternLow: 0.9, // the lantern on a blade of grass at its foot, as a multiple of the ground's light
  grassLanternTip: 1.5, // and at its tip

  // ---- the Skelms (hollow in the code). The Shambler is the base kind.
  hollowHealth: 30,
  hollowSpeed: 2.2,
  hollowDrift: 0.45, // weight of the random wander mixed into the chase direction
  hollowWanderRate: 2.5, // how fast the wander angle changes (radians per second, random walk)
  hollowSeparation: 1.3, // radius within which they push each other apart
  hollowSeparationForce: 1.7, // weight of that push
  hollowContactDamage: 6,
  hollowContactCooldown: 0.8, // seconds before the same one can hurt again
  hollowContactRange: 0.95, // centre to centre distance that counts as touching the player
  hollowMinScale: 1.0, // the Shambler's size, from this
  hollowMaxScale: 1.3, // to this; the other kinds vary a little around their own scale
  hollowShadow: 0.75, // darkness of the soft disc under every skelm, 0 for none
  hollowDissolveTime: 0.4, // seconds for a dying one to shrink away
  hollowShedRate: 5, // embers per second shed by one that is fully alight
  hollowBodyColor: '#050508',
  hollowRimColor: '#5b74c8', // cold moon rim
  hollowRimStrength: 0.14, // how much of that rim shows (Fresnel, power 4)
  hollowWarmStrength: 1.6, // the lantern's warm edge on one inside its reach; the body itself stays dark
  hollowEyeColor: '#ff8a2a',
  hollowEyeIntensity: 4.5, // multiplier on the eye colour; well above the bloom threshold, so the wall of eyes shows at the fog line
  hollowEyeRadius: 0.035, // radius of each eye at scale 1
  hollowTitleCount: 14, // drifting at the edge of the light on the title screen
  hollowTitleRadius: 6.5, // how far from the player they drift there
  hollowFleeTime: 3, // seconds after begin during which the title crowd backs away before hunting

  // ---- how they move: nothing glides
  lurch: 1, // 1 for the motion below (lurch, twitch, stare and rush, lean, flickering eyes, tall ones), 0 for the even glide
  lurchDepth: 0.5, // a Shambler's speed swings this far either side of its base: 0.5 to 1.5 times
  lurchPeriod: 1.1, // seconds per swing, each to its own phase
  twitchAngle: 0.07, // radians a Shambler's head is thrown to the side in a twitch
  twitchRate: 1.7, // how often: a twitch about every 6.28 / this seconds, a fifth of a second long
  stareShare: 0.2, // one Shambler in five is a starer
  stareMinGap: 6, // seconds between its stares, at least
  stareMaxGap: 10, // and at most
  stareRange: 12, // it only stares when this close: where it can be seen
  stareTime: 0.6, // it stops dead for this long, eyes bright
  stareEyes: 2, // its eyes brighten this many times over while it stares
  rushSpeed: 1.4, // then it rushes at this multiple of its speed
  rushTime: 1, // for this long
  leanClose: 0.24, // radians every kind leans further toward the player at arm's length
  leanFrom: 9, // metres at which the lean begins
  eyeFlicker: 0.3, // depth of each pair of eyes' own flicker, as a fraction of their brightness
  tallShare: 0.0833, // one Shambler in twelve is a tall one
  tallScale: 1.5, // its size
  whisperRadius: 12, // skelms this close are counted for the whisper of the horde (sound)

  // ---- Runners, from runnerFrom: thin, quick, in packs, and they lunge
  runnerFrom: 80, // seconds into the night: 1:20
  runnerHealth: 12,
  runnerSpeed: 3.4,
  runnerLungeEvery: 3, // seconds between lunges
  runnerLungeRange: 14, // only when this close to the player
  runnerLungeTime: 1.2, // seconds a lunge lasts
  runnerLungeSpeed: 6, // straight at where the player was when it began
  runnerScaleXZ: 0.7,
  runnerScaleY: 1.1,
  runnerEyeColor: '#ffd9a0',
  runnerContactDamage: 4,
  runnerContactCooldown: 0.6,
  runnerPackSize: 4, // spawned together
  runnerPackChance: 0.111, // the chance that one spawn is a pack, from runnerFrom: one in nine
  runnerPackChanceSwell: 0.167, // and from the Swell: one in six

  // ---- Brutes, from bruteFrom: slow, heavy, and they shove
  bruteFrom: 140, // 2:20
  bruteHealth: 180,
  bruteSpeed: 1.6,
  bruteScale: 1.8,
  bruteEyeColor: '#ff3a1a',
  bruteContactDamage: 14,
  bruteContactCooldown: 1.2,
  bruteShove: 2.5, // metres the player is pushed away on contact
  bruteShoveTime: 0.3, // over this long
  bruteEveryStart: 7, // one Brute per this many spawns at bruteFrom
  bruteEveryEnd: 3, // and per this many by the end of the night
  bruteEmbers: 5, // embers a Brute leaves
  bruteStepEvery: 0.85, // seconds between a walking Brute's footfalls; its body dips with each
  bruteStepHear: 10, // a footfall this close is heard
  bruteRumbleRange: 8, // and this close it is felt: the camera gives a small low rumble
  bruteRumble: 0.07, // how far the camera moves at a footfall right beside the player

  // ---- the Swell, from swellFrom to dawn
  swellFrom: 180,
  swellRate: 1.5, // multiplier on the spawn rate
  swellMist: 1.5, // multiplier on the mist opacity
  swellMoon: 0.6, // multiplier on the moon light (cloud)

  // ---- NightNight Ma: one great skelm that the night has been building toward
  nightnightMa: 1, // 1 for her, 0 for a night without her
  maLead: 60, // she arrives this many seconds before dawn: 4:00 of a five minute night
  maFromDist: 24, // metres east of the player, in the fog, where she appears
  maSpeed: 1.2, // she walks toward the player this fast
  maScale: 4, // the skelm body at this many times its size
  maHealth: 900, // her health, times
  maHealthPerLevel: 0.08, // one plus this for every level the player has when she arrives (read once, then)
  maSkirt: 2.2, // metres from her centre her skirt spreads: light or flame must reach it to burn her
  maBurnInner: 0.5, // only this share of the lantern's radius, from its centre, burns her, at the centre rate
  maWildfire: 3, // Wildfire burns her this many times as fast
  maFrostHold: 4, // Frost holds her still this long
  maThunderThrow: 3, // Thunder throws her back this far, and never stuns her
  maDim: 0.7, // the lantern's radius is scaled by this
  maDimRange: 10, // while she is this close
  maShedEvery: 4, // seconds between the Shamblers she sheds from her hem (within spawnMax)
  maTouch: 25, // damage of her touch
  maReach: 2, // metres from her centre at which she touches
  maShove: 4, // metres her touch shoves the player
  maShoveTime: 0.35, // over this long
  maTouchCooldown: 2, // seconds before she can touch again
  maPowerEvery: 25, // while she lives a power lands this often instead of powerEvery
  maMoon: 0.5, // the moon light is scaled by this for the fight
  maBurnRadius: 25, // on her death every skelm this close burns
  maEmbers: 120, // and this many embers fly to the player
  maSwellTime: 2, // the light swells for this long (by streakSwell)
  maSpawnEase: 0.5, // and the spawn rate is scaled by this
  maSpawnEaseTime: 20, // for this long
  maDissolveTime: 1.6, // seconds she takes to burn away
  maEyeRadius: 0.16, // radius of the largest of her nine eyes, metres; they wear the Brute's red
  maRimColor: '#8a5cff', // a faint violet rim
  maRim: 0.55, // how much of it shows
  maShadow: 7, // metres across, the soft disc under her
  maMist: 26, // mist particles a second at her hem
  maCut: 1, // 1 to open her body where it stands between the camera and the figure, 0 to leave it whole

  // ---- mercy: hidden, for a player who keeps dying early. Nothing ever says so.
  mercy: 1, // 1 for the easing below, 0 for none
  mercyDeaths: 2, // after this many deaths
  mercyUnder: 90, // each under this many seconds, in one sitting
  mercyGrace: 40, // the next night's grace lasts this long instead of spawnGraceTime
  mercySlow: 0.75, // and it spawns at this share of the rate
  mercyMinute: 60, // for this long
  mercyClear: 180, // all of it forgotten once a night reaches this
  mercySitting: 1800, // seconds after the last early death at which they are forgotten anyway

  // ---- spawning
  spawnGraceTime: 20, // the first seconds of the night spawn at the grace rate
  spawnGraceRate: 0.4, // per second during the grace
  spawnRateStart: 1.2, // per second at 0:00 on the main curve
  spawnRateEnd: 7, // per second at the end of the night, linear in between
  spawnMax: 350, // never more alive than this
  spawnRadius: 24, // first try distance from the player; pushed out until off screen
  spawnRadiusStep: 5, // added per retry
  spawnBias: 0.65, // share of spawns that land ahead of a moving player
  spawnBiasArc: 50, // degrees either side of the direction of travel that count as ahead
  spawnBiasSpeed: 1, // the player must move faster than this for the bias to apply

  // ---- burning, made legible
  igniteTime: 0.6, // seconds in the light for a skelm's glow to rise fully
  igniteGlow: 1.6, // strength of the fire on the body; much higher and the tone mapping washes it to cream
  igniteHot: '#ff9a1e', // the fire where it is thickest, at the hem: it shows as yellow
  igniteCool: '#ff5a0c', // and where it thins out higher up: orange
  deathFlash: 2.5, // at the moment of death the fire takes the whole body, falling as it shrinks
  frostBurn: 2, // frozen skelms burn this many times faster
  streakKills: 5, // this many kills
  streakWindow: 4, // within this many seconds make the flame flare
  streakSwell: 1.2, // and the light swell by this factor
  streakTime: 1, // for this long

  // ---- embers on the ground, and levels
  emberPullRadius: 3.5, // embers this close to the light's centre fly to the player, at the least
  emberPullPad: 0.5, // and so does everything within the light's own radius plus this: what dies in the light feeds you
  emberPullSpeed: 16,
  emberCollectRadius: 0.5,
  emberColor: '#ff9a2e',
  emberHotColor: '#ffe29a',
  emberIntensity: 3.2, // multiplier on ember colour; above 1 so bloom catches it
  burstMin: 20, // ember particles in a death burst
  burstMax: 40,
  ambientEmberRate: 40, // embers per second drifting up across the veld, most inside the pool
  dustRate: 40, // dust motes per second born in the glow
  dustSize: 0.06, // mean size of a mote in metres
  levels: 1, // 1 for levels and upgrade cards, 0 for none
  levelFirst: 10, // embers for level 2
  levelGrowth: 1.35, // each next level costs this many times the last, rounded
  levelTimeScale: 0.05, // the simulation's speed while the cards are up
  levelSnapBack: 0.3, // seconds for the world to return to full speed after a pick
  levelDesaturate: 0.85, // how far the frame loses its colour while the cards are up

  // ---- upgrades (ranks and card text live in upgrades.js)
  upBrighter: 0.15, // light radius per rank
  upBrighterOil: 0.1, // and oil burnt faster per rank
  upHotter: 0.25, // lantern damage per rank
  upVigour: 25, // max health per rank, and healed on the pick
  upSwift: 0.1, // walk speed per rank
  upDraw: 2, // ember pull radius per rank
  wispOrbit: 2.5, // Wisps: radius of the orbit around the player
  wispRadius: 0.8, // what a wisp touches
  wispSpeed: 2.2, // radians per second
  flareEvery: 8, // Flare: seconds between bursts at rank 1
  flareStep: 1.5, // shorter by this per further rank
  flareTime: 0.4, // a burst doubles the radius for this long, at the centre rate
  flarePush: 3, // and throws skelms back this far
  afterburnSize: 1.5, // Afterburn: a patch of fire this wide where a skelm burnt
  afterburnTime: 3, // for this long (half as much again at rank 2)
  upSteady: 0.3, // Steady Hand: fraction of damage taken away
  secondWindRadius: 8, // Second Wind: everything this close burns
  secondWindHealth: 0.3333, // and the player stands up with this fraction of health

  // ---- oil
  oil: 1, // 1 for the lantern to burn oil, 0 for an endless lantern
  oilTank: 100,
  oilSeconds: 90, // a full tank lasts this long at the base burn
  oilDimBelow: 40, // below this the light's radius and brightness shrink
  oilDimTo: 0.55, // to this fraction at zero
  oilLow: 25, // the gauge pulses under this
  oilBeaconBurn: 1.5, // the burn rate inside a lit beacon's light, so nobody stands at one all night
  oilCanFrom: 15, // the first can, seconds into the night; it lands on screen
  oilCanEvery: 20, // then one this often: 0:35, 0:55 and so on
  oilCanMax: 3, // never more in the world
  oilCanGain: 40,
  oilCanColor: '#ffe6a0', // white gold: the colour of the can's beam, ring, glint and marker; no skelm wears it
  oilCanBeaconGap: 8, // cans never lie this close to a lit beacon
  itemMinDist: 8, // cans appear at least this far from the player
  itemMaxDist: 14, // and at most this far: the camera shows about ten metres around the figure
  powerMinDist: 10, // pickups likewise
  powerMaxDist: 16,
  itemSeeMin: 5.5, // one that must be seen lands at least this far from the player (and outside the light)
  itemSeeMax: 8.5, // and at most this far: on screen on any shape of screen
  itemTopBar: 110, // pixels at the top of the view the bar covers; nothing is put down under it
  itemPropGap: 1.5, // nor this close to a prop or a lamp post
  itemHailTime: 12, // the wide circle around a can or a power not yet learned lasts this long
  itemHailRing: 3, // and is this far across
  itemRing: 1.4, // the soft ring on the ground under every item, metres across
  beams: 1, // 1 for the column of light over every item and the ring under it, 0 for the glint alone
  beamHeight: 3, // metres tall
  beamWidth: 0.4, // metres wide at the foot
  beamTop: 0.25, // its width at the top, as a fraction of the foot
  beamGain: 1.5, // brightness of its core; above 1 so it blooms
  beamPulse: 1.7, // how fast it pulses, radians per second
  beamFog: 0.45, // how much of it the fog takes at the fog's far end: lightly
  markers: 1, // 1 for the dots at the screen edge that point at oil and pickups, 0 for none
  markerOilBelow: 60, // the nearest can is pointed at while the oil is under this
  markerMargin: 30, // pixels a marker keeps from the edge of the screen
  markerFar: 45, // metres at which a marker has faded to its faintest
  itemTouch: 1.1, // collected within this distance
  itemDespawn: 30, // one left this far behind is gone, to make room for the next near the player

  // ---- beacons
  beacons: 1, // 1 for lamp posts on the veld, 0 for none
  beaconChance: 0.111, // chance that a cell of the prop field holds one
  beaconKeepOut: 10, // never this close to the start
  beaconTouch: 2.5, // stand this close
  beaconCharge: 2, // for this long to light one
  beaconRadius: 5, // a lit beacon burns skelms this close, at the lantern's edge rate

  // ---- pickups: timed powers, touched to use
  powers: 1, // 1 for pickups, 0 for none
  powerFrom: 40, // the first, seconds into the night
  powerEvery: 45, // then one this often
  powerMax: 2, // never more in the world
  wildfireTime: 12, // Wildfire: the light is wider and the skelms flee for this long
  wildfireScale: 2, // multiplier on the light's radius
  wildfireColor: '#ff5a1a', // red orange: each power's beam, ring, glint, marker and timer are its own colour
  frostRadius: 14, // Frost: skelms this close freeze
  frostTime: 8, // for this long
  frostColor: '#7fdcff', // cyan
  thunderRadius: 10, // Thunder: skelms this close are thrown back and stunned, Runners die
  thunderThrow: 6, // metres thrown
  thunderThrowTime: 0.4, // over this long
  thunderStun: 5, // seconds stunned
  thunderColor: '#c9b8ff', // violet white
  scorchTime: 10, // the dark ring it leaves fades over this long
  willowisp: 1, // 1 for the Will-o'-the-wisp pickup, 0 to leave it out
  decoyTime: 10, // Will-o'-the-wisp: a green light the skelms chase for this long
  decoySpeed: 3, // it drifts away from the player this fast
  decoyBurst: 4, // and burns everything this close when it bursts
  decoyColor: '#8cff7a', // green

  // ---- sound and records
  sound: 1, // 1 for sound (all of it synthesised, started on the first click, tap or key), 0 for silence
  soundVolume: 0.8, // the volume slider's first position, 0 to 1
  // the mix: each layer's peak level before the master, 1 is full scale. The beds are quiet and
  // the events are loud. Live in ?debug, where the sound board plays each one at these levels.
  mix: {
    wind: 0.1, // the bed: wind; never above a sixth whatever is written here
    drone: 0.16, // the two low sines
    insects: 0.1, // chirps
    pump: 0.2, // the windpump's creak, within 20 m
    whisper: 0.25, // the murmur of skelms within 12 m; never above a quarter
    lantern: 0.22, // the clicks of the flame
    whoosh: 0.6, // a can of oil poured in, a kill streak
    burn: 0.55, // a skelm catching fire: fsst, pop
    kill: 0.5, // a skelm burnt away: a soft thump
    hit: 0.9, // the player touched: a thud
    heart: 0.8, // the heartbeat under 30 health
    shriek: 0.75, // a Runner's lunge
    step: 0.7, // a Brute's footfall within 10 m
    shove: 1, // a Brute's shove
    bell: 0.6, // a level
    wildfire: 0.6, // its roar
    frost: 0.45, // three high bell notes
    thunder: 1, // the crack and the boom
    wisp: 0.25, // the hum that follows the Will-o'-the-wisp
    beacon: 0.5, // a lamp lit: clink and hum
    phase: 0.45, // distant shrieks, the distant drum
    horn: 0.6, // NightNight Ma's horn
    dawn: 0.35, // the chord the drone resolves into
    birds: 0.25, // at dawn
    death: 0.5, // one low tone
  },
  records: 1, // 1 to keep the best night in the browser and mark records on the end cards, 0 for neither

  // ---- camera
  cameraFov: 50, // vertical field of view in degrees (raised on tall screens)
  cameraMinHalfWidth: 10, // metres visible either side of the player, raises the fov on phones
  cameraUp: 13,
  cameraBack: 8.5,
  cameraLookAhead: 2.5, // how far ahead of the player the camera looks when walking
  cameraLag: 5, // follow stiffness (per second), lower is softer
  cameraShake: 0.35, // shake amplitude on damage
  cameraBlendTime: 1.8, // seconds for the title to play camera move
  titleCamUp: 4.6,
  titleCamBack: 12.5,
  titleCamSide: -3.2,
  titleLookX: -4,
  titleLookY: 1.4,
  titleLookZ: 20,
  titlePushIn: 2.5, // metres the title camera creeps in
  titlePushTime: 40, // over this many seconds

  // ---- world
  fogNear: 22, // fog starts here (distance from the camera)
  fogFar: 66, // the world has dissolved by here
  skyHorizon: '#0a0c1a', // also the fog colour
  skyZenith: '#0b1030',
  horizonBand: '#1a2246', // the lighter band just above the horizon
  horizonBandStrength: 0.55,
  milkyWay: 0.5, // brightness of the Milky Way band in the dome, 0 hides it
  moonColor: '#dfe6ff',
  moonIntensity: 1.9, // multiplier on the moon disc; above 1 so bloom catches it
  moonGlowColor: '#2a3666',
  moonAzimuth: -18, // degrees from +Z, negative is screen right on the title
  moonElevation: 7, // degrees above the horizon
  moonDistance: 500,
  moonRadius: 32,
  moonLightColor: '#7d90d0',
  moonLightIntensity: 2.52, // directional light; the ground is a blue grey under it
  moonLightElevation: 30, // the directional light sits higher than the disc for better modelling
  ambientIntensity: 1.56,
  ambientColor: '#1a2248',
  starCount: 5200,
  groundSize: 1200,
  groundTile: 9, // metres per texture repeat
  groundMacro: 110, // metres per repeat of the large variation that hides the tile
  mistOpacity: 0.3,
  mistSpeed: 0.7, // metres per second the mist drifts
  mistColor: '#9aa6cc',
  lightning: 1, // 1 for dry lightning on the horizon, 0 for none
  lightningMinGap: 20, // seconds between flashes, at least
  lightningMaxGap: 40, // and at most
  propColor: '#141218',
  propCell: 24, // metres per cell of the endless prop field
  propField: 7, // cells per side around the player (odd)
  propDensity: 1, // multiplier on how many silhouettes a cell gets
  windowColor: '#ffb463',
  windowIntensity: 5, // the windows are fogged like the house, so they start bright
  windpumpSpin: 0.5, // radians per second

  // ---- grass
  grassCount: 6000, // tufts in the field around the player; halved on screens under 700 px
  grassCell: 6, // metres per cell of the field
  grassField: 11, // cells per side (odd); the field is this many cells wide
  grassHeight: 0.7, // mean tuft height in metres
  grassWind: 1, // sway amplitude multiplier
  grassColor: '#8a7a50', // dry straw
  grassTint: 0.25, // random brightness variation per tuft, as a fraction

  // ---- adaptive quality
  adaptiveQuality: 1, // 1 to let the frame rate watchdog lower the quality, 0 to leave it alone
  qualityMinFps: 48, // an average under this over the window takes one step down
  qualityWindow: 3, // seconds averaged

  // ---- post processing
  pixelRatioMax: 1.5,
  bloomStrength: 0.6,
  bloomRadius: 0.2,
  bloomThreshold: 1.0, // only values above 1 bloom: eyes, embers, moon, flame, windows
  vignette: 0.72,
  grain: 0.035,
  aberration: 0.003, // chromatic aberration, confined to the outer third of the frame
  damagePulse: 0.8, // strength of the red edge pulse on a hit
  exposure: 1.3,
  fearBelow: 30, // health under which the frame's edge breathes, slowly and faintly
  fear: 1, // how strongly, 0 for none

  // ---- the dawn: one value, 0 night to 1 day, that the sky, the fog, the lights and the post read
  dawnSequence: 1, // 1 for the sunrise when the night is survived, 0 for the plain card
  dawnPaleTime: 20, // seconds before the end of the night at which the eastern sky begins to pale
  dawnPale: 0.18, // how far the dawn has come when the night ends
  dawnTime: 12, // seconds the sunrise takes once the night is won
  dawnAzimuth: 14, // degrees from +Z toward +X: where the sun comes up, a little left of the title camera's centre
  dawnWaveStart: 36, // the wave of sunlight starts this many metres east of the player
  dawnWaveSpeed: 8, // and sweeps west this fast; every skelm it passes burns
  dawnRose: '#5e3a4e', // the horizon and the fog half way through
  dawnAmber: '#8a5a44', // and at sunrise: the glow of the east is added over it in the sky
  dawnZenith: '#3d4f86', // the top of the sky at sunrise
  dawnSunColor: '#ffdcaa', // the light that takes over from the moon's
  dawnSunIntensity: 3.4,
  dawnAmbientColor: '#8f7f8a',
  dawnAmbientIntensity: 1.9,
};
