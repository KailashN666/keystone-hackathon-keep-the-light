import { AdditiveBlending, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Points, ShaderMaterial } from 'three';
import { lerp } from './util.js';

// Soft round points sized in metres, faded by the fog, drawn additively. HDR colours bloom.
const EMBER_VERT = /* glsl */ `
attribute vec3 aData;
uniform float uScale;
uniform float uFogNear;
uniform float uFogFar;
varying float vAlpha;
varying float vHeat;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float depth = -mvPosition.z;
  float fog = smoothstep(uFogNear, uFogFar, depth);
  vAlpha = aData.y * (1.0 - fog);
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

export function createEmberMaterial(cool, hot, intensity) {
  return new ShaderMaterial({
    uniforms: {
      uScale: { value: 1 },
      uFogNear: { value: 20 },
      uFogFar: { value: 60 },
      uColorCool: { value: new Color(cool) },
      uColorHot: { value: new Color(hot) },
      uIntensity: { value: intensity },
    },
    vertexShader: EMBER_VERT,
    fragmentShader: EMBER_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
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
      data[k + 1] = Math.min(1, t * 8) * (1 - t);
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

// Embers everywhere (denser near the lantern), death bursts, embers shed by burning Hollow,
// and dust motes in the glow.
export class Particles {
  constructor(scene, cfg) {
    this.cfg = cfg;
    this.emberMat = createEmberMaterial(cfg.emberColor, cfg.emberHotColor, cfg.emberIntensity);
    this.embers = new ParticleSystem(scene, 1400, this.emberMat, 0.25, 0.6);
    this.dustMat = createEmberMaterial('#9a7a58', '#e8c8a0', 1.4);
    this.dust = new ParticleSystem(scene, 360, this.dustMat, 0.02, 1.5);
    this.ambientAcc = 0;
    this.dustAcc = 0;
  }

  // Pixels per metre at one metre of depth, from the render height and the camera's field of view.
  setScale(pxPerMetre) {
    this.emberMat.uniforms.uScale.value = pxPerMetre;
    this.dustMat.uniforms.uScale.value = pxPerMetre;
  }

  burst(x, z, scale) {
    const cfg = this.cfg;
    const n = Math.round(lerp(cfg.burstMin, cfg.burstMax, Math.random()));
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283;
      const r = Math.random() * 0.4 * scale;
      const sp = 0.4 + Math.random() * 1.8;
      this.embers.emit(
        x + Math.cos(a) * r, 0.3 + Math.random() * 1.9 * scale, z + Math.sin(a) * r,
        Math.cos(a) * sp, 1.2 + Math.random() * 2.4, Math.sin(a) * sp,
        0.7 + Math.random() * 0.8, 0.06 + Math.random() * 0.07, 0.5 + Math.random() * 0.5
      );
    }
  }

  shed(x, y, z) {
    this.embers.emit(x, y, z, (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.6, 0.05 + Math.random() * 0.04, 0.4 + Math.random() * 0.6);
  }

  ambient(cx, cz, rMin, rMax) {
    const a = Math.random() * 6.283;
    const r = rMin + (rMax - rMin) * Math.sqrt(Math.random());
    this.embers.emit(
      cx + Math.cos(a) * r, 0.05 + Math.random() * 0.6, cz + Math.sin(a) * r,
      (Math.random() - 0.5) * 0.3, 0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3,
      2.5 + Math.random() * 2.5, 0.035 + Math.random() * 0.04, 0.3 + Math.random() * 0.6
    );
  }

  step(dt, time, playerPos, lanternPos, lit) {
    const cfg = this.cfg;
    this.ambientAcc += cfg.ambientEmberRate * dt;
    while (this.ambientAcc >= 1) {
      this.ambientAcc -= 1;
      if (lit && Math.random() < 0.65) this.ambient(lanternPos.x, lanternPos.z, 0.3, 3.6);
      else this.ambient(playerPos.x, playerPos.z, 4, 24);
    }
    if (lit) {
      this.dustAcc += cfg.dustRate * dt;
      while (this.dustAcc >= 1) {
        this.dustAcc -= 1;
        const a = Math.random() * 6.283;
        const r = 0.3 + 3.2 * Math.sqrt(Math.random());
        const size = cfg.dustSize * (0.6 + Math.random() * 0.8);
        this.dust.emit(
          lanternPos.x + Math.cos(a) * r, 0.2 + Math.random() * 1.8, lanternPos.z + Math.sin(a) * r,
          (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.2,
          3 + Math.random() * 3, size, Math.random()
        );
      }
    }
    this.embers.step(dt, time, 0.35);
    this.dust.step(dt, time, 0.12);
    this.emberMat.uniforms.uFogNear.value = cfg.fogNear;
    this.emberMat.uniforms.uFogFar.value = cfg.fogFar;
    this.dustMat.uniforms.uFogNear.value = cfg.fogNear;
    this.dustMat.uniforms.uFogFar.value = cfg.fogFar;
  }

  clear() {
    this.embers.clear();
    this.dust.clear();
  }

  applyTunables() {
    const cfg = this.cfg;
    this.emberMat.uniforms.uColorCool.value.set(cfg.emberColor);
    this.emberMat.uniforms.uColorHot.value.set(cfg.emberHotColor);
    this.emberMat.uniforms.uIntensity.value = cfg.emberIntensity;
  }
}
