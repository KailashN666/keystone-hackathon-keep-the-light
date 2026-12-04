import { Plane, Raycaster, Vector2, Vector3 } from 'three';

// Keyboard (WASD, arrows) and one held pointer (mouse or finger, pointer events only).
export class Input {
  constructor(canvas) {
    this.keys = Object.create(null);
    this.pointerDown = false;
    this.pointerId = -1;
    this.px = 0;
    this.py = 0;
    this.onPrimary = null; // called on every pointer down on the canvas
    this.onKey = null; // called with the key code on every key down
    this.raycaster = new Raycaster();
    this.plane = new Plane(new Vector3(0, 1, 0), 0);
    this.ndc = new Vector2();
    this.hit = new Vector3();
    this.forward = new Vector3(0, 0, 1); // the view basis on the ground, set by the game each frame
    this.right = new Vector3(-1, 0, 0);

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.pointerDown = true;
      this.pointerId = e.pointerId;
      this.px = e.clientX;
      this.py = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {
        // capture is a nicety; walking works without it
      }
      e.preventDefault();
      if (this.onPrimary) this.onPrimary();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.pointerDown || e.pointerId !== this.pointerId) return;
      this.px = e.clientX;
      this.py = e.clientY;
    });
    const release = (e) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerDown = false;
      this.pointerId = -1;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys[e.code] = true;
      if (this.onKey) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      for (const k in this.keys) this.keys[k] = false;
      this.pointerDown = false;
      this.pointerId = -1;
    });
  }

  // Writes the wanted walk direction (length 0 to 1) into out.x, out.z. Keys win over the pointer.
  getMove(out, camera, playerPos, width, height) {
    const k = this.keys;
    let f = 0;
    let r = 0;
    if (k.KeyW || k.ArrowUp) f += 1;
    if (k.KeyS || k.ArrowDown) f -= 1;
    if (k.KeyD || k.ArrowRight) r += 1;
    if (k.KeyA || k.ArrowLeft) r -= 1;
    if (f !== 0 || r !== 0) {
      out.x = this.forward.x * f + this.right.x * r;
      out.z = this.forward.z * f + this.right.z * r;
      const len = Math.sqrt(out.x * out.x + out.z * out.z);
      out.x /= len;
      out.z /= len;
      return true;
    }
    if (this.pointerDown) {
      this.ndc.set((this.px / width) * 2 - 1, -(this.py / height) * 2 + 1);
      this.raycaster.setFromCamera(this.ndc, camera);
      if (this.raycaster.ray.intersectPlane(this.plane, this.hit) !== null) {
        const dx = this.hit.x - playerPos.x;
        const dz = this.hit.z - playerPos.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d > 0.35) {
          const s = Math.min(1, (d - 0.35) / 1.2); // ease off when the pointer is right by the player
          out.x = (dx / d) * s;
          out.z = (dz / d) * s;
          return true;
        }
      }
    }
    out.x = 0;
    out.z = 0;
    return false;
  }
}
