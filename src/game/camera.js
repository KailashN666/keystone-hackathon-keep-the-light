import { PerspectiveCamera, Vector3 } from 'three';
import { damp, smoothstep } from './util.js';

const UP = new Vector3(0, 1, 0);
const _p = new Vector3();
const _l = new Vector3();
const _f = new Vector3();

// Two poses: the low title shot and the three quarter top down play view, blended on a switch.
export class CameraRig {
  constructor(cfg, width, height) {
    this.cfg = cfg;
    this.camera = new PerspectiveCamera(cfg.cameraFov, width / height, 0.5, 2000);
    this.mode = 'title';
    this.blend = 1;
    this.pos = new Vector3();
    this.look = new Vector3();
    this.fromPos = new Vector3();
    this.fromLook = new Vector3();
    this.toPos = new Vector3();
    this.toLook = new Vector3();
    this.travel = new Vector3(0, 0, 1);
    this.shakeAmp = 0;
    this.rumbleAmp = 0;
    this.titleTime = 0;
    this.snapNext = true;
    this.setSize(width, height);
  }

  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.fromPos.copy(this.pos);
    this.fromLook.copy(this.look);
    this.blend = 0;
    this.snapNext = true;
    if (mode === 'title') this.titleTime = 0;
  }

  shake(amp) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  // A small low rumble: a Brute's footfall close by.
  rumble(amp) {
    this.rumbleAmp = Math.max(this.rumbleAmp, amp);
  }

  // Keeps at least cameraMinHalfWidth metres visible either side of the player on narrow screens.
  setSize(width, height) {
    const cfg = this.cfg;
    const cam = this.camera;
    cam.aspect = width / height;
    const dist = Math.sqrt(cfg.cameraUp * cfg.cameraUp + cfg.cameraBack * cfg.cameraBack);
    const halfH = Math.atan(cfg.cameraMinHalfWidth / dist);
    const needV = (2 * Math.atan(Math.tan(halfH) / cam.aspect) * 180) / Math.PI;
    cam.fov = Math.max(cfg.cameraFov, needV);
    cam.updateProjectionMatrix();
  }

  // Ground basis of the view: forward and right, for the keyboard.
  getBasis(outForward, outRight) {
    this.camera.getWorldDirection(_f);
    _f.y = 0;
    if (_f.lengthSq() < 1e-6) _f.set(0, 0, 1);
    outForward.copy(_f).normalize();
    outRight.crossVectors(outForward, UP);
  }

  // Every rendered frame. moveX, moveZ is the player's current walk direction.
  update(dt, time, playerPos, moveX, moveZ) {
    const cfg = this.cfg;
    if (moveX * moveX + moveZ * moveZ > 0.01) {
      this.travel.x = damp(this.travel.x, moveX, 3, dt);
      this.travel.z = damp(this.travel.z, moveZ, 3, dt);
    }
    if (this.mode === 'play') {
      this.toPos.set(playerPos.x, cfg.cameraUp, playerPos.z - cfg.cameraBack);
      this.toLook.set(playerPos.x + this.travel.x * cfg.cameraLookAhead, 0.8, playerPos.z + this.travel.z * cfg.cameraLookAhead);
    } else {
      this.titleTime += dt;
      const push = cfg.titlePushIn * smoothstep(0, cfg.titlePushTime, this.titleTime);
      this.toPos.set(playerPos.x + cfg.titleCamSide, cfg.titleCamUp, playerPos.z - cfg.titleCamBack + push);
      this.toLook.set(playerPos.x + cfg.titleLookX, cfg.titleLookY, playerPos.z + cfg.titleLookZ);
    }
    if (this.snapNext) {
      this.pos.copy(this.toPos);
      this.look.copy(this.toLook);
      this.snapNext = false;
    } else {
      const r = this.mode === 'play' ? cfg.cameraLag : 2.5;
      this.pos.x = damp(this.pos.x, this.toPos.x, r, dt);
      this.pos.y = damp(this.pos.y, this.toPos.y, r, dt);
      this.pos.z = damp(this.pos.z, this.toPos.z, r, dt);
      this.look.x = damp(this.look.x, this.toLook.x, r, dt);
      this.look.y = damp(this.look.y, this.toLook.y, r, dt);
      this.look.z = damp(this.look.z, this.toLook.z, r, dt);
    }
    if (this.blend < 1) {
      this.blend = Math.min(1, this.blend + dt / cfg.cameraBlendTime);
      const t = smoothstep(0, 1, this.blend);
      _p.lerpVectors(this.fromPos, this.pos, t);
      _l.lerpVectors(this.fromLook, this.look, t);
    } else {
      _p.copy(this.pos);
      _l.copy(this.look);
    }
    this.shakeAmp *= Math.exp(-dt * 7);
    if (this.shakeAmp > 0.001) {
      _p.x += Math.sin(time * 61.0) * this.shakeAmp;
      _p.y += Math.sin(time * 47.0 + 1.7) * this.shakeAmp * 0.7;
      _p.z += Math.sin(time * 53.0 + 0.4) * this.shakeAmp * 0.5;
    }
    // the rumble is slower and mostly up and down: felt, not seen as a shake
    this.rumbleAmp *= Math.exp(-dt * 5);
    if (this.rumbleAmp > 0.0005) {
      _p.y += Math.sin(time * 19.0) * this.rumbleAmp;
      _p.x += Math.sin(time * 13.0 + 0.9) * this.rumbleAmp * 0.4;
    }
    this.camera.position.copy(_p);
    this.camera.lookAt(_l);
    this.camera.updateMatrixWorld();
  }
}
