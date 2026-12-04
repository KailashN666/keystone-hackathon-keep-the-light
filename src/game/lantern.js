import {
  AdditiveBlending, CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PointLight, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, lerp, radialSprite } from './util.js';

// The one warm light: a carried lantern with a point light (for the Lambert props and the mist), an
// additive glow and a faint disc on the grass. The pool itself is computed in the ground and
// grass shaders from worldPos and flicker, see shade.js.
export class Lantern {
  constructor(playerGroup, cfg) {
    this.cfg = cfg;
    this.worldPos = new Vector3(); // centre of the light in the world, set each step by the player
    this.dim = 1; // drops when the player is hit, recovers toward 1
    this.lit = 1; // 1 burning, 0 out; eases toward litTarget
    this.litTarget = 1;
    this.flicker = 1; // the combined brightness this frame, for anything that wants to follow it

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
    if (d >= cfg.lanternRadius || this.lit < 0.5) return 0;
    return lerp(cfg.lanternDamageCentre, cfg.lanternDamageEdge, d / cfg.lanternRadius);
  }

  hit() {
    this.dim = this.cfg.lanternDimOnHit;
  }

  setLit(on) {
    this.litTarget = on ? 1 : 0;
  }

  // Visual update, every rendered frame.
  update(dt, time) {
    const cfg = this.cfg;
    this.dim = damp(this.dim, 1, 3, dt);
    this.lit = damp(this.lit, this.litTarget, this.litTarget > this.lit ? 2.5 : 1.5, dt);
    const f = 1 + cfg.lanternFlicker * (Math.sin(time * 13.1) * 0.5 + Math.sin(time * 7.7 + 1.3) * 0.3 + Math.sin(time * 31.3 + 0.7) * 0.2);
    const k = f * this.dim * this.lit;
    this.flicker = k;
    this.light.intensity = cfg.lanternIntensity * k; // never hidden: a change in the light count would recompile every shader
    this.light.distance = cfg.lanternDistance;
    this.glowMat.opacity = cfg.lanternGlowOpacity * k;
    this.discMat.opacity = cfg.lanternDiscOpacity * k;
    const fs = Math.max(0.001, Math.min(1.2, k));
    this.flame.scale.set(fs, fs * 1.6, fs);
    this.flameMat.color.set(cfg.flameColor).multiplyScalar(4 * fs);
    this.group.rotation.x = Math.sin(time * 2.1) * 0.04;
  }

  applyTunables() {
    const cfg = this.cfg;
    this.group.position.set(cfg.lanternSide, cfg.lanternHeight, cfg.lanternForward);
    this.disc.position.set(cfg.lanternSide, 0.03, cfg.lanternForward);
    this.disc.scale.setScalar(cfg.lanternDiscSize);
    this.glow.scale.setScalar(cfg.lanternGlowSize);
    this.light.distance = cfg.lanternDistance;
    this.light.decay = cfg.lanternDecay;
    this.light.color.set(cfg.lanternColor);
    this.glowMat.color.set(cfg.lanternColor);
    this.discMat.color.set(cfg.lanternColor);
  }
}
