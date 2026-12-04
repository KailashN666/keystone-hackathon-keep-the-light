import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellSeed, lerp, seededRandom } from './util.js';

const UP = new Vector3(0, 1, 0);
const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _s = new Vector3();
const _e = new Euler();
const TOWER_HEIGHT = 10;
const CAP = { pumps: 10, aloes: 180, trees: 70, walls: 120 };
export const HOUSE = { x: -7, z: 40, yaw: 0.2 };

// Scale, rotate (Euler, given order) and translate a fresh geometry in place.
function placed(geo, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, order = 'XYZ') {
  _e.set(rx, ry, rz, order);
  _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.set(sx, sy, sz));
  geo.applyMatrix4(_m);
  return geo;
}

// A thin cylinder from a to b.
function strut(rTop, rBottom, ax, ay, az, bx, by, bz, segments = 5) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const g = new CylinderGeometry(rTop, rBottom, len, segments, 1);
  _q.setFromUnitVectors(UP, _v.set(dx / len, dy / len, dz / len));
  g.applyQuaternion(_q);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

export function buildWindpumpTower() {
  const H = TOWER_HEIGHT;
  const parts = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    parts.push(strut(0.06, 0.09, sx * 1.6, 0, sz * 1.6, sx * 0.45, H, sz * 0.45));
  }
  for (const h of [2.5, 5, 7.5]) {
    const r = lerp(1.6, 0.45, h / H);
    parts.push(placed(new BoxGeometry(r * 2, 0.06, 0.06), 0, h, r));
    parts.push(placed(new BoxGeometry(r * 2, 0.06, 0.06), 0, h, -r));
    parts.push(placed(new BoxGeometry(0.06, 0.06, r * 2), r, h, 0));
    parts.push(placed(new BoxGeometry(0.06, 0.06, r * 2), -r, h, 0));
  }
  parts.push(placed(new BoxGeometry(1.3, 0.12, 1.3), 0, H, 0)); // platform
  parts.push(placed(new BoxGeometry(0.3, 0.4, 0.5), 0, H + 0.55, 0)); // gearbox
  parts.push(placed(new CylinderGeometry(0.07, 0.07, 1.8, 6), 0, H + 0.7, -0.3, Math.PI / 2, 0, 0)); // axle
  parts.push(placed(new BoxGeometry(0.05, 1.0, 1.3), 0, H + 0.75, -1.6)); // tail vane
  return mergeGeometries(parts);
}

// The bladed wheel, facing +Z, centred on its hub so it can spin about Z.
export function buildWindpumpWheel() {
  const parts = [new TorusGeometry(1.75, 0.05, 6, 28)];
  parts.push(placed(new CylinderGeometry(0.16, 0.16, 0.3, 8), 0, 0, 0, Math.PI / 2, 0, 0));
  const blades = 16;
  for (let k = 0; k < blades; k++) {
    const a = (k / blades) * Math.PI * 2;
    parts.push(placed(new BoxGeometry(0.3, 1.45, 0.03), Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0, 0, 0, a - Math.PI / 2));
  }
  return mergeGeometries(parts);
}

export function buildAloe(rng) {
  const parts = [placed(new CylinderGeometry(0.1, 0.16, 0.5, 6), 0, 0.25, 0)];
  const leaves = 9;
  for (let k = 0; k < leaves; k++) {
    const a = (k / leaves) * Math.PI * 2 + rng() * 0.4;
    const tilt = 0.55 + rng() * 0.5;
    const len = 0.9 + rng() * 0.5;
    const leaf = new ConeGeometry(0.17, len, 4, 1);
    leaf.translate(0, len / 2, 0);
    leaf.scale(1, 1, 0.45);
    parts.push(placed(leaf, 0, 0.45, 0, tilt, a, 0, 1, 1, 1, 'YXZ'));
  }
  parts.push(placed(new CylinderGeometry(0.03, 0.04, 1.3, 4), 0.1, 1.3, 0, 0.12, 0, 0.15));
  parts.push(placed(new ConeGeometry(0.1, 0.4, 5), 0.25, 2.05, 0.02));
  return mergeGeometries(parts);
}

