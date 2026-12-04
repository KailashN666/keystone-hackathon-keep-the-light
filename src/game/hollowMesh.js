import {
  Color, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, ShaderMaterial, SphereGeometry,
  UniformsLib, UniformsUtils, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Near black bodies with a cold Fresnel rim from the moon and a warm rim inside the lantern's light.
const BODY_VERT = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vWorldPos;
varying vec3 vNormalW;
void main() {
  mat4 im = modelMatrix * instanceMatrix;
  vec4 worldPos = im * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vNormalW = normalize(mat3(im) * normal);
  vec4 mvPosition = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const BODY_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform vec3 uBodyColor;
uniform vec3 uRimColor;
uniform vec3 uWarmColor;
uniform vec3 uLantern;
uniform float uRadius;
uniform float uTime;
uniform float uLanternPower;
varying vec3 vWorldPos;
varying vec3 vNormalW;
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorldPos);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 col = uBodyColor + uRimColor * (fres * 0.55);
  vec3 toL = uLantern - vWorldPos;
  float d = length(toL);
  float reach = clamp(1.0 - d / (uRadius * 1.6), 0.0, 1.0);
  float wrap = max(dot(n, toL / max(d, 0.001)), 0.0) * 0.6 + fres * 0.8;
  float crackle = 0.8 + 0.2 * sin(uTime * 9.0 + vWorldPos.x * 7.0 + vWorldPos.z * 5.0);
  col += uWarmColor * (reach * reach * wrap * uLanternPower * 1.3 * crackle);
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

// A tapered body and a stooped head. Nothing more.
export function buildHollowBody() {
  const body = new CylinderGeometry(0.36, 0.08, 2.1, 9, 3);
  body.translate(0, 1.05, 0);
  const head = new SphereGeometry(0.23, 10, 8);
  head.scale(1, 1.1, 1);
  head.translate(0, 2.25, 0.28);
  return mergeGeometries([body, head]);
}

// Two small spheres set in the front of the head; emissive, so bloom catches them.
export function buildHollowEyes() {
  const parts = [];
  for (const x of [-0.085, 0.085]) {
    const eye = new SphereGeometry(0.05, 6, 4);
    eye.translate(x, 2.27, 0.48);
    parts.push(eye);
  }
  return mergeGeometries(parts);
}

export const HIDDEN = new Matrix4().makeScale(0, 0, 0);

export function createBodyMaterial(cfg) {
  const uniforms = UniformsUtils.merge([
    UniformsLib.fog,
    {
      uBodyColor: { value: new Color(cfg.hollowBodyColor) },
      uRimColor: { value: new Color(cfg.hollowRimColor) },
      uWarmColor: { value: new Color(cfg.lanternColor) },
      uLantern: { value: new Vector3() },
      uRadius: { value: cfg.lanternRadius },
      uTime: { value: 0 },
      uLanternPower: { value: 1 },
    },
  ]);
  return new ShaderMaterial({ uniforms, vertexShader: BODY_VERT, fragmentShader: BODY_FRAG, fog: true });
}

export function createEyeMaterial(cfg) {
  const mat = new MeshBasicMaterial();
  mat.color.set(cfg.hollowEyeColor).multiplyScalar(cfg.hollowEyeIntensity);
  return mat;
}

// Both instanced meshes, every instance hidden, culling off so they never vanish as a whole.
export function createHollowMeshes(cfg, count) {
  const bodies = new InstancedMesh(buildHollowBody(), createBodyMaterial(cfg), count);
  const eyes = new InstancedMesh(buildHollowEyes(), createEyeMaterial(cfg), count);
  bodies.frustumCulled = false;
  eyes.frustumCulled = false;
  for (let i = 0; i < count; i++) {
    bodies.setMatrixAt(i, HIDDEN);
    eyes.setMatrixAt(i, HIDDEN);
  }
  return { bodies, eyes };
}
