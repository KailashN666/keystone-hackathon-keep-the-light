import { AdditiveBlending, CircleGeometry, Color, Mesh, MeshBasicMaterial, NormalBlending, Scene, Vector3, WebGLRenderer } from 'three';
import { CONFIG } from './config.js';
import { events } from './events.js';
import { World } from './world.js';
import { Props } from './props.js';
import { Grass } from './grass.js';
import { Player } from './player.js';
import { BRUTE, Hollow, RUNNER, SHAMBLER } from './hollow.js';
import { MA, Ma } from './ma.js';
import { Spawner } from './spawner.js';
import { Particles } from './particles.js';
import { Pickups } from './pickups.js';
import { Glints } from './glints.js';
import { FROST, ITEM_NAMES, Items, OIL, THUNDER, WILDFIRE, WISP } from './items.js';
import { Beacons } from './beacons.js';
import { Upgrades } from './upgrades.js';
import { CameraRig } from './camera.js';
import { Post } from './post.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Records } from './records.js';
import { Sound } from './audio.js';
import { Debug } from './debug.js';
import { applyLightTunables, createLightUniforms, syncLantern } from './shade.js';
import { clamp, damp, lerp, radialSprite, smoothstep } from './util.js';

const STEP = 1 / 60; // the simulation runs at a fixed 60 Hz
const MAX_DELTA = 0.1; // a hidden tab never teleports the horde
const PATCHES = 24; // patches of fire (Afterburn) alight at once
const PHASES = ['shamblers', 'runners', 'brutes', 'swell'];
const POWER_LABELS = ['', 'Wildfire', 'Frost', 'Thunder', 'Will-o\'-the-wisp'];
const FLASHES = 16; // skelms seen burning away at once
const FLASH_TIME = 0.4; // seconds the burst of fire of a death lasts
const BRIGHT_KEY = 'keepthelight.brightness';
const BRIGHT_MIN = 0.6, BRIGHT_MAX = 1.8;
const VOLUME_KEY = 'keepthelight.volume';
const MERCY_KEY = 'keepthelight.mercy';
const MA_NONE = 0, MA_MET = 1, MA_BURNED = 2, MA_FLED = 3; // how the night went with NightNight Ma
const _c = new Color();
const _v = new Vector3();
const _mark = { x: 0, y: 0 };

// The two settings, brightness and volume, are kept between visits. Storage can be missing,
// empty, full or forbidden (a private window, a sandboxed frame): the game runs the same
// without it.
function loadSetting(key, lo, hi, fallback) {
  try {
    const v = parseFloat(window.localStorage.getItem(key));
    if (Number.isFinite(v)) return clamp(v, lo, hi);
  } catch (err) {
    // no storage here: the default will do
  }
  return fallback;
}

function saveSetting(key, v) {
  try {
    window.localStorage.setItem(key, String(v));
  } catch (err) {
    // the choice lasts for this visit only
  }
}

// Mercy keeps one small note between nights: how many ended early, and when the last one did.
// Without storage the note lasts for the visit.
function loadMercy(out) {
  try {
    const o = JSON.parse(window.localStorage.getItem(MERCY_KEY));
    if (o && Number.isFinite(o.n) && Number.isFinite(o.at)) {
      out.n = Math.max(0, Math.floor(o.n));
      out.at = o.at;
    }
  } catch (err) {
    // nothing kept here
  }
  return out;
}

function saveMercy(n, at) {
  try {
    window.localStorage.setItem(MERCY_KEY, JSON.stringify({ n, at }));
  } catch (err) {
    // it lasts for this visit only
  }
}

