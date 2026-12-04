import {
  Color, CylinderGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial, Quaternion, ShaderMaterial,
  SphereGeometry, UniformsLib, UniformsUtils, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothstep } from './util.js';
import { LANTERN_PARS, MOON_PARS } from './shade.js';

// One shader for the Hollow and for the figure. The Hollow are near black with a faint cold
// Fresnel rim from the moon and a strong warm light inside the lantern's reach; the figure is a
// lit coat, cool from the moon and warm from its own lantern, with a warm rim at its edges.
// Instanced bodies also sway and wobble like smoke in the vertex shader.
const SWAY = /* glsl */ `
  float ph = im[3].x * 0.37 + im[3].z * 0.51;
  float h = clamp(p.y * 0.45, 0.0, 1.0);
  float hh = h * h;
  p.x += sin(uTime * 1.3 + ph) * 0.05 * hh + sin(uTime * 4.3 + ph + p.y * 3.0) * 0.015 * h;
  p.z += cos(uTime * 1.1 + ph * 1.7) * 0.04 * hh + sin(uTime * 3.7 + ph * 2.3 + p.y * 2.5) * 0.015 * h;
`;

function bodyVert(instanced) {
  return /* glsl */ `
#include <fog_pars_vertex>
uniform float uTime;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vInst;
void main() {
  mat4 im = ${instanced ? 'modelMatrix * instanceMatrix' : 'modelMatrix'};
  vec3 p = position;
  ${instanced ? SWAY : ''}
  // per instance: r is the heat of a burning body, g how frozen it is
#ifdef USE_INSTANCING_COLOR
  vInst = instanceColor;
#else
  vInst = vec3(0.0);
#endif
  vec4 worldPos = im * vec4(p, 1.0);
  vWorldPos = worldPos.xyz;
  vNormalW = normalize(mat3(im) * normal);
  vec4 mvPosition = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
}

const BODY_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform vec3 uBodyColor;
uniform vec3 uRimColor;
uniform float uRimStrength;
uniform float uWarmStrength;
uniform float uTime;
uniform float uRadius;
uniform float uIgniteGlow;
uniform vec3 uFrostColor;
${MOON_PARS}
${LANTERN_PARS}
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vInst;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorldPos);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 toL = uLantern - vWorldPos;
  float d = length(toL);
  float front = max(dot(n, toL / max(d, 0.001)), 0.0);
#ifdef FIGURE
  vec3 col = uBodyColor * (moonLight(n) + lanternLight(vWorldPos, n) * 1.4 + beaconLight(vWorldPos));
  col += uWarmColor * (fres * 0.35 * uLanternPower);
  col += uRimColor * (fres * uRimStrength);
#else
  vec3 col = uBodyColor + uRimColor * (fres * uRimStrength);
  float reach = 1.0 - smoothstep(uRadius * 0.3, uRadius * 1.5, d);
  float crackle = 0.85 + 0.15 * sin(uTime * 9.0 + vWorldPos.x * 7.0 + vWorldPos.z * 5.0);
  col += uWarmColor * (reach * (front * 0.8 + fres * 1.2) * uLanternPower * uWarmStrength * crackle);
  // alight: the whole body glows from within, brightest at its edges, and flashes as it dies
  col += uWarmColor * (vInst.r * uIgniteGlow * (0.35 + 0.65 * fres) * crackle);
  // frozen: a pale tint over everything
  col = mix(col, uFrostColor * (0.16 + 0.6 * fres), clamp(vInst.g, 0.0, 1.0));
#endif
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

const UP = new Vector3(0, 1, 0);
const _q = new Quaternion();
const _v = new Vector3();

// An open ended thin cylinder from a to b: no caps.
function limb(rTop, rBottom, ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const g = new CylinderGeometry(rTop, rBottom, len, 5, 1, true);
  _q.setFromUnitVectors(UP, _v.set(dx / len, dy / len, dz / len));
  g.applyQuaternion(_q);
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

// The stoop: everything above the hips leans forward, more toward the head.
function bendZ(y) {
  const t = smoothstep(0.9, 2.2, y);
  return 0.3 * t * t;
}

// Where the head sits once bent, so the eyes land on its face.
const HEAD = { x: 0, y: 2.12, z: 0.12 + bendZ(2.12) };
export const HOLLOW_EYE = { x: 0.065, y: HEAD.y + 0.01, z: HEAD.z + 0.15 };

// A tall stooped shade: a lathe from a ragged hem that hovers above the ground up through
// narrow hips to rounded shoulders, a small head sunk forward, two long thin arms to the knees.
// 246 vertices, no flat caps, one merged indexed geometry.
export function buildHollowBody() {
  const profile = [[0.24, 0.14], [0.27, 0.35], [0.3, 0.75], [0.31, 1.15], [0.33, 1.5], [0.36, 1.78], [0.3, 1.98], [0.17, 2.08], [0.11, 2.14]];
  const body = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 10);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.2) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const j = Math.sin(a * 5 + 1) * 0.5 + Math.sin(a * 3) * 0.5; // ragged, the same every build
    pos.setY(i, pos.getY(i) + j * 0.07 - 0.02);
    pos.setX(i, x * (1 + j * 0.15));
    pos.setZ(i, z * (1 + j * 0.15));
  }
  const head = new SphereGeometry(0.17, 8, 6);
  head.scale(1, 1.08, 1);
  head.translate(0, HEAD.y, 0.12);
  const parts = [body, head];
  for (const side of [-1, 1]) {
    parts.push(limb(0.05, 0.032, side * 0.33, 1.82, 0.04, side * 0.3, 0.78, 0.16));
    const hand = new SphereGeometry(0.055, 5, 4);
    hand.scale(0.8, 1.3, 0.8);
    hand.translate(side * 0.3, 0.74, 0.17);
    parts.push(hand);
  }
  const geo = mergeGeometries(parts);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bendZ(p.getY(i)));
  geo.computeVertexNormals();
  return geo;
}

// Two tiny spheres on the face; emissive, so bloom gives them a small halo.
export function buildHollowEyes(radius) {
  const parts = [];
  for (const x of [-HOLLOW_EYE.x, HOLLOW_EYE.x]) {
    const eye = new SphereGeometry(radius, 6, 4);
    eye.translate(x, HOLLOW_EYE.y, HOLLOW_EYE.z);
    parts.push(eye);
  }
  return mergeGeometries(parts);
}

export const HIDDEN = new Matrix4().makeScale(0, 0, 0);

function shadeUniforms(cfg, lightU, body) {
  const uniforms = UniformsUtils.merge([UniformsLib.fog, {
    uBodyColor: { value: new Color(body) },
    uRimColor: { value: new Color(cfg.hollowRimColor) },
    uRimStrength: { value: cfg.hollowRimStrength },
    uWarmStrength: { value: cfg.hollowWarmStrength },
    uRadius: { value: cfg.lanternRadius },
    uIgniteGlow: { value: cfg.igniteGlow },
    uFrostColor: { value: new Color(cfg.frostColor) },
    uTime: { value: 0 },
  }, lightU]);
  for (const k of Object.keys(lightU)) uniforms[k] = lightU[k]; // share the light, do not copy it
  return uniforms;
}

export function createBodyMaterial(cfg, lightU) {
  return new ShaderMaterial({
    uniforms: shadeUniforms(cfg, lightU, cfg.hollowBodyColor),
    vertexShader: bodyVert(true),
    fragmentShader: BODY_FRAG,
    fog: true,
  });
}

export function createFigureMaterial(cfg, lightU) {
  const mat = new ShaderMaterial({
    uniforms: shadeUniforms(cfg, lightU, cfg.figureColor),
    vertexShader: bodyVert(false),
    fragmentShader: BODY_FRAG,
    fog: true,
  });
  mat.defines = { FIGURE: '' };
  mat.uniforms.uRimStrength.value = 0.25;
  return mat;
}

// The eyes take their colour per instance (each kind has its own); the material carries only
// the shared brightness and flicker.
export function createEyeMaterial(cfg) {
  const mat = new MeshBasicMaterial();
  mat.color.setScalar(cfg.hollowEyeIntensity);
  return mat;
}

// Both instanced meshes, every instance hidden, culling off so they never vanish as a whole.
// Both carry an instance colour from the start, so their programs are built with it: the eyes
// as a colour, the bodies as two numbers (heat and frost) the body shader reads.
export function createHollowMeshes(cfg, lightU, count) {
  const bodies = new InstancedMesh(buildHollowBody(), createBodyMaterial(cfg, lightU), count);
  const eyes = new InstancedMesh(buildHollowEyes(cfg.hollowEyeRadius), createEyeMaterial(cfg), count);
  bodies.frustumCulled = false;
  eyes.frustumCulled = false;
  const black = new Color(0, 0, 0);
  for (let i = 0; i < count; i++) {
    bodies.setMatrixAt(i, HIDDEN);
    eyes.setMatrixAt(i, HIDDEN);
    bodies.setColorAt(i, black);
    eyes.setColorAt(i, black);
  }
  return { bodies, eyes };
}
