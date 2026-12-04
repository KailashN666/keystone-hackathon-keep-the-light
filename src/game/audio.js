// Sound: everything the game is heard to do, synthesised in WebAudio. There is no audio file.
//
// The mix has two rules. The beds are quiet and the events are loud; and nothing is continuous
// noise: every event has a tonal body, so it reads as a thing that happened. The level of every
// layer is one number in the config (mix, live in ?debug); the shapes and the timings of the
// sounds are the named constants below.
//
// A browser lets no page make a sound before the player has touched it, so nothing is built
// until the first click, tap or key. Then one graph is made and never added to: the beds (wind,
// two low sines, insects, the windpump), the murmur of the horde, the lantern's clicks, a handful
// of layers that stay silent until their moment (the heart, the bell, the powers, the lamps, the
// horn, the chord of the dawn, the one low tone of a death), small pools of voices for the
// sounds of the events on the bus, and a master gain into a soft limiter. The oscillators are
// started once and left running at no level: a sound is an envelope on a gain that is already
// there. Every level moves by setTargetAtTime, so nothing clicks, every event sound is rate
// limited and nothing is allocated per frame.
//
// The game hands update() a little state each frame and emits its events on the bus; nothing
// here reaches into the game. Where there is no WebAudio, before the first gesture, or if
// anything here ever throws, every method returns at once and the game plays on in silence.
//
//   const sound = new Sound(events, cfg);
//   sound.setVolume(v);      0 to 1
//   sound.setMuted(on);      and sound.muted
//   sound.update(dt, s);     every rendered frame; s is described at update()
//   sound.board              the sounds there are, { id, label } each, for the ?debug sound board
//   sound.play(id)           plays one of them once, at the current mix, through the same voices
//   sound.counts             how many times each event of the bus has arrived

// The level of each layer where the config gives none: its peak before the master, 1 is full
// scale. The same numbers as mix in config.js.
const MIX = {
  wind: 0.1, drone: 0.16, insects: 0.1, pump: 0.2, whisper: 0.25, lantern: 0.22, whoosh: 0.6, burn: 0.55, kill: 0.5,
  hit: 0.9, heart: 0.8, shriek: 0.75, step: 0.7, shove: 1, bell: 0.6, wildfire: 0.6, frost: 0.45, thunder: 1, wisp: 0.25,
  beacon: 0.5, phase: 0.45, horn: 0.6, dawn: 0.35, birds: 0.25, death: 0.5,
};

