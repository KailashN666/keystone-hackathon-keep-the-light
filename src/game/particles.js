import { AdditiveBlending, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Points, ShaderMaterial } from 'three';
import { lerp } from './util.js';

// Soft round points sized in metres, faded by the fog, drawn additively. HDR colours bloom.
// With LIT defined a point shows only where the lantern's light falls on it: dust is seen by
// the light, it does not glow, so it never hangs lit in the dark where the lantern used to be.
const EMBER_VERT = /* glsl */ `
attribute vec3 aData;
uniform float uScale;
uniform float uFogNear;
uniform float uFogFar;
#ifdef LIT
uniform vec3 uLantern;
uniform float uPoolReach;
uniform float uLanternPower;
#endif
varying float vAlpha;
varying float vHeat;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float depth = -mvPosition.z;
  float fog = smoothstep(uFogNear, uFogFar, depth);
  vAlpha = aData.y * (1.0 - fog);
#ifdef LIT
  float ld = distance(position.xz, uLantern.xz);
  vAlpha *= (1.0 - smoothstep(uPoolReach * 0.4, uPoolReach * 0.8, ld)) * min(uLanternPower, 1.5);
#endif
  vHeat = aData.z;
  gl_PointSize = clamp(aData.x * uScale / max(depth, 0.1), 0.0, 64.0);
  gl_Position = projectionMatrix * mvPosition;
}`;
const EMBER_FRAG = /* glsl */ `
uniform vec3 uColorCool;
uniform vec3 uColorHot;
uniform float uIntensity;
varying float vAlpha;
varying float vHeat;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float a = (1.0 - d) * (1.0 - d);
  vec3 col = mix(uColorCool, uColorHot, vHeat) * uIntensity;
  gl_FragColor = vec4(col, a * vAlpha);
}`;

// lightU, when given, makes the points lit by the lantern (see above); it is the shared set of
// light uniforms from shade.js.
export function createEmberMaterial(cool, hot, intensity, lightU) {
  const uniforms = {
    uScale: { value: 1 },
    uFogNear: { value: 20 },
    uFogFar: { value: 60 },
    uColorCool: { value: new Color(cool) },
    uColorHot: { value: new Color(hot) },
    uIntensity: { value: intensity },
  };
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: EMBER_VERT,
    fragmentShader: EMBER_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  if (lightU) {
    uniforms.uLantern = lightU.uLantern;
    uniforms.uPoolReach = lightU.uPoolReach;
    uniforms.uLanternPower = lightU.uLanternPower;
    mat.defines = { LIT: '' };
  }
  return mat;
}