// Minutes and seconds, for the best night on the title.
function clockText(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// A soft disc lying on the ground: the ring of frost, the scorch of thunder.
function groundDisc(scene, color, blending) {
  const mat = new MeshBasicMaterial({ map: radialSprite(128, 0.55), color: new Color(color), transparent: true, depthWrite: false, blending, opacity: 0 });
  const mesh = new Mesh(new CircleGeometry(1, 48), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.05;
  mesh.renderOrder = 2;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

// States: title, playing, paused, dead, dawning (the sunrise that follows a night survived),
// dawn (its card); while playing, the upgrade cards may be up (choosing). The loop simulates at
// 60 Hz with an accumulator and renders every frame. One multiplier, timeScale, scales the fixed
// step: the cards, the HUD and the camera run on real time, everything simulated on scaled time.
export class Game {
  // renderer is only ever passed by a test that runs the game without a canvas.
  constructor(container, title, renderer) {
    // The live values: the base config with the run's upgrades applied on top (upgrades.js).
    // Every system reads this object; whatever an upgrade does not touch falls through to the
    // base, which is what ?debug shows and edits.
    const cfg = (this.cfg = Object.create(CONFIG));
    this.events = events;
    this.upgrades = new Upgrades(CONFIG);
    this.upgrades.apply(cfg);

    this.renderer = renderer || new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, cfg.pixelRatioMax);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height);
    this.renderer.info.autoReset = false; // reset once a frame so the count covers every pass
    container.append(this.renderer.domElement);

    this.scene = new Scene();
    // The moon, the lantern and the beacons as uniforms shared by the ground, grass, Hollow and
    // figure shaders.
    this.lightU = createLightUniforms(cfg);
    this.world = new World(this.scene, cfg, this.lightU);
    applyLightTunables(this.lightU, cfg, this.world.lightDir);
    this.props = new Props(this.scene, cfg);
    this.grass = new Grass(this.scene, cfg, this.lightU, this.world.macro, this.width);
    this.player = new Player(this.scene, cfg, this.lightU);
    this.hollow = new Hollow(this.scene, cfg, this.lightU);
    this.ma = new Ma(this.scene, cfg, this.lightU, this.hollow.eyes.material, this.hollow.eyeRGB);
    this.spawner = new Spawner(cfg);
    this.particles = new Particles(this.scene, cfg, this.lightU);
    this.pickups = new Pickups(this.scene, cfg);
    this.glints = new Glints(this.scene);
    this.items = new Items(this.scene, cfg);
    this.beacons = new Beacons(this.scene, cfg, this.lightU);
    this.frostDisc = groundDisc(this.scene, cfg.frostColor, AdditiveBlending);
    this.scorchDisc = groundDisc(this.scene, '#000000', NormalBlending);
    this.rig = new CameraRig(cfg, this.width, this.height);
    this.camera = this.rig.camera;
    this.post = new Post(this.renderer, this.scene, this.camera, cfg, this.width, this.height);
    this.input = new Input(this.renderer.domElement);
    this.hud = new Hud(container, title, cfg);
    this.brightness = loadSetting(BRIGHT_KEY, BRIGHT_MIN, BRIGHT_MAX, 1);
    this.post.brightness = this.brightness;
    this.hud.setBrightness(this.brightness);
    this.records = new Records();
    this.showRecord();
    // Sound listens on the bus and is told a little of the run each frame (hear); nothing in
    // the game waits on it. It starts itself on the first click, tap or key.
    this.sound = new Sound(this.events, cfg);
    this.volume = loadSetting(VOLUME_KEY, 0, 1, clamp(cfg.soundVolume, 0, 1));
    this.sound.setVolume(this.volume);
    this.hud.setVolume(this.volume);
    this.heard = {
      state: 'title', choosing: false, near: 0, health: cfg.playerHealth, healthMax: cfg.playerHealth, oil: cfg.oilTank,
      oilOn: cfg.oil > 0, phase: -1, night: 0, dawn: 0, pump: Infinity, beacon: Infinity, wisp: -1, wild: 0,
      ma: false, maDist: Infinity,
    };

    this.state = 'title';
    this.time = 0; // simulation time
    this.clock = 0; // real render time, keeps running while paused
    this.simClock = 0; // render time scaled like the simulation: flicker, sway and wind slow with it
    this.timeScale = 1; // the one multiplier on the fixed step
    this.timeTarget = 1;
    this.elapsed = 0; // seconds into the night
    this.fleeLeft = 0; // seconds the skelms still back away (the start of a run, Wildfire)
    this.kills = 0;
    this.embers = 0;
    this.acc = 0;
    this.last = performance.now();
    this.move = { x: 0, z: 0 };

    // the run
    this.oil = cfg.oilTank;
    this.oilLow = false;
    this.level = 1;
    this.xp = 0; // embers toward the next level
    this.need = cfg.levelFirst;
    this.pending = 0; // level ups still owed a pick
    this.choosing = false; // the cards are up
    this.options = []; // the ids on the cards
    this.cardList = [];
    this.phase = -1; // -1 before the first announcement, then 0 Shamblers to 3 the Swell
    this.announceAt = 0;
    this.swell = 0; // 0 to 1, eased: cloud over the moon and thicker mist
    this.swellTarget = 0;
    this.killTimes = new Float32Array(Math.max(2, cfg.streakKills | 0)).fill(-1);
    this.killIdx = 0;
    this.swellLeft = 0; // seconds the kill streak still swells the light
    this.flareCd = 0; // Flare: seconds to the next burst, and seconds of burst left
    this.flareLeft = 0;
    this.wildLeft = 0; // Wildfire: seconds left
    this.frostLeft = 0; // seconds the ring of frost still shows
    this.scorchLeft = 0; // and the scorch of thunder
    this.decoyLeft = 0; // Will-o'-the-wisp: seconds left, and where it is
    this.decoyX = 0;
    this.decoyZ = 0;
    this.powerLeft = 0; // the HUD's timer: what is left of the last power taken
    this.powerTotal = 1;
    this.powerType = 0;
    this.wispAngle = 0; // Wisps: where on the orbit the first one is
    this.patchX = new Float32Array(PATCHES); // Afterburn: patches of fire
    this.patchZ = new Float32Array(PATCHES);
    this.patchT = new Float32Array(PATCHES);
    this.patchCursor = 0;
    this.secondUsed = false; // Second Wind is spent
    this.secondPending = false;
    // the lines in the intro's place: the kinds as they first appear and the quiet hints, one at a time
    this.lines = [];
    this.lineLeft = 0; // seconds the line on screen still has
    this.saidLow = false; // each hint is said once a run
    this.saidDying = false;
    this.saidPost = false;
    this.saidEmber = false; // the loop, taught once a run: the first ember, the bar at half, the first cards
    this.saidHalf = false;
    this.cardsShown = false;
    // NightNight Ma: how the night went with her, and the cloud she brings over the moon (0 to 1, eased)
    this.maFate = MA_NONE;
    this.maDark = 0;
    this.maDarkTarget = 0;
    // mercy: nights that ended early in this sitting, and when the last one did
    this.early = loadMercy({ n: 0, at: 0 });
    this.mercyCleared = false;
    this.safe = { t: 0, r: 0, b: 0, l: 0 }; // the safe area of the screen in pixels (a phone's notch and home bar)
    // the dawn: one value, 0 night to 1 day, that the sky, the fog, the lights and the post read
    this.dawnT = 0;
    this.dawnShown = 0; // the value last handed to them
    this.dawnFrom = 0; // where the sunrise starts from
    this.dawnClock = 0; // seconds into the sunrise
    this.sunUp = false; // true from the moment the night is won: the wave of sunlight is out
    this.sunFront = 0; // how far east of the player its front is
    // the burst of fire where a skelm burnt away
    this.flashX = new Float32Array(FLASHES);
    this.flashZ = new Float32Array(FLASHES);
    this.flashS = new Float32Array(FLASHES);
    this.flashT = new Float32Array(FLASHES);
    this.flashCursor = 0;
    // payloads of the frequent events, reused
    this.evBurn = { kind: 0 };
    this.evKill = { kind: 0, x: 0, z: 0 };
    this.evHit = { kind: 0, damage: 0 };
    this.evLunge = { dist: 0 };
    this.evStep = { dist: 0 };
    // colours of the things the game draws as glints
    this.flameRGB = [0, 0, 0];
    this.decoyRGB = [0, 0, 0];
    this.fireRGB = [0, 0, 0];
    this.itemCss = ['', '', '', '', '']; // the colour of each kind of item, for its marker
    this.readColors();

    // adaptive quality
    this.qFrames = 0;
    this.qTime = 0;
    this.qualityStep = 0; // 0 full, 1 grass halved, 2 pixel ratio 1
    this.qualityLog = [];

    this.debug = /[?&]debug/.test(window.location.search) ? new Debug(this, container) : null;

    this.onCollect = () => this.collectEmber();
    this.onTrail = (x, y, z) => this.particles.trail(x, y, z);
    this.frame = this.frame.bind(this);

    this.hollow.onHit = (kind, x, z) => this.playerHit(kind, x, z);
    this.hollow.onDeath = (x, z, scale, kind, frozen) => this.skelmDied(x, z, scale, kind, frozen);
    this.hollow.onShed = (x, y, z) => this.particles.shed(x, y, z);
    this.hollow.onIgnite = (kind) => {
      this.evBurn.kind = kind;
      this.events.emit('burn', this.evBurn);
    };
    // A Runner's lunge and a Brute's footfall are for the ear; a footfall close by is also felt.
    this.hollow.onLunge = (dist) => {
      this.evLunge.dist = dist;
      this.events.emit('lunge', this.evLunge);
    };
    this.hollow.onStep = (dist) => {
      this.evStep.dist = dist;
      this.events.emit('step', this.evStep);
      const reach = this.cfg.bruteRumbleRange;
      if (dist < reach) this.rig.rumble(this.cfg.bruteRumble * (1 - dist / reach));
    };
    // NightNight Ma: her touch, the Shamblers she sheds, the mist at her hem, the fire of her end
    this.ma.onTouch = (x, z) => this.playerHit(MA, x, z);
    this.ma.onShed = (x, z) => {
      if (this.hollow.count < this.cfg.spawnMax) this.hollow.spawn(x, z, this.player.pos.x, this.player.pos.z, SHAMBLER);
    };
    this.ma.onMist = (x, z) => this.particles.mist(x, z);
    this.ma.onBurst = (x, z, scale) => {
      this.particles.burst(x, z, scale, false);
      const f = this.flashCursor;
      this.flashCursor = (f + 1) % FLASHES;
      this.flashX[f] = x;
      this.flashZ[f] = z;
      this.flashS[f] = scale;
      this.flashT[f] = FLASH_TIME;
    };
    this.items.onTake = (type, x, z) => this.take(type, x, z);
    this.items.onFirstCan = () => this.say(this.cfg.textOilCan);
    this.items.onFirstPower = () => this.say(this.cfg.textPower);
    // nothing is put down against a prop or a lamp post
    this.items.blocked = (x, z) => {
      const gap = this.cfg.itemPropGap;
      return this.props.near(x, z, gap) || (this.cfg.beacons > 0 && this.beacons.postNear(x, z, gap));
    };
    this.hud.onBrightness = (v) => {
      this.brightness = clamp(v, BRIGHT_MIN, BRIGHT_MAX);
      this.post.brightness = this.brightness;
      saveSetting(BRIGHT_KEY, this.brightness);
    };
    this.hud.onVolume = (v) => {
      this.volume = clamp(v, 0, 1);
      this.sound.setVolume(this.volume);
      saveSetting(VOLUME_KEY, this.volume);
    };
    this.hud.onBegin = () => this.begin();
    this.hud.onResume = () => this.resume();
    this.hud.onPause = () => this.pause();
    this.hud.onAgain = () => this.again();
    this.hud.onPick = (i) => this.pick(i);
    this.input.onPrimary = () => {
      if (this.state === 'title') this.begin();
      else if (this.state === 'paused') this.resume();
    };
    this.input.onKey = (code) => this.key(code);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause(true);
    });
    window.addEventListener('resize', () => this.resize());

    this.resize();
    this.hollow.seedTitle(cfg.hollowTitleCount, cfg.hollowTitleRadius);
    this.hud.show('title');
  }

  readColors() {
    const cfg = this.cfg;
    _c.set(cfg.flameColor);
    this.flameRGB[0] = _c.r;
    this.flameRGB[1] = _c.g;
    this.flameRGB[2] = _c.b;
    _c.set(cfg.decoyColor);
    this.decoyRGB[0] = _c.r;
    this.decoyRGB[1] = _c.g;
    this.decoyRGB[2] = _c.b;
    _c.set(cfg.igniteHot);
    this.fireRGB[0] = _c.r;
    this.fireRGB[1] = _c.g;
    this.fireRGB[2] = _c.b;
    this.itemCss[OIL] = cfg.oilCanColor;
    this.itemCss[WILDFIRE] = cfg.wildfireColor;
    this.itemCss[FROST] = cfg.frostColor;
    this.itemCss[THUNDER] = cfg.thunderColor;
    this.itemCss[WISP] = cfg.decoyColor;
  }

  key(code) {
    const s = this.state;
    if (code === 'KeyM') {
      // M mutes and unmutes, whatever else is going on
      this.sound.setMuted(!this.sound.muted);
      this.hud.setMuted(this.sound.muted);
      return;
    }
    if (this.choosing && s === 'playing') {
      // the cards take 1, 2, 3; nothing else happens until one is picked
      if (code === 'Digit1' || code === 'Numpad1') this.pick(0);
      else if (code === 'Digit2' || code === 'Numpad2') this.pick(1);
      else if (code === 'Digit3' || code === 'Numpad3') this.pick(2);
      return;
    }
    if (code === 'Space') {
      if (s === 'playing') this.pause();
      else if (s === 'paused') this.resume();
      else if (s === 'title') this.begin();
      else if (s !== 'dawning') this.again(); // the sunrise plays out
    } else if (code === 'Enter') {
      if (s === 'title') this.begin();
      else if (s === 'dead' || s === 'dawn') this.again();
    } else if (code === 'Escape' && s === 'playing') {
      this.pause();
    }
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height);
    this.post.setSize(this.width, this.height);
    this.rig.setSize(this.width, this.height);
    this.grass.setWidth(this.width);
    this.hud.safeArea(this.safe);
    this.items.setView(this.height, this.safe.t + (this.width < 700 ? 16 : 0));
    this.setScale();
  }

  // The best night played in this browser, as the one small line on the title:
  // "best night 3:42 · 212 burned", and the dawns reached once there is one.
  showRecord() {
    const r = this.records;
    if (this.cfg.records <= 0 || r.nights <= 0) {
      this.hud.setRecord('');
      return;
    }
    const dawns = r.dawns > 0 ? ` · ${r.dawns} ${r.dawns === 1 ? 'dawn' : 'dawns'}` : '';
    const ma = r.ma && this.cfg.nightnightMa > 0 ? ' · NightNight Ma burned' : '';
    this.hud.setRecord(`best night ${clockText(r.time)} · ${r.burned} burned${dawns}${ma}`);
  }

  // The night has ended, one way or the other: its numbers on the end card, each record it beat
  // marked, and the build that was taken.
  endCard(which) {
    const cfg = this.cfg;
    const fate = this.maFate;
    const beat = cfg.records > 0 ? this.records.note(this.elapsed, this.kills, this.level, which === 'dawn', fate === MA_BURNED) : null;
    // the line about NightNight Ma: burned, fled the dawn, met (she outlived the light) or not met
    const ma = cfg.nightnightMa <= 0 ? '' : fate === MA_BURNED ? cfg.textMaBurned : fate === MA_FLED ? cfg.textMaFled : fate === MA_MET ? cfg.textMaMet : cfg.textMaNotMet;
    this.hud.setEnd(which, this.elapsed, this.kills, this.embers, this.level, this.beacons.litCount, beat, this.upgrades.summary(), ma);
    this.showRecord();
  }

  // Point sizes are given in metres; this is the pixels per metre at one metre of depth.
  setScale() {
    const px = (this.height * this.pixelRatio * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.particles.setScale(px);
    this.pickups.setScale(px);
    this.glints.setScale(px);
    this.world.setPixelRatio(this.pixelRatio);
  }

  resetRun(clearWorld) {
    const cfg = this.cfg;
    this.upgrades.reset();
    this.upgrades.apply(cfg);
    this.elapsed = 0;
    this.kills = 0;
    this.embers = 0;
    this.oil = cfg.oilTank;
    this.oilLow = false;
    this.level = 1;
    this.xp = 0;
    this.need = cfg.levelFirst;
    this.pending = 0;
    this.closeCards();
    this.timeScale = this.timeTarget = 1;
    this.phase = -1;
    this.swellTarget = 0;
    this.killTimes.fill(-1);
    this.swellLeft = 0;
    this.flareCd = 0;
    this.flareLeft = 0;
    this.wildLeft = 0;
    this.frostLeft = 0;
    this.scorchLeft = 0;
    this.decoyLeft = 0;
    this.powerLeft = 0;
    this.patchT.fill(0);
    this.flashT.fill(0);
    this.secondUsed = false;
    this.secondPending = false;
    this.lines.length = 0;
    this.lineLeft = 0;
    this.saidLow = false;
    this.saidDying = false;
    this.saidPost = false;
    this.saidEmber = false;
    this.saidHalf = false;
    this.cardsShown = false;
    this.maFate = MA_NONE;
    this.maDark = 0;
    this.maDarkTarget = 0;
    this.ma.reset();
    this.hud.setBoss(0, false);
    // mercy, never mentioned: after early deaths in one sitting the next night begins more gently
    if (this.early.n > 0 && Date.now() - this.early.at > cfg.mercySitting * 1000) this.early.n = 0;
    this.spawner.mercy = cfg.mercy > 0 && this.early.n >= cfg.mercyDeaths;
    this.mercyCleared = false;
    // the night again, exactly: every value the dawn touched is computed afresh from the config
    this.dawnT = 0;
    this.dawnClock = 0;
    this.sunUp = false;
    this.sunFront = 0;
    this.swell = 0;
    this.applyNight();
    this.post.fear = 0;
    this.post.fearTarget = 0;
    this.spawner.reset();
    this.player.reset();
    this.pickups.clear();
    this.items.reset();
    this.beacons.reset();
    this.hollow.decoy = false;
    this.hollow.contactOn = true;
    this.hollow.clearBurners();
    this.post.damage = 0;
    this.post.flash = 0;
    if (clearWorld) {
      this.hollow.clear();
      this.particles.clear();
    }
    this.hud.setHealth(1);
    this.hud.setStats(0, 0, 0);
    this.hud.setClock(cfg.nightLength);
    this.hud.setOil(1, false);
    this.hud.showOil(cfg.oil > 0);
    this.hud.setLevel(1, 0);
    this.hud.setPower('', 0, '');
  }

  // From the title: the crowd backs away from the light for a few seconds while the camera
  // sweeps up and one line says what to do; then the hunt begins.
  begin() {
    this.resetRun(false);
    this.hollow.mode = 'flee';
    this.fleeLeft = this.cfg.hollowFleeTime;
    this.announceAt = this.cfg.announceFirst;
    this.hud.showIntro();
    this.lineLeft = this.cfg.introHold + 0.1; // the second line of the intro follows the first
    this.say(this.cfg.textIntro2);
    this.enterPlay();
  }

  // From an end screen: straight back in. The lines still come: the first a second in.
  again() {
    this.resetRun(true);
    this.hollow.mode = 'hunt';
    this.fleeLeft = 0;
    this.announceAt = this.cfg.announceAgain;
    this.enterPlay();
  }

  enterPlay() {
    this.state = 'playing';
    this.rig.setMode('play');
    this.hud.show('playing');
    this.input.focus();
    this.acc = 0;
  }

  // The player may not pause while the cards are up; a hidden tab always pauses.
  pause(force) {
    if (this.state !== 'playing' || (this.choosing && !force)) return;
    this.state = 'paused';
    this.hud.show('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.show('playing');
    this.input.focus();
    this.acc = 0;
  }

  // ---- the hour: which kinds are out, each announced the first time, and the Swell

  phases(t) {
    const cfg = this.cfg;
    if (this.phase < 0) {
      if (t < this.announceAt) return;
      this.enterPhase(0);
      return;
    }
    const want = t >= cfg.swellFrom ? 3 : t >= cfg.bruteFrom ? 2 : t >= cfg.runnerFrom ? 1 : 0;
    if (want > this.phase) this.enterPhase(this.phase + 1);
  }

  enterPhase(p) {
    const cfg = this.cfg;
    this.phase = p;
    const text = p === 0 ? cfg.announceShamblers : p === 1 ? cfg.announceRunners : p === 2 ? cfg.announceBrutes : cfg.announceSwell;
    this.say(text);
    if (p === 3) this.swellTarget = 1;
    this.events.emit('phase', { which: PHASES[p], index: p });
  }

  // A line in the intro's place and style: a kind of skelm as it first appears, or a quiet
  // hint. They wait their turn, one on screen at a time; an urgent one goes to the front.
  say(text, urgent) {
    if (!text) return;
    if (urgent) this.lines.unshift(text);
    else this.lines.push(text);
  }

  // Every rendered frame, on real time: the next line when the last has gone. Never under the cards.
  tickLines(dt) {
    if (this.lineLeft > 0) this.lineLeft -= dt;
    if (this.lineLeft > 0 || this.lines.length === 0 || this.state !== 'playing' || this.choosing) return;
    const hold = this.cfg.announceHold;
    this.hud.announce(this.lines.shift(), hold);
    this.lineLeft = hold / 0.75 + 0.25; // the whole of its fade in and out, and a breath
  }

  // The sky, the fog and the lights, from two numbers: how far the Swell has come in (cloud
  // over the moon, thicker mist) and how far the dawn has come. Nothing is carried over from
  // the last call, so the night comes back exactly when both are zero again.
  applyNight() {
    const cfg = this.cfg;
    const d = this.dawnT;
    this.dawnShown = d;
    const moon = lerp(1, cfg.swellMoon, this.swell) * lerp(1, cfg.maMoon, this.maDark);
    this.world.setNight(moon, lerp(1, cfg.swellMist, this.swell), d);
    applyLightTunables(this.lightU, cfg, this.world.lightDir, moon, d);
    this.post.dawn = d;
  }

  // ---- embers, levels, the cards

  collectEmber() {
    const cfg = this.cfg;
    this.embers++;
    this.hud.pulseEmbers();
    if (cfg.levels <= 0 || this.state !== 'playing') return; // no cards once the night is over
    this.xp++;
    // the loop, said once a run: what an ember is, and what the bar under the clock is for
    if (!this.saidEmber) {
      this.saidEmber = true;
      this.say(cfg.textEmber);
    }
    if (!this.saidHalf && this.xp * 2 >= this.need) {
      this.saidHalf = true;
      this.say(cfg.textHalfBar);
    }
    while (this.xp >= this.need) {
      this.xp -= this.need;
      this.level++;
      this.need = Math.max(1, Math.round(this.need * cfg.levelGrowth));
      this.pending++;
      this.events.emit('levelup', { level: this.level });
    }
    if (this.pending > 0 && !this.choosing) this.openCards();
  }

  // The world slows to a crawl, loses its colour and cannot hurt; three cards come up.
  openCards() {
    const cfg = this.cfg;
    this.upgrades.draw(3, this.options);
    if (this.options.length === 0) {
      this.pending = 0; // every rank is taken
      this.closeCards();
      return;
    }
    this.cardList.length = 0;
    for (const id of this.options) this.cardList.push(this.upgrades.card(id));
    this.choosing = true;
    this.timeScale = this.timeTarget = cfg.levelTimeScale;
    this.post.desatTarget = cfg.levelDesaturate;
    // the header names the level being chosen for; the first cards of a run also say what a level is
    this.hud.showCards(this.cardList, `Level ${this.level - this.pending + 1}. ${cfg.textCards}`, this.cardsShown ? '' : cfg.textCardsSub);
    this.cardsShown = true;
  }

  // By click, tap or 1, 2, 3.
  pick(i) {
    if (!this.choosing || this.state !== 'playing') return;
    const id = this.options[i];
    if (!id) return;
    const rank = this.upgrades.take(id, this.cfg, this.player);
    if (id === 'flare') this.flareCd = Math.min(this.flareCd > 0 ? this.flareCd : Infinity, 1.5);
    this.events.emit('upgrade', { id, rank });
    this.pending = Math.max(0, this.pending - 1);
    if (this.pending > 0) this.openCards();
    else this.closeCards();
  }

  // The world snaps back: the time scale eases to 1 in real time (see frame).
  closeCards() {
    this.choosing = false;
    this.timeTarget = 1;
    this.post.desatTarget = 0;
    this.hud.hideCards();
  }

  // ---- what the skelms do to the player, and the player to them

  playerHit(kind, hx, hz) {
    const cfg = this.cfg;
    const player = this.player;
    const great = kind === MA;
    const base = great ? cfg.maTouch : kind === BRUTE ? cfg.bruteContactDamage : kind === RUNNER ? cfg.runnerContactDamage : cfg.hollowContactDamage;
    const amount = base * cfg.damageTaken;
    const dead = player.damage(amount);
    // A Brute shoves: along the ground, away from it, over in a moment. The skelms are kept out
    // of the player every step, so the shove can never end inside one.
    // NightNight Ma shoves the same way, further: the same slide along the ground.
    if ((kind === BRUTE || great) && !cfg.noShove) {
      player.shove(player.pos.x - hx, player.pos.z - hz, great ? cfg.maShove : cfg.bruteShove, great ? cfg.maShoveTime : cfg.bruteShoveTime);
    }
    this.rig.shake(cfg.cameraShake * (great ? 2.4 : kind === BRUTE ? 1.8 : 1));
    this.post.hit();
    this.evHit.kind = kind;
    this.evHit.damage = amount;
    this.events.emit('hit', this.evHit);
    if (!dead) return;
    if (cfg.secondWind && !this.secondUsed) {
      // Second Wind: the light flares instead of dying; the burning happens after this step's
      // skelms have all moved
      this.secondUsed = true;
      this.secondPending = true;
      player.health = Math.max(1, cfg.playerHealth * cfg.secondWindHealth);
      return;
    }
    this.die('skelms');
  }

  skelmDied(x, z, scale, kind, frozen) {
    const cfg = this.cfg;
    this.particles.burst(x, z, scale, frozen);
    if (!frozen) {
      // a burst of fire where it stood (the frozen go in pale shards instead)
      const f = this.flashCursor;
      this.flashCursor = (f + 1) % FLASHES;
      this.flashX[f] = x;
      this.flashZ[f] = z;
      this.flashS[f] = scale;
      this.flashT[f] = FLASH_TIME;
    }
    this.evKill.kind = kind;
    this.evKill.x = x;
    this.evKill.z = z;
    if (this.state !== 'playing') {
      // burnt by the sunrise: the sun's, not the player's
      this.events.emit('kill', this.evKill);
      return;
    }
    this.kills++;
    // Its embers lie where it burnt, a Brute's five close together: all within the pull of the
    // light it died in.
    const n = kind === BRUTE ? Math.max(1, cfg.bruteEmbers | 0) : 1;
    this.pickups.drop(x, z);
    for (let k = 1; k < n; k++) {
      const a = Math.random() * 6.283, r = 0.15 + Math.random() * 0.25;
      this.pickups.drop(x + Math.cos(a) * r, z + Math.sin(a) * r);
    }
    if (cfg.afterburn > 0) {
      const p = this.patchCursor;
      this.patchCursor = (p + 1) % PATCHES;
      this.patchX[p] = x;
      this.patchZ[p] = z;
      this.patchT[p] = cfg.afterburnTime * (1 + 0.5 * (cfg.afterburn - 1));
    }
    // a kill streak: the flame flares and the light swells for a moment
    const ring = this.killTimes;
    ring[this.killIdx] = this.elapsed;
    this.killIdx = (this.killIdx + 1) % ring.length;
    const oldest = ring[this.killIdx];
    if (oldest >= 0 && this.elapsed - oldest <= cfg.streakWindow) {
      this.swellLeft = cfg.streakTime;
      this.player.lantern.kick(1);
      ring.fill(-1);
      this.events.emit('streak', null);
    }
    this.events.emit('kill', this.evKill);
  }

  // An oil can or a power was touched. It is already gone from the world.
  take(type, x, z) {
    const cfg = this.cfg;
    const player = this.player, lantern = player.lantern, hollow = this.hollow;
    const px = player.pos.x, pz = player.pos.z;
    if (type === OIL) {
      this.oil = Math.min(cfg.oilTank, this.oil + cfg.oilCanGain);
      lantern.kick(0.9);
      this.events.emit('oil', { oil: this.oil });
      return;
    }
    let time = 0;
    if (type === WILDFIRE) {
      // the light doubles, everything in it is alight at once, and they all flee
      time = cfg.wildfireTime;
      this.wildLeft = time;
      this.fleeLeft = Math.max(this.fleeLeft, time);
      hollow.mode = 'flee';
      hollow.igniteWithin(lantern.worldPos.x, lantern.worldPos.z, cfg.lanternRadius * cfg.wildfireScale);
      lantern.kick(1.2);
    } else if (type === FROST) {
      time = cfg.frostTime;
      hollow.freeze(px, pz, cfg.frostRadius, time);
      this.frostLeft = time;
      this.frostDisc.position.set(px, 0.05, pz);
      this.frostDisc.scale.setScalar(cfg.frostRadius);
      if (this.ma.alive && this.ma.dist - cfg.maSkirt < cfg.frostRadius) this.ma.hold = cfg.maFrostHold; // it holds her, briefly
    } else if (type === THUNDER) {
      time = cfg.thunderStun;
      this.post.flash = 1;
      hollow.blast(px, pz, cfg.thunderRadius, cfg.thunderThrow, cfg.thunderThrowTime, time, true);
      this.scorchLeft = cfg.scorchTime;
      this.scorchDisc.position.set(px, 0.045, pz);
      this.scorchDisc.scale.setScalar(cfg.thunderRadius);
      this.rig.shake(cfg.cameraShake * 1.5);
      // it throws her back a little, and never stuns her
      if (this.ma.alive && this.ma.dist - cfg.maSkirt < cfg.thunderRadius) this.ma.thrown(px, pz, cfg.maThunderThrow, cfg.thunderThrowTime);
    } else if (type === WISP) {
      time = cfg.decoyTime;
      this.decoyLeft = time;
      this.decoyX = x;
      this.decoyZ = z;
    }
    this.powerLeft = this.powerTotal = Math.max(0.1, time);
    this.powerType = type;
    this.events.emit('pickup', { which: ITEM_NAMES[type] });
  }

  die(cause) {
    const cfg = this.cfg;
    this.state = 'dead';
    this.closeCards();
    this.timeScale = this.timeTarget = 1;
    this.lines.length = 0;
    this.post.fearTarget = 0;
    this.player.lantern.setLit(false);
    this.hollow.mode = 'still';
    this.hollow.decoy = false;
    this.hud.setDeathLine(cause === 'oil' ? cfg.textDeathOil : cfg.textDeathSkelms);
    if (this.elapsed < cfg.mercyUnder) {
      this.early.n++;
      this.early.at = Date.now();
      saveMercy(this.early.n, this.early.at);
    }
    this.endCard('dead');
    this.hud.show('dead');
    this.rig.setMode('title');
    this.events.emit('death', { cause, time: this.elapsed });
  }

  // The night is won. The stats are the night's: nothing after this moment counts. With the
  // sequence on, the sun comes up first (dawnStep) and the card follows; with it off, the card
  // comes at once over the night sky.
  dawn() {
    const cfg = this.cfg;
    this.closeCards();
    this.timeScale = this.timeTarget = 1;
    this.lines.length = 0;
    this.post.fearTarget = 0;
    this.hollow.mode = 'still'; // they stop where they are: nothing can touch the player now
    this.hollow.decoy = false;
    this.hollow.clearBurners();
    this.move.x = 0;
    this.move.z = 0;
    if (this.ma.alive) this.maFate = MA_FLED; // still walking when the sun came up: it burns her like the rest
    this.maDarkTarget = 0;
    this.hud.setBoss(0, false);
    this.endCard('dawn');
    this.rig.setMode('title');
    this.events.emit('dawn', { time: this.elapsed });
    if (cfg.dawnSequence > 0) {
      this.state = 'dawning';
      this.dawnFrom = this.dawnT;
      this.dawnClock = 0;
      this.sunUp = true;
      this.sunFront = cfg.dawnWaveStart;
      this.hud.show('dawning');
    } else {
      this.sunOnMa(-1e6); // no sunrise to cross the veld: she burns as the card comes
      this.state = 'dawn';
      this.hud.show('dawn');
    }
  }

  // One fixed step of the sunrise. The one value climbs to 1; a line of sunlight crosses the
  // veld from the east and every skelm it passes catches and bursts into embers; then the card.
  dawnStep(dt) {
    const cfg = this.cfg;
    const player = this.player, lantern = player.lantern, hollow = this.hollow;
    this.dawnClock += dt;
    const p = Math.min(1, this.dawnClock / Math.max(0.1, cfg.dawnTime));
    this.dawnT = lerp(this.dawnFrom, 1, smoothstep(0, 1, p));
    player.step(dt, 0, 0);
    const east = this.world.east;
    this.sunFront = cfg.dawnWaveStart - cfg.dawnWaveSpeed * this.dawnClock;
    hollow.clearBurners();
    hollow.sunrise(player.pos.x, player.pos.z, east.x, east.z, this.sunFront, 3);
    this.sunOnMa(this.sunFront);
    hollow.step(dt, this.time, player, lantern);
    // the embers already in the light still fly in; the card's numbers are the night's
    this.pickups.step(dt, this.time, player.pos, lantern.worldPos, this.emberPull(), this.onCollect, this.onTrail);
    if (p < 1) return;
    hollow.sunrise(player.pos.x, player.pos.z, east.x, east.z, -1e6, 0); // none is left standing
    this.sunOnMa(-1e6);
    this.state = 'dawn';
    this.hud.show('dawn');
  }

  // The sunrise reaches NightNight Ma: she burns like the rest, and is the sun's, not the player's.
  sunOnMa(front) {
    const ma = this.ma;
    if (!ma.alive) return;
    const p = this.player.pos, east = this.world.east;
    if (!ma.sunrise(p.x, p.z, east.x, east.z, front, 6)) return;
    this.evKill.kind = MA;
    this.evKill.x = ma.x;
    this.evKill.z = ma.z;
    this.events.emit('kill', this.evKill);
  }

  // NightNight Ma arrives: cloud halves the moon's light, one strike of lightning on the eastern
  // horizon, and she walks in from the fog in the east. Her health is fixed here, from the
  // player's level at this moment, and never again.
  maArrive() {
    const cfg = this.cfg;
    const p = this.player.pos, east = this.world.east;
    this.maFate = MA_MET;
    this.ma.arrive(p.x + east.x * cfg.maFromDist, p.z + east.z * cfg.maFromDist, p.x, p.z, cfg.maHealth * (1 + cfg.maHealthPerLevel * this.level));
    this.maDarkTarget = 1;
    this.world.strike(east);
    // while she lives the powers come more often
    this.items.powerGap = cfg.maPowerEvery;
    this.items.powerAt = Math.min(this.items.powerAt, this.elapsed + cfg.maPowerEvery);
    this.hud.setBoss(1, true);
    this.say(cfg.announceMa, true);
    this.events.emit('phase', { which: 'ma', index: 4 });
  }

  // One fixed step of NightNight Ma: what burns her, her walk and her touch, and her end. Only
  // the inner part of the lantern's light reaches her, at the centre rate (Hotter is in that
  // rate; a Flare's burst is the same light at twice its radius; Wildfire burns her three times
  // as fast), and the wisps that circle the player, at theirs. Beacons, the light's edge and
  // patches of fire do nothing to her.
  maStep(dt) {
    const cfg = this.cfg;
    const ma = this.ma, player = this.player, lantern = player.lantern;
    const skirt = cfg.maSkirt;
    let dps = 0;
    const lx = ma.x - lantern.worldPos.x, lz = ma.z - lantern.worldPos.z;
    if (lantern.lit > 0.5 && Math.sqrt(lx * lx + lz * lz) - skirt < lantern.radius * cfg.maBurnInner) {
      dps += cfg.lanternDamageCentre * (this.wildLeft > 0 ? cfg.maWildfire : 1);
    }
    const wisps = cfg.wisps | 0;
    const reach = cfg.wispRadius + skirt;
    for (let k = 0; k < wisps; k++) {
      const a = this.wispAngle + (k * 6.2832) / wisps;
      const wx = player.pos.x + Math.cos(a) * cfg.wispOrbit - ma.x, wz = player.pos.z + Math.sin(a) * cfg.wispOrbit - ma.z;
      if (wx * wx + wz * wz < reach * reach) dps += cfg.lanternDamageEdge;
    }
    const gone = ma.step(dt, player, this.timeScale > 0.99, dps);
    if (this.state !== 'playing') return; // her touch ended the run
    if (gone) {
      this.maBurned();
      return;
    }
    // nobody walks through her: the figure is kept out of her body
    const dx = player.pos.x - ma.x, dz = player.pos.z - ma.z;
    const d = Math.sqrt(dx * dx + dz * dz), keep = cfg.maReach - 0.25;
    if (d < keep && d > 1e-4 && player.shoveLeft <= 0) {
      player.pos.x = ma.x + (dx / d) * keep;
      player.pos.z = ma.z + (dz / d) * keep;
    }
    this.hud.setBoss(ma.hp / ma.hpMax, true);
  }

  // She burns: every skelm near her burns with her, her embers fly to the player, the light
  // swells, the moon comes back and the night eases for a while.
  maBurned() {
    const cfg = this.cfg;
    const ma = this.ma, lantern = this.player.lantern;
    const x = ma.x, z = ma.z;
    ma.end();
    this.maFate = MA_BURNED;
    this.kills++;
    this.hollow.burnWithin(x, z, cfg.maBurnRadius);
    const n = Math.max(0, cfg.maEmbers | 0);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * cfg.maSkirt;
      this.pickups.drop(x + Math.cos(a) * r, z + Math.sin(a) * r, true);
    }
    this.swellLeft = Math.max(this.swellLeft, cfg.maSwellTime);
    lantern.kick(1.5);
    this.maDarkTarget = 0;
    this.spawner.ease = cfg.maSpawnEaseTime;
    this.items.powerGap = 0;
    this.post.flash = Math.max(this.post.flash, 0.6);
    this.rig.shake(cfg.cameraShake * 2);
    this.hud.setBoss(0, false);
    this.evKill.kind = MA;
    this.evKill.x = x;
    this.evKill.z = z;
    this.events.emit('kill', this.evKill);
  }

  // How far from the light's centre an ember takes flight: the light's own radius and a little
  // more, never less than the floor, and Draw on top of either.
  emberPull() {
    const cfg = this.cfg;
    return Math.max(cfg.emberPullRadius, this.player.lantern.radius + cfg.emberPullPad + cfg.emberDraw);
  }

  start() {
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  frame(now) {
    requestAnimationFrame(this.frame);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > MAX_DELTA) dt = MAX_DELTA;
    if (dt < 0) dt = 0;
    this.advance(dt);
  }

  // One rendered frame of real time dt: the fixed steps it owes, then the picture.
  advance(dt) {
    // after a pick the world snaps back to full speed, in real time
    if (this.timeScale < this.timeTarget) {
      const rate = (1 - this.cfg.levelTimeScale) / Math.max(0.01, this.cfg.levelSnapBack);
      this.timeScale = Math.min(this.timeTarget, this.timeScale + rate * dt);
    }
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 6) {
      this.step(STEP * this.timeScale);
      this.acc -= STEP;
      steps++;
    }
    if (steps === 6) this.acc = 0;
    this.render(dt);
  }

  step(dt) {
    const st = this.state;
    if (st === 'paused') return;
    this.time += dt;
    const player = this.player, lantern = player.lantern;
    if (st === 'playing') {
      this.playStep(dt);
    } else if (st === 'dawning') {
      this.dawnStep(dt);
    } else {
      this.move.x = 0;
      this.move.z = 0;
      player.step(dt, 0, 0);
      this.hollow.clearBurners();
      this.hollow.step(dt, this.time, player, lantern);
    }
    if (this.ma.dying > 0) this.ma.fade(dt);
    this.particles.step(dt, this.time, player.pos, lantern.worldPos, lantern.lit > 0.5, player.vx, player.vz, lantern.radius);
  }

  // One fixed step of a run.
  playStep(dt) {
    const cfg = this.cfg;
    const player = this.player, lantern = player.lantern, hollow = this.hollow;
    this.elapsed += dt;
    const t = this.elapsed;
    this.phases(t);
    // NightNight Ma arrives maLead seconds before dawn. A clock that jumps past that second
    // (the debug panel's "to dawn") jumps past her.
    if (cfg.nightnightMa > 0 && this.maFate === MA_NONE) {
      const at = cfg.nightLength - cfg.maLead;
      if (t >= at && t < at + 1) this.maArrive();
    }
    if (!this.mercyCleared && t >= cfg.mercyClear) {
      // a night that gets this far forgets the early deaths
      this.mercyCleared = true;
      if (this.early.n > 0) {
        this.early.n = 0;
        saveMercy(0, Date.now());
      }
    }

    this.rig.getBasis(this.input.forward, this.input.right);
    this.input.getMove(this.move, this.camera, player.pos, this.width, this.height);
    player.step(dt, this.move.x, this.move.z);
    const px = player.pos.x, pz = player.pos.z;

    // Oil: the lantern burns it; low, the light shrinks and dims; at nothing it gutters out.
    let oilScale = 1;
    if (cfg.oil > 0) {
      // a lit beacon's light is no place to wait out the night: the oil burns faster in it
      const sheltered = cfg.beacons > 0 && this.beacons.litWithin(px, pz, cfg.beaconRadius * cfg.beaconRadius);
      this.oil = Math.max(0, this.oil - cfg.oilBurn * (sheltered ? cfg.oilBeaconBurn : 1) * dt);
      if (this.oil < cfg.oilDimBelow) oilScale = lerp(cfg.oilDimTo, 1, this.oil / Math.max(1, cfg.oilDimBelow));
      const low = this.oil < cfg.oilLow;
      if (low && !this.oilLow) this.events.emit('lowoil', { oil: this.oil });
      this.oilLow = low;
      if (!this.saidLow && this.oil < cfg.hintOilLow) {
        this.saidLow = true;
        this.say(cfg.textOilLow, true);
      }
      if (!this.saidDying && this.oil < cfg.hintOilDying) {
        this.saidDying = true;
        this.say(cfg.textOilDying, true);
      }
      if (this.oil <= 0) {
        this.hud.setOil(0, true);
        this.die('oil');
        return;
      }
    }

    // The light this step: oil, a kill streak, Wildfire, a Flare.
    if (this.swellLeft > 0) this.swellLeft -= dt;
    if (this.wildLeft > 0) this.wildLeft -= dt;
    if (cfg.flareGap > 0) {
      this.flareCd -= dt;
      if (this.flareCd <= 0) {
        this.flareCd = cfg.flareGap;
        this.flareLeft = cfg.flareTime;
        lantern.kick(1);
        hollow.blast(lantern.worldPos.x, lantern.worldPos.z, cfg.lanternRadius * 2 * oilScale, cfg.flarePush, 0.25, 0, false);
      }
    }
    const flaring = this.flareLeft > 0;
    if (flaring) this.flareLeft -= dt;
    // with NightNight Ma close the light itself draws in
    const cowed = this.ma.alive && this.ma.dist < cfg.maDimRange ? cfg.maDim : 1;
    lantern.scale = oilScale * cowed * (this.swellLeft > 0 ? cfg.streakSwell : 1) * (this.wildLeft > 0 ? cfg.wildfireScale : flaring ? 2 : 1);
    lantern.bright = oilScale;
    lantern.hot = flaring;

    // Who flees, and what they chase.
    if (this.fleeLeft > 0) {
      this.fleeLeft -= dt;
      hollow.mode = this.fleeLeft > 0 ? 'flee' : 'hunt';
    }
    hollow.clearBurners();
    const edge = cfg.lanternDamageEdge;
    if (this.decoyLeft > 0) {
      // the wisp drifts away from the player and every skelm follows it; then it bursts
      this.decoyLeft -= dt;
      let dx = this.decoyX - px, dz = this.decoyZ - pz;
      let d = Math.sqrt(dx * dx + dz * dz);
      if (d < 0.01) {
        dx = Math.sin(player.yaw);
        dz = Math.cos(player.yaw);
        d = 1;
      }
      this.decoyX += (dx / d) * cfg.decoySpeed * dt;
      this.decoyZ += (dz / d) * cfg.decoySpeed * dt;
      hollow.decoy = true;
      hollow.targetX = this.decoyX;
      hollow.targetZ = this.decoyZ;
      if (this.decoyLeft <= 0) {
        hollow.decoy = false;
        this.particles.burst(this.decoyX, this.decoyZ, 1.6, false);
        hollow.burnWithin(this.decoyX, this.decoyZ, cfg.decoyBurst);
      }
    }

    // Beacons, and everything besides the lantern that burns this step.
    if (cfg.beacons > 0) {
      if (this.beacons.step(dt, player.pos)) {
        lantern.kick(0.6);
        this.events.emit('beacon', { count: this.beacons.litCount });
      }
      if (!this.saidPost && this.beacons.nearUnlit2 < cfg.hintLampPost * cfg.hintLampPost) {
        this.saidPost = true;
        this.say(cfg.textLampPost);
      }
      this.beacons.addBurners(hollow, cfg.beaconRadius, edge);
    }
    const wisps = cfg.wisps | 0;
    if (wisps > 0) {
      this.wispAngle += cfg.wispSpeed * dt;
      for (let k = 0; k < wisps; k++) {
        const a = this.wispAngle + (k * 6.2832) / wisps;
        hollow.addBurner(px + Math.cos(a) * cfg.wispOrbit, pz + Math.sin(a) * cfg.wispOrbit, cfg.wispRadius, edge);
      }
    }
    const patchR = cfg.afterburnSize * 0.5 * (1 + 0.4 * Math.max(0, cfg.afterburn - 1));
    for (let k = 0; k < PATCHES; k++) {
      if (this.patchT[k] <= 0) continue;
      this.patchT[k] -= dt;
      hollow.addBurner(this.patchX[k], this.patchZ[k], patchR, edge);
    }

    hollow.contactOn = this.timeScale > 0.99; // nothing hurts while the cards are up
    this.spawner.step(dt, t, this.camera, player, hollow);
    hollow.step(dt, this.time, player, lantern);
    if (this.secondPending) {
      this.secondPending = false;
      lantern.kick(1.5);
      this.post.flash = Math.max(this.post.flash, 0.5);
      hollow.burnWithin(player.pos.x, player.pos.z, cfg.secondWindRadius);
    }
    if (this.state !== 'playing') return; // the last touch ended the run
    if (this.ma.alive) {
      this.maStep(dt);
      if (this.state !== 'playing') return; // and so did hers
    }

    this.pickups.step(dt, this.time, player.pos, lantern.worldPos, this.emberPull(), this.onCollect, this.onTrail);
    this.items.step(dt, t, player, lantern.radius, this.camera, cfg.beacons > 0 ? this.beacons : null);
    // the last seconds of the night: the eastern sky begins to pale
    this.dawnT = cfg.dawnSequence > 0 ? cfg.dawnPale * smoothstep(cfg.nightLength - cfg.dawnPaleTime, cfg.nightLength, t) : 0;
    // fear: under the mark the edge of the frame breathes, until healed above it
    this.post.fearTarget = player.health < cfg.fearBelow ? 1 : 0;

    if (this.frostLeft > 0) this.frostLeft -= dt;
    if (this.scorchLeft > 0) this.scorchLeft -= dt;
    if (this.powerLeft > 0) this.powerLeft -= dt;
    const hud = this.hud;
    hud.setClock(cfg.nightLength - t);
    hud.setStats(this.embers, this.kills, this.beacons.litCount);
    hud.setHealth(player.health / cfg.playerHealth);
    hud.setOil(this.oil / cfg.oilTank, this.oilLow);
    hud.setLevel(this.level, this.xp / this.need);
    hud.setPower(POWER_LABELS[this.powerType], this.powerLeft / this.powerTotal, this.powerColor(this.powerType));
    if (t >= cfg.nightLength) this.dawn();
  }

  powerColor(type) {
    const cfg = this.cfg;
    return type === WILDFIRE ? cfg.wildfireColor : type === FROST ? cfg.frostColor : type === THUNDER ? cfg.thunderColor : cfg.decoyColor;
  }

  render(dt) {
    const cfg = this.cfg;
    const sdt = dt * this.timeScale;
    this.clock += dt;
    this.simClock += sdt;
    const player = this.player, lantern = player.lantern;
    this.rig.update(dt, this.clock, player.pos, this.move.x, this.move.z);
    this.tickLines(dt);
    this.drawMarkers();
    // The pool sits where the lantern is this frame: its place is taken again from the figure
    // here, after every step, and handed to the shaders unsmoothed.
    lantern.updateWorld(player.pos, player.yaw);
    lantern.update(sdt, this.simClock);
    syncLantern(this.lightU, lantern, cfg);
    this.hollow.update(this.simClock, cfg.lanternRadius * lantern.scale);
    this.ma.update(this.simClock, cfg.lanternRadius * lantern.scale, player.pos);
    this.world.update(dt, this.clock, this.camera.position, player.pos);
    this.grass.update(this.simClock, player.pos);
    this.props.update(dt, player.pos);
    if (cfg.beacons > 0) this.beacons.update(player.pos);
    let night = this.dawnT !== this.dawnShown;
    if (Math.abs(this.swellTarget - this.swell) > 0.002) {
      this.swell = damp(this.swell, this.swellTarget, 0.6, dt);
      night = true;
    }
    if (Math.abs(this.maDarkTarget - this.maDark) > 0.002) {
      this.maDark = damp(this.maDark, this.maDarkTarget, 1.2, dt);
      night = true;
    }
    if (night) this.applyNight();
    // the wave of first sunlight, once the night is won: where its front is, and its colour
    const lu = this.lightU;
    if (this.sunUp) {
      const e = this.world.east;
      lu.uSun.value.set(e.x, player.pos.x * e.x + player.pos.z * e.z + this.sunFront, e.z);
      lu.uSunColor.value.set(cfg.dawnSunColor).multiplyScalar(cfg.dawnSunIntensity);
    } else {
      lu.uSunColor.value.setScalar(0);
    }
    this.drawLights(dt);
    this.hear(dt);
    this.post.update(dt, this.clock);
    this.renderer.info.reset();
    this.post.render(dt);
    this.watchQuality(dt);
    if (this.debug) this.debug.frame(dt, this.renderer, this.hollow, this);
  }

  // What the sound is told of the run, every rendered frame: the state, how many skelms are
  // close, health and oil, the hour, the dawn, and how far the nearest windpump, lit beacon and
  // Will-o'-the-wisp are. One object, refilled.
  hear(dt) {
    const cfg = this.cfg, h = this.heard, player = this.player;
    const px = player.pos.x, pz = player.pos.z;
    const live = this.state === 'playing' || this.state === 'paused';
    h.state = this.state;
    h.choosing = this.choosing;
    h.near = this.hollow.nearCount;
    h.health = player.health;
    h.healthMax = cfg.playerHealth;
    h.oil = this.oil;
    h.oilOn = cfg.oil > 0;
    h.phase = this.phase;
    h.night = clamp(this.elapsed / Math.max(1, cfg.nightLength), 0, 1);
    h.dawn = this.dawnT;
    h.pump = this.props.pumpDistance(px, pz);
    h.beacon = cfg.beacons > 0 ? this.beacons.litDistance(px, pz) : Infinity;
    if (live && this.decoyLeft > 0) {
      const dx = this.decoyX - px, dz = this.decoyZ - pz;
      h.wisp = Math.sqrt(dx * dx + dz * dz);
    } else {
      h.wisp = -1;
    }
    h.wild = live && this.wildLeft > 0 ? clamp(this.wildLeft / Math.max(0.1, cfg.wildfireTime), 0, 1) : 0;
    h.ma = live && this.ma.alive;
    h.maDist = this.ma.alive ? this.ma.dist : Infinity;
    this.sound.update(dt, h);
  }

  // Where on the screen's edge the marker for something lying at x, z sits, written into
  // _mark in pixels; false when the thing itself is on screen and needs none. The point is
  // projected with the camera and, when it falls outside the view, pulled back along the line
  // from the centre of the screen onto a box a margin inside the viewport (a wider margin at the
  // top, under the bar). A point behind the camera would project mirrored through the centre:
  // there the direction is taken straight from view space instead and pushed out to the box.
  markerAt(x, z) {
    const cam = this.camera;
    const w = this.width, h = this.height, m = this.cfg.markerMargin;
    _v.set(x, 0.5, z).applyMatrix4(cam.matrixWorldInverse);
    let nx, ny;
    if (_v.z < -0.5) {
      _v.applyMatrix4(cam.projectionMatrix);
      nx = _v.x;
      ny = _v.y;
      if (Math.abs(nx) < 1 && Math.abs(ny) < 1) return false; // on screen
    } else {
      const l = Math.sqrt(_v.x * _v.x + _v.y * _v.y) || 1;
      nx = (_v.x / l) * 1000;
      ny = (_v.y / l) * 1000;
    }
    // the box sits inside the safe area too: a phone's notch and home bar take none of it
    const safe = this.safe;
    const bx = Math.max(0.1, 1 - (2 * (m + (nx > 0 ? safe.r : safe.l))) / w);
    const by = ny > 0 ? Math.max(0.1, 1 - (2 * (m + (w < 700 ? 84 : 44) + safe.t)) / h) : Math.max(0.1, 1 - (2 * (m + safe.b)) / h);
    const k = Math.min(1, bx / Math.max(1e-6, Math.abs(nx)), by / Math.max(1e-6, Math.abs(ny)));
    _mark.x = (nx * k * 0.5 + 0.5) * w;
    _mark.y = (-ny * k * 0.5 + 0.5) * h;
    return true;
  }

  // The dots at the screen edge, every rendered frame: one for the nearest can of oil while the
  // oil is under the mark (it pulses when the gauge does) and, whatever the oil, until the
  // first can of the run has been collected; one for every pickup while it lies there. Each is
  // in the thing's own colour, fades with distance and is gone when the thing itself is on screen.
  drawMarkers() {
    const cfg = this.cfg, hud = this.hud, items = this.items;
    let used = 0;
    if (cfg.markers > 0 && (this.state === 'playing' || this.state === 'paused')) {
      const px = this.player.pos.x, pz = this.player.pos.z;
      const unlearned = !items.oilTaken;
      let can = -1, canD = Infinity;
      if (cfg.oil > 0 && (unlearned || this.oil < cfg.markerOilBelow)) {
        for (let i = 0; i < items.capacity; i++) {
          if (items.type[i] !== OIL) continue;
          const dx = items.x[i] - px, dz = items.z[i] - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 < canD) {
            canD = d2;
            can = i;
          }
        }
      }
      for (let i = 0; i < items.capacity && used < hud.markerCount; i++) {
        const t = items.type[i];
        if (t < 0 || (t === OIL && i !== can)) continue;
        if (!this.markerAt(items.x[i], items.z[i])) continue;
        const dx = items.x[i] - px, dz = items.z[i] - pz;
        const d = Math.sqrt(dx * dx + dz * dz);
        const a = clamp(1 - (0.7 * (d - 12)) / Math.max(1, cfg.markerFar - 12), 0.3, 1);
        hud.setMarker(used++, true, _mark.x, _mark.y, a, this.itemCss[t], t === OIL && (this.oilLow || unlearned));
      }
    }
    for (; used < hud.markerCount; used++) hud.setMarker(used, false);
  }

  // Everything drawn as a point of light this frame, and the two discs on the ground. dt is
  // real time: the bursts of fire fade at their own pace whatever the world is doing.
  drawLights(dt) {
    const cfg = this.cfg;
    const g = this.glints;
    const time = this.simClock;
    const player = this.player;
    g.begin(cfg.fogNear, cfg.fogFar, time);
    this.items.draw(time, g);
    if (cfg.beacons > 0) this.beacons.draw(time, g);
    // where a skelm burnt away: a ball of fire that swells and is gone
    const fr = this.fireRGB;
    for (let k = 0; k < FLASHES; k++) {
      const left = this.flashT[k];
      if (left <= 0) continue;
      this.flashT[k] = left - dt;
      const a = left / FLASH_TIME;
      const s = Math.min(2, this.flashS[k]);
      g.add(this.flashX[k], 0.9 * s, this.flashZ[k], (1.6 + 2.2 * (1 - a)) * s, fr[0] * 2.4, fr[1] * 2.4, fr[2] * 2.4, a * a);
    }
    const f = this.flameRGB;
    if (this.state === 'playing') {
      const wisps = cfg.wisps | 0;
      for (let k = 0; k < wisps; k++) {
        const a = this.wispAngle + (k * 6.2832) / wisps;
        const x = player.pos.x + Math.cos(a) * cfg.wispOrbit, z = player.pos.z + Math.sin(a) * cfg.wispOrbit;
        const fl = 0.8 + 0.2 * Math.sin(time * 17 + k * 2);
        g.add(x, 1.0, z, 0.9, f[0] * 2, f[1] * 2, f[2] * 2, fl);
        g.add(x, 1.0, z, 2.6, f[0], f[1] * 0.7, f[2] * 0.4, 0.35 * fl);
      }
      for (let k = 0; k < PATCHES; k++) {
        const left = this.patchT[k];
        if (left <= 0) continue;
        const fl = Math.min(1, left * 2) * (0.7 + 0.3 * Math.sin(time * 13 + k * 1.7));
        g.add(this.patchX[k], 0.3, this.patchZ[k], cfg.afterburnSize * 1.5, f[0] * 1.3, f[1] * 0.7, f[2] * 0.3, 0.8 * fl);
      }
      if (this.decoyLeft > 0) {
        const d = this.decoyRGB;
        const y = 1.3 + Math.sin(time * 3) * 0.2;
        g.add(this.decoyX, y, this.decoyZ, 1.3, d[0] * 2, d[1] * 2, d[2] * 2, 1);
        g.add(this.decoyX, y, this.decoyZ, 5, d[0], d[1], d[2], 0.35);
      }
    }
    g.end();
    const live = this.state === 'playing' || this.state === 'paused';
    const frost = live ? Math.max(0, this.frostLeft / Math.max(0.1, cfg.frostTime)) : 0;
    this.frostDisc.visible = frost > 0;
    this.frostDisc.material.opacity = 0.2 * frost;
    const scorch = live ? Math.max(0, this.scorchLeft / Math.max(0.1, cfg.scorchTime)) : 0;
    this.scorchDisc.visible = scorch > 0;
    this.scorchDisc.material.opacity = 0.7 * scorch;
  }

  // Adaptive quality. A watchdog on the measured frame rate: an average under the mark over the
  // window halves the grass (once); under it again in a later window, the pixel ratio drops to
  // 1 (once). Never lower than that. The steps taken are listed in the ?debug panel.
  watchQuality(dt) {
    const cfg = this.cfg;
    if (cfg.adaptiveQuality <= 0 || this.qualityStep >= 2 || this.clock < 2) return;
    this.qFrames++;
    this.qTime += dt;
    if (this.qTime < cfg.qualityWindow) return;
    const fps = this.qFrames / this.qTime;
    this.qFrames = 0;
    this.qTime = 0;
    if (fps >= cfg.qualityMinFps) return;
    const at = `${this.clock.toFixed(0)} s, ${fps.toFixed(0)} fps`;
    if (this.qualityStep === 0) {
      this.qualityStep = 1;
      this.grass.setQuality(0.5);
      this.qualityLog.push(`grass halved (${at})`);
    } else {
      this.qualityStep = 2;
      if (this.pixelRatio > 1) {
        this.pixelRatio = 1;
        this.renderer.setPixelRatio(1);
        this.post.setPixelRatio(1);
        this.setScale();
        this.qualityLog.push(`pixel ratio 1 (${at})`);
      } else {
        this.qualityLog.push(`pixel ratio already 1 (${at})`);
      }
    }
  }

  // Pushes the tunables that are not read every frame into the live objects. The upgrades are
  // applied again on top of the edited base.
  applyTunables() {
    this.upgrades.apply(this.cfg);
    this.readColors();
    this.world.applyTunables(this.scene);
    this.props.applyTunables();
    this.grass.applyTunables();
    this.player.applyTunables();
    this.hollow.applyTunables();
    this.ma.applyTunables();
    this.particles.applyTunables();
    this.items.applyTunables();
    this.hud.showOil(this.cfg.oil > 0);
    this.rig.setSize(this.width, this.height);
    this.setScale();
    this.applyNight();
  }
}
