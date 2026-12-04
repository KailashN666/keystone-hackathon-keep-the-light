import { Color, CylinderGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const OIL = 0, WILDFIRE = 1, FROST = 2, THUNDER = 3, WISP = 4;
export const ITEM_NAMES = ['oil', 'wildfire', 'frost', 'thunder', 'wisp'];
const CAP = 8;
const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3(1, 1, 1);
const _c = new Color();
const _v = new Vector3();

// True when something lying at x, z is on screen, clear of the edges and of the top bar.
function inView(x, z, camera) {
  _v.set(x, 0.4, z).applyMatrix4(camera.matrixWorldInverse);
  if (_v.z > -0.5) return false; // behind the camera
  _v.applyMatrix4(camera.projectionMatrix);
  return Math.abs(_v.x) < 0.86 && _v.y > -0.8 && _v.y < 0.8;
}

// Things lying on the veld that are touched to use: cans of oil (a small dark can under an amber
// glint and a small flame) and the timed powers (a glint in the power's own colour). They lie
// close enough to be seen: the camera shows about ten metres around the figure. Each is in the
// world once: its slot is freed before its effect fires, so a frame of overlap cannot collect it
// twice.
export class Items {
  constructor(scene, cfg) {
    this.cfg = cfg;
    this.capacity = CAP;
    this.type = new Int8Array(CAP).fill(-1);
    this.x = new Float32Array(CAP);
    this.z = new Float32Array(CAP);
    this.phase = new Float32Array(CAP);
    this.rgb = new Float32Array(15); // a linear colour per type
    this.onTake = null; // (type, x, z)
    this.onFirstCan = null; // () the first can of a run has been put down
    this.firstCan = true;
    this.dirty = true;
    this.oilAt = 0;
    this.powerAt = 0;

    const body = new CylinderGeometry(0.16, 0.18, 0.34, 8);
    body.translate(0, 0.17, 0);
    const spout = new CylinderGeometry(0.03, 0.05, 0.2, 5);
    spout.rotateZ(-0.7);
    spout.translate(0.17, 0.36, 0);
    const lid = new CylinderGeometry(0.06, 0.06, 0.05, 6);
    lid.translate(-0.04, 0.36, 0);
    this.cans = new InstancedMesh(mergeGeometries([body, spout, lid]), new MeshLambertMaterial({ color: new Color('#0d0b0a') }), CAP);
    this.cans.frustumCulled = false;
    this.cans.count = 0;
    scene.add(this.cans);
    this.applyTunables();
    this.reset();
  }

  applyTunables() {
    const cfg = this.cfg;
    const set = (t, hex) => {
      _c.set(hex);
      this.rgb[t * 3] = _c.r;
      this.rgb[t * 3 + 1] = _c.g;
      this.rgb[t * 3 + 2] = _c.b;
    };
    set(OIL, cfg.oilCanColor);
    set(WILDFIRE, cfg.wildfireColor);
    set(FROST, cfg.frostColor);
    set(THUNDER, cfg.thunderColor);
    set(WISP, cfg.decoyColor);
  }

  reset() {
    this.type.fill(-1);
    this.oilAt = this.cfg.oilCanFrom;
    this.powerAt = this.cfg.powerFrom;
    this.firstCan = true;
    this.dirty = true;
  }

  // How many cans (oil true) or powers (oil false) lie in the world.
  countOf(oil) {
    let n = 0;
    for (let i = 0; i < CAP; i++) if (this.type[i] >= 0 && (this.type[i] === OIL) === oil) n++;
    return n;
  }

  // Puts one down between its two distances from the player, outside the light (minR is the
  // light's radius) and, for a can, away from every lit beacon. Cans are biased away from the
  // direction of travel: the oil is mostly behind you. With mustSee the place is also on screen
  // wherever the player is looking: the first can of a run is found, not hunted for. Returns
  // false when no such place turned up in a couple of dozen tries.
  place(type, player, minR, camera, beacons, mustSee) {
    const cfg = this.cfg;
    let slot = -1;
    for (let i = 0; i < CAP; i++) if (this.type[i] < 0) { slot = i; break; }
    if (slot < 0) return false;
    const oil = type === OIL;
    const lo = Math.max(oil ? cfg.itemMinDist : cfg.powerMinDist, minR + 2);
    const hi = Math.max(lo, oil ? cfg.itemMaxDist : cfg.powerMaxDist);
    const gap2 = oil && beacons ? cfg.oilCanBeaconGap * cfg.oilCanBeaconGap : 0;
    const speed = Math.sqrt(player.vx * player.vx + player.vz * player.vz);
    const see = mustSee && camera;
    for (let k = 0; k < 24; k++) {
      let a = Math.random() * 6.283;
      if (oil && !see && speed > 1 && Math.random() < 0.7) {
        a = Math.atan2(-player.vz, -player.vx) + (Math.random() * 2 - 1) * 1.57;
      }
      // one that must be seen is tried in the nearer part of its ring first: more of that is on screen
      const r = lo + Math.random() * (see && k < 20 ? Math.min(hi - lo, 3) : hi - lo);
      const x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r;
      if (gap2 > 0 && beacons.litWithin(x, z, gap2)) continue;
      if (see && k < 20 && !inView(x, z, camera)) continue; // after twenty tries anywhere will do
      this.type[slot] = type;
      this.x[slot] = x;
      this.z[slot] = z;
      this.phase[slot] = Math.random() * 6.283;
      this.dirty = true;
      return true;
    }
    return false;
  }

  // One fixed step: the two spawn clocks, then touch and distance for everything lying about.
  // A can that found no place (lit beacons all around) is tried again a second later.
  step(dt, elapsed, player, lightRadius, camera, beacons) {
    const cfg = this.cfg;
    if (cfg.oil > 0 && elapsed >= this.oilAt) {
      if (this.countOf(true) >= cfg.oilCanMax) {
        this.oilAt += cfg.oilCanEvery;
      } else if (this.place(OIL, player, lightRadius, camera, beacons, this.firstCan)) {
        this.oilAt += cfg.oilCanEvery;
        if (this.firstCan) {
          this.firstCan = false;
          if (this.onFirstCan) this.onFirstCan();
        }
      } else {
        this.oilAt = elapsed + 1;
      }
    }
    if (cfg.powers > 0 && elapsed >= this.powerAt) {
      this.powerAt += cfg.powerEvery;
      if (this.countOf(false) < cfg.powerMax) {
        const kinds = cfg.willowisp > 0 ? 4 : 3;
        this.place(WILDFIRE + Math.floor(Math.random() * kinds), player, lightRadius, camera, null, false);
      }
    }
    const px = player.pos.x, pz = player.pos.z;
    const touch2 = cfg.itemTouch * cfg.itemTouch, far2 = cfg.itemDespawn * cfg.itemDespawn;
    for (let i = 0; i < CAP; i++) {
      const t = this.type[i];
      if (t < 0) continue;
      const dx = this.x[i] - px, dz = this.z[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < touch2) {
        this.type[i] = -1; // gone from the world first, then its effect
        this.dirty = true;
        if (this.onTake) this.onTake(t, this.x[i], this.z[i]);
      } else if (d2 > far2) {
        this.type[i] = -1; // left far behind: make room for the next
        this.dirty = true;
      }
    }
  }

  // Every rendered frame: the cans' matrices when something changed, and a glint for each item.
  draw(time, glints) {
    if (this.dirty) {
      this.dirty = false;
      let n = 0;
      for (let i = 0; i < CAP; i++) {
        if (this.type[i] !== OIL) continue;
        _m.compose(_p.set(this.x[i], 0, this.z[i]), _q.identity(), _s);
        this.cans.setMatrixAt(n++, _m);
      }
      this.cans.count = n;
      this.cans.instanceMatrix.needsUpdate = true;
    }
    const rgb = this.rgb;
    for (let i = 0; i < CAP; i++) {
      const t = this.type[i];
      if (t < 0) continue;
      const pulse = 0.75 + 0.25 * Math.sin(time * 4 + this.phase[i]);
      const j = t * 3;
      if (t === OIL) {
        // a can reads at a glance: a bright amber glint in a wide soft halo, a small flame over it
        glints.add(this.x[i], 0.45, this.z[i], 1.5, rgb[j] * 2.2, rgb[j + 1] * 2.2, rgb[j + 2] * 2.2, pulse);
        glints.add(this.x[i], 0.45, this.z[i], 4.6, rgb[j], rgb[j + 1], rgb[j + 2], 0.3 * pulse);
        glints.add(this.x[i], 0.95, this.z[i], -0.9, rgb[j] * 2.4, rgb[j + 1] * 2.2, rgb[j + 2] * 1.6, 0.95);
      } else {
        const y = 0.9 + Math.sin(time * 2 + this.phase[i]) * 0.12;
        glints.add(this.x[i], y, this.z[i], 1.7, rgb[j] * 2.4, rgb[j + 1] * 2.4, rgb[j + 2] * 2.4, pulse);
        glints.add(this.x[i], y, this.z[i], 5.2, rgb[j], rgb[j + 1], rgb[j + 2], 0.34 * pulse);
      }
    }
  }
}