// Every shape and timing of the sound. Pitches are in hertz, times in seconds, levels are
// shares of the layer's level in the mix. A rise or a fall is a time constant: the level covers
// two thirds of the way in that long. The q of a low pass or a high pass is its resonance in
// decibels, the q of a band pass is how narrow the band is.
const A = {
  // ---- the whole
  volume: 0.8, // the volume until the game sets one, 0 to 1: it is the master gain
  master: 1, // the master gain at full volume
  fadeIn: 0.35, // the sound comes up this slowly after the first gesture
  ease: 0.06, // a change of volume, of mute or of the pause takes this long
  pauseDuck: 0.3, // everything falls to this share of itself while the game is paused
  limitKnee: 0.6, // the limiter leaves a signal alone up to this level
  limitCeiling: 0.97, // and bends whatever is above it toward this: stacked sounds never clip
  cardsCutoff: 460, // the low pass over the world while the upgrade cards are up
  openCutoff: 18000, // and the rest of the time
  cutoffEase: 0.08, // that filter closes and opens this fast
  follow: 0.07, // seconds between two looks at the game by the layers that follow it
  noiseSeconds: 3, // length of the one buffer of noise
  noiseSecond: 0.77, // the speed of its second reading, so two layers never share a pattern
  toneVoices: 6, // pooled oscillators for the pitched part of an event
  noiseVoices: 5, // pooled filters over the noise for its breath or its click
  cryVoices: 2, // pooled pairs of oscillators for a Runner's shriek
  top: 15000, // no filter is asked to go higher than this
  cut: 0.035, // a voice or a layer that is silenced falls this fast
  boardHold: 5, // seconds the sound board holds a layer that has no end of its own

  // ---- the bed: wind, a quiet band of noise with a slow swell
  windCap: 1 / 6, // the wind is never louder than this, whatever the mix says
  windGain: 3, // what brings the band's own peaks up to full scale, so the mix means what it says
  windLow: 300, // its band wanders between this
  windHigh: 500, // and this (the Swell lifts it to 600)
  windQ: 0.8, // width of the band
  gustMin: 4, // seconds between two changes of the wind, at least
  gustMax: 9, // and at most
  gustLow: 0.35, // each change picks a level between this share
  gustHigh: 1, // and this
  gustEase: 2.5, // the wind eases to its new level this slowly
  swellWind: 1.6, // the Swell: the wind is this many times as loud for the rest of the night
  swellTone: 1.2, // and its band this much higher
  swellSurge: 0.5, // it arrives as a gust this far above even that
  swellSurgeTime: 7, // which takes this long to settle
  deathWind: 1.3, // the wind over a death
  dawnWind: 0.3, // once the sun is up the wind calms to this share

  // ---- the bed: the drone, two sines an octave apart that slowly drift against each other
  droneLow: 55,
  droneHigh: 110,
  droneUpper: 0.7, // share of the upper sine
  droneDrift: 9, // cents each wanders
  droneBeat: 0.045, // hertz: how slowly
  droneQuiet: 0.45, // its share as the night begins; it reaches the whole by the end
  droneEase: 1.5, // the drone follows the night this slowly
  droneDawn: 0.35, // its share under the chord of the dawn

  // ---- the bed: insects, and the windpump
  insectLow: 4000, // a chirp is three short bursts of a sine between this
  insectHigh: 6000, // and this
  insectGroup: 3,
  insectOn: 0.018, // each burst is this long
  insectGap: 0.055, // and they are this far apart
  insectEvery: 2.2, // seconds between chirps as the night begins, give or take a half
  insectRare: 8, // and as it ends: they thin as the night deepens
  pumpReach: 20, // metres within which the windpump is heard
  creakEvery: 4.6, // seconds between its creaks, give or take
  creakLevel: 0.5, // its share right under the tower: the band it rings in is narrow and carries
  creak: { wave: 'sawtooth', f0: 310, f1: 440, f2: 285, mid: 0.45, dur: 0.5, rise: 0.06, fall: 0.1, cutoff: 1250, q: 10 }, // iron on a dry bearing: up, then down

  // ---- the horde: a low breathy murmur, only with skelms close
  whisperCap: 0.25, // never louder than this, whatever the mix says
  whisperGain: 5, // what brings the band's own peaks up to full scale
  whisperCount: 10, // skelms within reach for two thirds of it
  whisperTone: 250, // the middle of the band
  whisperQ: 1.3, // which reaches from about 150 to 400
  whisperWander: 70, // hertz the band drifts either side
  whisperDrift: 0.17, // hertz: how fast it drifts
  whisperBase: 0.6, // the murmur breathes around this share
  whisperDepth: 0.28, // by this much
  whisperBreath: 0.37, // hertz: in and out
  whisperShiver: 0.12, // and a faster shiver over it
  whisperFlutter: 3.1, // hertz
  whisperEase: 0.6, // the murmur follows the count this slowly

  // ---- the lantern: sparse clicks, never a crackle
  clickMin: 0.3, // seconds between two clicks of the flame, at least
  clickMax: 0.8, // and at most
  clickOn: 0.01, // a click is a burst this long
  clickTone: 2600, // through a narrow band about here
  clickQ: 3,
  clickGain: 2, // what brings so narrow a band up to its level
  clickRise: 0.0008,
  clickFall: 0.004,
  sputterBelow: 15, // oil under which the flame sputters: quicker, harder clicks
  sputterMin: 0.1,
  sputterMax: 0.28,
  sputterLevel: 1.5,
  pour: { type: 'lowpass', f0: 300, f1: 2600, q: 4, dur: 0.16, rise: 0.03, fall: 0.07 }, // a can poured in: a quick sweep of the noise
  pourLevel: 0.9,
  pourTone: { wave: 'sine', f0: 620, f1: 190, f2: 0, mid: 0, dur: 0.22, rise: 0.012, fall: 0.07, cutoff: 3000, q: -3 }, // and a sine that drops through it
  pourToneLevel: 0.8,
  flare: { type: 'lowpass', f0: 500, f1: 4200, q: 4, dur: 0.09, rise: 0.02, fall: 0.05 }, // a kill streak: shorter and brighter
  flareLevel: 0.7,
  flareTone: { wave: 'sine', f0: 880, f1: 330, f2: 0, mid: 0, dur: 0.14, rise: 0.008, fall: 0.05, cutoff: 4000, q: -3 },
  flareToneLevel: 0.7,
  whooshGap: 0.3, // least time between two of either

  // ---- burning: fsst, pop
  fsst: { type: 'bandpass', f0: 6200, f1: 1700, q: 1.6, dur: 0.085, rise: 0.004, fall: 0.012 }, // 120 ms of noise sweeping downward
  fsstLevel: 0.9,
  pop: { wave: 'sine', f0: 180, f1: 150, f2: 0, mid: 0, dur: 0.03, rise: 0.003, fall: 0.03, cutoff: 1200, q: -3 }, // and the pop it ends on
  popLevel: 1,
  popDelay: 0.085, // seconds after the fsst begins
  burnGap: 0.125, // at most eight a second
  thump: { wave: 'triangle', f0: 130, f1: 62, f2: 0, mid: 0, dur: 0.07, rise: 0.004, fall: 0.05, cutoff: 420, q: -3 }, // a skelm burnt away: soft and low
  thumpLevel: 1,
  thumpAir: { type: 'lowpass', f0: 700, f1: 200, q: -3, dur: 0.03, rise: 0.005, fall: 0.05 },
  thumpAirLevel: 0.5,
  killGap: 0.1, // at most ten a second
  runnerPitch: 1.3, // a Runner burns higher
  brutePitch: 0.75, // a Brute lower
  bruteWeight: 1.4, // and louder
  great: { wave: 'sawtooth', f0: 82, f1: 30, f2: 0, mid: 0, dur: 0.9, rise: 0.01, fall: 0.6, cutoff: 260, q: 2 }, // the great one burns: the same thump, vast
  greatLevel: 2,
  greatAir: { type: 'lowpass', f0: 500, f1: 70, q: 2, dur: 0.7, rise: 0.03, fall: 0.6 },
  greatAirLevel: 1.6,

  // ---- hits
  thud: { wave: 'sawtooth', f0: 100, f1: 70, f2: 0, mid: 0, dur: 0.1, rise: 0.003, fall: 0.06, cutoff: 420, q: -3 }, // a touch: a dull thud at 70 Hz
  thudLevel: 1,
  snap: { type: 'bandpass', f0: 2400, f1: 0, q: 2, dur: 0.006, rise: 0.0008, fall: 0.006 }, // and the click on it
  snapLevel: 0.7,
  shove: { wave: 'sawtooth', f0: 78, f1: 38, f2: 0, mid: 0, dur: 0.26, rise: 0.004, fall: 0.12, cutoff: 360, q: -3 }, // a shove: heavier and longer
  shoveLevel: 1,
  shoveSnap: { type: 'bandpass', f0: 1500, f1: 0, q: 1.5, dur: 0.012, rise: 0.001, fall: 0.012 },
  shoveSnapLevel: 0.8,
  shoveAir: { type: 'lowpass', f0: 380, f1: 90, q: -3, dur: 0.1, rise: 0.005, fall: 0.1 },
  shoveAirLevel: 1,
  hitGap: 0.09, // least time between two thuds
  heartBelow: 30, // health under which the heart is heard
  heartFloor: 5, // and at which it beats its fastest
  heartSlow: 70, // beats a minute at the mark
  heartFast: 120, // and at the floor
  heartTone: 60, // each beat is two thumps at this pitch
  heartCutoff: 260, // the low pass over them: what is left above 60 Hz is what a small speaker carries
  heartOn: 0.08, // each thump is this long
  heartDub: 0.24, // the second follows the first by this, at most
  heartSecond: 0.75, // and is this much softer
  heartHold: 3, // seconds of it from the sound board

  // ---- the skelms
  cryFrom: 1800, // a Runner's shriek: a sine swept from this
  cryTo: 600, // to this
  cryTime: 0.3, // over this long
  cryRatio: 0.31, // while a second sine, this share of its pitch, bends it
  cryIndex: 2.6, // deeply at first
  cryIndexEnd: 1.2, // and less as it falls, so the cry breaks
  cryCutoff: 5200, // the low pass over a near one
  cryRise: 0.008,
  cryFall: 0.05,
  shriekReach: 16, // metres at which a shriek has fallen to its faintest
  shriekFloor: 0.35, // which is this share
  lungeGap: 0.3, // least time between two shrieks
  step: { wave: 'sawtooth', f0: 80, f1: 50, f2: 0, mid: 0, dur: 0.09, rise: 0.004, fall: 0.07, cutoff: 300, q: -3 }, // a Brute's footfall: a thump at 50 Hz
  stepLevel: 1,
  stepSnap: { type: 'bandpass', f0: 1700, f1: 0, q: 2, dur: 0.006, rise: 0.001, fall: 0.008 }, // with a short click
  stepSnapLevel: 0.6,
  stepReach: 10, // metres at which a footfall has fallen to its faintest
  stepFloor: 0.2, // which is this share
  stepGap: 0.16, // least time between two footfalls

  // ---- levels: one struck bell
  bellTone: 440,
  bellPartials: [1, 2, 2.76, 4.07, 5.4], // its partials, as multiples of that
  bellWeights: [1, 0.55, 0.32, 0.2, 0.1], // how loud each is
  bellDecay: [1, 0.75, 0.5, 0.33, 0.2], // and how long each rings, as a share of the longest
  bellLevel: 0.6, // the lowest partial's share of the layer
  bellStrike: 0.004,
  bellRing: 0.5, // the lowest partial dies away this slowly: gone in a second and a half
  bellGap: 0.4, // one bell at a time

  // ---- powers
  roarTime: 12, // Wildfire: the roar fades over this long
  roarTone: 420, // the low pass over its noise
  roarQ: 2,
  roarGain: 3, // what brings that band up to full scale
  roarSub: 48, // the sub under it
  roarSubLevel: 0.6,
  roarFlutter: 6.3, // hertz: it flutters this fast
  roarDepth: 0.16, // by this much
  roarCurve: 0.8, // how the level follows what is left: under 1 holds on longer
  roarEase: 0.25,
  ignite: { type: 'lowpass', f0: 200, f1: 1800, q: 5, dur: 0.3, rise: 0.08, fall: 0.2 }, // and the swell as it catches
  igniteLevel: 0.9,
  igniteTone: { wave: 'sawtooth', f0: 60, f1: 140, f2: 0, mid: 0, dur: 0.35, rise: 0.05, fall: 0.25, cutoff: 420, q: -3 },
  igniteToneLevel: 0.7,
  frostNotes: [1568, 2093, 2637], // Frost: three high bell notes, rising
  frostGap: 0.13, // seconds from one to the next
  frostStrike: 0.003,
  frostRing: 0.22, // each dies away this slowly
  frostFade: 0.88, // each is this share of the one before
  crack: { type: 'highpass', f0: 1200, f1: 0, q: -3, dur: 0.018, rise: 0.001, fall: 0.03 }, // Thunder: the crack
  crackLevel: 0.6,
  boom: { wave: 'sawtooth', f0: 62, f1: 40, f2: 0, mid: 0.2, dur: 0.5, rise: 0.01, fall: 0.45, cutoff: 240, q: -3 }, // then the boom, at 40 Hz
  boomLevel: 1,
  boomDelay: 0.08, // seconds after the crack
  rumble: { type: 'lowpass', f0: 380, f1: 80, q: 3, dur: 0.5, rise: 0.04, fall: 0.5 }, // rolling away
  rumbleLevel: 1.2,
  pickupGap: 0.15, // least time between the sounds of two powers
  wispTone: 220, // the Will-o'-the-wisp: the pitch of its hum
  wispOctave: 0.3, // share of the octave above it
  wispVibrato: 5.2, // hertz
  wispDepth: 5, // hertz either side
  wispReach: 26, // metres at which the hum has fallen to its faintest
  wispFloor: 0.25, // which is this share
  wispEase: 0.25,

  // ---- beacons
  clink: { wave: 'sine', f0: 2000, f1: 0, f2: 0, mid: 0, dur: 0.008, rise: 0.0015, fall: 0.11, cutoff: 9000, q: -3 }, // a lamp catching
  clinkLevel: 0.7,
  clinkRatio: 1.5, // the second partial of the clink
  clinkSecond: 0.5, // and its share
  beaconTone: 110, // the hum of a lit lamp
  beaconOctave: 0.35, // share of the octave above it
  beaconCutoff: 500, // the low pass over both
  beaconSwell: 1.6, // seconds the hum stays at its full level as a lamp is lit
  beaconNear: 0.2, // its share standing right at a lit lamp
  beaconReach: 15, // metres within which it is heard
  beaconEase: 0.35,
  beaconGap: 0.5, // least time between two clinks

  // ---- phases, heard from far off
  farCryFrom: 1300, // Runners: three distant shrieks, lower and longer than a near one
  farCryTo: 520,
  farCryTime: 0.5,
  farCryCutoff: 1400,
  farCryLevel: 0.6,
  farCryFirst: 0.4, // seconds after the phase begins
  farCryGap: 0.85, // from one to the next
  farCryPitch: [1, 1.19, 0.87],
  farCryPan: [-0.5, 0.45, -0.1],
  drum: { wave: 'sawtooth', f0: 110, f1: 56, f2: 0, mid: 0, dur: 0.1, rise: 0.004, fall: 0.16, cutoff: 300, q: -3 }, // Brutes: a distant drum
  drumLevel: 1,
  drumBeats: [0.3, 1.05, 1.8, 2.15], // seconds after the phase begins
  phaseGap: 1, // a phase is heard once
  hornTone: 73.42, // NightNight Ma: a long low horn, two saws a breath apart
  hornDetune: 7, // cents between them
  hornFifth: 1.4983, // and a fifth above them
  hornSecond: 0.5, // at this share
  hornBody: 0.4, // what the three sum to before the low pass
  hornClosed: 180, // the low pass over them as the horn begins
  hornOpen: 900, // and as it swells
  hornOpenEase: 0.8,
  hornRise: 0.45,
  hornHold: 2.4, // seconds before it falls away
  hornFall: 0.9,
  hornMin: 14, // it returns, while she lives, after this long at the least
  hornMax: 20, // and at the most
  hornReturn: 0.7, // at this share

  // ---- dawn and death
  chordNotes: [220, 277, 330, 440], // the chord the drone resolves into
  chordWeights: [0.45, 0.36, 0.36, 0.27],
  chordDetune: 4, // cents each note sits off, alternately flat and sharp, for warmth
  chordSwell: 10, // seconds it takes to swell
  chordEase: 0.6,
  birdLow: 2000, // a bird: a sine that glides from somewhere between this
  birdHigh: 4000, // and this to somewhere else between them
  birdMin: 0.07, // over this long, at least
  birdMax: 0.18, // and at most
  birdGap: 0.12, // seconds between the glides of a phrase
  birdsFrom: 0.03, // how far the dawn has come when the first bird is heard
  birdFirst: 1.2, // seconds into the sunrise for the first of its birds
  birdEvery: 0.7, // seconds between phrases once the sun is up, give or take a half
  birdRare: 5, // and before it is
  deathTone: 55, // the one low tone of a death
  deathCutoff: 300, // the low pass over it
  deathRise: 0.5, // it comes up this slowly
  deathCut: 0.12, // seconds the last blow is given to land before everything else is cut
  deathHold: 3, // seconds of it from the sound board
};

