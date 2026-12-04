import {
  AdditiveBlending, BoxGeometry, Color, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Quaternion, RingGeometry, ShaderMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellSeed, seededRandom } from './util.js';
import { BEACON_MAX } from './shade.js';
import { HOUSE } from './props.js';

const CAP = 24; // posts in the field around the player at once
const LAMP = { x: 0.5, y: 2.72 }; // where the lamp hangs, in the post's own space
const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3(1, 1, 1);
const _up = new Vector3(0, 1, 0);
const _c = new Color();

// The ring that fills around a post while the player stands by it.
const RING_VERT = /* glsl */ `
varying vec2 vPos;
void main() {
  vPos = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const RING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;
varying vec2 vPos;
void main() {
  float a = atan(vPos.x, vPos.y) / 6.2831853 + 0.5;
  float on = step(a, uProgress);
  gl_FragColor = vec4(uColor * mix(0.12, 2.2, on), mix(0.35, 1.0, on));
}`;

// A lamp post: a pole, an arm and the housing the lamp hangs in.
function buildPost() {
  const pole = new CylinderGeometry(0.05, 0.08, 3, 6);
  pole.translate(0, 1.5, 0);
  const foot = new CylinderGeometry(0.14, 0.18, 0.2, 6);
  foot.translate(0, 0.1, 0);
  const arm = new BoxGeometry(0.62, 0.05, 0.05);
  arm.translate(0.27, 2.95, 0);
  const hood = new CylinderGeometry(0.05, 0.17, 0.12, 6);
  hood.translate(LAMP.x, LAMP.y + 0.17, 0);
  return mergeGeometries([pole, foot, arm, hood]);
}

