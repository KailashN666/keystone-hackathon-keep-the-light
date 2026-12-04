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

// Things lying on the veld that are touched to use: cans of oil (a small dark can with an amber
// glint) and the timed powers (a glint in the power's own colour). Each is in the world once:
// its slot is freed before its effect fires, so a frame of overlap cannot collect it twice.
export class Items {
  constructor(scene, cfg) {
    this.cfg = cfg;
    this.type = new Int8Array(CAP).fill(-1);
    this.x = new Float32Array(CAP);
    this.z = new Float32Array(CAP);
    this.phase = new Float32Array(CAP);
    this.rgb = new Float32Array(15); // a linear colour per type
    this.onTake = null; // (type, x, z)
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
    this.dirty = true;
  }

  // How many cans (oil true) or powers (oil false) lie in the world.
  countOf(oil) {
    let n = 0;
    for (let i = 0; i < CAP; i++) if (this.type[i] >= 0 && (this.type[i] === OIL) === oil) n++;
    return n;
  }

  // Puts one down between the two distances from the player and outside the light. Cans are
  // biased away from the direction of travel: the oil is mostly behind you.
  place(type, player, minR) {
    const cfg = this.cfg;
    let slot = -1;
    for (let i = 0; i < CAP; i++) if (this.type[i] < 0) { slot = i; break; }
    if (slot < 0) return false;
    let a = Math.random() * 6.283;
    const speed = Math.sqrt(player.vx * player.vx + player.vz * player.vz);
    if (type === OIL && speed > 1 && Math.random() < 0.7) {
      a = Math.atan2(-player.vz, -player.vx) + (Math.random() * 2 - 1) * 1.57;
    }
    const lo = Math.max(cfg.itemMinDist, minR + 2);
    const r = lo + Math.random() * Math.max(0, cfg.itemMaxDist - lo);
    this.type[slot] = type;
    this.x[slot] = player.pos.x + Math.cos(a) * r;
    this.z[slot] = player.pos.z + Math.sin(a) * r;
    this.phase[slot] = Math.random() * 6.283;
    this.dirty = true;
    return true;
  }

  // One fixed step: the two spawn clocks, then touch and distance for everything lying about.
  step(dt, elapsed, player, lightRadius) {
    const cfg = this.cfg;
    if (cfg.oil > 0 && elapsed >= this.oilAt) {
      this.oilAt += cfg.oilCanEvery;
      if (this.countOf(true) < cfg.oilCanMax) this.place(OIL, player, lightRadius);
    }
    if (cfg.powers > 0 && elapsed >= this.powerAt) {
      this.powerAt += cfg.powerEvery;
      if (this.countOf(false) < cfg.powerMax) {
        const kinds = cfg.willowisp > 0 ? 4 : 3;
        this.place(WILDFIRE + Math.floor(Math.random() * kinds), player, lightRadius);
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
        glints.add(this.x[i], 0.55, this.z[i], 0.7, rgb[j] * 1.5, rgb[j + 1] * 1.5, rgb[j + 2] * 1.5, pulse);
      } else {
        const y = 0.9 + Math.sin(time * 2 + this.phase[i]) * 0.12;
        glints.add(this.x[i], y, this.z[i], 1.1, rgb[j] * 2, rgb[j + 1] * 2, rgb[j + 2] * 2, pulse);
        glints.add(this.x[i], y, this.z[i], 3.2, rgb[j], rgb[j + 1], rgb[j + 2], 0.3 * pulse);
      }
    }
  }
}