// The sound board: one entry per sound.
const BOARD = [
  { id: 'wind', label: 'wind gust' },
  { id: 'drone', label: 'drone' },
  { id: 'insects', label: 'insects' },
  { id: 'pump', label: 'windpump' },
  { id: 'whisper', label: 'whisper' },
  { id: 'lantern', label: 'lantern click' },
  { id: 'sputter', label: 'low oil' },
  { id: 'oil', label: 'oil whoosh' },
  { id: 'streak', label: 'streak whoosh' },
  { id: 'burn', label: 'burn' },
  { id: 'kill', label: 'kill' },
  { id: 'hit', label: 'hit' },
  { id: 'shove', label: 'shove' },
  { id: 'heart', label: 'heartbeat' },
  { id: 'shriek', label: 'runner shriek' },
  { id: 'step', label: 'brute footfall' },
  { id: 'bell', label: 'level bell' },
  { id: 'wildfire', label: 'wildfire' },
  { id: 'frost', label: 'frost' },
  { id: 'thunder', label: 'thunder' },
  { id: 'wisp', label: 'wisp' },
  { id: 'beacon', label: 'beacon' },
  { id: 'runners', label: 'runners phase' },
  { id: 'brutes', label: 'brutes phase' },
  { id: 'swell', label: 'the swell' },
  { id: 'horn', label: 'horn' },
  { id: 'great', label: 'ma burns' },
  { id: 'dawn', label: 'dawn' },
  { id: 'birds', label: 'birds' },
  { id: 'death', label: 'death' },
];

const BOARD_IDS = new Set(BOARD.map((b) => b.id));

const G_BURN = 0, G_KILL = 1, G_HIT = 2, G_LUNGE = 3, G_STEP = 4, G_OIL = 5, G_STREAK = 6, G_BEACON = 7, G_BELL = 8, G_PICKUP = 9, G_PHASE = 10;
const GATES = 11;
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
const EVENTS = ['burn', 'kill', 'hit', 'levelup', 'upgrade', 'pickup', 'oil', 'beacon', 'phase', 'lowoil', 'death', 'dawn', 'streak', 'lunge', 'step'];
const SOLOS = ['wind', 'drone', 'whisper', 'wild', 'wisp', 'swell', 'dawn', 'death', 'heart', 'sputter']; // what the sound board can hold up

function clamp01(v) {
  return v > 0 ? (v < 1 ? v : 1) : 0; // anything that is not a number is 0
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// A level or a pitch that follows the game: the param and the value it was last sent toward, so
// that nothing is scheduled twice for the same target.
function follower(param) {
  return { p: param, v: param.value };
}

// The limiter's curve: straight up to the knee, then bending toward the ceiling.
function limitCurve() {
  const n = 1025;
  const curve = new Float32Array(n);
  const knee = A.limitKnee, room = A.limitCeiling - knee;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    const y = a <= knee ? a : knee + room * Math.tanh((a - knee) / room);
    curve[i] = x < 0 ? -y : y;
  }
  return curve;
}

// A train of n short pulses on a gain: an insect's chirp.
function pulses(param, t0, n, gap, on, peak, rise, fall) {
  for (let k = 0; k < n; k++) {
    const t = t0 + k * gap;
    param.setTargetAtTime(peak, t, rise);
    param.setTargetAtTime(0, t + on, fall);
  }
}

export class Sound {
  constructor(events, cfg) {
    this.cfg = cfg || {};
    this.volume = A.volume;
    this.muted = false;
    this.ctx = null;
    this.g = null; // the graph, once the first gesture has built it
    this.failed = false; // no WebAudio here, or something threw: silent for good
    this.error = null; // what was thrown, for whoever looks
    this.mode = 'night'; // night, dead or dawn: what the continuous layers are doing
    this.ducked = false; // the game is paused
    this.tones = []; // the pool of pitched voices
    this.noises = []; // of unpitched ones
    this.cries = []; // and of the pairs a shriek is made from
    this.far = null; // one more pitched voice and one more pair, for what is heard from far off as a phase begins
    this.farCry = null;
    this.gates = new Float64Array(GATES); // the context time before which each event sound stays silent
    this.board = BOARD; // the sounds there are, for the sound board
    this.counts = {}; // how many times each event of the bus has arrived, heard or not
    for (const name of EVENTS) this.counts[name] = 0;
    this.solo = {}; // seconds the sound board still holds each continuous layer up
    for (const name of SOLOS) this.solo[name] = 0;
    this.soloLeft = 0; // the longest of them
    this.birdShape = { wave: 'sine', f0: 2500, f1: 3500, f2: 0, mid: 0, dur: 0.1, rise: 0.006, fall: 0.02, cutoff: 9000, q: -3 }; // refilled for every glide
    // clocks, in seconds of real time
    this.tick = 0;
    this.windAt = 0;
    this.gust = 0.6; // the wind's level just now, as a share of its level in the mix
    this.windTone = A.windLow;
    this.surge = 0; // 1 as the Swell arrives, falling to 0
    this.boost = 0; // seconds a lamp just lit still hums at its loudest
    this.dawnLevel = 0; // 0 to 1: how far the chord of the dawn has swelled
    this.clickAt = 0.3;
    this.heartAt = 0;
    this.insectAt = 2;
    this.creakAt = 1.5;
    this.birdAt = 1;
    this.hornAt = A.hornMin;
    this.pumpPan = 0; // where the windpump in earshot is heard

    if (events && typeof events.on === 'function') {
      const on = (name, fn) => events.on(name, (e) => {
        this.counts[name]++;
        if (fn) this.hear(fn, e);
      });
      on('burn', this.onBurn);
      on('kill', this.onKill);
      on('hit', this.onHit);
      on('levelup', this.onLevel);
      on('upgrade', null);
      on('pickup', this.onPickup);
      on('oil', this.onOil);
      on('streak', this.onStreak);
      on('beacon', this.onBeacon);
      on('phase', this.onPhase);
      on('lowoil', null);
      on('lunge', this.onLunge);
      on('step', this.onStep);
      on('death', this.onDeath);
      on('dawn', this.onDawn);
    }
    this.listen();
  }

  // ---- the context: made on the first gesture, woken on every later one that finds it asleep

