import { AdditiveBlending, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Points, ShaderMaterial } from 'three';

// Soft points of light with a hot core, each with its own colour and size in metres, drawn
// additively in one call: the glints of oil cans and pickups, the glow of lit beacons, wisps,
// patches of fire, the flash of a skelm burning away. A point given a negative size is drawn as
// a small flame instead of a round glint (the flame over a can of oil). Rebuilt every frame
// from whatever is alight: begin(), add() for each, end().
const VERT = /* glsl */ `
attribute vec4 aColor;
attribute float aSize;
uniform float uScale;
uniform float uFogNear;
uniform float uFogFar;
varying vec4 vColor;
varying float vFlame;
varying float vSeed;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float depth = -mvPosition.z;
  float fog = smoothstep(uFogNear, uFogFar, depth);
  vColor = vec4(aColor.rgb, aColor.a * (1.0 - 0.7 * fog)); // a glint carries through the fog
  vFlame = aSize < 0.0 ? 1.0 : 0.0;
  vSeed = position.x * 1.7 + position.z * 2.3;
  gl_PointSize = clamp(abs(aSize) * uScale / max(depth, 0.1), 0.0, 256.0);
  gl_Position = projectionMatrix * mvPosition;
}`;
const FRAG = /* glsl */ `
uniform float uTime;
varying vec4 vColor;
varying float vFlame;
varying float vSeed;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (vFlame > 0.5) {
    // a small flame: round at the foot, licking up to a point, hottest at its heart
    float t = clamp(0.5 - c.y, 0.0, 1.0); // 0 at the foot, 1 at the tip
    float sway = sin(uTime * 9.0 + vSeed + t * 5.0) * 0.06 * t;
    float w = 0.62 * sqrt(t) * pow(1.0 - t, 1.2) + 0.002;
    float x = abs(c.x - sway);
    float body = 1.0 - smoothstep(w * 0.5, w, x);
    if (body < 0.01) discard;
    float heart = (1.0 - smoothstep(0.0, w * 0.7, x)) * (1.0 - t);
    gl_FragColor = vec4(vColor.rgb * (body * 0.9 + heart * 2.0), vColor.a * body);
    return;
  }
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float soft = (1.0 - d) * (1.0 - d);
  float core = exp(-d * d * 18.0);
  gl_FragColor = vec4(vColor.rgb * (soft * 0.5 + core * 2.5), vColor.a);
}`;

export class Glints {
  constructor(scene, capacity = 160) {
    this.capacity = capacity;
    this.n = 0;
    this.pos = new Float32Array(capacity * 3);
    this.color = new Float32Array(capacity * 4);
    this.size = new Float32Array(capacity);
    this.geo = new BufferGeometry();
    this.posAttr = new Float32BufferAttribute(this.pos, 3);
    this.colorAttr = new Float32BufferAttribute(this.color, 4);
    this.sizeAttr = new Float32BufferAttribute(this.size, 1);
    for (const a of [this.posAttr, this.colorAttr, this.sizeAttr]) a.setUsage(DynamicDrawUsage);
    this.geo.setAttribute('position', this.posAttr);
    this.geo.setAttribute('aColor', this.colorAttr);
    this.geo.setAttribute('aSize', this.sizeAttr);
    this.geo.setDrawRange(0, 0);
    this.material = new ShaderMaterial({
      uniforms: { uScale: { value: 1 }, uFogNear: { value: 20 }, uFogFar: { value: 60 }, uTime: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(this.geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
  }

  // Pixels per metre at one metre of depth.
  setScale(pxPerMetre) {
    this.material.uniforms.uScale.value = pxPerMetre;
  }

  begin(fogNear, fogFar, time) {
    this.n = 0;
    this.material.uniforms.uFogNear.value = fogNear;
    this.material.uniforms.uFogFar.value = fogFar;
    this.material.uniforms.uTime.value = time || 0;
  }

  // One point: where, how wide in metres (negative for a flame that tall), a linear colour
  // (above 1 blooms) and an alpha.
  add(x, y, z, size, r, g, b, a) {
    const i = this.n;
    if (i >= this.capacity) return;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.color[i * 4] = r;
    this.color[i * 4 + 1] = g;
    this.color[i * 4 + 2] = b;
    this.color[i * 4 + 3] = a;
    this.size[i] = size;
    this.n = i + 1;
  }

  end() {
    this.geo.setDrawRange(0, this.n);
    this.posAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
  }
}
