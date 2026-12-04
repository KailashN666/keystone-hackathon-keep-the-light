import {
  BufferAttribute, CircleGeometry, Color, CylinderGeometry, InstancedMesh, LatheGeometry, Matrix4, MeshBasicMaterial,
  Quaternion, ShaderMaterial, SphereGeometry, UniformsLib, UniformsUtils, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { radialSprite, smoothstep } from './util.js';
import { LANTERN_PARS, MOON_PARS } from './shade.js';

// One shader for the Hollow and for the figure. The Hollow are near black with a faint cold
// Fresnel rim from the moon and, inside the lantern's reach, a warm edge: they stay shades. One
// that is alight burns from the hem and the hands upward, orange to yellow, the head and
// shoulders dark until it dies. The figure is a lit coat, cool from the moon and warm from its
// own lantern, with a warm rim at its edges. Instanced bodies also sway and wobble like smoke in
// the vertex shader.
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
${instanced ? 'attribute float aHand;' : ''}
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vInst;
varying vec3 vObj;
varying float vHand;
void main() {
  mat4 im = ${instanced ? 'modelMatrix * instanceMatrix' : 'modelMatrix'};
  vec3 p = position;
  // the body's own space, before the instance's scale: the fire needs the height above the hem
  vObj = position;
  vHand = ${instanced ? 'aHand' : '0.0'};
  ${instanced ? SWAY : ''}
  // per instance: r is the heat of a burning body, g how frozen it is, b a number of its own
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
uniform vec3 uFireHot;
uniform vec3 uFireCool;
uniform vec3 uFrostColor;
#ifdef SEE_THROUGH
uniform vec3 uCut;
#endif
${MOON_PARS}
${LANTERN_PARS}
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vInst;
varying vec3 vObj;
varying float vHand;
float fhash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float fnoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(fhash(i), fhash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(fhash(i + vec3(0.0, 1.0, 0.0)), fhash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(fhash(i + vec3(0.0, 0.0, 1.0)), fhash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(fhash(i + vec3(0.0, 1.0, 1.0)), fhash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
void main() {
#ifdef SEE_THROUGH
  // NightNight Ma stands taller than the camera hangs: where she is between it and the figure,
  // every other pixel of her is left out, so the figure is still seen through her
  vec3 toFig = uCut - cameraPosition;
  float figDist = length(toFig);
  vec3 figDir = toFig / max(figDist, 0.001);
  vec3 rel = vWorldPos - cameraPosition;
  float along = dot(rel, figDir);
  float aside = length(rel - figDir * along);
  if (along < figDist - 0.6 && aside < 1.8 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;
#endif
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorldPos);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 toL = uLantern - vWorldPos;
  float d = length(toL);
  float front = max(dot(n, toL / max(d, 0.001)), 0.0);
#ifdef FIGURE
  vec3 col = uBodyColor * (moonLight(n) + sunLight(vWorldPos) + lanternLight(vWorldPos, n) * 1.4 + beaconLight(vWorldPos));
  col += uWarmColor * (fres * 0.35 * uLanternPower);
  col += uRimColor * (fres * uRimStrength);
#else
  vec3 col = uBodyColor + uRimColor * (fres * uRimStrength);
  // In the lantern's light a skelm stays a shade: a warm edge and a little on the side that
  // faces the light, never a lit body.
  float reach = 1.0 - smoothstep(uRadius * 0.3, uRadius * 1.5, d);
  col += uWarmColor * (reach * (front * 0.06 + fres * 0.4) * uLanternPower * uWarmStrength);
  // Alight: fire rises from the hem, and from the hands, as the heat climbs to 1; noise makes
  // it lick and flicker; it is yellow where it is thickest and orange where it thins. The head
  // and shoulders stay near black. Above 1 (the moment of death) the fire takes the whole body.
  float heat = vInst.r;
  if (heat > 0.001) {
    float ig = min(heat, 1.0);
    float over = max(heat - 1.0, 0.0);
    vec3 q = vec3(vObj.x * 5.0, vObj.y * 3.2 - uTime * 3.6, vObj.z * 5.0) + vInst.b * 7.0;
    float fn = fnoise(q) * 0.65 + fnoise(q * 2.3 + 4.1) * 0.35;
    float top = mix(0.3, 1.5, ig) + over * 0.9; // how high the fire has climbed, in the body's own metres
    float fire = 1.0 - smoothstep(top * 0.3, top, vObj.y + (fn - 0.5) * (0.5 + 0.4 * ig));
    fire = max(fire, vHand * (0.55 + 0.45 * fn)) * ig;
    col += mix(uFireCool, uFireHot, fire * fire) * (fire * uIgniteGlow * (0.75 + 0.5 * fn) * (1.0 + over * 0.2));
  }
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

// Marks how much of each vertex of a part is hand, from its height: fire catches at the hands
// as well as at the hem. Every part carries the attribute so the parts still merge.
function tagHand(geo, fn) {
  const pos = geo.attributes.position;
  const a = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) a[i] = fn(pos.getY(i));
  geo.setAttribute('aHand', new BufferAttribute(a, 1));
  return geo;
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
  const parts = [tagHand(body, () => 0), tagHand(head, () => 0)];
  for (const side of [-1, 1]) {
    // the forearm takes fire too, more toward the wrist
    parts.push(tagHand(limb(0.05, 0.032, side * 0.33, 1.82, 0.04, side * 0.3, 0.78, 0.16), (y) => smoothstep(1.35, 0.8, y)));
    const hand = new SphereGeometry(0.055, 5, 4);
    hand.scale(0.8, 1.3, 0.8);
    hand.translate(side * 0.3, 0.74, 0.17);
    parts.push(tagHand(hand, () => 1));
  }
  const geo = mergeGeometries(parts);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bendZ(p.getY(i)));
  geo.computeVertexNormals();
  return geo;
}

// NightNight Ma's body: the same shade built to be seen at four times the size, with more sides
// and, in place of the ragged hem that hovers, a wide skirt that spreads over the ground. Its
// lowest edge sits a little above the body's own zero and is ragged outward, never downward.
export function buildMaBody() {
  const profile = [
    [0.62, 0.012], [0.53, 0.03], [0.44, 0.08], [0.36, 0.2], [0.31, 0.45], [0.3, 0.75], [0.31, 1.15], [0.33, 1.5], [0.36, 1.78],
    [0.3, 1.98], [0.17, 2.08], [0.11, 2.14],
  ];
  const body = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 18);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0.1) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const j = Math.sin(a * 7 + 1) * 0.5 + Math.sin(a * 4) * 0.5; // ragged, the same every build
    const k = 1 + j * 0.16 * (1 - y / 0.1);
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  const head = new SphereGeometry(0.17, 12, 8);
  head.scale(1, 1.08, 1);
  head.translate(0, HEAD.y, 0.12);
  const parts = [tagHand(body, () => 0), tagHand(head, () => 0)];
  for (const side of [-1, 1]) {
    parts.push(tagHand(limb(0.05, 0.032, side * 0.33, 1.82, 0.04, side * 0.3, 0.78, 0.16), (y) => smoothstep(1.35, 0.8, y)));
    const hand = new SphereGeometry(0.055, 6, 5);
    hand.scale(0.8, 1.3, 0.8);
    hand.translate(side * 0.3, 0.74, 0.17);
    parts.push(tagHand(hand, () => 1));
  }
  const geo = mergeGeometries(parts);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bendZ(p.getY(i)));
  geo.computeVertexNormals();
  return geo;
}

// Her nine eyes, at different heights down her face and chest: x, y and z on the body's surface
// in the body's own space, and each one's size as a share of the largest.
export const MA_EYES = [
  [-0.065, 2.13, 0.575, 0.6], [0.065, 2.13, 0.575, 0.6], [0, 2.215, 0.565, 0.45], [-0.125, 2.05, 0.525, 0.5], [0.12, 2.04, 0.525, 0.55],
  [0.1, 1.9, 0.545, 0.8], [-0.14, 1.74, 0.49, 1], [0.05, 1.58, 0.43, 0.9], [-0.07, 1.38, 0.36, 0.7],
];

// Her material: the skelms' shader with a faint violet rim in place of the moon's cold one and,
// with maCut on, an opening where she stands between the camera and the figure.
export function createMaMaterial(cfg, lightU) {
  const mat = createBodyMaterial(cfg, lightU);
  mat.uniforms.uRimColor.value.set(cfg.maRimColor);
  mat.uniforms.uRimStrength.value = cfg.maRim;
  mat.uniforms.uCut = { value: new Vector3(0, -1000, 0) };
  if (cfg.maCut > 0) mat.defines = { SEE_THROUGH: '' };
  return mat;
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
    uFireHot: { value: new Color(cfg.igniteHot) },
    uFireCool: { value: new Color(cfg.igniteCool) },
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

// The three instanced meshes, every instance hidden, culling off so they never vanish as a
// whole. Bodies and eyes carry an instance colour from the start, so their programs are built
// with it: the eyes as a colour, the bodies as three numbers (heat, frost and a number of the
// skelm's own) the body shader reads. The third mesh is the contact shadow: a soft dark disc
// under every skelm so that they read against lit ground, alpha blended, never written to the
// depth buffer, and lifted off the ground it would otherwise fight with (hollow.js places it).
export function createHollowMeshes(cfg, lightU, count) {
  const bodies = new InstancedMesh(buildHollowBody(), createBodyMaterial(cfg, lightU), count);
  const eyes = new InstancedMesh(buildHollowEyes(cfg.hollowEyeRadius), createEyeMaterial(cfg), count);
  const disc = new CircleGeometry(1, 20);
  disc.rotateX(-Math.PI / 2);
  const shadowMat = new MeshBasicMaterial({
    map: radialSprite(64, 1.3),
    color: new Color(0, 0, 0),
    transparent: true,
    depthWrite: false,
    opacity: cfg.hollowShadow,
  });
  const shadows = new InstancedMesh(disc, shadowMat, count);
  shadows.renderOrder = 1; // before the mist, the discs of frost and scorch, and everything that glows
  bodies.frustumCulled = false;
  eyes.frustumCulled = false;
  shadows.frustumCulled = false;
  const black = new Color(0, 0, 0);
  for (let i = 0; i < count; i++) {
    bodies.setMatrixAt(i, HIDDEN);
    eyes.setMatrixAt(i, HIDDEN);
    shadows.setMatrixAt(i, HIDDEN);
    bodies.setColorAt(i, black);
    eyes.setColorAt(i, black);
  }
  return { bodies, eyes, shadows };
}