// A fixed pool of points. Slots are recycled oldest first, so emitting never allocates.
export class ParticleSystem {
  constructor(scene, capacity, material, rise, drag) {
    this.capacity = capacity;
    this.rise = rise; // upward acceleration
    this.drag = drag; // horizontal damping per second
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.data = new Float32Array(capacity * 3); // size, alpha, heat
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.size0 = new Float32Array(capacity);
    this.cursor = 0;
    for (let i = 0; i < capacity; i++) this.pos[i * 3 + 1] = -1000;
    const geo = new BufferGeometry();
    this.posAttr = new Float32BufferAttribute(this.pos, 3);
    this.posAttr.setUsage(DynamicDrawUsage);
    this.dataAttr = new Float32BufferAttribute(this.data, 3);
    this.dataAttr.setUsage(DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('aData', this.dataAttr);
    this.points = new Points(geo, material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, life, size, heat) {
    const i = this.cursor;
    this.cursor = i + 1 === this.capacity ? 0 : i + 1;
    const k = i * 3;
    this.pos[k] = x;
    this.pos[k + 1] = y;
    this.pos[k + 2] = z;
    this.vel[k] = vx;
    this.vel[k + 1] = vy;
    this.vel[k + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.size0[i] = size;
    this.data[k] = size;
    this.data[k + 1] = 0;
    this.data[k + 2] = heat;
  }

  step(dt, time, sway) {
    const { pos, vel, data, life, maxLife, size0 } = this;
    const damp = Math.max(0, 1 - this.drag * dt);
    for (let i = 0; i < this.capacity; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const k = i * 3;
      if (life[i] <= 0) {
        pos[k + 1] = -1000;
        data[k + 1] = 0;
        continue;
      }
      const t = 1 - life[i] / maxLife[i];
      vel[k + 1] += this.rise * dt;
      vel[k] = vel[k] * damp + Math.sin(time * 1.7 + i) * sway * dt;
      vel[k + 2] = vel[k + 2] * damp + Math.cos(time * 1.3 + i * 0.7) * sway * dt;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      data[k] = size0[i] * (0.7 + 0.3 * (1 - t));
      // full brightness a sixth of a second after birth, whatever the lifetime, then a slow fade
      data[k + 1] = Math.min(1, (maxLife[i] - life[i]) * 6) * (1 - t);
    }
    this.posAttr.needsUpdate = true;
    this.dataAttr.needsUpdate = true;
  }

  clear() {
    this.life.fill(0);
    for (let i = 0; i < this.capacity; i++) {
      this.pos[i * 3 + 1] = -1000;
      this.data[i * 3 + 1] = 0;
    }
    this.posAttr.needsUpdate = true;
    this.dataAttr.needsUpdate = true;
  }
}

// Embers everywhere (denser near the lantern), death bursts, embers shed by burning Skelms, the
// trail of a collected ember, pale shards from the frozen, and dust motes in the glow.
export class Particles {
  constructor(scene, cfg, lightU) {
    this.cfg = cfg;
    this.emberMat = createEmberMaterial(cfg.emberColor, cfg.emberHotColor, cfg.emberIntensity);
    this.embers = new ParticleSystem(scene, 1400, this.emberMat, 0.25, 0.6);
    this.dustMat = createEmberMaterial('#9a7a58', '#e8c8a0', 1.4, lightU);
    this.dust = new ParticleSystem(scene, 360, this.dustMat, 0.02, 1.5);
    this.shardMat = createEmberMaterial('#8fc4ff', '#f2fbff', 2.6);
    this.shards = new ParticleSystem(scene, 320, this.shardMat, -1.2, 0.8);
    this.ambientAcc = 0;
    this.dustAcc = 0;
  }

  // Pixels per metre at one metre of depth, from the render height and the camera's field of view.
  setScale(pxPerMetre) {
    this.emberMat.uniforms.uScale.value = pxPerMetre;
    this.dustMat.uniforms.uScale.value = pxPerMetre;
    this.shardMat.uniforms.uScale.value = pxPerMetre;
  }

  // The burst of a death: embers, or pale shards when the skelm died frozen.
  burst(x, z, scale, pale) {
    const cfg = this.cfg;
    const sys = pale ? this.shards : this.embers;
    const n = Math.round(lerp(cfg.burstMin, cfg.burstMax, Math.random()) * Math.min(2, Math.max(0.6, scale)));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283;
      const r = Math.random() * 0.4 * scale;
      const sp = 0.4 + Math.random() * 1.8;
      sys.emit(
        x + Math.cos(a) * r, 0.3 + Math.random() * 1.9 * scale, z + Math.sin(a) * r,
        Math.cos(a) * sp, 1.2 + Math.random() * 2.4, Math.sin(a) * sp,
        0.7 + Math.random() * 0.8, 0.06 + Math.random() * 0.07, 0.5 + Math.random() * 0.5
      );
    }
    if (pale) return;
    // and a burst of fire: a few big flames that leap up and are gone
    const flames = 6 + Math.floor(Math.random() * 5);
    const big = Math.min(1.6, Math.max(0.8, scale));
    for (let k = 0; k < flames; k++) {
      const a = Math.random() * 6.283;
      const r = Math.random() * 0.3 * scale;
      this.embers.emit(
        x + Math.cos(a) * r, 0.2 + Math.random() * 1.2 * scale, z + Math.sin(a) * r,
        Math.cos(a) * 0.5, 2.2 + Math.random() * 1.8, Math.sin(a) * 0.5,
        0.3 + Math.random() * 0.25, (0.16 + Math.random() * 0.12) * big, 0.25 + Math.random() * 0.35
      );
    }
  }

  shed(x, y, z) {
    this.embers.emit(x, y, z, (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.6, 0.06 + Math.random() * 0.05, 0.4 + Math.random() * 0.6);
  }

  // A wisp of pale mist low on the ground, at NightNight Ma's hem: it curls up and sinks again.
  mist(x, z) {
    this.shards.emit(
      x, 0.1 + Math.random() * 0.5, z,
      (Math.random() - 0.5) * 0.6, 0.7 + Math.random() * 0.6, (Math.random() - 0.5) * 0.6,
      0.8 + Math.random() * 0.7, 0.12 + Math.random() * 0.12, 0.1 + Math.random() * 0.25
    );
  }

  // A spark left behind by an ember flying to the player.
  trail(x, y, z) {
    this.embers.emit(x, y, z, 0, 0.3, 0, 0.3 + Math.random() * 0.15, 0.09, 0.9);
  }

  ambient(cx, cz, rMin, rMax, vx, vz, life) {
    const a = Math.random() * 6.283;
    const r = rMin + (rMax - rMin) * Math.sqrt(Math.random());
    this.embers.emit(
      cx + Math.cos(a) * r, 0.05 + Math.random() * 0.6, cz + Math.sin(a) * r,
      vx + (Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.6, vz + (Math.random() - 0.5) * 0.3,
      (2.5 + Math.random() * 2.5) * life, 0.035 + Math.random() * 0.04, 0.3 + Math.random() * 0.6
    );
  }

  // velX, velZ is the player's velocity: what is born in the light is born a little ahead of a
  // runner, drifts with them at first and lives a shorter life while they run, so the light's
  // sparks sit on the lantern and never hang as a bright cloud where it used to be.
  step(dt, time, playerPos, lanternPos, lit, velX, velZ, radius) {
    const cfg = this.cfg;
    const lead = 0.3;
    const life = velX * velX + velZ * velZ > 1 ? 0.4 : 1;
    const lx = lanternPos.x + velX * lead, lz = lanternPos.z + velZ * lead;
    this.ambientAcc += cfg.ambientEmberRate * dt;
    while (this.ambientAcc >= 1) {
      this.ambientAcc -= 1;
      if (lit && Math.random() < 0.65) this.ambient(lx, lz, 0.3, radius * 0.9, velX * 0.6, velZ * 0.6, life);
      else this.ambient(playerPos.x, playerPos.z, radius, 24, 0, 0, 1);
    }
    if (lit) {
      this.dustAcc += cfg.dustRate * dt;
      while (this.dustAcc >= 1) {
        this.dustAcc -= 1;
        const a = Math.random() * 6.283;
        const r = 0.3 + radius * 0.8 * Math.sqrt(Math.random());
        const size = cfg.dustSize * (0.6 + Math.random() * 0.8);
        this.dust.emit(
          lx + Math.cos(a) * r, 0.2 + Math.random() * 1.8, lz + Math.sin(a) * r,
          (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.2,
          3 + Math.random() * 3, size, Math.random()
        );
      }
    }
    this.embers.step(dt, time, 0.35);
    this.dust.step(dt, time, 0.12);
    this.shards.step(dt, time, 0.1);
    this.setFog(this.emberMat, cfg);
    this.setFog(this.dustMat, cfg);
    this.setFog(this.shardMat, cfg);
  }

  setFog(mat, cfg) {
    mat.uniforms.uFogNear.value = cfg.fogNear;
    mat.uniforms.uFogFar.value = cfg.fogFar;
  }

  clear() {
    this.embers.clear();
    this.dust.clear();
    this.shards.clear();
  }

  applyTunables() {
    const cfg = this.cfg;
    this.emberMat.uniforms.uColorCool.value.set(cfg.emberColor);
    this.emberMat.uniforms.uColorHot.value.set(cfg.emberHotColor);
    this.emberMat.uniforms.uIntensity.value = cfg.emberIntensity;
  }
}
