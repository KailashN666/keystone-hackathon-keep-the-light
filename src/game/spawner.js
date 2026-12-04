import { Vector3 } from 'three';
import { clamp, lerp } from './util.js';
import { BRUTE, RUNNER, SHAMBLER } from './hollow.js';

const _v = new Vector3();

// Spawns Skelms on a ring around the player, pushed out until the point is just off screen.
// A moving player meets most of them ahead: running in a straight line runs into them. What
// spawns depends on the hour: Shamblers all night, packs of Runners from runnerFrom, a Brute
// every so many spawns from bruteFrom, and half as many again of everything from the Swell.
export class Spawner {
  constructor(cfg) {
    this.cfg = cfg;
    this.acc = 0;
    this.n = 0; // spawns so far this run
    this.lastBrute = 0; // the spawn number of the last Brute
    this.mercy = false; // set by the game for a night that begins more gently (mercy*)
    this.ease = 0; // seconds the rate is still eased (after NightNight Ma has burned)
  }

  reset() {
    this.acc = 0;
    this.n = 0;
    this.lastBrute = 0;
    this.ease = 0;
  }

  // Spawns per second at this point of the night: a low grace rate for the first seconds, so the
  // first minute teaches instead of kills, then linear from start to end, times the Swell.
  rate(elapsed) {
    const cfg = this.cfg;
    const slow = (this.mercy && elapsed < cfg.mercyMinute ? cfg.mercySlow : 1) * (this.ease > 0 ? cfg.maSpawnEase : 1);
    if (elapsed < (this.mercy ? cfg.mercyGrace : cfg.spawnGraceTime)) return cfg.spawnGraceRate * slow;
    const r = lerp(cfg.spawnRateStart, cfg.spawnRateEnd, clamp(elapsed / cfg.nightLength, 0, 1)) * slow;
    return elapsed >= cfg.swellFrom ? r * cfg.swellRate : r;
  }

  step(dt, elapsed, camera, player, hollow) {
    if (this.ease > 0) this.ease -= dt;
    this.acc += this.rate(elapsed) * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      this.spawnNext(elapsed, camera, player, hollow);
    }
  }

  // The mix: which kind this spawn is.
  spawnNext(elapsed, camera, player, hollow) {
    const cfg = this.cfg;
    this.n++;
    if (elapsed >= cfg.bruteFrom) {
      const t = clamp((elapsed - cfg.bruteFrom) / Math.max(1, cfg.nightLength - cfg.bruteFrom), 0, 1);
      const every = Math.max(1, Math.round(lerp(cfg.bruteEveryStart, cfg.bruteEveryEnd, t)));
      if (this.n - this.lastBrute >= every) {
        this.lastBrute = this.n;
        this.spawnOne(camera, player, hollow, BRUTE, this.angle(player), 0, 0);
        return;
      }
    }
    if (elapsed >= cfg.runnerFrom) {
      const chance = elapsed >= cfg.swellFrom ? cfg.runnerPackChanceSwell : cfg.runnerPackChance;
      if (Math.random() < chance) {
        // a pack: the same point on the ring, a couple of metres apart
        const a = this.angle(player);
        const size = Math.max(1, cfg.runnerPackSize | 0);
        for (let k = 0; k < size; k++) {
          this.spawnOne(camera, player, hollow, RUNNER, a, (k % 2 === 0 ? 1 : -1) * (0.9 + (k >> 1) * 1.6), (k >> 1) * 1.2);
        }
        return;
      }
    }
    this.spawnOne(camera, player, hollow, SHAMBLER, this.angle(player), 0, 0);
  }

  // Where on the ring: ahead of a moving player most of the time, anywhere otherwise.
  angle(player) {
    const cfg = this.cfg;
    const speed = Math.sqrt(player.vx * player.vx + player.vz * player.vz);
    if (speed > cfg.spawnBiasSpeed && Math.random() < cfg.spawnBias) {
      const arc = (cfg.spawnBiasArc * Math.PI) / 180;
      return Math.atan2(player.vz, player.vx) + (Math.random() * 2 - 1) * arc;
    }
    return Math.random() * 6.283;
  }

  // One skelm at angle a on the ring, side metres along the ring and out metres further.
  spawnOne(camera, player, hollow, kind, a, side, out) {
    const cfg = this.cfg;
    if (hollow.count >= cfg.spawnMax) return false;
    const px = player.pos.x, pz = player.pos.z;
    const ca = Math.cos(a), sa = Math.sin(a);
    let x = px, z = pz;
    for (let k = 0; k < 5; k++) {
      const r = cfg.spawnRadius + k * cfg.spawnRadiusStep;
      x = px + ca * r;
      z = pz + sa * r;
      if (this.offScreen(x, z, camera)) break;
    }
    hollow.spawn(x + ca * out - sa * side, z + sa * out + ca * side, px, pz, kind);
    return true;
  }

  // True when a skelm standing there would be outside the view, with a small margin.
  offScreen(x, z, camera) {
    _v.set(x, 1.2, z).applyMatrix4(camera.matrixWorldInverse);
    if (_v.z > -0.1) return true; // behind the camera
    _v.set(x, 1.2, z).project(camera);
    return Math.abs(_v.x) > 1.12 || Math.abs(_v.y) > 1.12;
  }

  // The debug button: n Shamblers anywhere on the ring.
  spawnMany(n, camera, player, hollow) {
    for (let k = 0; k < n; k++) if (!this.spawnOne(camera, player, hollow, SHAMBLER, Math.random() * 6.283, 0, 0)) break;
  }
}
