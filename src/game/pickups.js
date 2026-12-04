import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Points } from 'three';
import { createEmberMaterial } from './particles.js';

const FREE = 0, RESTING = 1, PULLED = 2;

// Embers left on the ground by the dead. They rest and pulse; within the pull radius of the light
// they fly to the player, leaving a short trail, and are counted: embers are the experience of a
// run. The pull reaches a little past the light itself, so whatever dies in it feeds the player.
export class Pickups {
  constructor(scene, cfg) {
    this.cfg = cfg;
    const n = (this.capacity = 400);
    this.x = new Float32Array(n);
    this.z = new Float32Array(n);
    this.phase = new Float32Array(n);
    this.state = new Uint8Array(n);
    this.pos = new Float32Array(n * 3);
    this.data = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) this.pos[i * 3 + 1] = -1000;
    this.cursor = 0;
    this.count = 0;
    const geo = new BufferGeometry();
    this.posAttr = new Float32BufferAttribute(this.pos, 3);
    this.posAttr.setUsage(DynamicDrawUsage);
    this.dataAttr = new Float32BufferAttribute(this.data, 3);
    this.dataAttr.setUsage(DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('aData', this.dataAttr);
    this.material = createEmberMaterial(cfg.emberColor, cfg.emberHotColor, cfg.emberIntensity);
    this.points = new Points(geo, this.material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  setScale(pxPerMetre) {
    this.material.uniforms.uScale.value = pxPerMetre;
  }

  // flying: the ember takes flight at once, wherever the light is (NightNight Ma's embers).
  drop(x, z, flying) {
    const i = this.cursor;
    this.cursor = i + 1 === this.capacity ? 0 : i + 1;
    if (this.state[i] === FREE) this.count++;
    this.state[i] = flying ? PULLED : RESTING;
    this.x[i] = x;
    this.z[i] = z;
    this.phase[i] = Math.random() * 6.283;
  }

  // lightPos is the centre of the lantern's light and pull the distance from it within which an
  // ember takes flight. onCollect() once per ember that arrives; onTrail(x, y, z) along the
  // flight of each.
  step(dt, time, playerPos, lightPos, pull, onCollect, onTrail) {
    const cfg = this.cfg;
    const { x, z, state, pos, data, phase } = this;
    const px = playerPos.x, pz = playerPos.z;
    const lx = lightPos.x, lz = lightPos.z, pull2 = pull * pull;
    const speed = cfg.emberPullSpeed * dt, collect = cfg.emberCollectRadius;
    const trailChance = speed / 0.22; // about one spark every 22 cm flown, whatever the time scale
    for (let i = 0; i < this.capacity; i++) {
      if (state[i] === FREE) continue;
      const k = i * 3;
      const dx = px - x[i], dz = pz - z[i];
      const d = Math.sqrt(dx * dx + dz * dz) + 1e-6;
      if (state[i] === RESTING) {
        const ex = lx - x[i], ez = lz - z[i];
        if (ex * ex + ez * ez < pull2) state[i] = PULLED;
      }
      if (state[i] === PULLED) {
        if (d <= Math.max(speed, collect)) {
          // freed before the count goes up: an ember is collected once
          state[i] = FREE;
          this.count--;
          pos[k + 1] = -1000;
          data[k + 1] = 0;
          onCollect();
          continue;
        }
        x[i] += (dx / d) * speed;
        z[i] += (dz / d) * speed;
        if (onTrail && Math.random() < trailChance) onTrail(x[i], 0.6, z[i]);
      }
      const pulled = state[i] === PULLED;
      pos[k] = x[i];
      pos[k + 1] = pulled ? 0.6 : 0.18 + Math.sin(time * 3 + phase[i]) * 0.05;
      pos[k + 2] = z[i];
      data[k] = pulled ? 0.18 : 0.12;
      data[k + 1] = pulled ? 1 : 0.7 + 0.3 * Math.sin(time * 5 + phase[i]);
      data[k + 2] = pulled ? 1 : 0.7;
    }
    this.posAttr.needsUpdate = true;
    this.dataAttr.needsUpdate = true;
    this.material.uniforms.uFogNear.value = cfg.fogNear;
    this.material.uniforms.uFogFar.value = cfg.fogFar;
  }

  clear() {
    this.state.fill(FREE);
    this.count = 0;
    for (let i = 0; i < this.capacity; i++) {
      this.pos[i * 3 + 1] = -1000;
      this.data[i * 3 + 1] = 0;
    }
    this.posAttr.needsUpdate = true;
    this.dataAttr.needsUpdate = true;
  }
}
