import { Vector3 } from 'three';
import { clamp, lerp } from './util.js';

const _v = new Vector3();

// Spawns Hollow on a ring around the player, pushed out until the point is just off screen.
export class Spawner {
  constructor(cfg) {
    this.cfg = cfg;
    this.acc = 0;
  }

  reset() {
    this.acc = 0;
  }

  // Spawns per second at this point of the night: a low grace rate for the first seconds, so the
  // first minute teaches instead of kills, then linear from start to end.
  rate(elapsed) {
    const cfg = this.cfg;
    if (elapsed < cfg.spawnGraceTime) return cfg.spawnGraceRate;
    return lerp(cfg.spawnRateStart, cfg.spawnRateEnd, clamp(elapsed / cfg.nightLength, 0, 1));
  }

  step(dt, elapsed, camera, player, hollow) {
    this.acc += this.rate(elapsed) * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.spawnOne(camera, player, hollow);
    }
  }

  spawnOne(camera, player, hollow) {
    const cfg = this.cfg;
    if (hollow.count >= cfg.spawnMax) return false;
    const px = player.pos.x, pz = player.pos.z;
    const a = Math.random() * 6.283;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x = px + ca * cfg.spawnRadius;
    let z = pz + sa * cfg.spawnRadius;
    for (let k = 0; k < 5; k++) {
      const r = cfg.spawnRadius + k * cfg.spawnRadiusStep;
      x = px + ca * r;
      z = pz + sa * r;
      if (this.offScreen(x, z, camera)) break;
    }
    hollow.spawn(x, z, px, pz);
    return true;
  }

  // True when a Hollow standing there would be outside the view, with a small margin.
  offScreen(x, z, camera) {
    _v.set(x, 1.2, z).applyMatrix4(camera.matrixWorldInverse);
    if (_v.z > -0.1) return true; // behind the camera
    _v.set(x, 1.2, z).project(camera);
    return Math.abs(_v.x) > 1.12 || Math.abs(_v.y) > 1.12;
  }

  spawnMany(n, camera, player, hollow) {
    for (let k = 0; k < n; k++) if (!this.spawnOne(camera, player, hollow)) break;
  }
}
