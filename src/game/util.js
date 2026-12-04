import { CanvasTexture, SRGBColorSpace, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';

// Deterministic random numbers (mulberry32) so the veld is the same every run.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A seed for a cell of an endless field, from its integer coordinates. The same cell always
// gets the same seed, so the veld is the same wherever the player walks back to.
export function cellSeed(cx, cz, salt) {
  let h = (Math.imul(cx | 0, 374761393) + Math.imul(cz | 0, 668265263) + (salt | 0)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
// Frame rate independent exponential approach of a value toward a target.
export function damp(current, target, rate, dt) {
  return lerp(current, target, 1 - Math.exp(-rate * dt));
}
export function dampAngle(current, target, rate, dt) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + d * (1 - Math.exp(-rate * dt));
}

// Seamless value noise tile in [0, 1].
export function noiseTile(size, cells, rng) {
  const grid = new Float32Array(cells * cells);
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  const out = new Float32Array(size * size);
  const scale = cells / size;
  for (let y = 0; y < size; y++) {
    const gy = y * scale;
    const y0 = Math.floor(gy);
    const fy = smoothstep(0, 1, gy - y0);
    const y1 = (y0 + 1) % cells;
    for (let x = 0; x < size; x++) {
      const gx = x * scale;
      const x0 = Math.floor(gx);
      const fx = smoothstep(0, 1, gx - x0);
      const x1 = (x0 + 1) % cells;
      const a = grid[y0 * cells + x0];
      const b = grid[y0 * cells + x1];
      const c = grid[y1 * cells + x0];
      const d = grid[y1 * cells + x1];
      out[y * size + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    }
  }
  return out;
}

// Several octaves of noiseTile summed, normalised to [0, 1].
export function fbmTile(size, rng, octaves) {
  const out = new Float32Array(size * size);
  let total = 0;
  for (const [cells, weight] of octaves) {
    const layer = noiseTile(size, cells, rng);
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * weight;
    total += weight;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// A tiling noise field that is both a texture for the ground shader and a lookup for the grass,
// so bare patches in the texture are bare of tufts too. worldSize is the metres per repeat.
export class TileNoise {
  constructor(size, worldSize, rng, octaves) {
    this.size = size;
    this.worldSize = worldSize;
    this.data = fbmTile(size, rng, octaves);
  }

  // Bilinear sample at a world position, in [0, 1].
  sample(x, z) {
    const s = this.size;
    let u = ((x / this.worldSize) % 1 + 1) % 1 * s;
    let v = ((z / this.worldSize) % 1 + 1) % 1 * s;
    const x0 = Math.floor(u), y0 = Math.floor(v);
    const fx = u - x0, fy = v - y0;
    const x1 = (x0 + 1) % s, y1 = (y0 + 1) % s;
    const d = this.data;
    const a = d[y0 * s + x0], b = d[y0 * s + x1], c = d[y1 * s + x0], e = d[y1 * s + x1];
    return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
  }

  // The field as a single channel texture (its value in every channel).
  texture() {
    const d = this.data;
    return pixelTexture(this.size, (i, x, y, data) => {
      const v = Math.round(clamp(d[y * this.size + x], 0, 1) * 255);
      data[i] = data[i + 1] = data[i + 2] = v;
      data[i + 3] = 255;
    }, { repeat: true, srgb: false });
  }
}

// A texture drawn pixel by pixel: fill(i, x, y, data) writes RGBA at data[i..i+3].
export function pixelTexture(size, fill, { repeat = false, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) fill((y * size + x) * 4, x, y, data);
  }
  ctx.putImageData(img, 0, 0);
  return finishTexture(canvas, repeat, srgb);
}

function finishTexture(canvas, repeat, srgb) {
  const tex = new CanvasTexture(canvas);
  if (srgb) tex.colorSpace = SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 4;
  return tex;
}

// A soft radial sprite: white, with alpha falling from the centre by the given power.
export function radialSprite(size, power = 2) {
  return pixelTexture(size, (i, x, y, data) => {
    const dx = (x + 0.5) / size - 0.5;
    const dy = (y + 0.5) / size - 0.5;
    const d = Math.min(1, Math.sqrt(dx * dx + dy * dy) * 2);
    const a = Math.pow(1 - d, power);
    data[i] = data[i + 1] = data[i + 2] = 255;
    data[i + 3] = Math.round(a * 255);
  });
}

// Dry grass and bare earth, tiling: pale straw over red brown earth, faint stones, sparse
// brighter blades. Drawn at a daylight albedo; the night comes from the lights.
export function groundTexture(size, rng) {
  const base = fbmTile(size, rng, [[4, 0.5], [8, 0.3], [16, 0.2]]);
  const fine = fbmTile(size, rng, [[32, 0.5], [64, 0.3], [128, 0.2]]);
  const blades = noiseTile(size, 256, rng);
  const stones = noiseTile(size, 48, rng);
  return pixelTexture(
    size,
    (i, x, y, data) => {
      const p = y * size + x;
      const n = base[p];
      const f = fine[p] - 0.5;
      const t = smoothstep(0.32, 0.72, n); // earth to grass
      let r = lerp(118, 158, t) + f * 70;
      let g = lerp(84, 134, t) + f * 62;
      let b = lerp(58, 82, t) + f * 44;
      if (blades[p] > 0.8) { // sparse pale blades
        const k = (blades[p] - 0.8) * 5 * 46;
        r += k; g += k; b += k * 0.6;
      }
      const s = stones[p];
      if (s > 0.74) { // a scatter of small pale grey stones
        const k = smoothstep(0.74, 0.8, s);
        r = lerp(r, 150, k); g = lerp(g, 146, k); b = lerp(b, 138, k);
      }
      data[i] = clamp(r, 0, 255);
      data[i + 1] = clamp(g, 0, 255);
      data[i + 2] = clamp(b, 0, 255);
      data[i + 3] = 255;
    },
    { repeat: true }
  );
}

// A tuft of grass for the alpha tested grass quads: several tapered blades fanning up from the
// bottom centre, paler toward the tips. Alpha is the blade shape; the colour tints it.
export function bladeTexture(size, rng) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = 'round';
  const blades = 9;
  for (let k = 0; k < blades; k++) {
    const x0 = size * (0.5 + (rng() - 0.5) * 0.3);
    const lean = (rng() - 0.5) * 0.9;
    const h = size * (0.55 + rng() * 0.42);
    const w = size * (0.028 + rng() * 0.03);
    const tipX = x0 + lean * h * 0.9;
    const cx = x0 + lean * h * 0.25;
    const shade = 0.72 + rng() * 0.28;
    // the blade is a stack of strokes thinning toward the tip
    const steps = 7;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps, t1 = (s + 1) / steps;
      const q = (t) => {
        const a = 1 - t;
        return [a * a * x0 + 2 * a * t * cx + t * t * tipX, size - (a * a * 0 + 2 * a * t * (h * 0.55) + t * t * h)];
      };
      const [ax, ay] = q(t0);
      const [bx, by] = q(t1);
      const v = Math.round(255 * shade * (0.78 + 0.22 * t1));
      ctx.strokeStyle = `rgba(${v},${Math.round(v * 0.96)},${Math.round(v * 0.84)},1)`;
      ctx.lineWidth = Math.max(1, w * (1 - t0 * 0.85));
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }
  const tex = finishTexture(canvas, false, true);
  tex.anisotropy = 1;
  return tex;
}

// Ground mist: white with a soft wispy alpha, tiling.
export function mistTexture(size, rng) {
  const n = fbmTile(size, rng, [[3, 0.45], [6, 0.3], [12, 0.15], [24, 0.1]]);
  return pixelTexture(
    size,
    (i, x, y, data) => {
      const a = smoothstep(0.4, 0.8, n[y * size + x]);
      data[i] = data[i + 1] = data[i + 2] = 255;
      data[i + 3] = Math.round(a * 255);
    },
    { repeat: true }
  );
}

// The moon's face: a pale disc with darker maria and a soft limb.
export function moonTexture(size, rng) {
  const n = fbmTile(size, rng, [[3, 0.5], [6, 0.3], [12, 0.2]]);
  return pixelTexture(size, (i, x, y, data) => {
    const dx = (x + 0.5) / size - 0.5;
    const dy = (y + 0.5) / size - 0.5;
    const d = Math.sqrt(dx * dx + dy * dy) * 2;
    const limb = 1 - smoothstep(0.82, 1.0, d) * 0.35;
    const maria = 1 - smoothstep(0.45, 0.7, n[y * size + x]) * 0.3;
    const v = 255 * limb * maria;
    data[i] = clamp(v * 0.94, 0, 255);
    data[i + 1] = clamp(v * 0.96, 0, 255);
    data[i + 2] = clamp(v, 0, 255);
    data[i + 3] = 255;
  });
}