  listen() {
    if (typeof window === 'undefined' || !window || typeof window.addEventListener !== 'function') return;
    const gesture = () => this.unlock();
    // in the capture phase, so that an overlay that stops the event still lets the sound begin
    for (const name of GESTURES) window.addEventListener(name, gesture, { capture: true, passive: true });
    window.addEventListener('focus', () => this.wake());
    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.sleep(); // a tab in the background makes no sound
        else this.wake();
      });
    }
  }

  unlock() {
    if (this.failed || this.cfg.sound <= 0) return;
    if (this.ctx === null) {
      let ctx = null;
      try {
        const Make = window.AudioContext || window.webkitAudioContext;
        if (typeof Make !== 'function') {
          this.failed = true;
          return;
        }
        ctx = new Make();
        // anything that is not a real context makes no sound: leave it be
        if (!ctx || typeof ctx.currentTime !== 'number' || typeof ctx.sampleRate !== 'number' || typeof ctx.createGain !== 'function') {
          this.failed = true;
          return;
        }
        this.ctx = ctx;
        this.build();
      } catch (err) {
        this.ctx = ctx;
        this.fail(err);
        return;
      }
    }
    this.wake();
  }

  // A context made before the browser trusts the page stays suspended, and one whose tab went to
  // the background is put to sleep: resume it, now and on every gesture until it runs.
  wake() {
    const ctx = this.ctx;
    if (ctx === null || ctx.state === 'running' || typeof ctx.resume !== 'function') return;
    if (typeof document !== 'undefined' && document && document.hidden === true) return;
    try {
      const p = ctx.resume();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (err) {
      // the next gesture tries again
    }
  }

  sleep() {
    const ctx = this.ctx;
    if (ctx === null || ctx.state !== 'running' || typeof ctx.suspend !== 'function') return;
    try {
      const p = ctx.suspend();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (err) {
      // it plays on quietly instead
    }
  }

  // Something threw: let go of the graph and stay silent. The game never hears of it.
  fail(err) {
    this.failed = true;
    this.error = err || null;
    const ctx = this.ctx;
    this.g = null;
    this.ctx = null;
    try {
      if (ctx && typeof ctx.close === 'function') {
        const p = ctx.close();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (e) {
      // nothing more to do
    }
  }

  // ---- the graph, built once

  build() {
    const ctx = this.ctx;
    const into = (node, to) => {
      if (to) node.connect(to);
      return node;
    };
    const gain = (level, to) => {
      const n = ctx.createGain();
      n.gain.value = level;
      return into(n, to);
    };
    const filter = (type, hz, q, to) => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = hz;
      n.Q.value = q;
      return into(n, to);
    };
    const osc = (wave, hz, to) => {
      const n = ctx.createOscillator();
      n.type = wave;
      n.frequency.value = hz;
      n.start();
      return into(n, to);
    };

    // The way out: the master gain, the limiter, the speakers.
    const limiter = ctx.createWaveShaper();
    limiter.curve = limitCurve();
    limiter.connect(ctx.destination);
    const master = gain(0, limiter);
    // Everything in the world passes one low pass, which closes while the cards are up; the
    // bell, the heart and the tone of a death go round it.
    const world = filter('lowpass', A.openCutoff, -3, master);
    // A place between the left and the right, where the browser has one.
    const panned = typeof ctx.createStereoPanner === 'function';
    const placed = (level) => {
      if (!panned) {
        level.connect(world);
        return null;
      }
      const pan = ctx.createStereoPanner();
      level.connect(pan);
      pan.connect(world);
      return pan;
    };

    // One buffer of white noise, read twice at different speeds.
    const length = Math.max(1, Math.floor(ctx.sampleRate * A.noiseSeconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const reading = (rate) => {
      const n = ctx.createBufferSource();
      n.buffer = buffer;
      n.loop = true;
      n.playbackRate.value = rate;
      n.start();
      return n;
    };
    const noise = reading(1), noise2 = reading(A.noiseSecond);

    // Wind: one band of the noise, low and narrow enough to be air and not hiss.
    const windGain = gain(0, world);
    const windBand = filter('bandpass', A.windLow, A.windQ, windGain);
    noise.connect(windBand);

    // The drone: two sines an octave apart, each wandering a few cents at its own slow pace.
    const droneGain = gain(0, world);
    const droneLow = osc('sine', A.droneLow, droneGain);
    const droneHigh = osc('sine', A.droneHigh, gain(A.droneUpper, droneGain));
    osc('sine', A.droneBeat, gain(A.droneDrift, droneHigh.detune));
    osc('sine', A.droneBeat * 0.69, gain(-A.droneDrift * 0.7, droneLow.detune));

    // Insects: one high sine, pulsed.
    const insectGain = gain(0);
    const insectPan = placed(insectGain);
    const insect = osc('sine', A.insectLow, insectGain);

    // The horde: a low band of the noise that drifts in pitch and breathes in and out.
    const whisperGain = gain(0, world);
    const murmur = gain(A.whisperBase, whisperGain);
    const whisperBand = filter('bandpass', A.whisperTone, A.whisperQ, murmur);
    noise2.connect(whisperBand);
    osc('sine', A.whisperDrift, gain(A.whisperWander, whisperBand.frequency));
    osc('sine', A.whisperBreath, gain(A.whisperDepth, murmur.gain));
    osc('sine', A.whisperFlutter, gain(A.whisperShiver, murmur.gain));

    // The lantern: a narrow band of the noise, opened for a hundredth of a second at a time.
    const clickGain = gain(0, world);
    const clickBand = filter('bandpass', A.clickTone, A.clickQ, clickGain);
    noise.connect(clickBand);

    // Wildfire: a roar, the noise through a low pass that flutters, over a sub.
    const roarGain = gain(0, world);
    const roarMod = gain(1 - A.roarDepth * 1.7, roarGain);
    noise.connect(filter('lowpass', A.roarTone, A.roarQ, gain(A.roarGain, roarMod)));
    osc('sine', A.roarFlutter, gain(A.roarDepth, roarMod.gain));
    osc('sine', A.roarFlutter * 1.73, gain(A.roarDepth * 0.7, roarMod.gain));
    osc('sine', A.roarSub, gain(A.roarSubLevel, roarGain));

    // Frost: three high sines, struck in turn.
    const frost = [];
    for (let k = 0; k < A.frostNotes.length; k++) {
      const level = gain(0, world);
      osc('sine', A.frostNotes[k], level);
      frost.push(level.gain);
    }

    // The Will-o'-the-wisp: a sine and its octave under one vibrato.
    const wispGain = gain(0, world);
    const wispLow = osc('sine', A.wispTone, wispGain);
    const wispHigh = osc('sine', A.wispTone * 2, gain(A.wispOctave, wispGain));
    const vibrato = osc('sine', A.wispVibrato);
    vibrato.connect(gain(A.wispDepth, wispLow.frequency));
    vibrato.connect(gain(A.wispDepth * 2, wispHigh.frequency));

    // A lit lamp: a warm hum.
    const beaconGain = gain(0, world);
    const beaconLow = filter('lowpass', A.beaconCutoff, -3, beaconGain);
    osc('triangle', A.beaconTone, beaconLow);
    osc('sine', A.beaconTone * 2, gain(A.beaconOctave, beaconLow));

    // The heart.
    const heartGain = gain(0, master);
    osc('sawtooth', A.heartTone, filter('lowpass', A.heartCutoff, -3, heartGain));

    // The bell of a level: a few partials, each dying away at its own pace.
    const bell = [];
    for (let k = 0; k < A.bellPartials.length; k++) {
      const level = gain(0, master);
      osc('sine', A.bellTone * A.bellPartials[k], level);
      bell.push(level.gain);
    }

    // The horn: two saws a breath apart and a fifth over them, behind a low pass that opens.
    const hornGain = gain(0, world);
    const hornLow = filter('lowpass', A.hornClosed, 2, hornGain);
    const hornBody = gain(A.hornBody, hornLow);
    osc('sawtooth', A.hornTone, hornBody);
    osc('sawtooth', A.hornTone, hornBody).detune.value = A.hornDetune;
    osc('sawtooth', A.hornTone * A.hornFifth, gain(A.hornSecond, hornBody));

    // The dawn: a chord of sines, its notes a few cents off each other.
    const chordGain = gain(0, world);
    for (let k = 0; k < A.chordNotes.length; k++) {
      osc('sine', A.chordNotes[k], gain(A.chordWeights[k], chordGain)).detune.value = (k % 2 === 0 ? -1 : 1) * A.chordDetune;
    }

    // A death: one low tone.
    const deathGain = gain(0, master);
    osc('sawtooth', A.deathTone, filter('lowpass', A.deathCutoff, -3, deathGain));

    // The pools. A pitched voice is an oscillator through its own low pass; an unpitched one is
    // its own filter over the noise; a cry is a sine whose pitch a second sine bends. Each has a
    // gain that rests at nothing and a place between the left and the right.
    const toneVoice = () => {
      const level = gain(0);
      const pan = placed(level);
      const low = filter('lowpass', 8000, -3, level);
      return { osc: osc('sine', 440, low), filter: low, gain: level, pan, until: 0 };
    };
    const noiseVoice = () => {
      const level = gain(0);
      const pan = placed(level);
      const band = filter('bandpass', 1000, 1, level);
      noise.connect(band);
      return { filter: band, gain: level, pan, until: 0 };
    };
    const cryVoice = () => {
      const level = gain(0);
      const pan = placed(level);
      const low = filter('lowpass', A.cryCutoff, -3, level);
      const car = osc('sine', A.cryFrom, low);
      const depth = gain(0, car.frequency);
      const mod = osc('sine', A.cryFrom * A.cryRatio, depth);
      return { car: car.frequency, mod: mod.frequency, depth: depth.gain, cutoff: low.frequency, gain: level, pan, until: 0 };
    };
    this.tones.length = 0;
    this.noises.length = 0;
    this.cries.length = 0;
    for (let i = 0; i < A.toneVoices; i++) this.tones.push(toneVoice());
    for (let i = 0; i < A.noiseVoices; i++) this.noises.push(noiseVoice());
    for (let i = 0; i < A.cryVoices; i++) this.cries.push(cryVoice());
    this.far = toneVoice();
    this.farCry = cryVoice();

    this.g = {
      // levels and pitches that follow the game
      master: follower(master.gain),
      cutoff: follower(world.frequency),
      wind: follower(windGain.gain),
      windTone: follower(windBand.frequency),
      drone: follower(droneGain.gain),
      whisper: follower(whisperGain.gain),
      roar: follower(roarGain.gain),
      wisp: follower(wispGain.gain),
      beacon: follower(beaconGain.gain),
      chord: follower(chordGain.gain),
      death: follower(deathGain.gain),
      // gains and pitches that are given envelopes
      click: clickGain.gain,
      clickTone: clickBand.frequency,
      insect: insectGain.gain,
      insectPitch: insect.frequency,
      insectPan: insectPan === null ? null : insectPan.pan,
      heart: heartGain.gain,
      horn: hornGain.gain,
      hornCut: hornLow.frequency,
      bell,
      frost,
    };
    // the sound comes up gently; the layers find their own levels on the first update
    const target = this.masterLevel();
    this.g.master.v = target;
    master.gain.setTargetAtTime(target, ctx.currentTime, A.fadeIn);
    this.tick = 0;
  }

  // ---- volume and mute, through the master gain

  setVolume(v) {
    const x = Number(v);
    if (!(x === x)) return;
    this.volume = clamp01(x);
    this.level();
  }

  setMuted(on) {
    this.muted = !!on;
    this.level();
  }

  masterLevel() {
    if (this.muted || this.cfg.sound <= 0) return 0;
    return this.volume * A.master * (this.ducked ? A.pauseDuck : 1);
  }

  level() {
    const g = this.g;
    if (g === null) return;
    try {
      this.aim(g.master, this.masterLevel(), A.ease);
    } catch (err) {
      this.fail(err);
    }
  }

  // The level of a layer: the config's mix, read live, or the number at the top of this file
  // where the config has none.
  mix(key) {
    const m = this.cfg.mix;
    let v = m && typeof m === 'object' ? m[key] : undefined;
    if (typeof v === 'string') v = parseFloat(v);
    if (typeof v !== 'number' || !(v === v)) v = MIX[key];
    return v > 0 ? (v < 4 ? v : 4) : 0;
  }

  // ---- the tools

  // Sends a follower toward v, unless it is already on its way there.
  aim(h, v, tc) {
    if (!(v === v) || v === Infinity || v === -Infinity) return;
    const d = v > h.v ? v - h.v : h.v - v;
    if (d <= 1e-4 + 1e-3 * (h.v < 0 ? -h.v : h.v)) return;
    h.v = v;
    h.p.setTargetAtTime(v, this.ctx.currentTime, tc);
  }

  // A gain falls to nothing at t and whatever was scheduled for it after that is forgotten.
  still(param, t) {
    param.cancelScheduledValues(t);
    param.setTargetAtTime(0, t, A.cut);
  }

  // True when this sound may be made now; then not again for gap seconds.
  pass(i, gap) {
    const t = this.ctx.currentTime;
    if (t < this.gates[i]) return false;
    this.gates[i] = t + gap;
    return true;
  }

  // An idle voice or, when every one is busy, the one that will be done soonest.
  pick(pool) {
    const now = this.ctx.currentTime;
    let best = pool[0];
    for (let i = 0; i < pool.length; i++) {
      const v = pool[i];
      if (v.until <= now) return v;
      if (v.until < best.until) best = v;
    }
    return best;
  }

  // One pitched sound on a voice. The shape gives the wave, the bend of the pitch (f0 to f1,
  // or f0 to f1 to f2 with the turn at mid), the envelope and the voice's low pass; when is the
  // context time it starts, peak its level, pitch a multiplier on its frequencies, pan its place.
  voiceTone(v, shape, when, peak, pitch, pan) {
    const end = when + shape.dur;
    v.until = end + shape.fall * 3;
    if (v.osc.type !== shape.wave) v.osc.type = shape.wave;
    const f = v.osc.frequency;
    f.cancelScheduledValues(when);
    f.setValueAtTime(shape.f0 * pitch, when);
    if (shape.f1 > 0) {
      if (shape.f2 > 0) {
        f.exponentialRampToValueAtTime(shape.f1 * pitch, when + shape.dur * shape.mid);
        f.exponentialRampToValueAtTime(shape.f2 * pitch, end);
      } else if (shape.mid > 0) {
        f.exponentialRampToValueAtTime(shape.f1 * pitch, when + shape.dur * shape.mid); // it lands early and holds
      } else {
        f.exponentialRampToValueAtTime(shape.f1 * pitch, end);
      }
    }
    const c = v.filter.frequency;
    c.cancelScheduledValues(when);
    c.setValueAtTime(shape.cutoff, when);
    const q = v.filter.Q;
    q.cancelScheduledValues(when);
    q.setValueAtTime(shape.q, when);
    const g = v.gain.gain;
    g.cancelScheduledValues(when);
    g.setTargetAtTime(peak, when, shape.rise);
    g.setTargetAtTime(0, end, shape.fall);
    if (v.pan !== null) v.pan.pan.setValueAtTime(pan, when);
  }

  // One unpitched sound on a voice: the shape gives the filter over the noise, where its
  // frequency starts and where it has gone by the time the sound has died, and the envelope.
  voiceNoise(v, shape, when, peak, pitch, pan) {
    const end = when + shape.dur;
    v.until = end + shape.fall * 3;
    if (v.filter.type !== shape.type) v.filter.type = shape.type;
    const f = v.filter.frequency;
    f.cancelScheduledValues(when);
    f.setValueAtTime(Math.min(A.top, shape.f0 * pitch), when);
    if (shape.f1 > 0) f.exponentialRampToValueAtTime(Math.min(A.top, shape.f1 * pitch), end + shape.fall * 2);
    const q = v.filter.Q;
    q.cancelScheduledValues(when);
    q.setValueAtTime(shape.q, when);
    const g = v.gain.gain;
    g.cancelScheduledValues(when);
    g.setTargetAtTime(peak, when, shape.rise);
    g.setTargetAtTime(0, end, shape.fall);
    if (v.pan !== null) v.pan.pan.setValueAtTime(pan, when);
  }

  // One cry on a pair: a sine swept from f0 to f1 while a second sine, a fixed share of its
  // pitch, bends it; deeply at first and less as it falls, so the cry breaks on the way down.
  voiceCry(v, when, f0, f1, dur, peak, cutoff, pan) {
    const end = when + dur;
    v.until = end + A.cryFall * 3;
    const c = v.car;
    c.cancelScheduledValues(when);
    c.setValueAtTime(f0, when);
    c.exponentialRampToValueAtTime(f1, end);
    const m = v.mod;
    m.cancelScheduledValues(when);
    m.setValueAtTime(f0 * A.cryRatio, when);
    m.exponentialRampToValueAtTime(f1 * A.cryRatio, end);
    const d = v.depth;
    d.cancelScheduledValues(when);
    d.setValueAtTime(f0 * A.cryRatio * A.cryIndex, when);
    d.linearRampToValueAtTime(f1 * A.cryRatio * A.cryIndexEnd, end);
    v.cutoff.cancelScheduledValues(when);
    v.cutoff.setValueAtTime(cutoff, when);
    const g = v.gain.gain;
    g.cancelScheduledValues(when);
    g.setTargetAtTime(peak, when, A.cryRise);
    g.setTargetAtTime(0, end - A.cryFall, A.cryFall);
    if (v.pan !== null) v.pan.pan.setValueAtTime(pan, when);
  }

  tone(shape, when, peak, pitch, pan) {
    this.voiceTone(this.pick(this.tones), shape, when, peak, pitch, pan);
  }

  rush(shape, when, peak, pitch, pan) {
    this.voiceNoise(this.pick(this.noises), shape, when, peak, pitch, pan);
  }

  // Every voice and every layer that is given envelopes falls silent at t.
  hush(t) {
    const g = this.g;
    for (let i = 0; i < this.tones.length; i++) {
      this.still(this.tones[i].gain.gain, t);
      this.tones[i].until = 0;
    }
    for (let i = 0; i < this.noises.length; i++) {
      this.still(this.noises[i].gain.gain, t);
      this.noises[i].until = 0;
    }
    for (let i = 0; i < this.cries.length; i++) {
      this.still(this.cries[i].gain.gain, t);
      this.cries[i].until = 0;
    }
    this.still(this.far.gain.gain, t);
    this.still(this.farCry.gain.gain, t);
    this.still(g.click, t);
    this.still(g.insect, t);
    this.still(g.heart, t);
    this.still(g.horn, t);
    for (let k = 0; k < g.bell.length; k++) this.still(g.bell[k], t);
    for (let k = 0; k < g.frost.length; k++) this.still(g.frost[k], t);
  }

  // ---- the three things the continuous layers can be doing

  // A new run: the night's bed comes back from the tone of a death or the chord of a dawn, and
  // nothing of the last run is left sounding (follow does the rest).
  toNight(now) {
    this.mode = 'night';
    this.hush(now);
    this.dawnLevel = 0;
    this.boost = 0;
    this.surge = 0;
    this.heartAt = 0;
    this.clickAt = 0.3;
    this.insectAt = 1.5;
    this.creakAt = 1;
    this.hornAt = A.hornMin;
    this.tick = 0;
  }

  // A death: everything cuts to one low tone and the wind.
  toDead(now) {
    const g = this.g;
    this.mode = 'dead';
    this.hush(now + A.deathCut);
    this.aim(g.drone, 0, A.cut);
    this.aim(g.whisper, 0, A.cut);
    this.aim(g.roar, 0, A.cut);
    this.aim(g.wisp, 0, A.cut);
    this.aim(g.beacon, 0, A.cut);
    this.aim(g.chord, 0, A.cut);
    this.aim(g.death, this.mix('death'), A.deathRise);
    this.boost = 0;
    this.surge = 0;
    this.tick = 0;
  }

  // The night is survived: the drone gives way to a chord that swells, the birds begin and the
  // wind calms (see follow and update).
  toDawn(now) {
    const g = this.g;
    this.mode = 'dawn';
    this.still(g.heart, now);
    this.still(g.horn, now);
    this.aim(g.roar, 0, 0.3);
    this.aim(g.wisp, 0, 0.3);
    this.dawnLevel = 0;
    this.surge = 0;
    this.birdAt = A.birdFirst;
    this.tick = 0;
  }

  // ---- every frame

  // dt is real time. s is a little state the game refills each frame:
  //   state     'title', 'playing', 'paused', 'dead', 'dawning' or 'dawn'
  //   choosing  the upgrade cards are up
  //   near      skelms within earshot of the player
  //   health    and healthMax
  //   oil       0 to 100, and oilOn: false when the lantern burns none
  //   phase     -1 before the first, 0 Shamblers, 1 Runners, 2 Brutes, 3 the Swell
  //   night     0 to 1, how far through the night
  //   dawn      0 to 1, how far the dawn has come
  //   pump      metres to the nearest windpump
  //   beacon    metres to the nearest lit lamp
  //   wisp      metres to the Will-o'-the-wisp, -1 when there is none
  //   wild      1 to 0, what is left of Wildfire
  //   ma        true while NightNight Ma lives, and maDist: metres to her
  update(dt, s) {
    const g = this.g;
    if (g === null || !s) return;
    try {
      const ctx = this.ctx;
      if (ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const state = s.state;
      const paused = state === 'paused';
      if (paused !== this.ducked) {
        this.ducked = paused;
        this.aim(g.master, this.masterLevel(), A.ease);
      }
      if (this.cfg.sound <= 0) {
        this.aim(g.master, 0, A.ease);
        return;
      }
      if (!(dt > 0)) dt = 0;
      else if (dt > 0.25) dt = 0.25;
      const solo = this.solo;
      if (this.soloLeft > 0) {
        // what the sound board is holding up runs down, paused or not
        let left = 0;
        for (let i = 0; i < SOLOS.length; i++) {
          const k = SOLOS[i];
          if (solo[k] > 0) {
            solo[k] -= dt;
            if (solo[k] > left) left = solo[k];
          }
        }
        this.soloLeft = left;
        if (paused) this.follow(s, false);
      }
      if (paused) return; // everything holds, quieter, until the game goes on
      const want = state === 'dead' ? 'dead' : state === 'dawning' || state === 'dawn' ? 'dawn' : 'night';
      if (want !== this.mode) {
        if (want === 'dead') this.toDead(now);
        else if (want === 'dawn') this.toDawn(now);
        else this.toNight(now);
      }
      const mode = this.mode;
      const playing = state === 'playing';

      // The wind picks a new level and band every few seconds and eases toward them.
      this.windAt -= dt;
      if (this.windAt <= 0) {
        this.windAt = lerp(A.gustMin, A.gustMax, Math.random());
        this.gust = lerp(A.gustLow, A.gustHigh, Math.random());
        this.windTone = lerp(A.windLow, A.windHigh, Math.random());
      }
      if (this.surge > 0) this.surge = Math.max(0, this.surge - dt / A.swellSurgeTime);
      if (this.boost > 0) this.boost -= dt;
      if (mode === 'dawn' && this.dawnLevel < 1) this.dawnLevel = Math.min(1, this.dawnLevel + dt / A.chordSwell);

      this.tick -= dt;
      if (this.tick <= 0) {
        this.tick = A.follow;
        this.follow(s, playing);
      }

      // The heart: silent above 30 health; two thumps a beat, 70 beats a minute at 30 and 120 at 5.
      const hurt = playing && s.health > 0 && s.health < A.heartBelow;
      if (hurt || solo.heart > 0) {
        this.heartAt -= dt;
        if (this.heartAt <= 0) {
          const k = hurt ? clamp01((s.health - A.heartFloor) / (A.heartBelow - A.heartFloor)) : 0.5;
          const every = 60 / lerp(A.heartFast, A.heartSlow, k);
          this.heartAt = every;
          this.beat(now, this.mix('heart') * (1 - 0.35 * k), Math.min(A.heartDub, every * 0.36));
        }
      } else {
        this.heartAt = 0;
      }
      if (mode === 'dead') return; // one low tone and the wind: nothing else

      // The lantern: a click now and then; under 15 oil it sputters, quicker and harder.
      this.clickAt -= dt;
      if (this.clickAt <= 0) {
        const dying = (playing && s.oilOn !== false && s.oil < A.sputterBelow) || solo.sputter > 0;
        this.sClick(now, dying ? A.sputterLevel : 1);
        this.clickAt = dying ? lerp(A.sputterMin, A.sputterMax, Math.random()) : lerp(A.clickMin, A.clickMax, Math.random());
      }

      // Insects: sparse chirps that thin as the night deepens.
      if (mode === 'night') {
        this.insectAt -= dt;
        if (this.insectAt <= 0) {
          this.insectAt = lerp(A.insectEvery, A.insectRare, clamp01(s.night)) * (0.5 + Math.random());
          this.sChirp(now);
        }
      }

      // The windpump: a creak every few seconds while one is in earshot, louder when nearer.
      if (s.pump < A.pumpReach) {
        this.creakAt -= dt;
        if (this.creakAt <= 0) {
          this.creakAt = A.creakEvery * (0.7 + 0.9 * Math.random());
          const k = 1 - clamp01(s.pump / A.pumpReach);
          this.sCreak(now, k * Math.sqrt(k), this.pumpPan);
        }
      } else {
        this.pumpPan = Math.random() * 1.2 - 0.6; // the next one in earshot is heard somewhere else
      }

      // The horn returns while NightNight Ma lives.
      if (playing && s.ma) {
        this.hornAt -= dt;
        if (this.hornAt <= 0) {
          this.hornAt = lerp(A.hornMin, A.hornMax, Math.random());
          this.sHorn(now, A.hornReturn);
        }
      } else {
        this.hornAt = A.hornMin;
      }

      // Birds: sines that glide, a few before the sun and many once it is up.
      if (mode === 'dawn' || s.dawn > A.birdsFrom) {
        this.birdAt -= dt;
        if (this.birdAt <= 0) {
          const day = mode === 'dawn' ? 0.35 + 0.65 * this.dawnLevel : 0;
          this.birdAt = lerp(A.birdRare, A.birdEvery, day) * (0.5 + Math.random());
          this.sBirds(now, mode === 'dawn' ? 1 : 0.6);
        }
      }
    } catch (err) {
      this.fail(err);
    }
  }

  // The layers that follow the game, a few times a second: each is sent toward where the state
  // and the mix say it should be, and aim() drops whatever has not changed. What the sound board
  // is holding up is held here.
  follow(s, playing) {
    const g = this.g, mode = this.mode, solo = this.solo;
    const dead = mode === 'dead', dawn = mode === 'dawn', night = mode === 'night';
    this.aim(g.master, this.masterLevel(), A.ease);
    // the bed is low passed while the cards are up, and restored on the pick
    this.aim(g.cutoff, playing && s.choosing === true ? A.cardsCutoff : A.openCutoff, A.cutoffEase);

    const hour = clamp01(s.night);
    const swell = (night && s.phase >= 3) || solo.swell > 0;
    const day = dawn ? smooth(this.dawnLevel) : 0;

    // the wind: quiet, swelling slowly, risen for the Swell, calm by day, never above its cap
    let blow = dead ? A.deathWind : dawn ? lerp(1, A.dawnWind, day) : (swell ? A.swellWind : 1) * (1 + A.swellSurge * this.surge);
    let gust = this.gust;
    if (solo.wind > 0) {
      gust = 1;
      if (blow < A.swellWind) blow = A.swellWind;
    }
    this.aim(g.wind, Math.min(A.windCap, this.mix('wind') * gust * blow) * A.windGain, A.gustEase);
    this.aim(g.windTone, this.windTone * (swell ? A.swellTone : 1), A.gustEase);

    // the drone grows through the night; at dawn it sinks under the chord that swells over it
    let drone = dead ? 0 : this.mix('drone') * lerp(lerp(A.droneQuiet, 1, hour), A.droneDawn, day);
    if (solo.drone > 0) drone = this.mix('drone');
    this.aim(g.drone, drone, dead ? A.cut : A.droneEase);
    this.aim(g.chord, this.mix('dawn') * (solo.dawn > 0 ? 1 : day), dead ? A.cut : A.chordEase);
    this.aim(g.death, dead || solo.death > 0 ? this.mix('death') : 0, dead ? A.deathRise : 0.25);

    // the murmur follows the count of skelms in earshot, never above its cap
    let near = !dead && s.near > 0 ? s.near * (1 - day) : 0;
    if (solo.whisper > 0) near = 14;
    this.aim(g.whisper, Math.min(A.whisperCap, this.mix('whisper') * (1 - Math.exp(-near / A.whisperCount))) * A.whisperGain, dead ? A.cut : A.whisperEase);

    // a lit lamp hums, faintly, to whoever is near it; one just lit hums warm for a moment
    let hum = 0;
    if (this.boost > 0) hum = 1;
    else if (!dead && s.beacon < A.beaconReach) hum = A.beaconNear * (1 - clamp01(s.beacon / A.beaconReach));
    this.aim(g.beacon, this.mix('beacon') * hum, dead ? A.cut : A.beaconEase);

    // the powers: the wisp's hum follows it, the roar of Wildfire fades with what is left of it
    const live = night && playing;
    let wisp = live && s.wisp >= 0 ? Math.max(A.wispFloor, 1 - s.wisp / A.wispReach) : 0;
    if (solo.wisp > 0) wisp = 1;
    this.aim(g.wisp, this.mix('wisp') * wisp, A.wispEase);
    let wild = live && s.wild > 0 ? clamp01(s.wild) : 0;
    if (solo.wild > 0) wild = Math.max(wild, solo.wild / A.roarTime);
    this.aim(g.roar, wild > 0 ? this.mix('wildfire') * Math.pow(wild, A.roarCurve) : 0, A.roarEase);
  }

  // ---- the sounds, one function each: the bus and the sound board both come here

  // Two thumps of the heart: the second softer.
  beat(now, peak, dub) {
    const p = this.g.heart;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(peak, now, 0.006);
    p.setTargetAtTime(0, now + A.heartOn, 0.02);
    p.setTargetAtTime(peak * A.heartSecond, now + dub, 0.006);
    p.setTargetAtTime(0, now + dub + A.heartOn, 0.025);
  }

  // The lantern's flame: one click, a hundredth of a second of a narrow band.
  sClick(now, weight) {
    const g = this.g;
    g.clickTone.setValueAtTime(A.clickTone * (0.8 + 0.5 * Math.random()), now);
    const p = g.click;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(this.mix('lantern') * A.clickGain * weight * (0.5 + 0.5 * Math.random()), now, A.clickRise);
    p.setTargetAtTime(0, now + A.clickOn, A.clickFall);
  }

  // An insect: three short bursts of one high sine, somewhere to the left or the right.
  sChirp(now) {
    const g = this.g;
    g.insectPitch.cancelScheduledValues(now);
    g.insectPitch.setValueAtTime(lerp(A.insectLow, A.insectHigh, Math.random()), now);
    if (g.insectPan !== null) g.insectPan.setValueAtTime(Math.random() * 1.6 - 0.8, now);
    g.insect.cancelScheduledValues(now);
    pulses(g.insect, now, A.insectGroup, A.insectGap, A.insectOn, this.mix('insects') * (0.6 + 0.4 * Math.random()), 0.003, 0.006);
  }

  // The windpump: iron on a dry bearing.
  sCreak(now, k, pan) {
    this.tone(A.creak, now, this.mix('pump') * A.creakLevel * k, 0.92 + 0.16 * Math.random(), pan);
  }

  // A skelm catches fire: fsst, pop. A Runner's is higher and a Brute's lower.
  sBurn(now, kind) {
    const pitch = (kind === 2 ? A.brutePitch : kind === 1 ? A.runnerPitch : 1) * (0.88 + 0.24 * Math.random());
    const level = this.mix('burn') * (kind === 2 ? A.bruteWeight : 1) * (0.75 + 0.25 * Math.random());
    const pan = Math.random() * 1.2 - 0.6;
    this.rush(A.fsst, now, level * A.fsstLevel, pitch, pan);
    this.tone(A.pop, now + A.popDelay, level * A.popLevel, pitch, pan);
  }

  // A skelm burns away: a soft low thump.
  sKill(now, kind) {
    const pitch = (kind === 2 ? A.brutePitch : kind === 1 ? A.runnerPitch : 1) * (0.9 + 0.2 * Math.random());
    const level = this.mix('kill') * (kind === 2 ? A.bruteWeight : 1) * (0.75 + 0.25 * Math.random());
    const pan = Math.random() * 1.2 - 0.6;
    this.tone(A.thump, now, level * A.thumpLevel, pitch, pan);
    this.rush(A.thumpAir, now, level * A.thumpAirLevel, pitch, pan);
  }

  // NightNight Ma burns away: the same thump, vast.
  sGreat(now) {
    const level = this.mix('kill');
    this.tone(A.great, now, level * A.greatLevel, 1, 0);
    this.rush(A.greatAir, now, level * A.greatAirLevel, 1, 0);
  }

  // The player is touched: a dull thud with a click on it.
  sHit(now) {
    const level = this.mix('hit');
    this.tone(A.thud, now, level * A.thudLevel, 0.95 + 0.1 * Math.random(), 0);
    this.rush(A.snap, now, level * A.snapLevel, 1, 0);
  }

  // A shove: heavier and longer.
  sShove(now) {
    const level = this.mix('shove');
    this.tone(A.shove, now, level * A.shoveLevel, 1, 0);
    this.rush(A.shoveSnap, now, level * A.shoveSnapLevel, 1, 0);
    this.rush(A.shoveAir, now, level * A.shoveAirLevel, 1, 0);
  }

  // A Runner lunges: its shriek, a cry that falls from 1800 to 600 Hz.
  sShriek(now, k) {
    const pitch = 0.92 + 0.2 * Math.random();
    this.voiceCry(this.pick(this.cries), now, A.cryFrom * pitch, A.cryTo * pitch, A.cryTime, this.mix('shriek') * k, A.cryCutoff, Math.random() * 1.6 - 0.8);
  }

  // A Brute's footfall: a low thump with a short click.
  sStep(now, k) {
    const level = this.mix('step') * k;
    this.tone(A.step, now, level * A.stepLevel, 0.94 + 0.12 * Math.random(), 0);
    this.rush(A.stepSnap, now, level * A.stepSnapLevel, 1, 0);
  }

  // A level: one struck bell, rung clear of the low pass that comes down with the cards.
  sBell(now) {
    const bell = this.g.bell;
    const level = this.mix('bell') * A.bellLevel;
    for (let k = 0; k < bell.length; k++) {
      const p = bell[k];
      p.cancelScheduledValues(now);
      p.setTargetAtTime(level * A.bellWeights[k], now, A.bellStrike);
      p.setTargetAtTime(0, now + 0.03, A.bellRing * A.bellDecay[k]);
    }
  }

  // A can of oil poured in: a quick sweep of the noise and a sine that drops through it.
  sPour(now) {
    const level = this.mix('whoosh');
    const pitch = 0.92 + 0.16 * Math.random();
    this.rush(A.pour, now, level * A.pourLevel, pitch, 0);
    this.tone(A.pourTone, now, level * A.pourToneLevel, pitch, 0);
  }

  // A kill streak: the same, shorter and brighter.
  sFlare(now) {
    const level = this.mix('whoosh');
    const pitch = 0.92 + 0.16 * Math.random();
    this.rush(A.flare, now, level * A.flareLevel, pitch, 0);
    this.tone(A.flareTone, now, level * A.flareToneLevel, pitch, 0);
  }

  // Wildfire catches: a swell from below. Its roar follows the game (see follow).
  sIgnite(now) {
    const level = this.mix('wildfire');
    this.rush(A.ignite, now, level * A.igniteLevel, 1, 0);
    this.tone(A.igniteTone, now, level * A.igniteToneLevel, 1, 0);
  }

  // Frost: three high bell notes, rising.
  sFrost(now) {
    const set = this.g.frost;
    let level = this.mix('frost');
    for (let k = 0; k < set.length; k++) {
      const p = set[k];
      const t = now + k * A.frostGap;
      p.cancelScheduledValues(now);
      p.setTargetAtTime(level, t, A.frostStrike);
      p.setTargetAtTime(0, t + 0.02, A.frostRing);
      level *= A.frostFade;
    }
  }

  // Thunder: a sharp crack of noise, then a boom at 40 Hz rolling away.
  sThunder(now) {
    const level = this.mix('thunder');
    this.rush(A.crack, now, level * A.crackLevel, 1, 0);
    this.tone(A.boom, now + A.boomDelay, level * A.boomLevel, 1, 0);
    this.rush(A.rumble, now + A.boomDelay, level * A.rumbleLevel, 1, 0);
  }

  // A lamp is lit: a clink, and its hum comes up warm before settling to what its distance gives.
  sBeacon(now) {
    const level = this.mix('beacon') * A.clinkLevel;
    this.tone(A.clink, now, level, 1, 0.2);
    this.tone(A.clink, now + 0.015, level * A.clinkSecond, A.clinkRatio, -0.2);
    this.boost = A.beaconSwell;
    this.tick = 0;
  }

  // Runners are out: three shrieks from far off.
  sFarCries(now) {
    const level = this.mix('phase') * A.farCryLevel;
    for (let k = 0; k < A.farCryPitch.length; k++) {
      const p = A.farCryPitch[k];
      this.voiceCry(this.farCry, now + A.farCryFirst + k * A.farCryGap, A.farCryFrom * p, A.farCryTo * p, A.farCryTime, level * (1 - 0.15 * k), A.farCryCutoff, A.farCryPan[k]);
    }
  }

  // Brutes are out: four beats of a distant drum.
  sDrum(now) {
    const level = this.mix('phase') * A.drumLevel;
    const last = A.drumBeats.length - 1;
    for (let k = 0; k <= last; k++) this.voiceTone(this.far, A.drum, now + A.drumBeats[k], level * (k === last ? 1 : 0.8), 1, 0);
  }

  // NightNight Ma: a long low horn that opens as it swells.
  sHorn(now, weight) {
    const g = this.g;
    const c = g.hornCut;
    c.cancelScheduledValues(now);
    c.setValueAtTime(A.hornClosed, now);
    c.setTargetAtTime(A.hornOpen, now, A.hornOpenEase);
    c.setTargetAtTime(A.hornClosed, now + A.hornHold, A.hornFall);
    const p = g.horn;
    p.cancelScheduledValues(now);
    p.setTargetAtTime(this.mix('horn') * weight, now, A.hornRise);
    p.setTargetAtTime(0, now + A.hornHold, A.hornFall);
  }

  // A phrase of one to three birds: each a sine that glides between 2 and 4 kHz.
  sBirds(now, weight) {
    const n = 1 + Math.floor(Math.random() * 3);
    const pan = Math.random() * 1.6 - 0.8;
    const peak = this.mix('birds') * weight * (0.6 + 0.4 * Math.random());
    const b = this.birdShape;
    let t = now;
    for (let k = 0; k < n; k++) {
      b.f0 = lerp(A.birdLow, A.birdHigh, Math.random());
      b.f1 = lerp(A.birdLow, A.birdHigh, Math.random());
      b.dur = lerp(A.birdMin, A.birdMax, Math.random());
      this.tone(b, t, peak, 1, pan);
      t += b.dur + A.birdGap * (0.6 + 0.8 * Math.random());
    }
  }

  // ---- the sound board (?debug)

  // Plays one sound of the board once, at the current mix, through the same voices and layers
  // the game uses. A layer with no end of its own is held up for a few seconds and let go. The
  // click on the button may be the first gesture there is: the context is made here if it has
  // not been, and the sound waits for it to run. True when the sound was, or will be, made.
  play(id) {
    if (this.failed || this.cfg.sound <= 0 || !BOARD_IDS.has(id)) return false;
    this.unlock();
    const ctx = this.ctx;
    if (ctx === null || this.g === null) return false;
    if (ctx.state === 'running') {
      this.demo(id);
      return true;
    }
    try {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') p.then(() => this.demo(id), () => {});
    } catch (err) {
      return false; // the next press tries again
    }
    return true;
  }

  demo(id) {
    const g = this.g;
    if (g === null) return;
    try {
      const now = this.ctx.currentTime;
      const solo = this.solo;
      let hold = 0;
      if (id === 'wind') hold = solo.wind = A.boardHold;
      else if (id === 'drone') hold = solo.drone = A.boardHold;
      else if (id === 'insects') this.sChirp(now);
      else if (id === 'pump') this.sCreak(now, 1, 0);
      else if (id === 'whisper') hold = solo.whisper = A.boardHold;
      else if (id === 'lantern') this.sClick(now, 1);
      else if (id === 'sputter') {
        hold = solo.sputter = A.boardHold;
        this.clickAt = 0;
      } else if (id === 'oil') this.sPour(now);
      else if (id === 'streak') this.sFlare(now);
      else if (id === 'burn') this.sBurn(now, 0);
      else if (id === 'kill') this.sKill(now, 0);
      else if (id === 'hit') this.sHit(now);
      else if (id === 'shove') this.sShove(now);
      else if (id === 'heart') {
        hold = solo.heart = A.heartHold;
        this.heartAt = 0;
      } else if (id === 'shriek') this.sShriek(now, 1);
      else if (id === 'step') this.sStep(now, 1);
      else if (id === 'bell') this.sBell(now);
      else if (id === 'wildfire') {
        this.sIgnite(now);
        hold = solo.wild = A.roarTime;
      } else if (id === 'frost') this.sFrost(now);
      else if (id === 'thunder') this.sThunder(now);
      else if (id === 'wisp') hold = solo.wisp = A.boardHold;
      else if (id === 'beacon') this.sBeacon(now);
      else if (id === 'runners') this.sFarCries(now);
      else if (id === 'brutes') this.sDrum(now);
      else if (id === 'swell') {
        hold = solo.swell = A.swellSurgeTime;
        this.surge = 1;
        this.windAt = 0;
      } else if (id === 'horn') this.sHorn(now, 1);
      else if (id === 'great') this.sGreat(now);
      else if (id === 'dawn') {
        hold = solo.dawn = A.boardHold + 1;
        this.sBirds(now + 1, 1);
        this.sBirds(now + 2.6, 1);
      } else if (id === 'birds') {
        this.sBirds(now, 1);
        this.sBirds(now + 0.9, 1);
      } else if (id === 'death') hold = solo.death = A.deathHold;
      else return;
      if (hold > this.soloLeft) this.soloLeft = hold;
      this.tick = 0; // the layers that follow look at once
    } catch (err) {
      this.fail(err);
    }
  }

  // ---- the bus

  // An event of the game: heard only while the graph is there and running.
  hear(fn, e) {
    if (this.g === null) return;
    try {
      const ctx = this.ctx;
      if (ctx.state !== 'running' || this.cfg.sound <= 0) return;
      fn.call(this, e, ctx.currentTime);
    } catch (err) {
      this.fail(err);
    }
  }

  onBurn(e, now) {
    if (this.mode === 'dead' || !this.pass(G_BURN, A.burnGap)) return;
    this.sBurn(now, e ? e.kind : 0);
  }

  onKill(e, now) {
    if (this.mode === 'dead') return;
    const kind = e ? e.kind : 0;
    if (kind === 3) this.sGreat(now); // she is heard whatever else is burning
    else if (this.pass(G_KILL, A.killGap)) this.sKill(now, kind);
  }

  // A Brute's touch is a shove, and so is hers.
  onHit(e, now) {
    if (!this.pass(G_HIT, A.hitGap)) return;
    if (e && e.kind >= 2) this.sShove(now);
    else this.sHit(now);
  }

  onLevel(e, now) {
    if (this.mode !== 'night' || !this.pass(G_BELL, A.bellGap)) return;
    this.sBell(now);
  }

  // A power is taken. Wildfire's roar and the wisp's hum follow the game's state (see follow).
  onPickup(e, now) {
    if (this.mode !== 'night' || !this.pass(G_PICKUP, A.pickupGap)) return;
    const which = e ? e.which : '';
    if (which === 'wildfire') {
      this.sIgnite(now);
      this.tick = 0;
    } else if (which === 'frost') this.sFrost(now);
    else if (which === 'thunder') this.sThunder(now);
    else if (which === 'wisp') this.tick = 0; // its hum begins at once
  }

  onOil(e, now) {
    if (this.pass(G_OIL, A.whooshGap)) this.sPour(now);
  }

  onStreak(e, now) {
    if (this.pass(G_STREAK, A.whooshGap)) this.sFlare(now);
  }

  onBeacon(e, now) {
    if (this.pass(G_BEACON, A.beaconGap)) this.sBeacon(now);
  }

  // A phase begins, heard from far off: Runners as distant shrieks, Brutes as a distant drum,
  // the Swell as the wind rising (and it stays risen: see follow), NightNight Ma as the horn.
  onPhase(e, now) {
    if (this.mode !== 'night') return;
    const index = e ? e.index : -1;
    const ma = index === 4 || (e && e.which === 'ma');
    if (!ma && !(index >= 1)) return;
    if (!this.pass(G_PHASE, A.phaseGap)) return;
    if (ma) {
      this.sHorn(now, 1);
      this.hornAt = lerp(A.hornMin, A.hornMax, Math.random());
    } else if (index === 1) this.sFarCries(now);
    else if (index === 2) this.sDrum(now);
    else if (index === 3) {
      this.surge = 1;
      this.windAt = 0;
      this.tick = 0;
    }
  }

  // A Runner lunges: its shriek, quieter with distance.
  onLunge(e, now) {
    if (this.mode !== 'night' || !this.pass(G_LUNGE, A.lungeGap)) return;
    const d = e && e.dist >= 0 ? e.dist : 6;
    this.sShriek(now, Math.max(A.shriekFloor, 1 - d / A.shriekReach));
  }

  // A Brute's footfall, in step with its walk: louder when nearer.
  onStep(e, now) {
    if (this.mode !== 'night' || !this.pass(G_STEP, A.stepGap)) return;
    const d = e && e.dist >= 0 ? e.dist : 5;
    this.sStep(now, Math.max(A.stepFloor, 1 - d / A.stepReach));
  }

  onDeath(e, now) {
    if (this.mode !== 'dead') this.toDead(now);
  }

  onDawn(e, now) {
    if (this.mode !== 'dawn') this.toDawn(now);
  }
}
