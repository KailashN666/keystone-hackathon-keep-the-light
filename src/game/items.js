import {
  AdditiveBlending, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh,
  Matrix4, MeshLambertMaterial, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const OIL = 0, WILDFIRE = 1, FROST = 2, THUNDER = 3, WISP = 4;
export const ITEM_NAMES = ['oil', 'wildfire', 'frost', 'thunder', 'wisp'];
const CAP = 8;
const TRIES = 32; // places tried for one item before giving up until the next second
const RING_AT = 0.84; // where on its quad the ring's bright line lies, as a fraction of the half width
const _m = new Matrix4();
const _q = new Quaternion();
const _p = new Vector3();
const _s = new Vector3(1, 1, 1);
const _c = new Color();
const _v = new Vector3();

// The column of light over an item: an upright quad that turns about its own foot to face the
// camera, wide at the foot and narrowing upward, bright along its axis with a soft halo beside
// it, thinning out toward the top. The instance carries the foot's place, the width at the foot
// (x scale), the height (y scale) and, as its colour, the item's colour times this frame's pulse.
const BEAM_VERT = /* glsl */ `
uniform float uFogNear;
uniform float uFogFar;
uniform float uTop;
varying vec2 vUv;
varying vec3 vColor;
varying float vFog;
void main() {
  vec3 foot = instanceMatrix[3].xyz;
  float w = instanceMatrix[0].x;
  float h = instanceMatrix[1].y;
  vec2 toCam = cameraPosition.xz - foot.xz;
  toCam /= max(length(toCam), 0.001);
  vec3 right = vec3(toCam.y, 0.0, -toCam.x);
  float taper = mix(1.0, uTop, uv.y);
  // the quad is three times the beam's own width: the rest is its halo
  vec3 p = foot + right * (position.x * w * 3.0 * taper) + vec3(0.0, position.y * h, 0.0);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vUv = uv;
#ifdef USE_INSTANCING_COLOR
  vColor = instanceColor;
#else
  vColor = vec3(1.0);
#endif
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const BEAM_FRAG = /* glsl */ `
uniform float uFog;
varying vec2 vUv;
varying vec3 vColor;
varying float vFog;
void main() {
  float x = abs(vUv.x - 0.5) * 6.0; // 0 on the axis, 1 at the edge of the beam itself, 3 at the edge of its halo
  float core = 1.0 - smoothstep(0.35, 1.0, x);
  float halo = 1.0 - x / 3.0;
  halo *= halo;
  float rise = pow(max(1.0 - vUv.y, 0.0), 1.4);
  float foot = smoothstep(0.0, 0.04, vUv.y);
  float a = (core + halo * 0.3) * rise * foot * (1.0 - uFog * vFog); // fogged lightly: it carries
  gl_FragColor = vec4(vColor * a, 1.0);
}`;

// The ring on the ground under an item: a soft bright line near the rim of a flat quad and a
// faint fill inside it.
const RING_VERT = /* glsl */ `
uniform float uFogNear;
uniform float uFogFar;
varying vec2 vUv;
varying vec3 vColor;
varying float vFog;
void main() {
  vec4 mv = viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
  vUv = uv;
#ifdef USE_INSTANCING_COLOR
  vColor = instanceColor;
#else
  vColor = vec3(1.0);
#endif
  vFog = smoothstep(uFogNear, uFogFar, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const RING_FRAG = /* glsl */ `
uniform float uFog;
varying vec2 vUv;
varying vec3 vColor;
varying float vFog;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float line = (d - ${RING_AT.toFixed(2)}) / 0.09;
  float a = (exp(-line * line) + max(1.0 - d, 0.0) * 0.16) * (1.0 - uFog * vFog);
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * a, 1.0);
}`;

// A unit quad with uvs: upright from its foot (x across, y up), or flat on the ground and centred.
function quad(flat) {
  const g = new BufferGeometry();
  const p = flat ? [-0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5] : [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0];
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

// Light added over whatever is behind it: tested against the depth buffer so a skelm in front
// hides it, never written to it, drawn after everything opaque and after the mist.
function glowMaterial(vertexShader, fragmentShader) {
  return new ShaderMaterial({
    uniforms: { uFogNear: { value: 22 }, uFogFar: { value: 66 }, uFog: { value: 0.45 }, uTop: { value: 0.25 } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
}

// Where something lying at x, z falls in the view: 1 on screen, clear of the edges and of the
// top bar; -1 in the strip the top bar covers (top is the bar's lower edge in clip space);
// 0 anywhere else, off screen or at the very edge.
function viewSpot(x, z, camera, top) {
  _v.set(x, 0.4, z).applyMatrix4(camera.matrixWorldInverse);
  if (_v.z > -0.5) return 0; // behind the camera
  _v.applyMatrix4(camera.projectionMatrix);
  if (Math.abs(_v.x) < 1.05 && _v.y >= top && _v.y < 1.1) return -1;
  return Math.abs(_v.x) < 0.86 && _v.y > -0.8 && _v.y < top ? 1 : 0;
}

// Things lying on the veld that are touched to use: cans of oil and the timed powers. Every one
// stands in a column of light with a soft ring on the ground under it, in a colour of its own
// that no skelm wears, so an item is never mistaken for an eye or a fire; a can also keeps its
// dark body, its glint and its small flame, a power its glint. Until the player has taken a can
// (and, separately, a power) each new one lands on screen, near, inside a wide circle that
// breathes for a while: found, not hunted for. Each is in the world once: its slot is freed
// before its effect fires, so a frame of overlap cannot collect it twice.
export class Items {
  constructor(scene, cfg) {
    this.cfg = cfg;
    this.capacity = CAP;
    this.type = new Int8Array(CAP).fill(-1);
    this.x = new Float32Array(CAP);
    this.z = new Float32Array(CAP);
    this.phase = new Float32Array(CAP);
    this.hail = new Float32Array(CAP); // seconds the wide circle around it still shows
    this.rgb = new Float32Array(15); // a linear colour per type
    this.onTake = null; // (type, x, z)
    this.onFirstCan = null; // () the first can of a run has been put down
    this.onFirstPower = null; // () and the first power
    this.blocked = null; // (x, z) true where a prop or a lamp post stands too close to put anything down
    this.top = 0.7; // the lower edge of the top bar in clip space (setView)
    this.oilTaken = false; // a can has been collected this run
    this.powerTaken = false; // and a power
    this.saidCan = false;
    this.saidPower = false;
    this.dirty = true;
    this.oilAt = 0;
    this.powerAt = 0;
    this.powerGap = 0; // seconds between powers when the game wants them more often than powerEvery; 0 for powerEvery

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

    // One instanced mesh of beams for every item, and one of rings: a ring under each and a
    // wide one around those not yet learned.
    this.beams = new InstancedMesh(quad(false), glowMaterial(BEAM_VERT, BEAM_FRAG), CAP);
    this.rings = new InstancedMesh(quad(true), glowMaterial(RING_VERT, RING_FRAG), CAP * 2);
    _c.setRGB(0, 0, 0);
    for (const mesh of [this.rings, this.beams]) {
      for (let i = 0; i < mesh.instanceMatrix.count; i++) mesh.setColorAt(i, _c); // the colour attribute exists from the start
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    this.rings.renderOrder = 6; // after the mist
    this.beams.renderOrder = 7;
    this.beamCol = this.beams.instanceColor.array;
    this.ringCol = this.rings.instanceColor.array;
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
    for (const mesh of [this.beams, this.rings]) {
      const u = mesh.material.uniforms;
      u.uFogNear.value = cfg.fogNear;
      u.uFogFar.value = cfg.fogFar;
      u.uFog.value = cfg.beamFog;
      u.uTop.value = cfg.beamTop;
    }
  }

  // The height of the view in pixels: the strip the top bar covers, in clip space. pad is what
  // a phone adds to it: the notch, and a bar laid out in rows.
  setView(height, pad = 0) {
    this.top = Math.max(0, Math.min(0.8, 1 - (2 * (this.cfg.itemTopBar + pad)) / Math.max(1, height)));
  }

  reset() {
    this.type.fill(-1);
    this.hail.fill(0);
    this.oilAt = this.cfg.oilCanFrom;
    this.powerAt = this.cfg.powerFrom;
    this.powerGap = 0;
    this.oilTaken = false;
    this.powerTaken = false;
    this.saidCan = false;
    this.saidPower = false;
    this.dirty = true;
  }

  // How many cans (oil true) or powers (oil false) lie in the world.
  countOf(oil) {
    let n = 0;
    for (let i = 0; i < CAP; i++) if (this.type[i] >= 0 && (this.type[i] === OIL) === oil) n++;
    return n;
  }

  // Puts one down between its two distances from the player, outside the light (minR is the
  // light's radius), never in the strip of the view the top bar covers, never against a prop
  // and, for a can, away from every lit beacon. Cans are biased away from the direction of
  // travel: the oil is mostly behind you. With mustSee the place is on screen, and nearer: just
  // outside the light, where any shape of screen shows it. Returns the slot it took, or -1 when
  // no such place turned up; the caller tries again a second later.
  place(type, player, minR, camera, beacons, mustSee) {
    const cfg = this.cfg;
    let slot = -1;
    for (let i = 0; i < CAP; i++) if (this.type[i] < 0) { slot = i; break; }
    if (slot < 0) return -1;
    const oil = type === OIL;
    const see = mustSee && camera;
    const lo = see ? Math.max(cfg.itemSeeMin, minR + 1.5) : Math.max(oil ? cfg.itemMinDist : cfg.powerMinDist, minR + 2);
    const hi = Math.max(lo, see ? cfg.itemSeeMax : oil ? cfg.itemMaxDist : cfg.powerMaxDist);
    const gap2 = oil && beacons ? cfg.oilCanBeaconGap * cfg.oilCanBeaconGap : 0;
    const speed = Math.sqrt(player.vx * player.vx + player.vz * player.vz);
    for (let k = 0; k < TRIES; k++) {
      let a = Math.random() * 6.283;
      if (oil && !see && speed > 1 && Math.random() < 0.7) {
        a = Math.atan2(-player.vz, -player.vx) + (Math.random() * 2 - 1) * 1.57;
      }
      const r = lo + Math.random() * (hi - lo);
      const x = player.pos.x + Math.cos(a) * r, z = player.pos.z + Math.sin(a) * r;
      if (gap2 > 0 && beacons.litWithin(x, z, gap2)) continue;
      if (this.blocked && this.blocked(x, z)) continue;
      if (camera) {
        const spot = viewSpot(x, z, camera, this.top);
        if (spot < 0 || (see && spot !== 1)) continue;
      }
      this.type[slot] = type;
      this.x[slot] = x;
      this.z[slot] = z;
      this.phase[slot] = Math.random() * 6.283;
      this.hail[slot] = 0;
      this.dirty = true;
      return slot;
    }
    return -1;
  }

  // One fixed step: the two spawn clocks, then touch and distance for everything lying about.
  // One that found no place (lit beacons or props all around, nowhere on screen) is tried again
  // a second later.
  step(dt, elapsed, player, lightRadius, camera, beacons) {
    const cfg = this.cfg;
    if (cfg.oil > 0 && elapsed >= this.oilAt) {
      if (this.countOf(true) >= cfg.oilCanMax) {
        this.oilAt += cfg.oilCanEvery;
      } else {
        const teach = !this.oilTaken; // until one has been collected, every can is shown to the player
        const slot = this.place(OIL, player, lightRadius, camera, beacons, teach);
        if (slot < 0) {
          this.oilAt = elapsed + 1;
        } else {
          this.oilAt += cfg.oilCanEvery;
          if (teach) this.hail[slot] = cfg.itemHailTime;
          if (!this.saidCan) {
            this.saidCan = true;
            if (this.onFirstCan) this.onFirstCan();
          }
        }
      }
    }
    if (cfg.powers > 0 && elapsed >= this.powerAt) {
      const every = this.powerGap > 0 ? this.powerGap : cfg.powerEvery;
      if (this.countOf(false) >= cfg.powerMax) {
        this.powerAt += every;
      } else {
        const teach = !this.powerTaken;
        const kinds = cfg.willowisp > 0 ? 4 : 3;
        const slot = this.place(WILDFIRE + Math.floor(Math.random() * kinds), player, lightRadius, camera, null, teach);
        if (slot < 0) {
          this.powerAt = elapsed + 1;
        } else {
          this.powerAt += every;
          if (teach) this.hail[slot] = cfg.itemHailTime;
          if (!this.saidPower) {
            this.saidPower = true;
            if (this.onFirstPower) this.onFirstPower();
          }
        }
      }
    }
    const px = player.pos.x, pz = player.pos.z;
    const touch2 = cfg.itemTouch * cfg.itemTouch, far2 = cfg.itemDespawn * cfg.itemDespawn;
    for (let i = 0; i < CAP; i++) {
      const t = this.type[i];
      if (t < 0) continue;
      if (this.hail[i] > 0) this.hail[i] -= dt;
      const dx = this.x[i] - px, dz = this.z[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < touch2) {
        this.type[i] = -1; // gone from the world first, then its effect
        this.hail[i] = 0;
        this.dirty = true;
        if (t === OIL) this.oilTaken = true;
        else this.powerTaken = true;
        if (this.onTake) this.onTake(t, this.x[i], this.z[i]);
      } else if (d2 > far2) {
        this.type[i] = -1; // left far behind: make room for the next
        this.hail[i] = 0;
        this.dirty = true;
      }
    }
  }

  // Every rendered frame: the cans' matrices when something changed; for each item its glint,
  // its column of light and the ring under it, and the wide circle around one not yet learned.
  draw(time, glints) {
    const cfg = this.cfg;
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
    const lit = cfg.beams > 0;
    const bc = this.beamCol, rc = this.ringCol;
    const ring = cfg.itemRing / RING_AT, wide = cfg.itemHailRing / RING_AT;
    let nb = 0, nr = 0;
    for (let i = 0; i < CAP; i++) {
      const t = this.type[i];
      if (t < 0) continue;
      const x = this.x[i], z = this.z[i], ph = this.phase[i];
      const pulse = 0.75 + 0.25 * Math.sin(time * 4 + ph);
      const j = t * 3;
      const r = rgb[j], g = rgb[j + 1], b = rgb[j + 2];
      if (t === OIL) {
        // the can's own glint in a wide soft halo, and the small flame over it
        glints.add(x, 0.45, z, 1.5, r * 2.2, g * 2.2, b * 2.2, pulse);
        glints.add(x, 0.45, z, 4.6, r, g, b, 0.3 * pulse);
        glints.add(x, 0.95, z, -0.9, r * 2.4, g * 2.2, b * 1.6, 0.95);
      } else {
        const y = 0.9 + Math.sin(time * 2 + ph) * 0.12;
        glints.add(x, y, z, 1.7, r * 2.4, g * 2.4, b * 2.4, pulse);
        glints.add(x, y, z, 5.2, r, g, b, 0.34 * pulse);
      }
      if (!lit) continue;
      // the column of light, pulsing slowly
      const slow = Math.sin(time * cfg.beamPulse + ph);
      const k = cfg.beamGain * (0.78 + 0.22 * slow);
      _m.makeScale(cfg.beamWidth, cfg.beamHeight, 1).setPosition(x, 0.02, z);
      this.beams.setMatrixAt(nb, _m);
      bc[nb * 3] = r * k;
      bc[nb * 3 + 1] = g * k;
      bc[nb * 3 + 2] = b * k;
      nb++;
      // the ring on the ground under it
      const rk = 1.15 * (0.85 + 0.15 * slow);
      _m.makeScale(ring, 1, ring).setPosition(x, 0.06, z);
      this.rings.setMatrixAt(nr, _m);
      rc[nr * 3] = r * rk;
      rc[nr * 3 + 1] = g * rk;
      rc[nr * 3 + 2] = b * rk;
      nr++;
      const left = this.hail[i];
      if (left > 0) {
        // not yet learned: a wide circle that breathes, fading out over its last second
        const breathe = Math.sin(time * 4.5);
        const s = wide * (0.94 + 0.06 * breathe);
        const hk = 1.5 * Math.min(1, left) * (0.7 + 0.3 * breathe);
        _m.makeScale(s, 1, s).setPosition(x, 0.07, z);
        this.rings.setMatrixAt(nr, _m);
        rc[nr * 3] = r * hk;
        rc[nr * 3 + 1] = g * hk;
        rc[nr * 3 + 2] = b * hk;
        nr++;
      }
    }
    this.beams.count = nb;
    this.rings.count = nr;
    if (nb > 0) {
      this.beams.instanceMatrix.needsUpdate = true;
      this.beams.instanceColor.needsUpdate = true;
      this.rings.instanceMatrix.needsUpdate = true;
      this.rings.instanceColor.needsUpdate = true;
    }
  }
}
