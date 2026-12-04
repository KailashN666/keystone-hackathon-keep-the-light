import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Grid } from './grid.js';
import { dampAngle, lerp } from './util.js';
import { HIDDEN, createHollowMeshes } from './hollowMesh.js';

const FREE = 0, ALIVE = 1, DYING = 2;

// The Hollow: a pool of typed arrays driving two instanced meshes (bodies and eyes).
export class Hollow {
  constructor(scene, cfg, lightU) {
    this.cfg = cfg;
    const n = (this.capacity = cfg.spawnMax);
    this.x = new Float32Array(n);
    this.z = new Float32Array(n);
    this.vx = new Float32Array(n);
    this.vz = new Float32Array(n);
    this.hp = new Float32Array(n);
    this.scale = new Float32Array(n);
    this.phase = new Float32Array(n);
    this.wander = new Float32Array(n);
    this.yaw = new Float32Array(n);
    this.hit = new Float32Array(n);
    this.dissolve = new Float32Array(n);
    this.state = new Uint8Array(n);
    this.free = new Int32Array(n);
    for (let i = 0; i < n; i++) this.free[i] = n - 1 - i;
    this.freeTop = n;
    this.alive = 0; // alive, not yet dissolving
    // 'hunt' chases the player, 'ambient' drifts at the edge of the light, 'flee' backs away
    // from it (the first seconds of a run), 'still' only sways
    this.mode = 'ambient';
    this.grid = new Grid(n, cfg.hollowSeparation);
    this.onHit = null; // (i) a Hollow touched the player
    this.onDeath = null; // (x, z, scale)
    this.onShed = null; // (x, y, z) an ember shed by a burning Hollow

    const meshes = createHollowMeshes(cfg, lightU, n);
    this.bodies = meshes.bodies;
    this.eyes = meshes.eyes;
    scene.add(this.bodies, this.eyes);

    this._m = new Matrix4();
    this._p = new Vector3();
    this._q = new Quaternion();
    this._s = new Vector3();
    this._e = new Euler();
  }

  // Slots in use, alive or dissolving.
  get count() {
    return this.capacity - this.freeTop;
  }

  spawn(x, z, faceX, faceZ) {
    if (this.freeTop === 0) return -1;
    const cfg = this.cfg;
    const i = this.free[--this.freeTop];
    this.state[i] = ALIVE;
    this.x[i] = x;
    this.z[i] = z;
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.hp[i] = cfg.hollowHealth;
    this.scale[i] = lerp(cfg.hollowMinScale, cfg.hollowMaxScale, Math.random());
    this.phase[i] = Math.random() * 6.283;
    this.wander[i] = Math.random() * 6.283;
    this.yaw[i] = Math.atan2(faceX - x, faceZ - z);
    this.hit[i] = 0;
    this.dissolve[i] = 0;
    this.alive++;
    return i;
  }

  // The title screen crowd: in the arc the title camera sees, just outside the light.
  seedTitle(count, radius) {
    for (let k = 0; k < count; k++) {
      const a = (Math.random() * 2 - 1) * 1.75;
      const r = radius + (Math.random() - 0.5) * 1.5;
      this.spawn(Math.sin(a) * r, Math.cos(a) * r, 0, 0);
    }
  }

