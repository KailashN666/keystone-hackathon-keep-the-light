import { Scene, WebGLRenderer } from 'three';
import { CONFIG } from './config.js';
import { World } from './world.js';
import { Props } from './props.js';
import { Grass } from './grass.js';
import { Player } from './player.js';
import { Hollow } from './hollow.js';
import { Spawner } from './spawner.js';
import { Particles } from './particles.js';
import { Pickups } from './pickups.js';
import { CameraRig } from './camera.js';
import { Post } from './post.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Debug } from './debug.js';
import { applyLightTunables, createLightUniforms, syncLantern } from './shade.js';

const STEP = 1 / 60; // the simulation runs at a fixed 60 Hz
const MAX_DELTA = 0.1; // a hidden tab never teleports the horde

// States: title, playing, paused, dead, dawn. The loop simulates at 60 Hz with an accumulator
// and renders every frame.
export class Game {
  constructor(container, title) {
    const cfg = (this.cfg = CONFIG);
    this.renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, cfg.pixelRatioMax);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height);
    this.renderer.info.autoReset = false; // reset once a frame so the count covers every pass
    container.append(this.renderer.domElement);

    this.scene = new Scene();
    // The moon and the lantern as uniforms shared by the ground, grass, Hollow and figure shaders.
    this.lightU = createLightUniforms(cfg);
    this.world = new World(this.scene, cfg, this.lightU);
    applyLightTunables(this.lightU, cfg, this.world.lightDir);
    this.props = new Props(this.scene, cfg);
    this.grass = new Grass(this.scene, cfg, this.lightU, this.world.macro, this.width);
    this.player = new Player(this.scene, cfg, this.lightU);
    this.hollow = new Hollow(this.scene, cfg, this.lightU);
    this.spawner = new Spawner(cfg);
    this.particles = new Particles(this.scene, cfg);
    this.pickups = new Pickups(this.scene, cfg);
    this.rig = new CameraRig(cfg, this.width, this.height);
    this.camera = this.rig.camera;
    this.post = new Post(this.renderer, this.scene, this.camera, cfg, this.width, this.height);
    this.input = new Input(this.renderer.domElement);
    this.hud = new Hud(container, title);
    this.debug = /[?&]debug/.test(window.location.search) ? new Debug(this, container) : null;

    this.state = 'title';
    this.time = 0; // simulation time
    this.clock = 0; // render time, keeps flickering while paused
    this.elapsed = 0; // seconds into the night
    this.fleeLeft = 0; // seconds the title crowd still backs away after begin
    this.kills = 0;
    this.embers = 0;
    this.acc = 0;
    this.last = performance.now();
    this.move = { x: 0, z: 0 };
    this.onCollect = () => {
      this.embers++;
    };
    this.frame = this.frame.bind(this);

    this.hollow.onHit = () => this.playerHit();
    this.hollow.onDeath = (x, z, scale) => {
      this.kills++;
      this.particles.burst(x, z, scale);
      this.pickups.drop(x, z);
    };
    this.hollow.onShed = (x, y, z) => this.particles.shed(x, y, z);
    this.hud.onBegin = () => this.begin();
    this.hud.onResume = () => this.resume();
    this.hud.onPause = () => this.pause();
    this.hud.onAgain = () => this.again();
    this.input.onPrimary = () => {
      if (this.state === 'title') this.begin();
      else if (this.state === 'paused') this.resume();
    };
    this.input.onKey = (code) => this.key(code);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });
    window.addEventListener('resize', () => this.resize());

    this.resize();
    this.hollow.seedTitle(cfg.hollowTitleCount, cfg.hollowTitleRadius);
    this.hud.show('title');
  }

  key(code) {
    const s = this.state;
    if (code === 'Space') {
      if (s === 'playing') this.pause();
      else if (s === 'paused') this.resume();
      else if (s === 'title') this.begin();
      else this.again();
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
    this.setScale();
  }

  // Point sizes are given in metres; this is the pixels per metre at one metre of depth.
  setScale() {
    const px = (this.height * this.pixelRatio * 0.5) / Math.tan((this.camera.fov * Math.PI) / 360);
    this.particles.setScale(px);
    this.pickups.setScale(px);
    this.world.setPixelRatio(this.pixelRatio);
  }

  resetRun(clearWorld) {
    const cfg = this.cfg;
    this.elapsed = 0;
    this.kills = 0;
    this.embers = 0;
    this.spawner.reset();
    this.player.reset();
    this.pickups.clear();
    this.post.damage = 0;
    if (clearWorld) {
      this.hollow.clear();
      this.particles.clear();
    }
    this.hud.setHealth(1);
    this.hud.setStats(0, 0);
    this.hud.setClock(cfg.nightLength);
  }

  // From the title: the crowd backs away from the light for a few seconds while the camera
  // sweeps up and one line says what to do; then the hunt begins.
  begin() {
    this.resetRun(false);
    this.hollow.mode = 'flee';
    this.fleeLeft = this.cfg.hollowFleeTime;
    this.hud.showIntro();
    this.enterPlay();
  }

  // From an end screen: straight back in.
  again() {
    this.resetRun(true);
    this.hollow.mode = 'hunt';
    this.fleeLeft = 0;
    this.enterPlay();
  }

  enterPlay() {
    this.state = 'playing';
    this.rig.setMode('play');
    this.hud.show('playing');
    this.input.focus();
    this.acc = 0;
  }

  pause() {
    if (this.state !== 'playing') return;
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

  playerHit() {
    const cfg = this.cfg;
    const dead = this.player.damage(cfg.hollowContactDamage);
    this.rig.shake(cfg.cameraShake);
    this.post.hit();
    this.hud.setHealth(this.player.health / cfg.playerHealth);
    if (dead) this.die();
  }

  die() {
    this.state = 'dead';
    this.player.lantern.setLit(false);
    this.hollow.mode = 'still';
    this.hud.setEnd('dead', this.elapsed, this.kills, this.embers);
    this.hud.show('dead');
    this.rig.setMode('title');
  }

  dawn() {
    this.state = 'dawn';
    this.hollow.mode = 'still';
    this.hud.setEnd('dawn', this.elapsed, this.kills, this.embers);
    this.hud.show('dawn');
    this.rig.setMode('title');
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
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < 6) {
      this.step(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps === 6) this.acc = 0;
    this.render(dt);
  }

  step(dt) {
    const cfg = this.cfg;
    const st = this.state;
    if (st === 'paused') return;
    this.time += dt;
    const lantern = this.player.lantern;
    if (st === 'playing') {
      this.elapsed += dt;
      if (this.hollow.mode === 'flee') {
        this.fleeLeft -= dt;
        if (this.fleeLeft <= 0) this.hollow.mode = 'hunt';
      }
      this.rig.getBasis(this.input.forward, this.input.right);
      this.input.getMove(this.move, this.camera, this.player.pos, this.width, this.height);
      this.player.step(dt, this.move.x, this.move.z);
      this.spawner.step(dt, this.elapsed, this.camera, this.player, this.hollow);
      this.hollow.step(dt, this.time, this.player, lantern);
      this.pickups.step(dt, this.time, this.player.pos, this.onCollect);
      this.hud.setClock(cfg.nightLength - this.elapsed);
      this.hud.setStats(this.embers, this.kills);
      if (this.state === 'playing' && this.elapsed >= cfg.nightLength) this.dawn();
    } else {
      this.move.x = 0;
      this.move.z = 0;
      this.player.step(dt, 0, 0);
      this.hollow.step(dt, this.time, this.player, lantern);
    }
    this.particles.step(dt, this.time, this.player.pos, lantern.worldPos, lantern.lit > 0.5);
  }

  render(dt) {
    this.clock += dt;
    const lantern = this.player.lantern;
    this.rig.update(dt, this.clock, this.player.pos, this.move.x, this.move.z);
    lantern.update(dt, this.clock);
    syncLantern(this.lightU, lantern);
    this.hollow.update(this.clock);
    this.world.update(dt, this.clock, this.camera.position, this.player.pos);
    this.grass.update(this.clock, this.player.pos);
    this.props.update(dt, this.player.pos);
    this.post.update(dt, this.clock);
    this.renderer.info.reset();
    this.post.render(dt);
    if (this.debug) this.debug.frame(dt, this.renderer, this.hollow);
  }

  // Pushes the tunables that are not read every frame into the live objects.
  applyTunables() {
    this.world.applyTunables(this.scene);
    applyLightTunables(this.lightU, this.cfg, this.world.lightDir);
    this.props.applyTunables();
    this.grass.applyTunables();
    this.player.applyTunables();
    this.hollow.applyTunables();
    this.particles.applyTunables();
    this.rig.setSize(this.width, this.height);
    this.setScale();
  }
}
