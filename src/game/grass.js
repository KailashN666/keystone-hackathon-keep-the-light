import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh,
  ShaderMaterial, UniformsLib, UniformsUtils, Vector2, Vector3,
} from 'three';
import { bladeTexture, cellSeed, lerp, seededRandom, smoothstep } from './util.js';
import { LANTERN_PARS, MOON_PARS } from './shade.js';

// Alpha tested tufts of dry grass on three crossed quads, one instanced draw call. Each tuft is a
// position, a yaw and a scale in an instanced attribute; the quads are placed and swayed in the
// vertex shader. The field is a grid of cells around the player: when the player crosses a cell
// boundary the cells that fell behind are refilled ahead, seeded by their coordinates, so the
// same ground always grows the same grass and the field never ends.
const GRASS_VERT = /* glsl */ `
#include <fog_pars_vertex>
attribute vec4 aTuft;
attribute vec4 aTint;
uniform float uTime;
uniform float uWind;
uniform vec3 uPlayer;
uniform float uFieldHalf;
varying vec2 vUv;
varying vec3 vWorldPos;
varying float vTint;
void main() {
  vUv = uv;
  vTint = aTint.x;
  float c = cos(aTuft.z);
  float s = sin(aTuft.z);
  float edge = max(abs(aTuft.x - uPlayer.x), abs(aTuft.y - uPlayer.z));
  float fade = 1.0 - smoothstep(uFieldHalf * 0.72, uFieldHalf, edge);
  vec3 p = position * (aTuft.w * fade);
  p.xz *= aTint.z;
  vec3 wp = vec3(aTuft.x + p.x * c - p.z * s, p.y, aTuft.y + p.x * s + p.z * c);
  float h = uv.y * uv.y;
  float gust = 0.5 + 0.5 * sin(uTime * 1.1 + (wp.x + wp.z) * 0.18 + aTint.y);
  float flutter = sin(uTime * 3.7 + aTint.y * 7.0 + wp.x * 0.6);
  wp.x += h * uWind * aTuft.w * (0.14 * gust + 0.04 * flutter);
  wp.z += h * uWind * aTuft.w * (0.07 * gust * cos(aTint.y) + 0.03 * flutter);
  vWorldPos = wp;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GRASS_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D uBlade;
uniform vec3 uGrassColor;
uniform vec2 uLanternGain;
${MOON_PARS}
${LANTERN_PARS}
varying vec2 vUv;
varying vec3 vWorldPos;
varying float vTint;
void main() {
  vec4 t = texture2D(uBlade, vUv);
  if (t.a < 0.5) discard;
  vec3 albedo = uGrassColor * (vTint * t.rgb);
  float tip = mix(0.35, 1.0, vUv.y);
  vec3 n = vec3(0.0, 1.0, 0.0);
  // The lantern lights a blade on its face whichever way the quad happens to stand: the normal
  // is taken as facing the lantern, so grass inside the pool is warm, brightest at the tips.
  vec3 warm = lanternLightFacing(vWorldPos) + beaconLight(vWorldPos);
  vec3 col = albedo * ((moonLight(n) + sunLight(vWorldPos)) * tip + warm * mix(uLanternGain.x, uLanternGain.y, vUv.y));
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

// Three unit quads crossed at 60 degrees, bottom at y = 0.
function buildTuft() {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    const c = Math.cos(a), s = Math.sin(a);
    const base = k * 4;
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
      pos.push(x * c, y, x * s);
      uv.push(x + 0.5, y);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export class Grass {
  constructor(scene, cfg, lightU, macro, width) {
    this.cfg = cfg;
    this.macro = macro; // the ground's large variation, so bare patches are bare of grass too
    this.cells = cfg.grassField | 0;
    this.cellSize = cfg.grassCell;
    const n = this.cells * this.cells;
    this.maxPerCell = Math.ceil(cfg.grassCount / n);
    this.capacity = this.maxPerCell * n;
    this.perCell = this.maxPerCell;
    this.cellX = new Int32Array(n).fill(0x7fffffff);
    this.cellZ = new Int32Array(n).fill(0x7fffffff);
    this.pcx = 0x7fffffff;
    this.pcz = 0x7fffffff;
    this.narrow = false; // half the tufts on a narrow screen
    this.quality = 1; // and half again when the frame rate watchdog says so

    const geo = buildTuft();
    this.tuft = new Float32Array(this.capacity * 4);
    this.tint = new Float32Array(this.capacity * 4);
    this.tuftAttr = new InstancedBufferAttribute(this.tuft, 4);
    this.tintAttr = new InstancedBufferAttribute(this.tint, 4);
    geo.setAttribute('aTuft', this.tuftAttr);
    geo.setAttribute('aTint', this.tintAttr);

    const uniforms = UniformsUtils.merge([UniformsLib.fog, {
      uBlade: { value: null },
      uGrassColor: { value: new Color(cfg.grassColor) },
      uLanternGain: { value: new Vector2(cfg.grassLanternLow, cfg.grassLanternTip) },
      uTime: { value: 0 },
      uWind: { value: cfg.grassWind },
      uPlayer: { value: new Vector3() },
      uFieldHalf: { value: (this.cells * this.cellSize) / 2 },
    }, lightU]);
    for (const k of Object.keys(lightU)) uniforms[k] = lightU[k]; // share, do not copy
    uniforms.uBlade.value = bladeTexture(128, seededRandom(4242));
    this.material = new ShaderMaterial({
      uniforms,
      vertexShader: GRASS_VERT,
      fragmentShader: GRASS_FRAG,
      side: DoubleSide,
      fog: true,
    });
    this.mesh = new InstancedMesh(geo, this.material, this.capacity);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.setWidth(width);
  }

  // Half the tufts on a narrow screen.
  setWidth(width) {
    const narrow = width < 700;
    if (narrow === this.narrow && this.pcx !== 0x7fffffff) return;
    this.narrow = narrow;
    this.applyDensity();
  }

  // The adaptive quality step: a fraction of the tufts.
  setQuality(q) {
    this.quality = q;
    this.applyDensity();
  }

  // The tufts per cell from the count, the screen and the quality, within the capacity built
  // at start. Changes the stride, so every cell is refilled.
  applyDensity() {
    const n = this.cells * this.cells;
    const want = (this.cfg.grassCount / n) * (this.narrow ? 0.5 : 1) * this.quality;
    this.perCell = Math.max(1, Math.min(this.maxPerCell, Math.ceil(want)));
    this.mesh.count = this.perCell * n;
    this.cellX.fill(0x7fffffff);
    this.pcx = 0x7fffffff;
  }

  // Refills the tufts of one cell from its seed.
  fill(slot, cx, cz) {
    const cfg = this.cfg;
    const rng = seededRandom(cellSeed(cx, cz, 91));
    const C = this.cellSize;
    const { tuft, tint, perCell } = this;
    for (let k = 0; k < perCell; k++) {
      const i = (slot * perCell + k) * 4;
      const x = (cx + rng()) * C;
      const z = (cz + rng()) * C;
      const density = 0.12 + 0.88 * smoothstep(0.3, 0.7, this.macro.sample(x, z));
      const grows = rng() < density;
      tuft[i] = x;
      tuft[i + 1] = z;
      tuft[i + 2] = rng() * Math.PI;
      tuft[i + 3] = grows ? cfg.grassHeight * lerp(0.7, 1.35, rng()) : 0;
      tint[i] = 1 + (rng() - 0.5) * 2 * cfg.grassTint;
      tint[i + 1] = rng() * 6.283;
      tint[i + 2] = lerp(0.8, 1.25, rng());
      tint[i + 3] = 0;
    }
    this.cellX[slot] = cx;
    this.cellZ[slot] = cz;
  }

  update(time, playerPos) {
    const u = this.material.uniforms;
    u.uTime.value = time;
    u.uPlayer.value.copy(playerPos);
    const C = this.cellSize, N = this.cells, half = N >> 1;
    const pcx = Math.floor(playerPos.x / C);
    const pcz = Math.floor(playerPos.z / C);
    if (pcx === this.pcx && pcz === this.pcz) return;
    this.pcx = pcx;
    this.pcz = pcz;
    let changed = false;
    for (let sz = 0; sz < N; sz++) {
      const cz = pcz - half + ((((sz - pcz + half) % N) + N) % N);
      for (let sx = 0; sx < N; sx++) {
        const cx = pcx - half + ((((sx - pcx + half) % N) + N) % N);
        const slot = sz * N + sx;
        if (this.cellX[slot] !== cx || this.cellZ[slot] !== cz) {
          this.fill(slot, cx, cz);
          changed = true;
        }
      }
    }
    if (changed) {
      this.tuftAttr.needsUpdate = true;
      this.tintAttr.needsUpdate = true;
    }
  }

  applyTunables() {
    const cfg = this.cfg;
    const u = this.material.uniforms;
    u.uGrassColor.value.set(cfg.grassColor);
    u.uWind.value = cfg.grassWind;
    u.uLanternGain.value.set(cfg.grassLanternLow, cfg.grassLanternTip);
    // count and height are baked into the cells: refill them
    this.applyDensity();
  }
}