export function buildDeadTree(rng) {
  const parts = [placed(new CylinderGeometry(0.1, 0.38, 4.4, 7), 0, 2.2, 0)];
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rng() * 0.8;
    const h = 2.0 + rng() * 2.0;
    const len = 1.4 + rng() * 1.4;
    const tilt = 0.6 + rng() * 0.6;
    const branch = new CylinderGeometry(0.03, 0.09, len, 5);
    branch.translate(0, len / 2, 0);
    parts.push(placed(branch, 0, h, 0, tilt, a, 0, 1, 1, 1, 'YXZ'));
    const twig = new CylinderGeometry(0.015, 0.04, len * 0.6, 4);
    twig.translate(0, len * 0.3, 0);
    const r = len * 0.7;
    parts.push(placed(twig, Math.sin(a) * Math.sin(tilt) * r, h + Math.cos(tilt) * r, Math.cos(a) * Math.sin(tilt) * r, tilt * 0.5, a + 0.9, 0, 1, 1, 1, 'YXZ'));
  }
  return mergeGeometries(parts);
}

// A Karoo farmhouse facing -Z: body, gable roof, chimney, a stoep with posts.
export function buildFarmhouse() {
  const parts = [placed(new BoxGeometry(9, 3.2, 5.5), 0, 1.6, 0)];
  const slope = 0.6;
  const L = (2.75 + 0.4) / Math.cos(slope);
  const cy = 3.2 + (L / 2) * Math.sin(slope);
  const cz = (L / 2) * Math.cos(slope);
  parts.push(placed(new BoxGeometry(9.8, 0.14, L), 0, cy, -cz, -slope, 0, 0));
  parts.push(placed(new BoxGeometry(9.8, 0.14, L), 0, cy, cz, slope, 0, 0));
  const R = 1.19; // the gable fill is a 3 sided prism, scaled to the roof span
  parts.push(placed(new CylinderGeometry(R, R, 9.0, 3, 1), 0, 3.2 + 0.5 * R, 0, -Math.PI / 2, Math.PI / 2, 0, 3.06, 1, 1, 'YXZ'));
  parts.push(placed(new BoxGeometry(0.7, 1.5, 0.7), 3.0, 4.1, 0.6));
  parts.push(placed(new BoxGeometry(9.6, 0.25, 2.3), 0, 0.12, -3.9));
  for (const x of [-4.4, -1.5, 1.5, 4.4]) parts.push(placed(new CylinderGeometry(0.08, 0.08, 2.4, 6), x, 1.45, -4.9));
  parts.push(placed(new BoxGeometry(9.8, 0.1, 2.6), 0, 2.7, -4.0, 0.15, 0, 0));
  return mergeGeometries(parts);
}

export function buildWindows() {
  const parts = [];
  for (const x of [-2.7, 2.7]) {
    const g = new PlaneGeometry(1.1, 1.3);
    g.rotateY(Math.PI);
    g.translate(x, 1.75, -2.78);
    parts.push(g);
  }
  return mergeGeometries(parts);
}

// Silhouettes across an endless veld. Every repeated prop is one InstancedMesh; a grid of cells
// around the player decides what stands where, each cell seeded by its coordinates, so the same
// windpump is always on the same rise. The two windpumps the title camera frames and the
// farmhouse are fixed. The start is a clearing.
export class Props {
  constructor(scene, cfg) {
    this.cfg = cfg;
    const rng = seededRandom(777);
    const mat = (this.mat = new MeshLambertMaterial({ color: new Color(cfg.propColor) }));
    this.group = new Group();
    scene.add(this.group);

    this.fixedPumps = [{ x: 14, z: 30, yaw: 0.3 }, { x: -20, z: 44, yaw: -0.5 }];
    this.towers = this.instanced(buildWindpumpTower(), mat, CAP.pumps);
    this.wheels = this.instanced(buildWindpumpWheel(), mat, CAP.pumps);
    this.aloes = this.instanced(buildAloe(rng), mat, CAP.aloes);
    this.trees = this.instanced(buildDeadTree(rng), mat, CAP.trees);
    this.walls = this.instanced(new BoxGeometry(1, 1, 1), mat, CAP.walls);
    this.pumps = []; // { x, z, yaw } per used tower slot
    // where something stands, as circles (x, z, radius): nothing is put down against a prop
    this.solid = new Float32Array((CAP.pumps + CAP.aloes + CAP.trees + CAP.walls + 1) * 3);
    this.solidN = 0;
    this.spin = new Float32Array(CAP.pumps);
    this.spinSpeed = new Float32Array(CAP.pumps);
    for (let i = 0; i < CAP.pumps; i++) {
      this.spin[i] = rng() * 6.28;
      this.spinSpeed[i] = 0.6 + rng() * 0.8;
    }

    const house = new Mesh(buildFarmhouse(), mat);
    house.position.set(HOUSE.x, 0, HOUSE.z);
    house.rotation.y = HOUSE.yaw;
    this.group.add(house);
    // The windows are fogged like the house, so they never float alone when the house has
    // dissolved; they start bright enough to glow through the fog at the title distance.
    this.windowMat = new MeshBasicMaterial();
    this.windowMat.color.set(cfg.windowColor).multiplyScalar(cfg.windowIntensity);
    const windows = new Mesh(buildWindows(), this.windowMat);
    windows.position.copy(house.position);
    windows.rotation.copy(house.rotation);
    this.group.add(windows);

    this.pcx = 0x7fffffff;
    this.pcz = 0x7fffffff;
  }

