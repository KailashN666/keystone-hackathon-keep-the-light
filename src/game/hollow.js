import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { Grid } from './grid.js';
import { dampAngle, lerp } from './util.js';
import { HIDDEN, createHollowMeshes } from './hollowMesh.js';

const FREE = 0, ALIVE = 1, DYING = 2;
export const SHAMBLER = 0, RUNNER = 1, BRUTE = 2; // the kinds of Skelm
const BURNERS = 48;
const _c = new Color();

// The Skelms (hollow in the code): a pool of typed arrays driving three instanced meshes, bodies,
// eyes and the soft shadow under each. The three kinds share the pool and the geometry; a kind
// is a row in the tables below plus a scale and an eye colour per instance.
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
    this.hit = new Float32Array(n); // contact cooldown left
    this.dissolve = new Float32Array(n);
    this.ignite = new Float32Array(n); // 0 dark to 1 fully alight
    this.stun = new Float32Array(n); // seconds it still stands still (thunder, frost)
    this.frost = new Float32Array(n); // seconds it is still frozen
    this.kx = new Float32Array(n); // a throw in progress: a velocity and the time it still lasts
    this.kz = new Float32Array(n);
    this.kt = new Float32Array(n);
    this.lungeCd = new Float32Array(n); // Runners: seconds to the next lunge
    this.lungeT = new Float32Array(n); // and seconds of lunge left
    this.lx = new Float32Array(n);
    this.lz = new Float32Array(n);
    this.stareCd = new Float32Array(n); // starers: seconds in sight of the player to the next stare
    this.stareT = new Float32Array(n); // and what is left of a stare and the rush that follows it
    this.stepT = new Float32Array(n); // Brutes: seconds since the last footfall
    this.lean = new Float32Array(n); // how far it leans toward the player as it closes
    this.flick = new Float32Array(n).fill(1); // the brightness of its eyes, flickering to its own rhythm
    this.starer = new Uint8Array(n); // 1 for a Shambler that stops to stare
    this.flickAt = 0; // which eighth of the eyes takes a new brightness this frame
    this.nearCount = 0; // alive within the whisper's radius of the player, as of the last step
    this.kind = new Uint8Array(n);
    this.state = new Uint8Array(n);
    this.free = new Int32Array(n);
    for (let i = 0; i < n; i++) this.free[i] = n - 1 - i;
    this.freeTop = n;
    this.alive = 0; // alive, not yet dissolving
    // 'hunt' chases the player, 'ambient' drifts at the edge of the light, 'flee' backs away
    // from it (the first seconds of a run, Wildfire), 'still' only sways
    this.mode = 'ambient';
    this.decoy = false; // true while something else is to be chased (the Will-o'-the-wisp)
    this.targetX = 0;
    this.targetZ = 0;
    this.contactOn = true; // false while the upgrade cards are up
    this.grid = new Grid(n, cfg.hollowSeparation);
    this.onHit = null; // (kind, x, z) one touched the player
    this.onDeath = null; // (x, z, scale, kind, frozen)
    this.onShed = null; // (x, y, z) an ember shed by a burning one
    this.onIgnite = null; // (kind) one caught fire
    this.onLunge = null; // (dist) a Runner began a lunge, this far from the player
    this.onStep = null; // (dist) a Brute's footfall within earshot

    // Everything besides the lantern that burns them this step: beacons, wisps, patches of fire.
    this.burnX = new Float32Array(BURNERS);
    this.burnZ = new Float32Array(BURNERS);
    this.burnR2 = new Float32Array(BURNERS);
    this.burnDps = new Float32Array(BURNERS);
    this.burnCount = 0;

    // Per kind, refreshed from the config: health, speed, contact damage and cooldown, the
    // body's scale across and up, the contact range, the eye colour.
    this.kHp = new Float32Array(3);
    this.kSpeed = new Float32Array(3);
    this.kCooldown = new Float32Array(3);
    this.kSxz = new Float32Array(3);
    this.kSy = new Float32Array(3);
    this.kContact = new Float32Array(3);
    this.eyeRGB = new Float32Array(9);

    const meshes = createHollowMeshes(cfg, lightU, n);
    this.bodies = meshes.bodies;
    this.eyes = meshes.eyes;
    this.shadows = meshes.shadows;
    this.bodyCol = this.bodies.instanceColor.array; // r heat, g frost, b a number of the skelm's own for its fire
    this.eyeCol = this.eyes.instanceColor.array;
    scene.add(this.bodies, this.eyes, this.shadows);

    this._m = new Matrix4();
    this._p = new Vector3();
    this._q = new Quaternion();
    this._s = new Vector3();
    this._e = new Euler();
    this.refreshKinds();
  }

  refreshKinds() {
    const cfg = this.cfg;
    const set = (k, hp, speed, cd, sxz, sy, eye) => {
      this.kHp[k] = hp;
      this.kSpeed[k] = speed;
      this.kCooldown[k] = cd;
      this.kSxz[k] = sxz;
      this.kSy[k] = sy;
      this.kContact[k] = cfg.hollowContactRange * Math.max(1, sxz);
      // A dark eye colour (the Brute's coal red) is lifted until it clears the bloom threshold
      // like the others, so every kind's eyes have their small halo.
      _c.set(eye);
      const lum = 0.2126 * _c.r + 0.7152 * _c.g + 0.0722 * _c.b;
      const gain = Math.max(1, 0.42 / Math.max(0.02, lum));
      this.eyeRGB[k * 3] = _c.r * gain;
      this.eyeRGB[k * 3 + 1] = _c.g * gain;
      this.eyeRGB[k * 3 + 2] = _c.b * gain;
    };
    set(SHAMBLER, cfg.hollowHealth, cfg.hollowSpeed, cfg.hollowContactCooldown, 1, 1, cfg.hollowEyeColor);
    set(RUNNER, cfg.runnerHealth, cfg.runnerSpeed, cfg.runnerContactCooldown, cfg.runnerScaleXZ, cfg.runnerScaleY, cfg.runnerEyeColor);
    set(BRUTE, cfg.bruteHealth, cfg.bruteSpeed, cfg.bruteContactCooldown, cfg.bruteScale, cfg.bruteScale, cfg.bruteEyeColor);
  }

  // Slots in use, alive or dissolving.
  get count() {
    return this.capacity - this.freeTop;
  }

  spawn(x, z, faceX, faceZ, kind = SHAMBLER) {
    if (this.freeTop === 0) return -1;
    const cfg = this.cfg;
    const i = this.free[--this.freeTop];
    this.state[i] = ALIVE;
    this.kind[i] = kind;
    this.x[i] = x;
    this.z[i] = z;
    this.vx[i] = 0;
    this.vz[i] = 0;
    this.hp[i] = this.kHp[kind];
    // Shamblers come in the config's range of sizes; the other kinds vary a little around their own
    this.scale[i] = kind === SHAMBLER ? lerp(cfg.hollowMinScale, cfg.hollowMaxScale, Math.random()) : 0.95 + Math.random() * 0.15;
    // Among the Shamblers: now and then a tall one, and some that stop to stare
    const odd = cfg.lurch > 0 && kind === SHAMBLER;
    if (odd && Math.random() < cfg.tallShare) this.scale[i] = cfg.tallScale;
    this.starer[i] = odd && Math.random() < cfg.stareShare ? 1 : 0;
    this.stareCd[i] = Math.random() * cfg.stareMinGap;
    this.stareT[i] = 0;
    this.stepT[i] = Math.random() * cfg.bruteStepEvery;
    this.lean[i] = 0;
    this.flick[i] = 1;
    this.phase[i] = Math.random() * 6.283;
    this.wander[i] = Math.random() * 6.283;
    this.yaw[i] = Math.atan2(faceX - x, faceZ - z);
    this.hit[i] = 0;
    this.dissolve[i] = 0;
    this.ignite[i] = 0;
    this.stun[i] = 0;
    this.frost[i] = 0;
    this.kt[i] = 0;
    this.lungeCd[i] = cfg.runnerLungeEvery * (0.4 + Math.random() * 0.6);
    this.lungeT[i] = 0;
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
    this.shadows.setMatrixAt(i, HIDDEN);
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) if (this.state[i] !== FREE) this.release(i);
    this.alive = 0;
    this.burnCount = 0;
    this.decoy = false;
    this.bodies.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  clearBurners() {
    this.burnCount = 0;
  }

  // Something that burns every skelm within r of it this step, at dps.
  addBurner(x, z, r, dps) {
    const b = this.burnCount;
    if (b >= BURNERS) return;
    this.burnX[b] = x;
    this.burnZ[b] = z;
    this.burnR2[b] = r * r;
    this.burnDps[b] = dps;
    this.burnCount = b + 1;
  }

  // Begins the dissolve and tells the game. Safe to call once per skelm.
  kill(i) {
    if (this.state[i] !== ALIVE) return;
    this.state[i] = DYING;
    this.dissolve[i] = 0;
    this.alive--;
    const k = this.kind[i];
    if (this.onDeath) this.onDeath(this.x[i], this.z[i], this.scale[i] * this.kSy[k], k, this.frost[i] > 0);
  }

  // Wildfire: everything inside the circle is alight at once.
  igniteWithin(cx, cz, r) {
    const r2 = r * r;
    for (let i = 0; i < this.capacity; i++) {
      if (this.state[i] !== ALIVE) continue;
      const dx = this.x[i] - cx, dz = this.z[i] - cz;
      if (dx * dx + dz * dz < r2) this.ignite[i] = 1;
    }
  }

  // Frost: everything inside stands frozen for time seconds.
  freeze(cx, cz, r, time) {
    const r2 = r * r;
    for (let i = 0; i < this.capacity; i++) {
      if (this.state[i] !== ALIVE) continue;
      const dx = this.x[i] - cx, dz = this.z[i] - cz;
      if (dx * dx + dz * dz >= r2) continue;
      this.frost[i] = time;
      this.stun[i] = Math.max(this.stun[i], time);
      this.lungeT[i] = 0;
      this.vx[i] = 0;
      this.vz[i] = 0;
    }
  }

  // Throws everything inside the circle dist metres outward over time seconds. With stunTime
  // they then stand stunned; with killRunners the Runners among them die outright.
  blast(cx, cz, r, dist, time, stunTime, killRunners) {
    const r2 = r * r;
    for (let i = 0; i < this.capacity; i++) {
      if (this.state[i] !== ALIVE) continue;
      const dx = this.x[i] - cx, dz = this.z[i] - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r2) continue;
      if (killRunners && this.kind[i] === RUNNER) {
        this.kill(i);
        continue;
      }
      const d = Math.sqrt(d2) + 1e-4;
      this.kx[i] = ((dx / d) * dist) / time;
      this.kz[i] = ((dz / d) * dist) / time;
      this.kt[i] = time;
      this.lungeT[i] = 0;
      if (stunTime > 0) this.stun[i] = Math.max(this.stun[i], stunTime);
    }
  }

  // Burns away everything inside the circle (Second Wind, the wisp's burst).
  burnWithin(cx, cz, r) {
    const r2 = r * r;
    for (let i = 0; i < this.capacity; i++) {
      if (this.state[i] !== ALIVE) continue;
      const dx = this.x[i] - cx, dz = this.z[i] - cz;
      if (dx * dx + dz * dz < r2) this.kill(i);
    }
  }

  // The dawn: a line of sunlight crosses the veld from the east and every skelm it passes
  // burns. (ex, ez) is the flat unit vector toward the east, front how far along it, from
  // (cx, cz), the line has come; whatever is east of the line burns away, whatever is within
  // band metres ahead of it catches fire first.
  sunrise(cx, cz, ex, ez, front, band) {
    for (let i = 0; i < this.capacity; i++) {
      if (this.state[i] !== ALIVE) continue;
      const u = (this.x[i] - cx) * ex + (this.z[i] - cz) * ez - front;
      if (u >= 0) {
        this.ignite[i] = 1;
        this.kill(i);
      } else if (u > -band) {
        if (this.ignite[i] <= 0 && this.onIgnite) this.onIgnite(this.kind[i]);
        this.ignite[i] = Math.max(this.ignite[i], 1 + u / band);
      }
    }
  }

  // One fixed step: steering with separation on the grid, lunges, throws, contact, burning,
  // dissolving.
  step(dt, time, player, lantern) {
    const cfg = this.cfg;
    const n = this.capacity;
    const { x, z, vx, vz, hp, state, hit, wander, yaw, dissolve, grid, kind, ignite, stun, frost, kx, kz, kt, lungeCd, lungeT, lx, lz } = this;
    const { kSpeed, kCooldown, kContact, burnX, burnZ, burnR2, burnDps } = this;
    const px = player.pos.x, pz = player.pos.z;
    const decoy = this.decoy;
    const tx = decoy ? this.targetX : px, tz = decoy ? this.targetZ : pz;
    const lnx = lantern.worldPos.x, lnz = lantern.worldPos.z;
    const hunt = this.mode === 'hunt';
    const flee = this.mode === 'flee';
    const still = this.mode === 'still';
    const active = hunt || flee;
    const contactOn = this.contactOn && hunt && player.alive;
    const sepR = cfg.hollowSeparation, sepR2 = sepR * sepR, sepK = cfg.hollowSeparationForce;
    const drift = cfg.hollowDrift, wrate = cfg.hollowWanderRate, titleR = cfg.hollowTitleRadius;
    const shedRate = cfg.hollowShedRate, igniteRate = dt / Math.max(0.05, cfg.igniteTime);
    const lungeEvery = cfg.runnerLungeEvery, lungeRange = cfg.runnerLungeRange;
    const lungeTime = cfg.runnerLungeTime, lungeSpeed = cfg.runnerLungeSpeed;
    const frostBurn = cfg.frostBurn, bc = this.burnCount;
    // how they move: the lurch, the stare and the rush, the lean, a Brute's footfalls
    const { stareCd, stareT, stepT, lean, starer, phase } = this;
    const motion = cfg.lurch > 0;
    const lurchDepth = cfg.lurchDepth, lurchRate = 6.2832 / Math.max(0.1, cfg.lurchPeriod);
    const stareRange = cfg.stareRange, stareTime = cfg.stareTime, rushTime = cfg.rushTime, rushSpeed = cfg.rushSpeed;
    const stareMin = cfg.stareMinGap, stareSpan = Math.max(0, cfg.stareMaxGap - cfg.stareMinGap);
    const leanClose = motion && hunt ? cfg.leanClose : 0, leanSpan = Math.max(0.5, cfg.leanFrom - 1.5);
    const leanRate = Math.min(1, dt * 4);
    const stepEvery = Math.max(0.2, cfg.bruteStepEvery), stepHear = cfg.bruteStepHear;
    const nearR = cfg.whisperRadius;
    let near = 0;

    grid.clear();
    for (let i = 0; i < n; i++) if (state[i] === ALIVE) grid.insert(i, x[i], z[i]);

    for (let i = 0; i < n; i++) {
      const st = state[i];
      if (st === FREE) continue;
      if (st === DYING) {
        dissolve[i] += dt / cfg.hollowDissolveTime;
        if (dissolve[i] >= 1) this.release(i);
        else this.write(i, time);
        continue;
      }
      const k = kind[i];
      let ix = x[i], iz = z[i];
      // How far the player is: the horde is counted for its whisper, and every one of them
      // leans toward the player as it closes.
      const pdx = px - ix, pdz = pz - iz;
      const pd = Math.sqrt(pdx * pdx + pdz * pdz);
      if (pd < nearR) near++;
      const lt = Math.min(1, Math.max(0, (pd - 1.5) / leanSpan));
      lean[i] += (leanClose * (1 - lt * lt * (3 - 2 * lt)) - lean[i]) * leanRate;
      let gait = 1; // this step's speed as a multiple of the velocity it is steering at
      if (hit[i] > 0) hit[i] -= dt;
      const frozen = frost[i] > 0;
      if (frozen) frost[i] -= dt;
      const stunned = stun[i] > 0;
      if (stunned) stun[i] -= dt;
      const thrown = kt[i] > 0;
      if (thrown) {
        // thrown: it slides along the ground and steers again once it lands
        const t = Math.min(dt, kt[i]);
        ix += kx[i] * t;
        iz += kz[i] * t;
        kt[i] -= dt;
        vx[i] = 0;
        vz[i] = 0;
      } else if (!still && !stunned && !frozen) {
        const dx = tx - ix, dz = tz - iz;
        const d = Math.sqrt(dx * dx + dz * dz) + 1e-6;
        const nx = dx / d, nz = dz / d;
        if (lungeT[i] > 0) {
          // a Runner's lunge: straight along the line it chose, nothing else steers it
          lungeT[i] -= dt;
          vx[i] = lx[i] * lungeSpeed;
          vz[i] = lz[i] * lungeSpeed;
        } else {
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
            sp = kSpeed[k];
          } else if (flee) {
            // away from the player, whatever else is out there
            const fx = px - ix, fz = pz - iz;
            const fd = Math.sqrt(fx * fx + fz * fz) + 1e-6;
            ax = -fx / fd + 0.4 * wx + sepK * sx;
            az = -fz / fd + 0.4 * wz + sepK * sz;
            sp = kSpeed[k] * 0.55;
          } else {
            const pull = Math.max(-1, Math.min(1, (d - titleR) * 0.6));
            ax = nx * pull + 0.5 * wx + sepK * sx;
            az = nz * pull + 0.5 * wz + sepK * sz;
            sp = kSpeed[k] * 0.3;
          }
          const al = Math.sqrt(ax * ax + az * az) + 1e-6;
          const kk = Math.min(1, dt * 6);
          vx[i] += ((ax / al) * sp - vx[i]) * kk;
          vz[i] += ((az / al) * sp - vz[i]) * kk;
          if (k === RUNNER && hunt) {
            lungeCd[i] -= dt;
            if (lungeCd[i] <= 0 && d < lungeRange) {
              lungeCd[i] = lungeEvery;
              lungeT[i] = lungeTime;
              lx[i] = nx;
              lz[i] = nz;
              if (this.onLunge) this.onLunge(pd);
            }
          } else if (motion && hunt && k === SHAMBLER) {
            // Nothing glides. A Shambler lurches: its speed swings about its base, each to its
            // own phase. A starer, in sight of the player, now and then stops dead with its
            // eyes bright, then rushes.
            gait = 1 + lurchDepth * Math.sin(time * lurchRate + phase[i] * 3);
            if (starer[i]) {
              if (stareT[i] > 0) {
                stareT[i] -= dt;
                gait = stareT[i] > rushTime ? 0 : rushSpeed;
              } else if (d < stareRange) {
                stareCd[i] -= dt;
                if (stareCd[i] <= 0 && d > 3) {
                  stareCd[i] = stareMin + Math.random() * stareSpan;
                  stareT[i] = stareTime + rushTime;
                  gait = 0;
                }
              }
            }
          }
        }
        ix += vx[i] * gait * dt;
        iz += vz[i] * gait * dt;
        yaw[i] = dampAngle(yaw[i], Math.atan2(nx, nz), 6, dt);
        if (k === BRUTE) {
          // a Brute's walk has a beat: the body dips at each footfall, heard and felt up close
          stepT[i] += dt;
          if (stepT[i] >= stepEvery) {
            stepT[i] -= stepEvery;
            if (pd < stepHear && this.onStep) this.onStep(pd);
          }
        }
      }
      // Never inside the player, whoever moved; touching hurts.
      if (active) {
        const ex = px - ix, ez = pz - iz;
        const ed = Math.sqrt(ex * ex + ez * ez) + 1e-6;
        const cr = kContact[k];
        if (ed < cr) {
          ix = px - (ex / ed) * cr;
          iz = pz - (ez / ed) * cr;
        }
        if (contactOn && ed <= cr + 0.05 && hit[i] <= 0 && !frozen && !stunned && !thrown) {
          hit[i] = kCooldown[k];
          if (this.onHit) this.onHit(k, ix, iz);
        }
      }
      x[i] = ix;
      z[i] = iz;
      // Burning: the lantern, and whatever else is alight nearby.
      let dps = 0;
      if (active) {
        const ldx = ix - lnx, ldz = iz - lnz;
        dps = lantern.damageAt(Math.sqrt(ldx * ldx + ldz * ldz));
        for (let b = 0; b < bc; b++) {
          const bx = ix - burnX[b], bz = iz - burnZ[b];
          if (bx * bx + bz * bz < burnR2[b]) dps += burnDps[b];
        }
      }
      if (dps > 0) {
        if (ignite[i] <= 0 && this.onIgnite) this.onIgnite(k);
        ignite[i] = Math.min(1, ignite[i] + igniteRate);
        hp[i] -= dps * (frozen ? frostBurn : 1) * dt;
        if (this.onShed && Math.random() < (0.3 + ignite[i]) * shedRate * dt) {
          // the embers come off the fire itself: from the hem up to where it has climbed
          const top = (0.3 + 1.2 * ignite[i]) * this.scale[i] * this.kSy[k];
          this.onShed(ix + (Math.random() - 0.5) * 0.5, 0.1 + Math.random() * top, iz + (Math.random() - 0.5) * 0.5);
        }
        if (hp[i] <= 0) this.kill(i);
      } else if (ignite[i] > 0) {
        ignite[i] = Math.max(0, ignite[i] - dt * 1.5);
      }
      this.write(i, time);
    }
    this.nearCount = near;
    this.bodies.instanceMatrix.needsUpdate = true;
    this.eyes.instanceMatrix.needsUpdate = true;
    this.shadows.instanceMatrix.needsUpdate = true;
    this.bodies.instanceColor.needsUpdate = true;
    this.eyes.instanceColor.needsUpdate = true;
  }

  // How bright one's eyes are now: dim while frozen or stunned, twice over while it stares,
  // times its own flicker.
  eyeLevel(i) {
    const cfg = this.cfg;
    let e = this.frost[i] > 0 || this.stun[i] > 0 ? 0.12 : 1;
    if (cfg.lurch > 0) {
      if (this.starer[i] && this.stareT[i] > cfg.rushTime) e *= cfg.stareEyes;
      e *= this.flick[i];
    }
    return e;
  }

  // Every rendered frame: the sway clock, the lantern's reach, the slight flicker all the eyes
  // share, and each pair's own: an eighth of them, a different eighth each frame, take a new
  // brightness from a rhythm of their own.
  update(time, radius) {
    const cfg = this.cfg;
    this.shadows.visible = cfg.hollowShadow > 0;
    const u = this.bodies.material.uniforms;
    u.uTime.value = time;
    u.uRadius.value = radius;
    const f = 1 + 0.08 * Math.sin(time * 11.3) * Math.sin(time * 3.7 + 1.1) + 0.04 * Math.sin(time * 23.1);
    this.eyes.material.color.setScalar(cfg.hollowEyeIntensity * f);
    if (cfg.lurch <= 0) return;
    const depth = cfg.eyeFlicker;
    const { state, kind, phase, flick, eyeRGB, eyeCol } = this;
    this.flickAt = (this.flickAt + 1) & 7;
    for (let i = this.flickAt; i < this.capacity; i += 8) {
      if (state[i] !== ALIVE) continue;
      const p = phase[i];
      flick[i] = 1 + depth * Math.sin(time * (4 + p * 1.3) + p * 9) * Math.sin(time * (1.3 + p * 0.37) + p * 4);
      const b = this.eyeLevel(i);
      const e = kind[i] * 3, j = i * 3;
      eyeCol[j] = eyeRGB[e] * b;
      eyeCol[j + 1] = eyeRGB[e + 1] * b;
      eyeCol[j + 2] = eyeRGB[e + 2] * b;
    }
    this.eyes.instanceColor.needsUpdate = true;
  }

  // One instance into the meshes: position, facing, bob, lean and twitch, the kind's
  // proportions and the dissolve shrink in the matrix; heat and frost for the body and the eye
  // colour (eyeLevel) in the instance colours; the shadow flat on the ground under it, 2 cm up,
  // as wide as the body and shrinking with it.
  write(i, time) {
    const cfg = this.cfg;
    const k = this.kind[i];
    const s0 = this.scale[i];
    const held = this.frost[i] > 0 || this.stun[i] > 0;
    const ph = (held ? 0 : time * 2.6) + this.phase[i];
    let s = s0;
    // a Brute's body dips with its footfalls; the others bob like smoke
    let y = k === BRUTE ? -0.06 * Math.cos((this.stepT[i] / Math.max(0.2, cfg.bruteStepEvery)) * 6.2832) : Math.sin(ph) * 0.06;
    let heat = this.ignite[i];
    const frostAmt = this.frost[i] > 0 ? Math.min(1, this.frost[i] * 2) : 0;
    if (this.state[i] === DYING) {
      const left = 1 - this.dissolve[i];
      s = s0 * left * left;
      y -= (1 - left) * 0.4;
      heat = frostAmt > 0 ? 0 : 1 + this.cfg.deathFlash * left; // the flash, falling as it shrinks
    }
    const lean = 0.12 + Math.sin(ph + 1.3) * 0.05 + this.lean[i];
    // now and then a Shambler's head is thrown to one side and back: a fifth of a second
    let roll = 0;
    if (k === SHAMBLER && !held && cfg.lurch > 0 && Math.sin(time * cfg.twitchRate + this.phase[i] * 5.3) > 0.985) {
      roll = cfg.twitchAngle * Math.sin(time * 43 + this.phase[i]);
    }
    this._e.set(lean, this.yaw[i], roll, 'YXZ');
    this._q.setFromEuler(this._e);
    this._p.set(this.x[i], y, this.z[i]);
    const sxz = s * this.kSxz[k];
    this._s.set(sxz, s * this.kSy[k], sxz);
    this._m.compose(this._p, this._q, this._s);
    this.bodies.setMatrixAt(i, this._m);
    this.eyes.setMatrixAt(i, this._m);
    const sr = 0.62 * sxz;
    this._m.makeScale(sr, 1, sr).setPosition(this.x[i], 0.02, this.z[i]);
    this.shadows.setMatrixAt(i, this._m);
    const j = i * 3;
    this.bodyCol[j] = heat;
    this.bodyCol[j + 1] = frostAmt;
    this.bodyCol[j + 2] = this.phase[i];
    const dim = this.eyeLevel(i);
    const e = k * 3;
    this.eyeCol[j] = this.eyeRGB[e] * dim;
    this.eyeCol[j + 1] = this.eyeRGB[e + 1] * dim;
    this.eyeCol[j + 2] = this.eyeRGB[e + 2] * dim;
  }

  applyTunables() {
    const cfg = this.cfg;
    const u = this.bodies.material.uniforms;
    u.uBodyColor.value.set(cfg.hollowBodyColor);
    u.uRimColor.value.set(cfg.hollowRimColor);
    u.uRimStrength.value = cfg.hollowRimStrength;
    u.uWarmStrength.value = cfg.hollowWarmStrength;
    u.uIgniteGlow.value = cfg.igniteGlow;
    u.uFireHot.value.set(cfg.igniteHot);
    u.uFireCool.value.set(cfg.igniteCool);
    u.uFrostColor.value.set(cfg.frostColor);
    this.shadows.material.opacity = cfg.hollowShadow;
    this.grid.cellSize = cfg.hollowSeparation;
    this.refreshKinds();
  }
}