// Old lamp posts on the veld, about one in nine cells of the prop field, seeded by the cell like
// the rest so the same post always stands in the same place. Unlit: a dark post with a dead
// lamp. Standing by one for a moment lights it for the rest of the run: its lamp glows, it
// throws a pool on the ground and the grass (through the shared beacon uniforms, the nearest
// eight to the player) and it burns skelms that come close.
export class Beacons {
  constructor(scene, cfg, lightU) {
    this.cfg = cfg;
    this.u = lightU;
    this.posts = new InstancedMesh(buildPost(), new MeshLambertMaterial({ color: new Color(cfg.propColor) }), CAP);
    this.lamps = new InstancedMesh(new BoxGeometry(0.16, 0.2, 0.16), new MeshBasicMaterial(), CAP);
    for (const m of [this.posts, this.lamps]) {
      m.frustumCulled = false;
      m.count = 0;
      scene.add(m);
    }
    this.dead = new Color(0.012, 0.012, 0.016);
    this.live = new Color(cfg.flameColor).multiplyScalar(4.5);
    for (let i = 0; i < CAP; i++) this.lamps.setColorAt(i, this.dead);

    this.ringMat = new ShaderMaterial({
      uniforms: { uColor: { value: new Color(cfg.lanternColor) }, uProgress: { value: 0 } },
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    this.ring = new Mesh(new RingGeometry(1.0, 1.09, 56), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.06;
    this.ring.visible = false;
    this.ring.frustumCulled = false;
    scene.add(this.ring);

    // the posts in the field around the player
    this.n = 0;
    this.fx = new Float32Array(CAP);
    this.fz = new Float32Array(CAP);
    this.fkey = new Float64Array(CAP);
    this.flit = new Uint8Array(CAP);
    // every beacon lit this run, wherever it is
    this.lit = new Set();
    this.litX = [];
    this.litZ = [];
    // the lit beacons nearest the player, as indices into the lists above
    this.near = new Int32Array(BEACON_MAX);
    this.nearCount = 0;
    this.signature = -1;
    this.charge = 0;
    this.charging = -1;
    this.nearUnlit2 = Infinity; // squared distance from the player to the nearest unlit post, each step
    this.pcx = 0x7fffffff;
    this.pcz = 0x7fffffff;
    this.rgb = new Float32Array(3);
    _c.set(cfg.lanternColor);
    this.rgb[0] = _c.r;
    this.rgb[1] = _c.g;
    this.rgb[2] = _c.b;
  }

  get litCount() {
    return this.litX.length;
  }

  reset() {
    this.lit.clear();
    this.litX.length = 0;
    this.litZ.length = 0;
    this.charge = 0;
    this.charging = -1;
    this.nearUnlit2 = Infinity;
    this.ring.visible = false;
    this.pcx = 0x7fffffff; // rebuild the field with every lamp dead
    this.n = 0;
    this.posts.count = 0;
    this.lamps.count = 0;
    this.refreshNearest(0, 0);
  }

  // Every rendered frame: the field follows the player a cell at a time.
  update(playerPos) {
    const C = this.cfg.propCell;
    const pcx = Math.floor(playerPos.x / C), pcz = Math.floor(playerPos.z / C);
    if (pcx === this.pcx && pcz === this.pcz) return;
    this.pcx = pcx;
    this.pcz = pcz;
    this.rebuild(pcx, pcz);
    this.refreshNearest(playerPos.x, playerPos.z);
  }

  rebuild(pcx, pcz) {
    const cfg = this.cfg;
    const C = cfg.propCell, half = (cfg.propField | 0) >> 1;
    const keep2 = cfg.beaconKeepOut * cfg.beaconKeepOut;
    let n = 0;
    for (let dz = -half; dz <= half && n < CAP; dz++) {
      for (let dx = -half; dx <= half && n < CAP; dx++) {
        const cx = pcx + dx, cz = pcz + dz;
        const rng = seededRandom(cellSeed(cx, cz, 53));
        if (rng() >= cfg.beaconChance) continue;
        const x = (cx + 0.15 + rng() * 0.7) * C, z = (cz + 0.15 + rng() * 0.7) * C;
        if (x * x + z * z < keep2) continue;
        const hx = x - HOUSE.x, hz = z - HOUSE.z;
        if (hx * hx + hz * hz < 13 * 13) continue; // not in the farmhouse
        const key = (cx + 32768) * 65536 + (cz + 32768);
        this.fx[n] = x;
        this.fz[n] = z;
        this.fkey[n] = key;
        this.flit[n] = this.lit.has(key) ? 1 : 0;
        _m.compose(_p.set(x, 0, z), _q.setFromAxisAngle(_up, rng() * 6.283), _s);
        this.posts.setMatrixAt(n, _m);
        this.lamps.setMatrixAt(n, _m.multiply(_mLamp));
        this.lamps.setColorAt(n, this.flit[n] ? this.live : this.dead);
        n++;
      }
    }
    this.n = n;
    this.posts.count = n;
    this.lamps.count = n;
    this.posts.instanceMatrix.needsUpdate = true;
    this.lamps.instanceMatrix.needsUpdate = true;
    this.lamps.instanceColor.needsUpdate = true;
    this.charging = -1;
    this.charge = 0;
    this.ring.visible = false;
  }

  // One fixed step: the nearest unlit post within reach charges while the player stays by it.
  // Returns true on the step a beacon is lit.
  step(dt, playerPos) {
    const cfg = this.cfg;
    const px = playerPos.x, pz = playerPos.z;
    let best = -1, bestD = cfg.beaconTouch * cfg.beaconTouch;
    let nearest = Infinity;
    for (let i = 0; i < this.n; i++) {
      if (this.flit[i]) continue;
      const dx = this.fx[i] - px, dz = this.fz[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < nearest) nearest = d2;
      if (d2 < bestD) {
        bestD = d2;
        best = i;
      }
    }
    this.nearUnlit2 = nearest;
    if (best !== this.charging) {
      this.charging = best;
      this.charge = 0;
    }
    if (best < 0) {
      this.ring.visible = false;
      return false;
    }
    this.charge += dt;
    this.ring.visible = true;
    this.ring.position.x = this.fx[best];
    this.ring.position.z = this.fz[best];
    this.ringMat.uniforms.uProgress.value = Math.min(1, this.charge / Math.max(0.05, cfg.beaconCharge));
    if (this.charge < cfg.beaconCharge) return false;
    this.flit[best] = 1;
    this.lit.add(this.fkey[best]);
    this.litX.push(this.fx[best]);
    this.litZ.push(this.fz[best]);
    this.lamps.setColorAt(best, this.live);
    this.lamps.instanceColor.needsUpdate = true;
    this.charging = -1;
    this.charge = 0;
    this.ring.visible = false;
    this.refreshNearest(px, pz);
    return true;
  }

  // Picks the lit beacons nearest the player and, only when that set has changed, writes it
  // into the shared uniform array: x, z and a strength each, the unused entries zeroed.
  refreshNearest(px, pz) {
    const total = this.litX.length;
    const near = this.near;
    let count = 0;
    let sig = 0;
    for (let pass = 0; pass < BEACON_MAX && pass < total; pass++) {
      let best = -1, bestD = Infinity;
      for (let i = 0; i < total; i++) {
        let taken = false;
        for (let k = 0; k < count; k++) if (near[k] === i) taken = true;
        if (taken) continue;
        const dx = this.litX[i] - px, dz = this.litZ[i] - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD) {
          bestD = d2;
          best = i;
        }
      }
      if (best < 0) break;
      near[count++] = best;
      sig += (best + 1) * (best + 7);
    }
    this.nearCount = count;
    sig = sig * 16 + count;
    if (sig === this.signature) return;
    this.signature = sig;
    const arr = this.u.uBeacons.value;
    for (let k = 0; k < BEACON_MAX; k++) {
      if (k < count) arr[k].set(this.litX[near[k]], this.litZ[near[k]], 1);
      else arr[k].set(0, 0, 0);
    }
    this.u.uBeaconCount.value = count;
  }

  // True when the point is within the squared distance r2 of any beacon lit this run: the oil
  // burns faster in a beacon's light, and no can is put down beside one.
  litWithin(x, z, r2) {
    const lx = this.litX, lz = this.litZ;
    for (let i = 0; i < lx.length; i++) {
      const dx = lx[i] - x, dz = lz[i] - z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  // True when a post, lit or not, stands within r metres of the point.
  postNear(x, z, r) {
    const r2 = (r + 0.2) * (r + 0.2);
    for (let i = 0; i < this.n; i++) {
      const dx = this.fx[i] - x, dz = this.fz[i] - z;
      if (dx * dx + dz * dz < r2) return true;
    }
    return false;
  }

  // Metres from the point to the nearest beacon lit this run, Infinity when there is none.
  litDistance(x, z) {
    const lx = this.litX, lz = this.litZ;
    let best = Infinity;
    for (let i = 0; i < lx.length; i++) {
      const dx = lx[i] - x, dz = lz[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  // The lit beacons near the player burn what comes close, at dps.
  addBurners(hollow, radius, dps) {
    for (let k = 0; k < this.nearCount; k++) hollow.addBurner(this.litX[this.near[k]], this.litZ[this.near[k]], radius, dps);
  }

  // The glow of each lit lamp in the field, for the glints.
  draw(time, glints) {
    const rgb = this.rgb;
    for (let i = 0; i < this.n; i++) {
      if (!this.flit[i]) continue;
      const f = 0.85 + 0.15 * Math.sin(time * 9 + i * 2.1) * Math.sin(time * 3.3 + i);
      glints.add(this.fx[i], LAMP.y, this.fz[i], 4.2, rgb[0], rgb[1], rgb[2], 0.55 * f);
    }
  }
}

// The lamp's place within its post.
const _mLamp = new Matrix4().makeTranslation(LAMP.x, LAMP.y, 0);
