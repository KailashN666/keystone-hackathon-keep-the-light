import { Color, Vector3 } from 'three';

// GLSL and uniforms shared by the ground, the grass, the Hollow and the figure, so every
// surface agrees on where the moon and the lantern are. The uniform objects are created once
// and handed to each material, which keeps a reference; the game updates them once a frame.

// The moon as a directional light and the sky as an ambient, both already scaled by intensity.
// Divided by pi like three's own Lambert, so these shaders match the Lambert props.
export const MOON_PARS = /* glsl */ `
uniform vec3 uMoonDir;
uniform vec3 uMoonColor;
uniform vec3 uAmbient;
vec3 moonLight(vec3 n) {
  return (uAmbient + uMoonColor * max(dot(n, uMoonDir), 0.0)) * 0.3183;
}`;

// The lantern's warm light on a point with normal n. Half wrapped so the edge of the pool is
// not black, a soft inverse square falloff, a hot core under the lantern, nothing past the reach.
export const LANTERN_PARS = /* glsl */ `
uniform vec3 uLantern;
uniform vec3 uWarmColor;
uniform float uLanternPower;
uniform float uPoolStrength;
uniform float uPoolFalloff;
uniform float uPoolReach;
uniform float uPoolCore;
vec3 lanternLight(vec3 p, vec3 n) {
  vec3 toL = uLantern - p;
  float d2 = dot(toL, toL);
  float d = sqrt(d2);
  float ndl = mix(0.5, 1.0, max(dot(n, toL / max(d, 0.001)), 0.0));
  float atten = uPoolStrength / (1.0 + d2 * uPoolFalloff);
  float reach = 1.0 - smoothstep(uPoolReach * 0.5, uPoolReach, d);
  float core = 1.0 + uPoolCore * exp(-d2 * 0.9);
  return uWarmColor * (ndl * atten * reach * core * uLanternPower);
}`;

export function createLightUniforms(cfg) {
  return {
    uMoonDir: { value: new Vector3(0, 1, 0) },
    uMoonColor: { value: new Color() },
    uAmbient: { value: new Color() },
    uLantern: { value: new Vector3() },
    uWarmColor: { value: new Color(cfg.lanternColor) },
    uLanternPower: { value: 1 },
    uPoolStrength: { value: cfg.lanternPoolStrength },
    uPoolFalloff: { value: cfg.lanternPoolFalloff },
    uPoolReach: { value: cfg.lanternPoolReach },
    uPoolCore: { value: cfg.lanternPoolCore },
  };
}

// The values that change with the tunables: colours and the pool shape.
export function applyLightTunables(u, cfg, moonDir) {
  u.uMoonDir.value.copy(moonDir);
  u.uMoonColor.value.set(cfg.moonLightColor).multiplyScalar(cfg.moonLightIntensity);
  u.uAmbient.value.set(cfg.ambientColor).multiplyScalar(cfg.ambientIntensity);
  u.uWarmColor.value.set(cfg.lanternColor);
  u.uPoolStrength.value = cfg.lanternPoolStrength;
  u.uPoolFalloff.value = cfg.lanternPoolFalloff;
  u.uPoolReach.value = cfg.lanternPoolReach;
  u.uPoolCore.value = cfg.lanternPoolCore;
}

// Every rendered frame: where the lantern is and how bright it burns.
export function syncLantern(u, lantern) {
  u.uLantern.value.copy(lantern.worldPos);
  u.uLanternPower.value = lantern.flicker;
}