  instanced(geo, mat, cap) {
    const mesh = new InstancedMesh(geo, mat, cap);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.group.add(mesh);
    return mesh;
  }

  // Too close to the start clearing, the farmhouse or a fixed windpump.
  blocked(x, z, keepOut) {
    if (x * x + z * z < keepOut * keepOut) return true;
    const hx = x - HOUSE.x, hz = z - HOUSE.z;
    if (hx * hx + hz * hz < 13 * 13) return true;
    for (const p of this.fixedPumps) {
      const dx = x - p.x, dz = z - p.z;
      if (dx * dx + dz * dz < 8 * 8) return true;
    }
    return false;
  }

  place(mesh, x, z, yaw, s) {
    if (mesh.count >= mesh.instanceMatrix.count) return false;
    _m.compose(_v.set(x, 0, z), _q.setFromEuler(_e.set(0, yaw, 0, 'XYZ')), _s.set(s, s, s));
    mesh.setMatrixAt(mesh.count++, _m);
    return true;
  }

  addPump(x, z, yaw) {
    if (this.pumps.length >= CAP.pumps) return;
    this.place(this.towers, x, z, yaw, 1);
    this.pumps.push({ x, z, yaw });
    this.addSolid(x, z, 2.3);
  }

  addSolid(x, z, r) {
    const n = this.solidN * 3;
    if (n >= this.solid.length) return;
    this.solid[n] = x;
    this.solid[n + 1] = z;
    this.solid[n + 2] = r;
    this.solidN++;
  }

