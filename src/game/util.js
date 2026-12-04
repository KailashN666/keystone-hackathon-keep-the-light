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

// Dry grass and bare earth, tiling.
export function groundTexture(size, rng) {
  const base = fbmTile(size, rng, [[4, 0.5], [8, 0.3], [16, 0.2]]);
  const fine = fbmTile(size, rng, [[64, 0.6], [128, 0.4]]);
  const blades = noiseTile(size, 256, rng);
  return pixelTexture(
    size,
    (i, x, y, data) => {
      const p = y * size + x;
      const n = base[p];
      const f = fine[p] - 0.5;
      const b = blades[p] > 0.82 ? 14 : 0; // sparse brighter blades of grass
      const t = smoothstep(0.35, 0.7, n); // earth to grass
      let r = lerp(72, 86, t) + f * 34 + b;
      let g = lerp(58, 82, t) + f * 30 + b;
      let bl = lerp(42, 50, t) + f * 22 + b * 0.5;
      data[i] = clamp(r, 0, 255);
      data[i + 1] = clamp(g, 0, 255);
      data[i + 2] = clamp(bl, 0, 255);
      data[i + 3] = 255;
    },
    { repeat: true }
  );
}

// Ground mist: white with a soft blotchy alpha, tiling.
export function mistTexture(size, rng) {
  const n = fbmTile(size, rng, [[3, 0.5], [6, 0.3], [12, 0.2]]);
  return pixelTexture(
    size,
    (i, x, y, data) => {
      const a = smoothstep(0.38, 0.78, n[y * size + x]);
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
