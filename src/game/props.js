import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lerp, seededRandom } from './util.js';

const UP = new Vector3(0, 1, 0);
const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _s = new Vector3();
const _e = new Euler();
const TOWER_HEIGHT = 10;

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

// Low stone walls in rough circles, each with a gap for a gate.
export function buildKraals(rng, kraals) {
  const parts = [];
  for (const k of kraals) {
    const segs = 12;
    const gap = Math.floor(rng() * segs);
    const segLen = ((Math.PI * 2 * k.r) / segs) * 0.97;
    for (let i = 0; i < segs; i++) {
      if (i === gap || i === (gap + 1) % segs) continue;
      const am = ((i + 0.5) / segs) * Math.PI * 2;
      const h = 0.55 + rng() * 0.3;
      parts.push(placed(new BoxGeometry(segLen, h, 0.7), k.x + Math.cos(am) * k.r, h / 2, k.z + Math.sin(am) * k.r, 0, -am - Math.PI / 2, 0));
    }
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

export class Props {
  constructor(scene, cfg) {
    this.cfg = cfg;
    const rng = seededRandom(777);
    const mat = new MeshLambertMaterial({ color: new Color(cfg.propColor) });
    this.group = new Group();
    scene.add(this.group);

    // Windpumps: two framed by the title camera, four more across the veld.
    this.pumps = [{ x: 14, z: 30, yaw: 0.3 }, { x: -20, z: 44, yaw: -0.5 }];
    for (let k = 0; k < 4; k++) this.pumps.push(this.scatter(rng, 45, 200));
    const towerGeo = buildWindpumpTower();
    const towers = this.pumps.map((p) => placed(towerGeo.clone(), p.x, 0, p.z, 0, p.yaw, 0));
    this.group.add(new Mesh(mergeGeometries(towers), mat));
    this.wheels = new InstancedMesh(buildWindpumpWheel(), mat, this.pumps.length);
    this.wheels.frustumCulled = false;
    this.spin = this.pumps.map(() => rng() * 6.28);
    this.spinSpeed = this.pumps.map(() => 0.6 + rng() * 0.8);
    this.group.add(this.wheels);

    this.group.add(this.instanced(buildAloe(rng), mat, 48, rng, 18, 210, 0.7, 1.4));
    this.group.add(this.instanced(buildDeadTree(rng), mat, 16, rng, 20, 220, 0.8, 1.4));

    const kraals = [];
    for (let k = 0; k < 5; k++) {
      const p = this.scatter(rng, 30, 200);
      kraals.push({ x: p.x, z: p.z, r: 6 + rng() * 4 });
    }
    this.group.add(new Mesh(buildKraals(rng, kraals), mat));

    const house = new Mesh(buildFarmhouse(), mat);
    house.position.set(-7, 0, 40);
    house.rotation.y = 0.2;
    this.group.add(house);
    this.windowMat = new MeshBasicMaterial({ fog: false });
    this.windowMat.color.set(cfg.windowColor).multiplyScalar(cfg.windowIntensity);
    const windows = new Mesh(buildWindows(), this.windowMat);
    windows.position.copy(house.position);
    windows.rotation.copy(house.rotation);
    this.group.add(windows);
  }

  // A seeded point in the annulus between rMin and rMax, outside the start clearing.
  scatter(rng, rMin, rMax) {
    const a = rng() * Math.PI * 2;
    const r = rMin + (rMax - rMin) * Math.sqrt(rng());
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, yaw: rng() * Math.PI * 2 };
  }

  instanced(geo, mat, count, rng, rMin, rMax, sMin, sMax) {
    const mesh = new InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const p = this.scatter(rng, rMin, rMax);
      const s = lerp(sMin, sMax, rng());
      _m.compose(_v.set(p.x, 0, p.z), _q.setFromEuler(_e.set(0, p.yaw, 0, 'XYZ')), _s.set(s, s, s));
      mesh.setMatrixAt(i, _m);
    }
    return mesh;
  }

  update(dt) {
    const speed = this.cfg.windpumpSpin;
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
    this.windowMat.color.set(this.cfg.windowColor).multiplyScalar(this.cfg.windowIntensity);
  }
}
