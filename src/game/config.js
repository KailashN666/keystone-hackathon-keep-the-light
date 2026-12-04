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

  // ---- lantern
  lanternRadius: 4, // radius of the burning light
  lanternDamageCentre: 25, // damage per second at the centre of the light
  lanternDamageEdge: 8, // damage per second at the edge, linear in between
  lanternHeight: 1.05, // how high the lantern is carried
  lanternForward: 0.7, // how far in front of the figure it is held
  lanternSide: 0.22, // how far to the figure's right it is held
  lanternIntensity: 10, // point light intensity
  lanternDistance: 11, // point light cutoff distance
  lanternDecay: 1, // point light decay exponent (1 reaches further than the physical 2)
  lanternFlicker: 0.12, // flicker depth as a fraction of intensity
  lanternGlowSize: 6.5, // diameter of the additive glow sprite
  lanternGlowOpacity: 0.5, // opacity of the glow sprite
  lanternDiscSize: 9, // diameter of the faint light disc on the grass
  lanternDiscOpacity: 0.32, // opacity of that disc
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
  hollowContactDamage: 10,
  hollowContactCooldown: 0.6, // seconds before the same Hollow can hurt again
  hollowContactRange: 0.95, // centre to centre distance that counts as touching the player
  hollowMinScale: 0.9,
  hollowMaxScale: 1.2,
  hollowDissolveTime: 0.4, // seconds for a dying Hollow to shrink away
  hollowShedRate: 2.5, // embers per second shed by a Hollow at the centre of the light
  hollowBodyColor: '#07070b',
  hollowRimColor: '#5b74c8', // cold moon rim
  hollowEyeColor: '#ff7a1c',
  hollowEyeIntensity: 7, // multiplier on the eye colour; above 1 so bloom catches it
  hollowTitleCount: 14, // Hollow drifting at the edge of the light on the title screen
  hollowTitleRadius: 6.5, // how far from the player they drift there

  // ---- spawning
  spawnRateStart: 1, // per second at 0:00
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
  ambientEmberRate: 28, // embers per second drifting up across the veld
  dustRate: 22, // dust motes per second born in the glow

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
  fogFar: 62, // the world has dissolved by here
  skyHorizon: '#05060e', // also the fog colour
  skyZenith: '#0b1030',
  moonColor: '#dfe6ff',
  moonIntensity: 1.9, // multiplier on the moon disc; above 1 so bloom catches it
  moonGlowColor: '#2a3666',
  moonAzimuth: -18, // degrees from +Z, negative is screen right on the title
  moonElevation: 7, // degrees above the horizon
  moonDistance: 500,
  moonRadius: 32,
  moonLightColor: '#6f86c8',
  moonLightIntensity: 0.55,
  moonLightElevation: 28, // the directional light sits higher than the disc for better modelling
  ambientIntensity: 0.45,
  ambientColor: '#0c1030',
  starCount: 2600,
  groundSize: 1200,
  groundTile: 9, // metres per texture repeat
  mistOpacity: 0.13,
  mistSpeed: 0.5, // metres per second the mist drifts
  mistColor: '#9aa6cc',
  propColor: '#141218',
  windowColor: '#ffb463',
  windowIntensity: 1.8,
  windpumpSpin: 0.5, // radians per second

  // ---- post processing
  pixelRatioMax: 1.5,
  bloomStrength: 0.8,
  bloomRadius: 0.45,
  bloomThreshold: 1.0, // only values above 1 bloom: eyes, embers, moon, flame, windows
  vignette: 0.6,
  grain: 0.045,
  aberration: 0.012,
  damagePulse: 0.8, // strength of the red edge pulse on a hit
  exposure: 1.0,
};
