// Sound: everything the game is heard to do, synthesised in WebAudio. There is no audio file.
//
// A browser lets no page make a sound before the player has touched it, so nothing is built
// until the first click, tap or key. Then one small graph is made and never added to: the bed
// (wind, a low drone, insects, the windpump), the whisper of the horde, the lantern, a handful
// of layers that stay silent until their moment (the heart, the bell, the powers, the lamps,
// the chord of the dawn, the one low tone of a death), two small pools of voices for the sounds
// of the events on the bus, and a master gain into a soft limiter. The oscillators are started
// once and left running at no level: a sound is an envelope on a gain that is already there.
// Every level moves by setTargetAtTime, so nothing clicks, and every event sound is rate limited.
//
// The game hands update() a little state each frame and emits its events on the bus; nothing
// here reaches into the game. Where there is no WebAudio, before the first gesture, or if
// anything here ever throws, every method returns at once and the game plays on in silence.
//
//   const sound = new Sound(events, cfg);
//   sound.setVolume(v);      0 to 1
//   sound.setMuted(on);      and sound.muted
//   sound.update(dt, s);     every rendered frame; s is described at update()

// Every number of the sound. Levels are gains before the master (1 is full scale), pitches are
// in hertz, times in seconds. A rise or a fall is a time constant: the level covers two thirds
// of the way in that long. The q of a low pass or a high pass is its resonance in decibels, the
// q of a band pass is how narrow the band is.
const A = {
  // ---- the whole
  volume: 0.7, // the volume until the game sets one, 0 to 1; it is squared into a gain
  master: 1, // the master gain at full volume
  fadeIn: 0.35, // the sound comes up this slowly after the first gesture
  ease: 0.06, // a change of volume, of mute or of the pause takes this long
  pauseDuck: 0.3, // everything falls to this share of itself while the game is paused
  limitKnee: 0.5, // the limiter leaves a signal alone up to this level
  limitCeiling: 0.95, // and bends whatever is above it toward this: stacked sounds never clip
  cardsCutoff: 460, // the low pass over the world while the upgrade cards are up
  openCutoff: 18000, // and the rest of the time
  cutoffEase: 0.08, // that filter closes and opens this fast
  tick: 0.07, // seconds between two looks at the game by the layers that follow it
  noiseSeconds: 3, // length of the one buffer of noise that everything hisses from
  noiseSecond: 0.77, // the speed of its second reading, so two layers never share a pattern
  toneVoices: 6, // pooled oscillators for the pitched sounds of events
  noiseVoices: 6, // pooled filters over the noise for the unpitched ones
  top: 15000, // no filter is asked to go higher than this
  cut: 0.035, // a voice or a layer that is silenced falls this fast

  // ---- the bed: wind
  wind: 0.45, // level of the wind at rest
  windLow: 300, // its tone wanders between this
  windHigh: 760, // and this
  windQ: 0.5, // width of its band: lower is wider
  gustMin: 2.5, // seconds between two changes of the wind, at least
  gustMax: 6, // and at most
  gustLow: 0.45, // each change picks a level between this share of the rest level
  gustHigh: 1.35, // and this
  gustEase: 1.8, // the wind eases to its new level this slowly
  howl: 0.2, // level of the thin whistle in the wind, at rest
  howlQ: 14, // how thin it is
  howlRatio: 1.45, // its pitch as a multiple of the wind's tone
  swellWind: 1.9, // the Swell: the wind is this many times as loud for the rest of the night
  swellHowl: 4, // and its whistle this many times
  swellTone: 1.25, // and its tone this much higher
  swellSurge: 0.7, // it arrives as a gust this far above even that
  swellSurgeTime: 7, // which takes this long to settle
  deathWind: 1.2, // the wind over a death
  dawnWind: 0.3, // once the sun is up the wind calms to this share

  // ---- the bed: the drone
  droneLow: 44, // its pitch as the night begins
  droneHigh: 58, // and as it ends
  droneQuiet: 0.1, // its level as the night begins
  droneLoud: 0.22, // and as it ends
  droneSub: 0.5, // share of the sine
  droneBody: 0.35, // share of the saw an octave above it, which small speakers can carry
  droneCutoff: 240, // the low pass over that saw
  droneDetune: 7, // cents the saw sits off the octave, for a slow beat
  droneEase: 1.5, // the drone follows the night this slowly
  droneDawn: 0.14, // its level under the chord of the dawn
  resolve: 0.9, // at dawn its pitch glides to the root of the chord this slowly

  // ---- the bed: insects, and the windpump
  insect: 0.035, // level of a chirp
  insectTone: 4400, // pitch of the lowest of the three insects
  insectOn: 0.016, // each chirp is a few pulses this long
  insectGap: 0.04, // this far apart
  insectEvery: 2.2, // seconds between chirps as the night begins, give or take a half
  insectRare: 9, // and as it ends: they thin as the night deepens
  pumpReach: 20, // metres within which the windpump is heard
  creakEvery: 4.6, // seconds between its creaks, give or take
  creakLevel: 0.07, // level of a creak right under the tower
  creak: { wave: 'sawtooth', f0: 310, f1: 440, f2: 285, mid: 0.45, dur: 0.5, rise: 0.06, fall: 0.1, cutoff: 1250, q: 14 }, // iron on a dry bearing: up, then down

  // ---- the horde
  whisper: 0.7, // level of the whisper with a crowd all around
  whisperCount: 10, // skelms within reach for two thirds of that
  whisperLow: 1150, // the lower band of breath
  whisperLowQ: 2.2,
  whisperHigh: 2700, // and the upper
  whisperHighQ: 3,
  whisperWander: 0.28, // how far each band drifts in pitch, as a share of itself
  whisperDrift: 0.19, // hertz: how fast the lower band drifts (the upper a little faster)
  whisperSway: 0.43, // hertz: the two bands trade level this fast
  whisperDepth: 0.4, // by this much
  whisperBreath: 3.7, // hertz: a faster shiver over both, like syllables
  whisperFlutter: 0.2, // its depth
  whisperEase: 0.6, // the whisper follows the count this slowly

  // ---- the lantern
  crackle: 0.14, // level of the loudest pop of the flame
  crackleTone: 2200, // the pops are noise above this
  crackleRate: 7, // pops a second
  crackleRise: 0.0008, // how sharp a pop is
  sputterBelow: 15, // oil under which the flame sputters
  sputter: 1.4, // level of a puff of the sputter when the oil is all but gone
  sputterTone: 520, // its band
  sputterQ: 1.4,
  sputterOn: 0.02, // each sputter is a few puffs this long
  sputterGap: 0.06, // about this far apart
  sputterSlow: 1.2, // seconds between sputters at the mark
  sputterFast: 0.45, // and with nothing left
  pour: { type: 'bandpass', f0: 240, f1: 1700, q: 0.9, dur: 0.22, rise: 0.06, fall: 0.14 }, // a can poured in: a rising whoosh
  pourLevel: 1.1,
  flare: { type: 'bandpass', f0: 500, f1: 3000, q: 0.8, dur: 0.14, rise: 0.035, fall: 0.12 }, // a kill streak: shorter and brighter
  flareLevel: 0.8,
  whooshGap: 0.3, // least time between two of either

  // ---- burning
  hiss: { type: 'bandpass', f0: 5200, f1: 3600, q: 1.2, dur: 0.05, rise: 0.008, fall: 0.09 }, // a skelm catching fire
  hissLevel: 0.14,
  burnGap: 0.125, // at most eight hisses a second
  puff: { type: 'lowpass', f0: 900, f1: 240, q: -3, dur: 0.03, rise: 0.006, fall: 0.09 }, // a skelm burnt away
  puffLevel: 0.8,
  killGap: 0.1, // at most ten puffs a second
  runnerPitch: 1.3, // a Runner burns higher
  brutePitch: 0.7, // a Brute lower
  bruteWeight: 1.5, // and louder

  // ---- hits
  thud: { wave: 'triangle', f0: 130, f1: 52, f2: 0, mid: 0, dur: 0.08, rise: 0.003, fall: 0.05, cutoff: 700, q: -3 }, // a touch: dull
  thudLevel: 0.45,
  thudBody: { type: 'lowpass', f0: 420, f1: 160, q: -3, dur: 0.03, rise: 0.003, fall: 0.04 },
  thudBodyLevel: 0.9,
  shove: { wave: 'triangle', f0: 95, f1: 36, f2: 0, mid: 0, dur: 0.2, rise: 0.004, fall: 0.11, cutoff: 600, q: -3 }, // a Brute's shove: heavier and longer
  shoveLevel: 0.6,
  shoveBody: { type: 'lowpass', f0: 300, f1: 90, q: -3, dur: 0.08, rise: 0.004, fall: 0.09 },
  shoveBodyLevel: 1.4,
  hitGap: 0.09, // least time between two thuds
  heartBelow: 30, // health under which the heart is heard
  heartTone: 105, // pitch each beat starts from
  heartCutoff: 500, // the low pass over it
  heartLevel: 0.55, // level of a beat at the lowest health
  heartSlow: 1.05, // seconds between beats at the mark
  heartFast: 0.5, // and with no health left
  heartDub: 0.2, // the second beat follows the first by this, at most

  // ---- the skelms
  shriek: { wave: 'sawtooth', f0: 640, f1: 1720, f2: 1180, mid: 0.3, dur: 0.3, rise: 0.01, fall: 0.06, cutoff: 3400, q: 8 }, // a Runner's lunge
  shriekLevel: 0.15,
  rasp: { type: 'bandpass', f0: 2600, f1: 3400, q: 2.5, dur: 0.24, rise: 0.02, fall: 0.06 }, // the breath in it
  raspLevel: 0.25,
  shriekReach: 16, // metres at which a shriek has fallen to its faintest
  shriekFloor: 0.25, // which is this share
  lungeGap: 0.35, // least time between two shrieks
  step: { wave: 'triangle', f0: 82, f1: 40, f2: 0, mid: 0, dur: 0.09, rise: 0.004, fall: 0.07, cutoff: 500, q: -3 }, // a Brute's footfall
  stepLevel: 0.4,
  stepBody: { type: 'lowpass', f0: 320, f1: 110, q: -3, dur: 0.03, rise: 0.004, fall: 0.05 },
  stepBodyLevel: 1,
  stepReach: 10, // metres at which a footfall has fallen to its faintest
  stepFloor: 0.15, // which is this share
  stepGap: 0.16, // least time between two footfalls

  // ---- levels
  bellTone: 110, // the lowest partial of the bell
  bellPartials: [1, 2, 2.4, 3, 5.4], // the others, as multiples of it
  bellWeights: [1, 0.6, 0.35, 0.25, 0.12], // how loud each is
  bellDecay: [1, 0.72, 0.5, 0.33, 0.14], // and how long each rings, as a share of the longest
  bellLevel: 0.16,
  bellRing: 1.8, // the lowest partial dies away this slowly
  bellGap: 0.4, // one bell at a time

  // ---- powers
  roar: 1, // Wildfire: level of the roar when it is taken; it fades with what is left of the power
  roarTone: 480, // the middle of its band
  roarQ: 0.35, // which is very wide
  roarFlutter: 6.3, // hertz: it flutters this fast
  roarDepth: 0.14, // by this much
  roarCurve: 0.8, // how the level follows what is left: under 1 holds on longer
  ignite: { type: 'bandpass', f0: 180, f1: 1200, q: 0.6, dur: 0.35, rise: 0.08, fall: 0.3 }, // and the whoosh as it catches
  igniteLevel: 1.3,
  shimmerNotes: [2093, 2637, 3136, 3951, 4699, 5274], // Frost: the pitches its shimmer is rung from
  shimmerPings: 3, // each of the three sines is rung this many times
  shimmerGap: 0.06, // seconds from one ping to the next
  shimmerLevel: 0.07,
  shimmerRing: 0.11, // each ping dies away this slowly
  breath: { type: 'highpass', f0: 5200, f1: 7500, q: -3, dur: 0.25, rise: 0.12, fall: 0.5 }, // and the cold air under it
  breathLevel: 0.1,
  crack: { type: 'highpass', f0: 1400, f1: 0, q: -3, dur: 0.012, rise: 0.0015, fall: 0.05 }, // Thunder: the crack
  crackLevel: 0.55,
  boom: { wave: 'triangle', f0: 70, f1: 30, f2: 0, mid: 0, dur: 0.5, rise: 0.012, fall: 0.5, cutoff: 320, q: -3 }, // then the boom
  boomLevel: 0.6,
  boomDelay: 0.09, // seconds after the crack
  rumble: { type: 'lowpass', f0: 420, f1: 90, q: 3, dur: 0.6, rise: 0.04, fall: 0.6 }, // rolling away
  rumbleLevel: 2.2,
  pickupGap: 0.15, // least time between the sounds of two powers
  wispTone: 311, // the Will-o'-the-wisp: the pitch of its hum
  wispBeat: 3.5, // hertz between its two sines
  wispHum: 0.09, // level with the wisp at hand
  wispReach: 26, // metres at which the hum has fallen to its faintest
  wispFloor: 0.2, // which is this share

  // ---- beacons
  clink: { wave: 'sine', f0: 2637, f1: 0, f2: 0, mid: 0, dur: 0.01, rise: 0.0015, fall: 0.09, cutoff: 9000, q: -3 }, // a lamp catching
  clinkLevel: 0.12,
  clinkRatio: 1.48, // the second partial of the clink
  beaconGap: 0.5, // least time between two clinks
  beaconTone: 110, // the hum of a lit lamp, with a fifth above it
  beaconCutoff: 600, // the low pass over it
  beaconLit: 0.13, // level of the hum as a lamp is lit
  beaconSwell: 1.4, // seconds it stays there
  beaconHum: 0.045, // level of the hum standing right at a lit lamp
  beaconReach: 15, // metres within which it is heard

  // ---- phases, heard from far off
  farShriek: { wave: 'sawtooth', f0: 520, f1: 1250, f2: 760, mid: 0.4, dur: 0.5, rise: 0.05, fall: 0.16, cutoff: 1500, q: 4 }, // Runners
  farShriekLevel: 0.07,
  farShriekFirst: 0.4, // seconds after the phase begins
  farShriekGap: 0.85, // from one to the next
  farShriekPitch: [1, 1.19, 0.87], // three of them
  farShriekPan: [-0.5, 0.45, -0.1],
  drum: { wave: 'triangle', f0: 120, f1: 58, f2: 0, mid: 0, dur: 0.1, rise: 0.004, fall: 0.16, cutoff: 420, q: -3 }, // Brutes
  drumLevel: 0.3,
  drumBeats: [0.3, 1.05, 1.8, 2.15], // seconds after the phase begins
  phaseGap: 1, // a phase is heard once

  // ---- dawn and death
  chordRoot: 146.83, // the root of the chord the dawn resolves into (D)
  chordNotes: [1, 1.26, 1.4983, 2], // root, major third, fifth, octave
  chordDetune: 5, // cents each note sits off, alternately flat and sharp, for warmth
  chordCutoff: 1400, // the low pass over the chord
  chord: 0.1, // its level when the sun is up
  chordSwell: 10, // seconds it takes to swell
  chordEase: 0.6,
  chirp: { wave: 'sine', f0: 2500, f1: 3500, f2: 0, mid: 0, dur: 0.06, rise: 0.006, fall: 0.018, cutoff: 9000, q: -3 }, // a bird: short and rising
  bird: 0.05, // level of a chirp
  birdsFrom: 0.03, // how far the dawn has come when the first bird is heard
  birdFirst: 1.2, // seconds into the sunrise for the first of its birds
  birdEvery: 0.7, // seconds between phrases once the sun is up, give or take a half
  birdRare: 5, // and before it is
  birdGap: 0.11, // seconds between the chirps of a phrase
  deathTone: 82.41, // the one low tone of a death
  deathBody: 0.4, // share of the octave above it
  deathCutoff: 300, // the low pass over both
  deathLevel: 0.22,
  deathRise: 0.5, // it comes up this slowly
  deathCut: 0.12, // seconds the last blow is given to land before everything else is cut
};

