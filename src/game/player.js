import { BoxGeometry, CylinderGeometry, Group, Mesh, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dampAngle } from './util.js';
import { Lantern } from './lantern.js';
import { createFigureMaterial } from './hollowMesh.js';

const UP = new Vector3(0, 1, 0);
const _q = new Quaternion();
const _v = new Vector3();

function limb(rTop, rBottom, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const g = new CylinderGeometry(rTop, rBottom, len, 6, 1);
  _q.setFromUnitVectors(UP, _v.set(dx / len, dy / len, dz / len));
  g.applyQuaternion(_q);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

// A lone figure in a long coat and a wide hat, one arm out holding the lantern. One geometry.
export function buildFigure(cfg) {
  const parts = [];
  const coat = new CylinderGeometry(0.27, 0.2, 1.2, 10, 2);
  coat.translate(0, 0.95, 0);
  parts.push(coat);
  const shoulders = new SphereGeometry(0.29, 10, 6);
  shoulders.scale(1, 0.5, 0.75);
  shoulders.translate(0, 1.52, 0);
  parts.push(shoulders);
  for (const x of [-0.1, 0.1]) {
    const boot = new BoxGeometry(0.14, 0.4, 0.22);
    boot.translate(x, 0.2, 0.02);
    parts.push(boot);
  }
  const head = new SphereGeometry(0.15, 10, 8);
  head.translate(0, 1.7, 0.02);
  parts.push(head);
  const hatTop = new CylinderGeometry(0.13, 0.15, 0.2, 10);
  hatTop.translate(0, 1.9, 0);
  parts.push(hatTop);
  const brim = new CylinderGeometry(0.34, 0.34, 0.025, 14);
  brim.translate(0, 1.8, 0.03);
  parts.push(brim);
  parts.push(limb(0.05, 0.045, 0.26, 1.45, 0.05, cfg.lanternSide, cfg.lanternHeight + 0.26, cfg.lanternForward));
  parts.push(limb(0.05, 0.045, -0.26, 1.45, 0.0, -0.3, 0.9, -0.05));
  return mergeGeometries(parts);
}

export class Player {
  constructor(scene, cfg, lightU) {
    this.cfg = cfg;
    this.pos = new Vector3();
    this.yaw = 0;
    this.health = cfg.playerHealth;
    this.moving = false;
    this.bob = 0;
    this.vx = 0; // the velocity of the last step, walk and shove together
    this.vz = 0;
    this.shoveX = 0; // a shove in progress: a velocity and the time it still lasts
    this.shoveZ = 0;
    this.shoveLeft = 0;
    this.group = new Group();
    scene.add(this.group);
    // The same shader as the Hollow, in its figure form: lit by the moon and by its own lantern.
    this.material = createFigureMaterial(cfg, lightU);
    this.mesh = new Mesh(buildFigure(cfg), this.material);
    this.group.add(this.mesh);
    this.lantern = new Lantern(this.group, cfg);
    this.reset();
  }

  reset() {
    this.pos.set(0, 0, 0);
    this.yaw = -0.6; // facing the moon on the title screen
    this.health = this.cfg.playerHealth;
    this.moving = false;
    this.vx = 0;
    this.vz = 0;
    this.shoveLeft = 0;
    this.group.position.set(0, 0, 0);
    this.group.rotation.y = this.yaw;
    this.lantern.reset();
    this.lantern.setLit(true);
    this.lantern.updateWorld(this.pos, this.yaw);
  }

  get alive() {
    return this.health > 0;
  }

  // One fixed step. dirX, dirZ is the wanted walk direction on the ground, length 0 to 1.
  step(dt, dirX, dirZ) {
    const cfg = this.cfg;
    const len = Math.sqrt(dirX * dirX + dirZ * dirZ);
    this.moving = len > 0.001;
    let vx = 0, vz = 0;
    if (this.moving) {
      const speed = cfg.playerSpeed * Math.min(1, len);
      vx = (dirX / len) * speed;
      vz = (dirZ / len) * speed;
      this.yaw = dampAngle(this.yaw, Math.atan2(dirX, dirZ), cfg.playerTurnRate, dt);
      this.bob += dt * 11;
    }
    // A shove slides the player along the ground and is over when its time is up.
    if (this.shoveLeft > 0) {
      const t = Math.min(dt, this.shoveLeft);
      this.pos.x += this.shoveX * t;
      this.pos.z += this.shoveZ * t;
      this.shoveLeft -= dt;
    }
    this.pos.x += vx * dt;
    this.pos.z += vz * dt;
    this.pos.y = 0;
    this.vx = vx;
    this.vz = vz;
    this.group.position.set(this.pos.x, this.moving ? Math.abs(Math.sin(this.bob)) * 0.04 : 0, this.pos.z);
    this.group.rotation.y = this.yaw;
    this.lantern.updateWorld(this.pos, this.yaw);
  }

  // Pushes the player dist metres along (dx, dz) over time seconds, on the ground plane.
  shove(dx, dz, dist, time) {
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1e-4 || time <= 0) return;
    this.shoveX = ((dx / d) * dist) / time;
    this.shoveZ = ((dz / d) * dist) / time;
    this.shoveLeft = time;
  }

  // Returns true when this hit was the last.
  damage(amount) {
    this.health = Math.max(0, this.health - amount);
    this.lantern.hit();
    return this.health <= 0;
  }

  heal(amount) {
    this.health = Math.min(this.cfg.playerHealth, this.health + amount);
  }

  applyTunables() {
    this.material.uniforms.uBodyColor.value.set(this.cfg.figureColor);
    this.material.uniforms.uRimColor.value.set(this.cfg.hollowRimColor);
    this.lantern.applyTunables();
  }
}
