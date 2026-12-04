// Every tunable of Keep the Light, in one object. Units are metres, seconds, metres per second
// and hit points unless the comment says otherwise. Colours are CSS hex strings.
// With ?debug in the URL every entry appears as a live input.
export const CONFIG = {
  // ---- the night
  nightLength: 300, // seconds of play until dawn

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

  // ---- the Hollow (this run one kind, the Shambler)
  hollowHealth: 30,
  hollowSpeed: 2.2,
  hollowDrift: 0.45, // weight of the random wander mixed into the chase direction
  hollowWanderRate: 2.5, // how fast the wander angle changes (radians per second, random walk)
  hollowSeparation: 1.3, // radius within which the Hollow push each other apart
  hollowSeparationForce: 1.7, // weight of that push
  hollowContactDamage: 6,
  hollowContactCooldown: 0.8, // seconds before the same Hollow can hurt again
  hollowContactRange: 0.95, // centre to centre distance that counts as touching the player
  hollowMinScale: 0.9,
  hollowMaxScale: 1.2,
  hollowDissolveTime: 0.4, // seconds for a dying Hollow to shrink away
  hollowShedRate: 2.5, // embers per second shed by a Hollow at the centre of the light
  hollowBodyColor: '#050508',
  hollowRimColor: '#5b74c8', // cold moon rim
  hollowRimStrength: 0.14, // how much of that rim shows (Fresnel, power 4)
  hollowWarmStrength: 1.6, // the lantern's warm light on a Hollow inside its reach
  hollowEyeColor: '#ff8a2a',
  hollowEyeIntensity: 3.5, // multiplier on the eye colour; just above the bloom threshold
  hollowEyeRadius: 0.03, // radius of each eye at scale 1
  hollowTitleCount: 14, // Hollow drifting at the edge of the light on the title screen
  hollowTitleRadius: 6.5, // how far from the player they drift there
  hollowFleeTime: 3, // seconds after begin during which the title crowd backs away before hunting

  // ---- spawning
  spawnGraceTime: 20, // the first seconds of the night spawn at the grace rate
  spawnGraceRate: 0.4, // per second during the grace
  spawnRateStart: 1, // per second at 0:00 on the main curve
  spawnRateEnd: 6, // per second at the end of the night, linear in between
  spawnMax: 350, // never more alive than this
  spawnRadius: 24, // first try distance from the player; pushed out until off screen
  spawnRadiusStep: 5, // added per retry

  // ---- embers on the ground
  emberPullRadius: 1.5, // embers within this drift to the player
  emberPullSpeed: 7,
  emberCollectRadius: 0.5,
  emberColor: '#ff9a2e',
  emberHotColor: '#ffe29a',
  emberIntensity: 3.2, // multiplier on ember colour; above 1 so bloom catches it
  burstMin: 20, // ember particles in a death burst
  burstMax: 40,
  ambientEmberRate: 40, // embers per second drifting up across the veld, most inside the pool
  dustRate: 40, // dust motes per second born in the glow
  dustSize: 0.06, // mean size of a mote in metres

  // ---- camera
  cameraFov: 50, // vertical field of view in degrees (raised on tall screens)
  cameraMinHalfWidth: 10, // metres visible either side of the player, raises the fov on phones
  cameraUp: 16,
  cameraBack: 10,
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
  moonLightIntensity: 1.8, // directional light; the ground is a dark blue grey under it
  moonLightElevation: 30, // the directional light sits higher than the disc for better modelling
  ambientIntensity: 1.2,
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
  grassCount: 8000, // tufts in the field around the player; halved on screens under 700 px
  grassCell: 6, // metres per cell of the field
  grassField: 11, // cells per side (odd); the field is this many cells wide
  grassHeight: 0.7, // mean tuft height in metres
  grassWind: 1, // sway amplitude multiplier
  grassColor: '#8a7a50', // dry straw
  grassTint: 0.25, // random brightness variation per tuft, as a fraction

  // ---- post processing
  pixelRatioMax: 1.5,
  bloomStrength: 0.6,
  bloomRadius: 0.2,
  bloomThreshold: 1.0, // only values above 1 bloom: eyes, embers, moon, flame, windows
  vignette: 0.72,
  grain: 0.035,
  aberration: 0.003, // chromatic aberration, confined to the outer third of the frame
  damagePulse: 0.8, // strength of the red edge pulse on a hit
  exposure: 1.15,
};