const G_BURN = 0, G_KILL = 1, G_HIT = 2, G_LUNGE = 3, G_STEP = 4, G_OIL = 5, G_STREAK = 6, G_BEACON = 7, G_BELL = 8, G_PICKUP = 9, G_PHASE = 10;
const GATES = 11;
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];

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

// A train of n short pulses on a gain: the sputter of the flame, an insect's chirp.
function pulses(param, t0, n, gap, on, peak, rise, fall) {
  param.cancelScheduledValues(t0);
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
    this.noises = []; // and of unpitched ones
    this.far = null; // one more pitched voice, for what is heard from far off as a phase begins
    this.gates = new Float64Array(GATES); // the context time before which each event sound stays silent
    // clocks, in seconds of real time
    this.tick = 0;
    this.windAt = 0;
    this.gust = 1; // the wind's level just now, as a share of its rest level
    this.windTone = A.windLow;
    this.surge = 0; // 1 as the Swell arrives, falling to 0
    this.boost = 0; // seconds a lamp just lit still hums at its loudest
    this.dawnLevel = 0; // 0 to 1: how far the chord of the dawn has swelled
    this.crackAt = 0;
    this.sputAt = 0;
    this.heartAt = 0;
    this.insectAt = 2;
    this.creakAt = 1.5;
    this.birdAt = 1;
    this.pumpPan = 0; // where the windpump in earshot is heard

    if (events && typeof events.on === 'function') {
      const on = (name, fn) => events.on(name, (e) => this.hear(fn, e));
      on('burn', this.onBurn);
      on('kill', this.onKill);
      on('hit', this.onHit);
      on('levelup', this.onLevel);
      on('pickup', this.onPickup);
      on('oil', this.onOil);
      on('streak', this.onStreak);
      on('beacon', this.onBeacon);
      on('phase', this.onPhase);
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

    // Wind: a wide band of the noise whose level and tone wander, and a thin whistle in it.
    const windGain = gain(0, world);
    const windBand = filter('bandpass', A.windLow, A.windQ, windGain);
    noise.connect(windBand);
    const howlGain = gain(0, world);
    const howlBand = filter('bandpass', A.windLow * A.howlRatio, A.howlQ, howlGain);
    noise2.connect(howlBand);

    // The drone: a sine below and, an octave above it, a saw with most of its edge taken off.
    const droneGain = gain(0, world);
    const droneSub = osc('sine', A.droneLow, gain(A.droneSub, droneGain));
    const droneOver = osc('sawtooth', A.droneLow * 2, filter('lowpass', A.droneCutoff, -3, gain(A.droneBody, droneGain)));
    droneOver.detune.value = A.droneDetune;

    // The horde: two bands of the noise, like breath through teeth, each drifting in pitch and
    // trading level with the other, with a faster shiver over both.
    const whisperGain = gain(0, world);
    const lowMod = gain(1, whisperGain), highMod = gain(1, whisperGain);
    const lowBand = filter('bandpass', A.whisperLow, A.whisperLowQ, lowMod);
    const highBand = filter('bandpass', A.whisperHigh, A.whisperHighQ, highMod);
    noise2.connect(lowBand);
    noise2.connect(highBand);
    osc('sine', A.whisperDrift, gain(A.whisperLow * A.whisperWander, lowBand.frequency));
    osc('sine', A.whisperDrift * 1.63, gain(A.whisperHigh * A.whisperWander, highBand.frequency));
    const sway = osc('sine', A.whisperSway);
    sway.connect(gain(A.whisperDepth, lowMod.gain));
    sway.connect(gain(-A.whisperDepth, highMod.gain));
    const shiver = osc('sine', A.whisperBreath);
    shiver.connect(gain(A.whisperFlutter, lowMod.gain));
    shiver.connect(gain(A.whisperFlutter, highMod.gain));

    // The lantern: a crackle of very short pops, and the sputter of a flame that is going.
    const crackGain = gain(0, world);
    noise.connect(filter('highpass', A.crackleTone, -3, crackGain));
    const sputGain = gain(0, world);
    noise.connect(filter('bandpass', A.sputterTone, A.sputterQ, sputGain));

    // Wildfire: a roar, a very wide low band of the noise that flutters.
    const roarGain = gain(0, world);
    const roarMod = gain(1, roarGain);
    noise.connect(filter('bandpass', A.roarTone, A.roarQ, roarMod));
    osc('sine', A.roarFlutter, gain(A.roarDepth, roarMod.gain));
    osc('sine', A.roarFlutter * 1.73, gain(A.roarDepth * 0.7, roarMod.gain));

    // Frost: three high sines, rung in turn.
    const shimmer = [];
    for (let k = 0; k < 3; k++) {
      const level = gain(0, world);
      shimmer.push({ f: osc('sine', A.shimmerNotes[k], level).frequency, g: level.gain });
    }

    // The Will-o'-the-wisp: two sines a few hertz apart and a fifth above them.
    const wispGain = gain(0, world);
    osc('sine', A.wispTone, gain(0.5, wispGain));
    osc('sine', A.wispTone + A.wispBeat, gain(0.5, wispGain));
    osc('sine', A.wispTone * 1.5, gain(0.2, wispGain));

    // A lit lamp: a warm fifth.
    const beaconGain = gain(0, world);
    const beaconLow = filter('lowpass', A.beaconCutoff, -3, beaconGain);
    osc('triangle', A.beaconTone, beaconLow);
    osc('sine', A.beaconTone * 1.5, gain(0.5, beaconLow));

    // The heart.
    const heartGain = gain(0, master);
    const heart = osc('triangle', A.heartTone, filter('lowpass', A.heartCutoff, -3, heartGain));

    // The bell of a level: a few partials, each dying away at its own pace.
    const bell = [];
    for (let k = 0; k < A.bellPartials.length; k++) {
      const level = gain(0, master);
      osc('sine', A.bellTone * A.bellPartials[k], level);
      bell.push(level.gain);
    }

    // The dawn: a major chord, its notes a few cents off each other.
    const chordGain = gain(0, world);
    const chordLow = filter('lowpass', A.chordCutoff, -3, chordGain);
    for (let k = 0; k < A.chordNotes.length; k++) {
      osc('triangle', A.chordRoot * A.chordNotes[k], chordLow).detune.value = (k % 2 === 0 ? -1 : 1) * A.chordDetune;
    }

    // A death: one low tone.
    const deathGain = gain(0, master);
    const deathLow = filter('lowpass', A.deathCutoff, -3, deathGain);
    osc('sine', A.deathTone, deathLow);
    osc('triangle', A.deathTone * 2, gain(A.deathBody, deathLow));

    // The pools. A pitched voice is an oscillator through its own low pass; an unpitched one
    // is its own filter over the noise. Each has a gain that rests at nothing and, where the
    // browser has one, a place between the left and the right.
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
    this.tones.length = 0;
    this.noises.length = 0;
    for (let i = 0; i < A.toneVoices; i++) this.tones.push(toneVoice());
    for (let i = 0; i < A.noiseVoices; i++) this.noises.push(noiseVoice());
    this.far = toneVoice();

    this.g = {
      // levels and pitches that follow the game
      master: follower(master.gain),
      cutoff: follower(world.frequency),
      wind: follower(windGain.gain),
      windTone: follower(windBand.frequency),
      howl: follower(howlGain.gain),
      howlTone: follower(howlBand.frequency),
      drone: follower(droneGain.gain),
      dronePitch: follower(droneSub.frequency),
      droneOver: follower(droneOver.frequency),
      whisper: follower(whisperGain.gain),
      roar: follower(roarGain.gain),
      wisp: follower(wispGain.gain),
      beacon: follower(beaconGain.gain),
      chord: follower(chordGain.gain),
      death: follower(deathGain.gain),
      // gains and pitches that are given envelopes
      crack: crackGain.gain,
      sput: sputGain.gain,
      heart: heartGain.gain,
      heartPitch: heart.frequency,
      bell,
      shimmer,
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
    return this.volume * this.volume * A.master * (this.ducked ? A.pauseDuck : 1);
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
    this.still(this.far.gain.gain, t);
    this.still(g.crack, t);
    this.still(g.sput, t);
    this.still(g.heart, t);
    for (let k = 0; k < g.bell.length; k++) this.still(g.bell[k], t);
    for (let k = 0; k < g.shimmer.length; k++) this.still(g.shimmer[k].g, t);
  }

  // ---- the three things the continuous layers can be doing

  // A new run: the night's bed comes back from the tone of a death or the chord of a dawn, and
  // nothing of the last run is left sounding.
  toNight(now) {
    const g = this.g;
    this.mode = 'night';
    this.hush(now);
    this.aim(g.death, 0, 0.25);
    this.aim(g.chord, 0, 0.4);
    this.aim(g.roar, 0, A.cut);
    this.aim(g.wisp, 0, A.cut);
    this.dawnLevel = 0;
    this.boost = 0;
    this.surge = 0;
    this.heartAt = 0;
    this.sputAt = 0;
    this.insectAt = 1.5;
    this.creakAt = 1;
    this.tick = 0;
  }

  // A death: everything cuts to one low tone and the wind.
  toDead(now) {
    const g = this.g;
    this.mode = 'dead';
    this.hush(now + A.deathCut);
    this.aim(g.drone, 0, A.cut);
    this.aim(g.whisper, 0, A.cut);
    this.aim(g.howl, 0, A.cut);
    this.aim(g.roar, 0, A.cut);
    this.aim(g.wisp, 0, A.cut);
    this.aim(g.beacon, 0, A.cut);
    this.aim(g.chord, 0, A.cut);
    this.aim(g.death, A.deathLevel, A.deathRise);
    this.boost = 0;
    this.surge = 0;
    this.tick = 0;
  }

  // The night is survived: the drone resolves into a major chord that swells, the birds begin
  // and the wind calms (see follow and update).
  toDawn(now) {
    const g = this.g;
    this.mode = 'dawn';
    this.still(g.heart, now);
    this.still(g.sput, now);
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
      if (paused) return; // everything holds, quieter, until the game goes on
      const want = state === 'dead' ? 'dead' : state === 'dawning' || state === 'dawn' ? 'dawn' : 'night';
      if (want !== this.mode) {
        if (want === 'dead') this.toDead(now);
        else if (want === 'dawn') this.toDawn(now);
        else this.toNight(now);
      }
      const mode = this.mode;
      const playing = state === 'playing';
      if (!(dt > 0)) dt = 0;
      else if (dt > 0.25) dt = 0.25;

      // The wind picks a new level and tone every few seconds and eases toward them.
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
        this.tick = A.tick;
        this.follow(s, playing);
      }
      if (mode === 'dead') return; // one low tone and the wind: nothing else

      const dying = playing && s.oilOn !== false && s.oil < A.sputterBelow;

      // The lantern's crackle: one very short pop at a time, at random; fewer as the flame fails.
      this.crackAt -= dt;
      if (this.crackAt <= 0) {
        const p = g.crack;
        p.cancelScheduledValues(now);
        p.setTargetAtTime(A.crackle * (0.25 + 0.75 * Math.random() * Math.random()), now, A.crackleRise);
        p.setTargetAtTime(0, now + 0.002 + Math.random() * 0.006, 0.003 + Math.random() * 0.009);
        this.crackAt = Math.max(0.02, -Math.log(1 - Math.random()) / A.crackleRate) * (dying ? 2 : 1);
      }

      // Under 15 oil the flame sputters: a few quick puffs, closer together as the oil goes.
      if (dying) {
        this.sputAt -= dt;
        if (this.sputAt <= 0) {
          const urgency = 1 - clamp01(s.oil / A.sputterBelow);
          const n = 2 + Math.floor(Math.random() * 4);
          pulses(g.sput, now, n, A.sputterGap * (0.8 + 0.5 * Math.random()), A.sputterOn, A.sputter * (0.5 + 0.5 * urgency), 0.004, 0.012);
          this.sputAt = lerp(A.sputterSlow, A.sputterFast, urgency) * (0.6 + 0.8 * Math.random());
        }
      }

      // The heart: silent above 30 health, faster and louder as health falls under it.
      if (playing && s.health > 0 && s.health < A.heartBelow) {
        this.heartAt -= dt;
        if (this.heartAt <= 0) {
          const k = clamp01(s.health / A.heartBelow);
          const every = lerp(A.heartFast, A.heartSlow, k);
          this.heartAt = every;
          this.beat(now, A.heartLevel * (1 - 0.4 * k), Math.min(A.heartDub, every * 0.34));
        }
      } else {
        this.heartAt = 0;
      }

      // Insects: sparse chirps that thin as the night deepens.
      if (mode === 'night') {
        this.insectAt -= dt;
        if (this.insectAt <= 0) {
          this.insectAt = lerp(A.insectEvery, A.insectRare, clamp01(s.night)) * (0.5 + Math.random());
          this.chirr(now);
        }
      }

      // The windpump: a creak every few seconds while one is in earshot, louder when nearer.
      if (s.pump < A.pumpReach) {
        this.creakAt -= dt;
        if (this.creakAt <= 0) {
          this.creakAt = A.creakEvery * (0.7 + 0.9 * Math.random());
          const k = 1 - clamp01(s.pump / A.pumpReach);
          this.tone(A.creak, now, A.creakLevel * k * Math.sqrt(k), 0.92 + 0.16 * Math.random(), this.pumpPan);
        }
      } else {
        this.pumpPan = Math.random() * 1.2 - 0.6; // the next one in earshot is heard somewhere else
      }

      // Birds: short rising chirps at random, a few before the sun and many once it is up.
      if (mode === 'dawn' || s.dawn > A.birdsFrom) {
        this.birdAt -= dt;
        if (this.birdAt <= 0) {
          const day = mode === 'dawn' ? 0.35 + 0.65 * this.dawnLevel : 0;
          this.birdAt = lerp(A.birdRare, A.birdEvery, day) * (0.5 + Math.random());
          const n = 1 + Math.floor(Math.random() * 3);
          const pitch = 0.8 + 0.7 * Math.random();
          const pan = Math.random() * 1.6 - 0.8;
          const peak = A.bird * (0.5 + 0.5 * Math.random()) * (mode === 'dawn' ? 1 : 0.6);
          for (let k = 0; k < n; k++) this.tone(A.chirp, now + k * A.birdGap, peak, pitch * (1 + 0.07 * k), pan);
        }
      }
    } catch (err) {
      this.fail(err);
    }
  }

  // The layers that follow the game, a few times a second: each is sent toward where the state
  // says it should be, and aim() drops whatever has not changed.
  follow(s, playing) {
    const g = this.g, mode = this.mode;
    this.aim(g.master, this.masterLevel(), A.ease);
    // the bed is low passed while the cards are up, and restored on the pick
    this.aim(g.cutoff, playing && s.choosing === true ? A.cardsCutoff : A.openCutoff, A.cutoffEase);

    const night = clamp01(s.night);
    const swell = mode === 'night' && s.phase >= 3;
    const day = mode === 'dawn' ? smooth(this.dawnLevel) : 0;
    const blow = mode === 'dead' ? A.deathWind : mode === 'dawn' ? lerp(1, A.dawnWind, day) : (swell ? A.swellWind : 1) * (1 + A.swellSurge * this.surge);
    this.aim(g.wind, A.wind * this.gust * blow, A.gustEase);
    this.aim(g.windTone, this.windTone * (swell ? A.swellTone : 1), A.gustEase);
    this.aim(g.howl, mode === 'dead' ? 0 : A.howl * this.gust * this.gust * (swell ? A.swellHowl : 1) * (1 - day), A.gustEase);
    this.aim(g.howlTone, this.windTone * A.howlRatio * (swell ? A.swellTone : 1), A.gustEase * 1.5);

    if (mode === 'dead') {
      this.aim(g.drone, 0, A.cut);
      this.aim(g.whisper, 0, A.cut);
      this.aim(g.roar, 0, A.cut);
      this.aim(g.wisp, 0, A.cut);
      this.aim(g.beacon, 0, A.cut);
      this.aim(g.chord, 0, A.cut);
      this.aim(g.death, A.deathLevel, A.deathRise);
      return;
    }
    this.aim(g.death, 0, 0.25);

    // the drone: its pitch and level rise slowly through the night; at dawn it finds the root
    // of the chord, and the chord swells over it
    const root = mode === 'dawn' ? A.chordRoot * 0.5 : lerp(A.droneLow, A.droneHigh, night);
    const glide = mode === 'dawn' ? A.resolve : A.droneEase;
    this.aim(g.dronePitch, root, glide);
    this.aim(g.droneOver, root * 2, glide);
    this.aim(g.drone, mode === 'dawn' ? A.droneDawn : lerp(A.droneQuiet, A.droneLoud, night), A.droneEase);
    this.aim(g.chord, A.chord * day, A.chordEase);

    // the whisper follows the count of skelms in earshot, so they are heard before they are seen
    const near = s.near > 0 ? s.near : 0;
    this.aim(g.whisper, A.whisper * (1 - Math.exp(-near / A.whisperCount)), A.whisperEase);

    // a lit lamp hums, faintly, to whoever is near it; one just lit hums warm for a moment
    let hum = 0;
    if (this.boost > 0) hum = A.beaconLit;
    else if (s.beacon < A.beaconReach) hum = A.beaconHum * (1 - clamp01(s.beacon / A.beaconReach));
    this.aim(g.beacon, hum, 0.35);

    // the powers: the wisp's hum follows it, the roar of Wildfire fades with what is left of it
    const live = mode === 'night' && playing;
    this.aim(g.wisp, live && s.wisp >= 0 ? A.wispHum * Math.max(A.wispFloor, 1 - s.wisp / A.wispReach) : 0, 0.25);
    this.aim(g.roar, live && s.wild > 0 ? A.roar * Math.pow(clamp01(s.wild), A.roarCurve) : 0, 0.25);
  }

  // Two beats of the heart: the second softer, and lower.
  beat(now, peak, dub) {
    const g = this.g;
    const f = g.heartPitch, p = g.heart;
    f.cancelScheduledValues(now);
    f.setValueAtTime(A.heartTone, now);
    f.exponentialRampToValueAtTime(A.heartTone * 0.6, now + 0.08);
    f.setValueAtTime(A.heartTone * 0.88, now + dub);
    f.exponentialRampToValueAtTime(A.heartTone * 0.55, now + dub + 0.08);
    p.cancelScheduledValues(now);
    p.setTargetAtTime(peak, now, 0.006);
    p.setTargetAtTime(0, now + 0.05, 0.03);
    p.setTargetAtTime(peak * 0.7, now + dub, 0.006);
    p.setTargetAtTime(0, now + dub + 0.045, 0.035);
  }

  // One of three insects, each with its own pitch, place and number of pulses.
  chirr(now) {
    const k = Math.floor(Math.random() * 3);
    const v = this.pick(this.tones);
    const n = 2 + k;
    v.until = now + n * A.insectGap + 0.03;
    if (v.osc.type !== 'sine') v.osc.type = 'sine';
    const f = v.osc.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(A.insectTone * (1 + 0.11 * k), now);
    const c = v.filter.frequency;
    c.cancelScheduledValues(now);
    c.setValueAtTime(12000, now);
    const q = v.filter.Q;
    q.cancelScheduledValues(now);
    q.setValueAtTime(-3, now);
    if (v.pan !== null) v.pan.pan.setValueAtTime(k === 0 ? -0.7 : k === 1 ? 0.6 : 0.1, now);
    pulses(v.gain.gain, now, n, A.insectGap, A.insectOn, A.insect * (0.5 + 0.5 * Math.random()), 0.003, 0.005);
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

  // A skelm catches fire: a hiss, its pitch varied, a Runner's higher and a Brute's lower.
  onBurn(e, now) {
    if (this.mode === 'dead' || !this.pass(G_BURN, A.burnGap)) return;
    const kind = e ? e.kind : 0;
    const pitch = (kind === 2 ? A.brutePitch : kind === 1 ? A.runnerPitch : 1) * (0.8 + 0.5 * Math.random());
    this.rush(A.hiss, now, A.hissLevel * (kind === 2 ? A.bruteWeight : 1) * (0.7 + 0.3 * Math.random()), pitch, Math.random() * 1.4 - 0.7);
  }

  // A skelm burns away: a soft puff.
  onKill(e, now) {
    if (this.mode === 'dead' || !this.pass(G_KILL, A.killGap)) return;
    const kind = e ? e.kind : 0;
    const pitch = (kind === 2 ? A.brutePitch : kind === 1 ? A.runnerPitch : 1) * (0.85 + 0.3 * Math.random());
    this.rush(A.puff, now, A.puffLevel * (kind === 2 ? A.bruteWeight : 1) * (0.7 + 0.3 * Math.random()), pitch, Math.random() * 1.2 - 0.6);
  }

  // The player is touched: a dull thud; a Brute's shove is heavier.
  onHit(e, now) {
    if (!this.pass(G_HIT, A.hitGap)) return;
    if (e && e.kind === 2) {
      this.tone(A.shove, now, A.shoveLevel, 1, 0);
      this.rush(A.shoveBody, now, A.shoveBodyLevel, 1, 0);
    } else {
      this.tone(A.thud, now, A.thudLevel, 0.9 + 0.2 * Math.random(), 0);
      this.rush(A.thudBody, now, A.thudBodyLevel, 1, 0);
    }
  }

  // A level: one low bell, rung clear of the low pass that comes down with the cards.
  onLevel(e, now) {
    if (this.mode !== 'night' || !this.pass(G_BELL, A.bellGap)) return;
    const bell = this.g.bell;
    for (let k = 0; k < bell.length; k++) {
      const p = bell[k];
      p.cancelScheduledValues(now);
      p.setTargetAtTime(A.bellLevel * A.bellWeights[k], now, 0.004);
      p.setTargetAtTime(0, now + 0.03, A.bellRing * A.bellDecay[k]);
    }
  }

  // A power is taken. Wildfire's roar and the wisp's hum follow the game's state (see follow).
  onPickup(e, now) {
    if (this.mode !== 'night' || !this.pass(G_PICKUP, A.pickupGap)) return;
    const which = e ? e.which : '';
    if (which === 'wildfire') {
      this.rush(A.ignite, now, A.igniteLevel, 1, 0);
      this.tick = 0;
    } else if (which === 'frost') {
      // a crystalline shimmer: three sines rung in turn from a handful of high notes
      const set = this.g.shimmer, notes = A.shimmerNotes;
      for (let k = 0; k < set.length; k++) {
        const f = set[k].f, p = set[k].g;
        f.cancelScheduledValues(now);
        p.cancelScheduledValues(now);
        for (let j = 0; j < A.shimmerPings; j++) {
          const t = now + (j * set.length + k) * A.shimmerGap + Math.random() * 0.02;
          f.setValueAtTime(notes[Math.floor(Math.random() * notes.length)], t);
          p.setTargetAtTime(A.shimmerLevel * (1 - 0.22 * j), t, 0.002);
          p.setTargetAtTime(0, t + 0.012, A.shimmerRing);
        }
      }
      this.rush(A.breath, now, A.breathLevel, 1, 0);
    } else if (which === 'thunder') {
      // a crack, then a low boom rolling away
      this.rush(A.crack, now, A.crackLevel, 1, 0);
      this.tone(A.boom, now + A.boomDelay, A.boomLevel, 1, 0);
      this.rush(A.rumble, now + A.boomDelay, A.rumbleLevel, 1, 0);
    } else if (which === 'wisp') {
      this.tick = 0; // its hum begins at once
    }
  }

  // A can of oil poured in: a whoosh.
  onOil(e, now) {
    if (!this.pass(G_OIL, A.whooshGap)) return;
    this.rush(A.pour, now, A.pourLevel, 0.9 + 0.2 * Math.random(), 0);
  }

  // A kill streak: the flame flares.
  onStreak(e, now) {
    if (!this.pass(G_STREAK, A.whooshGap)) return;
    this.rush(A.flare, now, A.flareLevel, 0.9 + 0.2 * Math.random(), 0);
  }

  // A lamp is lit: a clink, and its hum comes up warm before settling to what its distance gives.
  onBeacon(e, now) {
    if (!this.pass(G_BEACON, A.beaconGap)) return;
    this.tone(A.clink, now, A.clinkLevel, 1, 0.2);
    this.tone(A.clink, now + 0.015, A.clinkLevel * 0.6, A.clinkRatio, -0.2);
    this.boost = A.beaconSwell;
    this.tick = 0;
  }

  // A phase begins, heard from far off: Runners as distant shrieks, Brutes as a distant drum,
  // the Swell as the wind rising (and it stays risen: see follow).
  onPhase(e, now) {
    if (this.mode !== 'night') return;
    const index = e ? e.index : -1;
    if (index < 1 || !this.pass(G_PHASE, A.phaseGap)) return;
    if (index === 1) {
      for (let k = 0; k < A.farShriekPitch.length; k++) {
        this.voiceTone(this.far, A.farShriek, now + A.farShriekFirst + k * A.farShriekGap, A.farShriekLevel * (1 - 0.15 * k), A.farShriekPitch[k], A.farShriekPan[k]);
      }
    } else if (index === 2) {
      for (let k = 0; k < A.drumBeats.length; k++) {
        this.voiceTone(this.far, A.drum, now + A.drumBeats[k], A.drumLevel * (k === A.drumBeats.length - 1 ? 1 : 0.8), 1, 0);
      }
    } else if (index === 3) {
      this.surge = 1;
      this.windAt = 0;
      this.tick = 0;
    }
  }

  // A Runner lunges: its shriek, quieter with distance.
  onLunge(e, now) {
    if (this.mode !== 'night' || !this.pass(G_LUNGE, A.lungeGap)) return;
    const d = e && e.dist >= 0 ? e.dist : 6;
    const k = Math.max(A.shriekFloor, 1 - d / A.shriekReach);
    const pitch = 0.88 + 0.3 * Math.random();
    const pan = Math.random() * 1.6 - 0.8;
    this.tone(A.shriek, now, A.shriekLevel * k, pitch, pan);
    this.rush(A.rasp, now, A.raspLevel * k, pitch, pan);
  }

  // A Brute's footfall, in step with its walk: a low thump, louder when nearer.
  onStep(e, now) {
    if (this.mode !== 'night' || !this.pass(G_STEP, A.stepGap)) return;
    const d = e && e.dist >= 0 ? e.dist : 5;
    const k = Math.max(A.stepFloor, 1 - d / A.stepReach);
    this.tone(A.step, now, A.stepLevel * k, 0.92 + 0.16 * Math.random(), 0);
    this.rush(A.stepBody, now, A.stepBodyLevel * k, 1, 0);
  }

  onDeath(e, now) {
    if (this.mode !== 'dead') this.toDead(now);
  }

  onDawn(e, now) {
    if (this.mode !== 'dawn') this.toDawn(now);
  }
}
