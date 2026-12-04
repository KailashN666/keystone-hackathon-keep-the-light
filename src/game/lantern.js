import {
  AdditiveBlending, CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PointLight, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, lerp, radialSprite } from './util.js';

// The one warm light: a carried lantern with a point light (for the Lambert props and the mist), an
// additive glow and a faint disc on the grass. The pool itself is computed in the ground and
// grass shaders from worldPos, flicker and shown, see shade.js.
export class Lantern {
  constructor(playerGroup, cfg) {
    this.cfg = cfg;
    this.worldPos = new Vector3(); // centre of the light in the world, set each step by the player
    this.dim = 1; // drops when the player is hit, recovers toward 1
    this.lit = 1; // 1 burning, 0 out; eases toward litTarget
    this.litTarget = 1;
    this.flicker = 1; // the combined brightness this frame, for anything that wants to follow it
    this.scale = 1; // the radius this step as a multiple of the config radius: oil, streak, powers
    this.shown = 1; // the spread the eye sees, as a multiple of the base pool; eases toward the above
    this.bright = 1; // brightness from the oil left, 1 with a full tank
    this.hot = false; // true during a flare: everything inside burns at the centre rate
    this.flash = 0; // a short flare of the flame: a streak, a can of oil, a beacon

    this.group = new Group();
    this.group.position.set(cfg.lanternSide, cfg.lanternHeight, cfg.lanternForward);
    playerGroup.add(this.group);

    const cap = new CylinderGeometry(0.09, 0.11, 0.04, 8);
    cap.translate(0, 0.17, 0);
    const cup = new CylinderGeometry(0.1, 0.07, 0.06, 8);
    cup.translate(0, -0.14, 0);
    const handle = new TorusGeometry(0.05, 0.008, 5, 10);
    handle.translate(0, 0.24, 0);
    const parts = [cap, cup, handle];
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const bar = new CylinderGeometry(0.008, 0.008, 0.28, 4);
      bar.translate(x * 0.075, 0.0, z * 0.075);
      parts.push(bar);
    }
    this.group.add(new Mesh(mergeGeometries(parts), new MeshLambertMaterial({ color: new Color('#1a1512') })));

    this.flameMat = new MeshBasicMaterial();
    this.flame = new Mesh(new SphereGeometry(0.045, 8, 6), this.flameMat);
    this.group.add(this.flame);

    this.light = new PointLight(new Color(cfg.lanternColor), cfg.lanternIntensity, cfg.lanternDistance, cfg.lanternDecay);
    this.group.add(this.light);

    this.glowMat = new SpriteMaterial({
      map: radialSprite(128, 3.0), // soft: most of the sprite is a faint haze
      color: new Color(cfg.lanternColor),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: cfg.lanternGlowOpacity,
    });
    this.glow = new Sprite(this.glowMat);
    this.glow.scale.setScalar(cfg.lanternGlowSize);
    this.group.add(this.glow);

    this.discMat = new MeshBasicMaterial({
      map: radialSprite(128, 2.0),
      color: new Color(cfg.lanternColor),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: cfg.lanternDiscOpacity,
    });
    this.disc = new Mesh(new CircleGeometry(0.5, 32), this.discMat);
    this.disc.rotation.x = -Math.PI / 2;
    this.disc.position.set(cfg.lanternSide, 0.03, cfg.lanternForward);
    this.disc.scale.setScalar(cfg.lanternDiscSize);
    playerGroup.add(this.disc);
  }

  // The burning radius this step: the config radius (with the run's upgrades) times the scale.
  get radius() {
    return this.cfg.lanternRadius * this.scale;
  }

  reset() {
    this.dim = 1;
    this.lit = 1;
    this.litTarget = 1;
    this.scale = 1;
    this.shown = this.cfg.lanternSpread || 1;
    this.bright = 1;
    this.hot = false;
    this.flash = 0;
  }

  // Where the light is in the world, from the figure's position and facing.
  updateWorld(playerPos, yaw) {
    const cfg = this.cfg;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    this.worldPos.set(
      playerPos.x + cfg.lanternSide * c + cfg.lanternForward * s,
      cfg.lanternHeight,
      playerPos.z - cfg.lanternSide * s + cfg.lanternForward * c
    );
  }

  // Damage per second to something at 2D distance d from the light's centre; 0 outside it.
  damageAt(d) {
    const cfg = this.cfg;
    const r = cfg.lanternRadius * this.scale;
    if (d >= r || this.lit < 0.5) return 0;
    if (this.hot) return cfg.lanternDamageCentre;
    return lerp(cfg.lanternDamageCentre, cfg.lanternDamageEdge, d / r);
  }

  hit() {
    this.dim = this.cfg.lanternDimOnHit;
  }

  // A short flare of the flame, 0 to about 1.5.
  kick(amount) {
    this.flash = Math.max(this.flash, amount);
  }

  setLit(on) {
    this.litTarget = on ? 1 : 0;
  }

  // Visual update, every rendered frame. dt and time are the simulation's, so the flicker slows
  // with the world.
  update(dt, time) {
    const cfg = this.cfg;
    this.dim = damp(this.dim, 1, 3, dt);
    this.lit = damp(this.lit, this.litTarget, this.litTarget > this.lit ? 2.5 : 1.5, dt);
    this.flash = damp(this.flash, 0, 4, dt);
    this.shown = damp(this.shown, (cfg.lanternSpread || 1) * this.scale, 12, dt);
    const f = 1 + cfg.lanternFlicker * (Math.sin(time * 13.1) * 0.5 + Math.sin(time * 7.7 + 1.3) * 0.3 + Math.sin(time * 31.3 + 0.7) * 0.2);
    const k = f * this.dim * this.lit * this.bright * (1 + this.flash * 0.5);
    const s = this.shown;
    this.flicker = k;
    this.light.intensity = cfg.lanternIntensity * k; // never hidden: a change in the light count would recompile every shader
    this.light.distance = cfg.lanternDistance * s;
    this.glowMat.opacity = Math.min(1, cfg.lanternGlowOpacity * k);
    this.discMat.opacity = Math.min(1, cfg.lanternDiscOpacity * k);
    this.glow.scale.setScalar(cfg.lanternGlowSize * s);
    this.disc.scale.setScalar(cfg.lanternDiscSize * s);
    const fs = Math.max(0.001, Math.min(1.2, k)) * (1 + this.flash * 0.8);
    this.flame.scale.set(fs, fs * 1.6, fs);
    this.flameMat.color.set(cfg.flameColor).multiplyScalar(4 * Math.min(fs, 2));
    this.group.rotation.x = Math.sin(time * 2.1) * 0.04;
  }

  applyTunables() {
    const cfg = this.cfg;
    this.group.position.set(cfg.lanternSide, cfg.lanternHeight, cfg.lanternForward);
    this.disc.position.set(cfg.lanternSide, 0.03, cfg.lanternForward);
    this.light.decay = cfg.lanternDecay;
    this.light.color.set(cfg.lanternColor);
    this.glowMat.color.set(cfg.lanternColor);
    this.discMat.color.set(cfg.lanternColor);
  }
}