  release(i) {
    this.state[i] = FREE;
    this.free[this.freeTop++] = i;
    this.bodies.setMatrixAt(i, HIDDEN);
    this.eyes.setMatrixAt(i, HIDDEN);
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) if (this.state[i] !== FREE) this.release(i);
    this.alive = 0;
    this.bodies.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
  }

  // One fixed step: steering with separation on the grid, contact damage, burning, dissolving.
  step(dt, time, player, lantern) {
    const cfg = this.cfg;
    const n = this.capacity;
    const { x, z, vx, vz, hp, state, hit, wander, yaw, dissolve, grid } = this;
    const px = player.pos.x, pz = player.pos.z;
    const lx = lantern.worldPos.x, lz = lantern.worldPos.z;
    const hunt = this.mode === 'hunt';
    const flee = this.mode === 'flee';
    const still = this.mode === 'still';
    const sepR = cfg.hollowSeparation, sepR2 = sepR * sepR, sepK = cfg.hollowSeparationForce;
    const drift = cfg.hollowDrift, speed = cfg.hollowSpeed, wrate = cfg.hollowWanderRate;
    const titleR = cfg.hollowTitleRadius, contact = cfg.hollowContactRange, radius = cfg.lanternRadius;
    const shedRate = cfg.hollowShedRate;

    grid.clear();
    for (let i = 0; i < n; i++) if (state[i] === ALIVE) grid.insert(i, x[i], z[i]);

    for (let i = 0; i < n; i++) {
      const st = state[i];
      if (st === FREE) continue;
      if (st === DYING) {
        dissolve[i] += dt / cfg.hollowDissolveTime;
        if (dissolve[i] >= 1) this.release(i);
        else this.writeMatrix(i, time);
        continue;
      }
      const ix = x[i], iz = z[i];
      const dx = px - ix, dz = pz - iz;
      const d = Math.sqrt(dx * dx + dz * dz) + 1e-6;
      const nx = dx / d, nz = dz / d;
      if (hit[i] > 0) hit[i] -= dt;
      if (!still) {
        wander[i] += (Math.random() * 2 - 1) * wrate * dt;
        const wx = Math.cos(wander[i]), wz = Math.sin(wander[i]);
        // Separation: push away from every neighbour in the 3 by 3 cells around this one.
        let sx = 0, sz = 0;
        const cx = grid.cellX(ix), cz = grid.cellZ(iz);
        for (let oz = -1; oz <= 1; oz++) {
          for (let ox = -1; ox <= 1; ox++) {
            for (let j = grid.heads[grid.key(cx + ox, cz + oz)]; j !== -1; j = grid.next[j]) {
              if (j === i) continue;
              const ddx = ix - x[j], ddz = iz - z[j];
              const dd2 = ddx * ddx + ddz * ddz;
              if (dd2 < sepR2 && dd2 > 1e-6) {
                const dd = Math.sqrt(dd2);
                const w = (1 - dd / sepR) / dd;
                sx += ddx * w;
                sz += ddz * w;
              }
            }
          }
        }
        let ax, az, sp;
        if (hunt) {
          ax = nx + drift * wx + sepK * sx;
          az = nz + drift * wz + sepK * sz;
          sp = speed;
        } else if (flee) {
          ax = -nx + 0.4 * wx + sepK * sx;
          az = -nz + 0.4 * wz + sepK * sz;
          sp = speed * 0.55;
        } else {
          const pull = Math.max(-1, Math.min(1, (d - titleR) * 0.6));
          ax = nx * pull + 0.5 * wx + sepK * sx;
          az = nz * pull + 0.5 * wz + sepK * sz;
          sp = speed * 0.3;
        }
        const al = Math.sqrt(ax * ax + az * az) + 1e-6;
        const k = Math.min(1, dt * 6);
        vx[i] += ((ax / al) * sp - vx[i]) * k;
        vz[i] += ((az / al) * sp - vz[i]) * k;
        let nxp = ix + vx[i] * dt, nzp = iz + vz[i] * dt;
        const ex = px - nxp, ez = pz - nzp;
        const ed = Math.sqrt(ex * ex + ez * ez) + 1e-6;
        if (hunt && ed < contact) {
          nxp = px - (ex / ed) * contact;
          nzp = pz - (ez / ed) * contact;
        }
        x[i] = nxp;
        z[i] = nzp;
        yaw[i] = dampAngle(yaw[i], Math.atan2(nx, nz), 6, dt);
        if (hunt && ed <= contact + 0.05 && hit[i] <= 0 && player.alive) {
          hit[i] = cfg.hollowContactCooldown;
          if (this.onHit) this.onHit(i);
        }
      }
      const ldx = x[i] - lx, ldz = z[i] - lz;
      const ld = Math.sqrt(ldx * ldx + ldz * ldz);
      const dps = lantern.damageAt(ld);
      if (dps > 0 && (hunt || flee)) {
        hp[i] -= dps * dt;
        const inLight = 1 - ld / radius;
        if (this.onShed && Math.random() < inLight * shedRate * dt) {
          this.onShed(x[i] + (Math.random() - 0.5) * 0.5, 0.4 + Math.random() * 1.6 * this.scale[i], z[i] + (Math.random() - 0.5) * 0.5);
        }
        if (hp[i] <= 0) {
          state[i] = DYING;
          dissolve[i] = 0;
          this.alive--;
          if (this.onDeath) this.onDeath(x[i], z[i], this.scale[i]);
        }
      }
      this.writeMatrix(i, time);
    }
    this.bodies.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
  }

  // Every rendered frame: the sway clock and the slight flicker of every eye.
  update(time) {
    const cfg = this.cfg;
    this.bodies.material.uniforms.uTime.value = time;
    this.bodies.material.uniforms.uRadius.value = cfg.lanternRadius;
    const f = 1 + 0.08 * Math.sin(time * 11.3) * Math.sin(time * 3.7 + 1.1) + 0.04 * Math.sin(time * 23.1);
    this.eyes.material.color.set(cfg.hollowEyeColor).multiplyScalar(cfg.hollowEyeIntensity * f);
  }

  // Position, facing, bob and lean, and the dissolve shrink, into both instanced meshes.
  writeMatrix(i, time) {
    const s0 = this.scale[i];
    const ph = time * 2.6 + this.phase[i];
    let s = s0;
    let y = Math.sin(ph) * 0.06;
    if (this.state[i] === DYING) {
      const k = 1 - this.dissolve[i];
      s = s0 * k * k;
      y -= (1 - k) * 0.4;
    }
    const lean = 0.12 + Math.sin(ph + 1.3) * 0.05;
    this._e.set(lean, this.yaw[i], 0, 'YXZ');
    this._q.setFromEuler(this._e);
    this._p.set(this.x[i], y, this.z[i]);
    this._s.set(s, s, s);
    this._m.compose(this._p, this._q, this._s);
    this.bodies.setMatrixAt(i, this._m);
    this.eyes.setMatrixAt(i, this._m);
  }

  applyTunables() {
    const cfg = this.cfg;
    const u = this.bodies.material.uniforms;
    u.uBodyColor.value.set(cfg.hollowBodyColor);
    u.uRimColor.value.set(cfg.hollowRimColor);
    u.uRimStrength.value = cfg.hollowRimStrength;
    u.uWarmStrength.value = cfg.hollowWarmStrength;
    this.grid.cellSize = cfg.hollowSeparation;
  }
}
