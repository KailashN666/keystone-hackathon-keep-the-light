import { CircleGeometry, Color, Euler, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { MA_EYES, buildMaBody, createMaMaterial } from './hollowMesh.js';
import { dampAngle, radialSprite } from './util.js';

export const MA = 3; // her kind on the bus, after Shambler 0, Runner 1 and Brute 2
const BRUTE_EYES = 6; // where the Brute's red starts in the table of eye colours (hollow.js)
const _m = new Matrix4();
const _b = new Matrix4();
const _p = new Vector3();
const _q = new Quaternion();
const _s = new Vector3();
const _e = new Euler();
const _v = new Vector3();

// NightNight Ma: the one great skelm of the night. The skelm body at four times its size with
// a wide skirt that spreads over the ground, nine eyes at different heights in the Brute's red,
// a faint violet rim, mist at her hem and a wide soft shadow under her. She is not one of the
// pool: there is one of her, she walks straight at the player, slowly, and only what the game
// says burns her does (game.js, maStep). Her skirt's lowest edge stays a few centimetres off
// the ground and she never leans, so it never fights with it.
export class Ma {
  constructor(scene, cfg, lightU, eyeMaterial, eyeRGB) {
    this.cfg = cfg;
    this.eyeRGB = eyeRGB;
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.hp = 0;
    this.hpMax = 1;
    this.alive = false; // walking the veld
    this.dying = 0; // 1 falling to 0 while she burns away
    this.heat = 0; // 0 dark to 1 alight, as a skelm's
    this.hold = 0; // seconds Frost still holds her
    this.kx = 0; // a throw in progress: a velocity and the time it still lasts
    this.kz = 0;
    this.kt = 0;
    this.touchCd = 0;
    this.shedCd = 0;
    this.mistAcc = 0;
    this.burstAcc = 0;
    this.dist = Infinity; // metres to the player, as of her last step
    this.onTouch = null; // (x, z) she touched the player
    this.onShed = null; // (x, z) a Shambler leaves her hem there
    this.onMist = null; // (x, z) a wisp of mist at her hem
    this.onBurst = null; // (x, z, scale) fire breaks out of her as she burns away

    this.material = createMaMaterial(cfg, lightU);
    this.body = new InstancedMesh(buildMaBody(), this.material, 1);
    this.body.setColorAt(0, new Color(0, 0, 0)); // heat, frost and a number of her own, as the skelms carry
    this.bodyCol = this.body.instanceColor.array;
    // her eyes share the skelms' eye material, so they flicker and bloom exactly as theirs do
    this.eyes = new InstancedMesh(new SphereGeometry(1, 8, 6), eyeMaterial, MA_EYES.length);
    for (let k = 0; k < MA_EYES.length; k++) this.eyes.setColorAt(k, new Color(0, 0, 0));
    this.eyeCol = this.eyes.instanceColor.array;
    const disc = new CircleGeometry(1, 40);
    disc.rotateX(-Math.PI / 2);
    this.shadow = new Mesh(disc, new MeshBasicMaterial({
      map: radialSprite(64, 1.3), color: new Color(0, 0, 0), transparent: true, depthWrite: false, opacity: cfg.hollowShadow,
    }));
    this.shadow.renderOrder = 1; // with the skelms' own discs: before the mist and everything that glows
    for (const mesh of [this.body, this.eyes, this.shadow]) {
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
    }
  }

  reset() {
    this.alive = false;
    this.dying = 0;
    this.heat = 0;
    this.hold = 0;
    this.kt = 0;
    this.dist = Infinity;
    this.body.visible = false;
    this.eyes.visible = false;
    this.shadow.visible = false;
  }

  // She appears at x, z, facing (and walking toward) fx, fz, with this much health.
  arrive(x, z, fx, fz, health) {
    const cfg = this.cfg;
    this.x = x;
    this.z = z;
    this.yaw = Math.atan2(fx - x, fz - z);
    this.hp = this.hpMax = Math.max(1, health);
    this.alive = true;
    this.dying = 0;
    this.heat = 0;
    this.hold = 0;
    this.kt = 0;
    this.touchCd = 1;
    this.shedCd = cfg.maShedEvery;
    this.mistAcc = 0;
    const dx = fx - x, dz = fz - z;
    this.dist = Math.sqrt(dx * dx + dz * dz);
  }

  // Thrown dist metres away from cx, cz over time seconds; she is never stunned.
  thrown(cx, cz, dist, time) {
    const dx = this.x - cx, dz = this.z - cz;
    const d = Math.sqrt(dx * dx + dz * dz) + 1e-4;
    const t = Math.max(0.05, time);
    this.kx = ((dx / d) * dist) / t;
    this.kz = ((dz / d) * dist) / t;
    this.kt = t;
  }

  // One fixed step of a run. dps is everything that burns her this step; canTouch is false
  // while the upgrade cards are up. Returns true when her health is gone.
  step(dt, player, canTouch, dps) {
    const cfg = this.cfg;
    const px = player.pos.x, pz = player.pos.z;
    let dx = px - this.x, dz = pz - this.z;
    let d = Math.sqrt(dx * dx + dz * dz) + 1e-6;
    if (this.touchCd > 0) this.touchCd -= dt;
    const thrown = this.kt > 0, held = this.hold > 0;
    if (thrown) {
      const t = Math.min(dt, this.kt);
      this.x += this.kx * t;
      this.z += this.kz * t;
      this.kt -= dt;
    } else if (held) {
      this.hold -= dt;
    } else {
      // straight at the player, slowly, stopping just short of standing on them
      const stop = cfg.maReach * 0.8;
      if (d > stop) {
        const s = Math.min(cfg.maSpeed * dt, d - stop);
        this.x += (dx / d) * s;
        this.z += (dz / d) * s;
      }
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 1.5, dt);
      // every few seconds a Shambler leaves her hem, on the side the player is
      this.shedCd -= dt;
      if (this.shedCd <= 0) {
        this.shedCd = cfg.maShedEvery;
        const a = Math.atan2(dz, dx) + (Math.random() * 2 - 1) * 1.2;
        if (this.onShed) this.onShed(this.x + Math.cos(a) * cfg.maSkirt, this.z + Math.sin(a) * cfg.maSkirt);
      }
    }
    dx = px - this.x;
    dz = pz - this.z;
    d = Math.sqrt(dx * dx + dz * dz) + 1e-6;
    this.dist = d;
    if (canTouch && this.touchCd <= 0 && !thrown && !held && d < cfg.maReach && player.alive) {
      this.touchCd = cfg.maTouchCooldown;
      if (this.onTouch) this.onTouch(this.x, this.z);
    }
    // burning shows as it does on any skelm: fire climbs from the hem and the hands
    if (dps > 0) {
      this.heat = Math.min(1, this.heat + dt / Math.max(0.05, cfg.igniteTime));
      this.hp -= dps * dt;
    } else if (this.heat > 0) {
      this.heat = Math.max(0, this.heat - dt * 1.5);
    }
    // mist at her hem
    this.mistAcc += cfg.maMist * dt;
    while (this.mistAcc >= 1) {
      this.mistAcc -= 1;
      const a = Math.random() * 6.283, r = cfg.maSkirt * (0.85 + 0.35 * Math.random());
      if (this.onMist) this.onMist(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r);
    }
    return this.hp <= 0;
  }

  // The dawn's line of sunlight (see Hollow.sunrise): within band metres ahead of it she
  // catches; once it has passed her she burns away. Returns true at that moment.
  sunrise(cx, cz, ex, ez, front, band) {
    if (!this.alive) return false;
    const u = (this.x - cx) * ex + (this.z - cz) * ez - front;
    if (u >= 0) {
      this.end();
      return true;
    }
    if (u > -band) this.heat = Math.max(this.heat, 1 + u / band);
    return false;
  }

  // Her end, by the lantern or by the sun: she burns away over maDissolveTime.
  end() {
    if (!this.alive) return;
    this.alive = false;
    this.hp = 0;
    this.dying = 1;
    this.burstAcc = 1;
    this.dist = Infinity;
  }

  // One fixed step of her burning away, in any state of the game.
  fade(dt) {
    if (this.dying <= 0) return;
    const cfg = this.cfg;
    this.dying = Math.max(0, this.dying - dt / Math.max(0.2, cfg.maDissolveTime));
    this.burstAcc += dt * 9;
    while (this.burstAcc >= 1) {
      this.burstAcc -= 1;
      const a = Math.random() * 6.283, r = Math.random() * cfg.maSkirt * this.dying;
      if (this.onBurst) this.onBurst(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r, 1.2 + 2.2 * Math.random() * this.dying);
    }
  }

  // Every rendered frame: her place, her slow sway, her eyes, her shadow. time is the clock the
  // skelms sway to, radius the lantern's reach, figure where the player stands.
  update(time, radius, figure) {
    const cfg = this.cfg;
    const show = this.alive || this.dying > 0;
    this.body.visible = show;
    this.eyes.visible = show;
    this.shadow.visible = show && cfg.hollowShadow > 0;
    if (!show) return;
    const u = this.material.uniforms;
    u.uTime.value = time;
    u.uRadius.value = radius;
    u.uCut.value.set(figure.x, 1.1, figure.z);
    const left = this.alive ? 1 : this.dying;
    const size = this.alive ? 1 : 0.3 + 0.7 * left * left; // burning away she shrinks, and sinks
    const s = cfg.maScale * size;
    const held = this.hold > 0;
    // upright always: only a slow turn of the whole body, the rest of her sway is in the shader
    _e.set(0, this.yaw + (held ? 0 : 0.05 * Math.sin(time * 0.4)), 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(this.x, 0.02 - (1 - left) * 1.5, this.z);
    _s.set(s, s, s);
    _b.compose(_p, _q, _s);
    this.body.setMatrixAt(0, _b);
    this.body.instanceMatrix.needsUpdate = true;
    this.bodyCol[0] = this.alive ? this.heat : 1 + cfg.deathFlash * left;
    this.bodyCol[1] = held ? Math.min(1, this.hold * 2) : 0;
    this.bodyCol[2] = 1.7;
    this.body.instanceColor.needsUpdate = true;
    // The eyes ride the body's own sway (the same sums as the vertex shader's), so they stay on
    // her face and chest; each flickers to its own rhythm.
    const ph = this.x * 0.37 + this.z * 0.51;
    const r0 = cfg.maEyeRadius * size;
    const er = this.eyeRGB[BRUTE_EYES], eg = this.eyeRGB[BRUTE_EYES + 1], eb = this.eyeRGB[BRUTE_EYES + 2];
    for (let k = 0; k < MA_EYES.length; k++) {
      const eye = MA_EYES[k];
      const y = eye[1];
      const h = Math.min(1, Math.max(0, y * 0.45)), hh = h * h;
      const sx = Math.sin(time * 1.3 + ph) * 0.05 * hh + Math.sin(time * 4.3 + ph + y * 3) * 0.015 * h;
      const sz = Math.cos(time * 1.1 + ph * 1.7) * 0.04 * hh + Math.sin(time * 3.7 + ph * 2.3 + y * 2.5) * 0.015 * h;
      _v.set(eye[0] + sx, y, eye[2] + sz).applyMatrix4(_b);
      const r = r0 * eye[3];
      _m.makeScale(r, r, r).setPosition(_v);
      this.eyes.setMatrixAt(k, _m);
      const f = (held ? 0.12 : 1 + cfg.eyeFlicker * Math.sin(time * (2.1 + k * 0.53) + k * 2.4) * Math.sin(time * (0.9 + k * 0.21) + k)) * left;
      const j = k * 3;
      this.eyeCol[j] = er * f;
      this.eyeCol[j + 1] = eg * f;
      this.eyeCol[j + 2] = eb * f;
    }
    this.eyes.instanceMatrix.needsUpdate = true;
    this.eyes.instanceColor.needsUpdate = true;
    const sr = cfg.maShadow * 0.5 * size;
    this.shadow.position.set(this.x, 0.025, this.z);
    this.shadow.scale.set(sr, 1, sr);
  }

  applyTunables() {
    const cfg = this.cfg;
    const u = this.material.uniforms;
    u.uBodyColor.value.set(cfg.hollowBodyColor);
    u.uRimColor.value.set(cfg.maRimColor);
    u.uRimStrength.value = cfg.maRim;
    u.uWarmStrength.value = cfg.hollowWarmStrength;
    u.uIgniteGlow.value = cfg.igniteGlow;
    u.uFireHot.value.set(cfg.igniteHot);
    u.uFireCool.value.set(cfg.igniteCool);
    u.uFrostColor.value.set(cfg.frostColor);
    this.shadow.material.opacity = cfg.hollowShadow;
  }
}
