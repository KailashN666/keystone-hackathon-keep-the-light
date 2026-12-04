import { Color, Vector3 } from 'three';
import { smoothstep } from './util.js';

const _c = new Color();

// GLSL and uniforms shared by the ground, the grass, the Hollow and the figure, so every
// surface agrees on where the moon, the lantern and the lit beacons are. The uniform objects are
// created once and handed to each material, which keeps a reference; the game updates them once
// a frame.

export const BEACON_MAX = 8; // lit beacons the shaders can show at once, the nearest to the player

// The moon as a directional light and the sky as an ambient, both already scaled by intensity.
// Divided by pi like three's own Lambert, so these shaders match the Lambert props. At dawn the
// same two uniforms turn warm and brighten, and sunLight adds the wave of first sunlight that
// sweeps the veld from the east: lit behind its front, brightest on the crest. uSunColor is
// black all night, so sunLight is nothing then.
export const MOON_PARS = /* glsl */ `
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uAmbient;
uniform vec3 uSun;
uniform vec3 uSunColor;
vec3 moonLight(vec3 n) {
  return (uAmbient + uMoonColor * max(dot(n, uMoonDir), 0.0)) * 0.3183;
}
vec3 sunLight(vec3 p) {
  float u = dot(p.xz, uSun.xz) - uSun.y;
  return uSunColor * ((smoothstep(-5.0, 1.0, u) * 0.6 + exp(-u * u * 0.06) * 0.9) * 0.3183);
}`;

// The lantern's warm light on a point with normal n. Half wrapped so the edge of the pool is
// not black, a soft inverse square falloff, a hot core under the lantern, nothing past the reach.
// lanternLightFacing is the same light with the normal taken as facing the lantern: for blades
// of grass, whose two faces are both lit. beaconLight is the pools of the lit beacons.
export const LANTERN_PARS = /* glsl */ `
uniform vec3 uLantern;
uniform vec3 uWarmColor;
uniform float uLanternPower;
uniform float uPoolStrength;
uniform float uPoolFalloff;
uniform float uPoolReach;
uniform float uPoolCore;
uniform vec3 uBeacons[${BEACON_MAX}];
uniform int uBeaconCount;
vec3 lanternLight(vec3 p, vec3 n) {
  vec3 toL = uLantern - p;
  float d2 = dot(toL, toL);
  float d = sqrt(d2);
  float ndl = mix(0.5, 1.0, max(dot(n, toL / max(d, 0.001)), 0.0));
  float atten = uPoolStrength / (1.0 + d2 * uPoolFalloff);
  float reach = 1.0 - smoothstep(uPoolReach * 0.5, uPoolReach, d);
  float core = 1.0 + uPoolCore * exp(-d2 * 0.9);
  return uWarmColor * (ndl * atten * reach * core * uLanternPower);
}
vec3 lanternLightFacing(vec3 p) {
  vec3 toL = uLantern - p;
  float d2 = max(dot(toL, toL), 1.0);
  float d = sqrt(d2);
  float atten = uPoolStrength / (1.0 + d2 * uPoolFalloff);
  float reach = 1.0 - smoothstep(uPoolReach * 0.5, uPoolReach, d);
  float core = 1.0 + uPoolCore * exp(-d2 * 0.9);
  return uWarmColor * (atten * reach * core * uLanternPower);
}
vec3 beaconLight(vec3 p) {
  float sum = 0.0;
  for (int i = 0; i < ${BEACON_MAX}; i++) {
    if (i >= uBeaconCount) break;
    vec2 off = p.xz - uBeacons[i].xy;
    float d2 = dot(off, off);
    sum += uBeacons[i].z * (1.6 / (1.0 + d2 * 0.22)) * (1.0 - smoothstep(2.5, 6.0, sqrt(d2)));
  }
  return uWarmColor * sum;
}`;

export function createLightUniforms(cfg) {
  const beacons = [];
  for (let i = 0; i < BEACON_MAX; i++) beacons.push(new Vector3());
  return {
    uMoonDir: { value: new Vector3(0, 1, 0) },
    uMoonColor: { value: new Color() },
    uAmbient: { value: new Color() },
    uSun: { value: new Vector3(0, 0, 1) }, // x, z: where the dawn comes from; y: how far its front has come along that line
    uSunColor: { value: new Color(0, 0, 0) }, // black all night
    uLantern: { value: new Vector3() },
    uWarmColor: { value: new Color(cfg.lanternColor) },
    uLanternPower: { value: 1 },
    uPoolStrength: { value: cfg.lanternPoolStrength },
    uPoolFalloff: { value: cfg.lanternPoolFalloff },
    uPoolReach: { value: cfg.lanternPoolReach },
    uPoolCore: { value: cfg.lanternPoolCore },
    uBeacons: { value: beacons }, // x, z and strength of each; the unused entries are zero
    uBeaconCount: { value: 0 },
  };
}

// The values that change with the tunables: colours and the pool shape. moonScale dims the
// moon when cloud comes over (the Swell); dawn (0 night to 1 day) turns the moon's light into
// the sun's and lifts the ambient. Everything is computed afresh from the config each call, so
// dawn 0 is the night again, exactly.
export function applyLightTunables(u, cfg, moonDir, moonScale = 1, dawn = 0) {
  u.uMoonDir.value.copy(moonDir);
  u.uMoonColor.value.set(cfg.moonLightColor).multiplyScalar(cfg.moonLightIntensity * moonScale);
  u.uAmbient.value.set(cfg.ambientColor).multiplyScalar(cfg.ambientIntensity);
  if (dawn > 0) {
    const day = smoothstep(0.15, 1, dawn);
    u.uMoonColor.value.lerp(_c.set(cfg.dawnSunColor).multiplyScalar(cfg.dawnSunIntensity), day);
    u.uAmbient.value.lerp(_c.set(cfg.dawnAmbientColor).multiplyScalar(cfg.dawnAmbientIntensity), day);
  }
  u.uWarmColor.value.set(cfg.lanternColor);
  u.uPoolStrength.value = cfg.lanternPoolStrength;
  u.uPoolCore.value = cfg.lanternPoolCore;
}

// Every rendered frame: where the lantern is, how bright it burns and how far it reaches. The
// position is the lantern's own, set this frame; nothing here is smoothed. The pool keeps its
// shape as the light grows or shrinks: the reach scales with the spread, the falloff with its
// inverse square.
export function syncLantern(u, lantern, cfg) {
  const s = Math.max(0.2, lantern.shown);
  u.uLantern.value.copy(lantern.worldPos);
  u.uLanternPower.value = lantern.flicker;
  u.uPoolReach.value = cfg.lanternPoolReach * s;
  u.uPoolFalloff.value = cfg.lanternPoolFalloff / (s * s);
}