  // True when a prop stands within pad metres of the point.
  near(x, z, pad) {
    const s = this.solid;
    for (let i = 0, n = this.solidN * 3; i < n; i += 3) {
      const dx = s[i] - x, dz = s[i + 1] - z, r = s[i + 2] + pad;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  // Metres from the point to the nearest windpump, Infinity when none stands in the field.
  pumpDistance(x, z) {
    let best = Infinity;
    for (let i = 0; i < this.pumps.length; i++) {
      const dx = this.pumps[i].x - x, dz = this.pumps[i].z - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  // Low stone walls in a rough circle with a gap for a gate, as scaled unit boxes.
  addKraal(rng, x, z) {
    const r = 5 + rng() * 4;
    const segs = 12;
    const gap = Math.floor(rng() * segs);
    const segLen = ((Math.PI * 2 * r) / segs) * 0.97;
    for (let i = 0; i < segs; i++) {
      if (i === gap || i === (gap + 1) % segs) continue;
      if (this.walls.count >= CAP.walls) return;
      const am = ((i + 0.5) / segs) * Math.PI * 2;
      const h = 0.55 + rng() * 0.3;
      _m.compose(
        _v.set(x + Math.cos(am) * r, h / 2, z + Math.sin(am) * r),
        _q.setFromEuler(_e.set(0, -am - Math.PI / 2, 0, 'XYZ')),
        _s.set(segLen, h, 0.7)
      );
      this.walls.setMatrixAt(this.walls.count++, _m);
      this.addSolid(x + Math.cos(am) * r, z + Math.sin(am) * r, segLen * 0.5);
    }
  }

  // The contents of one cell, from its seed: a few aloes, sometimes a dead tree, now and then
  // a kraal or a windpump.
  fillCell(cx, cz) {
    const cfg = this.cfg;
    const C = cfg.propCell;
    const rng = seededRandom(cellSeed(cx, cz, 7));
    const density = cfg.propDensity;
    const r = rng();
    const aloes = Math.round((r < 0.3 ? 0 : r < 0.75 ? 1 : 2) * density);
    for (let k = 0; k < aloes; k++) {
      const x = (cx + rng()) * C, z = (cz + rng()) * C;
      const yaw = rng() * 6.283, s = lerp(0.7, 1.4, rng());
      if (!this.blocked(x, z, 14) && this.place(this.aloes, x, z, yaw, s)) this.addSolid(x, z, 0.8 * s);
    }
    if (rng() < 0.35 * density) {
      const x = (cx + rng()) * C, z = (cz + rng()) * C;
      const yaw = rng() * 6.283, s = lerp(0.8, 1.4, rng());
      if (!this.blocked(x, z, 16) && this.place(this.trees, x, z, yaw, s)) this.addSolid(x, z, 0.45 * s);
    }
    if (rng() < 0.12 * density) {
      const x = (cx + 0.5) * C, z = (cz + 0.5) * C;
      if (!this.blocked(x, z, 24)) this.addKraal(rng, x, z);
    }
    if (rng() < 0.1 * density) {
      const x = (cx + 0.2 + rng() * 0.6) * C, z = (cz + 0.2 + rng() * 0.6) * C;
      if (!this.blocked(x, z, 30)) this.addPump(x, z, rng() * 6.283);
    }
  }

  // Rebuilds every instance for the cells around the player. Cheap: a few hundred matrices.
  rebuild(pcx, pcz) {
    const N = this.cfg.propField | 0, half = N >> 1;
    this.towers.count = 0;
    this.aloes.count = 0;
    this.trees.count = 0;
    this.walls.count = 0;
    this.pumps.length = 0;
    this.solidN = 0;
    this.addSolid(HOUSE.x, HOUSE.z, 7); // the farmhouse and its stoep
    for (const p of this.fixedPumps) this.addPump(p.x, p.z, p.yaw);
    for (let dz = -half; dz <= half; dz++) {
      for (let dx = -half; dx <= half; dx++) this.fillCell(pcx + dx, pcz + dz);
    }
    this.wheels.count = this.pumps.length;
    this.towers.instanceMatrix.needsUpdate = true;
    this.aloes.instanceMatrix.needsUpdate = true;
    this.trees.instanceMatrix.needsUpdate = true;
    this.walls.instanceMatrix.needsUpdate = true;
  }

  update(dt, playerPos) {
    const cfg = this.cfg;
    const C = cfg.propCell;
    const pcx = Math.floor(playerPos.x / C), pcz = Math.floor(playerPos.z / C);
    if (pcx !== this.pcx || pcz !== this.pcz) {
      this.pcx = pcx;
      this.pcz = pcz;
      this.rebuild(pcx, pcz);
    }
    const speed = cfg.windpumpSpin;
    for (let i = 0; i < this.pumps.length; i++) {
      const p = this.pumps[i];
      this.spin[i] += dt * speed * this.spinSpeed[i];
      _v.set(p.x + Math.sin(p.yaw) * 0.75, TOWER_HEIGHT + 0.7, p.z + Math.cos(p.yaw) * 0.75);
      _q.setFromEuler(_e.set(0, p.yaw, this.spin[i], 'YXZ'));
      _m.compose(_v, _q, _s.set(1, 1, 1));
      this.wheels.setMatrixAt(i, _m);
    }
    this.wheels.instanceMatrix.needsUpdate = true;
  }

  applyTunables() {
    const cfg = this.cfg;
    this.windowMat.color.set(cfg.windowColor).multiplyScalar(cfg.windowIntensity);
    this.mat.color.set(cfg.propColor);
    this.pcx = 0x7fffffff; // density may have changed: rebuild on the next frame
  }
}
