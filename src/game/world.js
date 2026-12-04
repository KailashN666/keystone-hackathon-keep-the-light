import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Color, DirectionalLight, Float32BufferAttribute,
  Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points,
  ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, UniformsLib, UniformsUtils, Vector3,
} from 'three';
import { TileNoise, clamp, groundTexture, lerp, mistTexture, moonTexture, radialSprite, seededRandom, smoothstep } from './util.js';
import { LANTERN_PARS, MOON_PARS } from './shade.js';

// Sky dome: indigo zenith falling to the fog colour at the horizon, a lighter band just above
// the horizon, a faint mottled Milky Way, a haze around the moon and the odd flash of dry
// lightning. At dawn the eastern horizon pales, then glows, and the sun comes up over it.
const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vDir = worldPos.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uMoonDir;
uniform vec3 uMoonGlow;
uniform vec3 uBand;
uniform float uBandStrength;
uniform vec3 uMilkyDir;
uniform float uMilky;
uniform float uLightning;
uniform vec3 uLightningDir;
uniform vec3 uEast;
uniform vec3 uDawnGlow;
uniform vec3 uSunDir;
uniform vec3 uSunGlow;
uniform float uSunDisc;
varying vec3 vDir;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.6));
  float band = smoothstep(-0.005, 0.015, d.y) * exp(-d.y * 9.0);
  col += uBand * (band * uBandStrength);
  float m = dot(d, uMilkyDir);
  float core = exp(-m * m * 70.0);
  float wide = exp(-m * m * 14.0);
  float n1 = noise(d * 6.0 + 3.1);
  float n2 = noise(d * 18.0 + 7.3);
  float rift = 1.0 - 0.6 * smoothstep(0.45, 0.75, noise(d * 9.0 + 1.7)) * core;
  float milky = (core * 0.7 + wide * 0.3) * (0.55 + 0.45 * n1) * (0.7 + 0.3 * n2) * rift;
  col += vec3(0.067, 0.075, 0.1) * (milky * uMilky * smoothstep(0.0, 0.12, d.y));
  float mm = max(dot(d, uMoonDir), 0.0);
  float glow = pow(mm, 90.0) * 1.2 + pow(mm, 10.0) * 0.3;
  col += uMoonGlow * glow * smoothstep(-0.03, 0.06, d.y);
  vec3 hz = vec3(d.x, 0.0, d.z);
  hz /= max(length(hz), 0.001);
  float side = pow(max(dot(hz, uLightningDir), 0.0), 3.0);
  col += vec3(0.5, 0.56, 0.75) * (uLightning * side * exp(-h * 7.0) * smoothstep(-0.02, 0.01, d.y));
  // dawn: a glow low on the horizon, strongest in the east; then the sun's own glow and its disc
  float east = max(dot(hz, uEast), 0.0);
  col += uDawnGlow * (exp(-h * 6.0) * (0.25 + 0.75 * east * east * east) * smoothstep(-0.03, 0.02, d.y));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunGlow * (pow(sd, 6.0) * 0.35 + pow(sd, 60.0) * 0.6 + pow(sd, 600.0) * 1.5);
  col += vec3(1.0, 0.74, 0.38) * (uSunDisc * smoothstep(0.99926, 0.99948, sd));
  gl_FragColor = vec4(col, 1.0);
}`;

const STAR_VERT = /* glsl */ `
attribute vec3 aData;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
uniform float uFade;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float tw = 0.8 + 0.2 * sin(uTime * (0.7 + aData.z * 0.4) + aData.z * 10.0);
  vColor = aColor;
  vAlpha = aData.y * tw * uFade;
  gl_PointSize = aData.x * uPixelRatio;
  gl_Position = projectionMatrix * mvPosition;
}`;
const STAR_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float a = (1.0 - d) * (1.0 - d);
  gl_FragColor = vec4(vColor * vAlpha, a);
}`;

// The ground: a tiling grass and earth texture, a large variation that hides the tile and makes
// bare patches, lit by the moon and the lantern in the shader, fogged.
const GROUND_VERT = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vWorldPos;
void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vec4 mvPosition = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const GROUND_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D uTile;
uniform sampler2D uMacro;
uniform float uTileSize;
uniform float uMacroSize;
${MOON_PARS}
${LANTERN_PARS}
varying vec3 vWorldPos;
void main() {
  vec2 w = vWorldPos.xz;
  vec3 tile = texture2D(uTile, w / uTileSize).rgb;
  float macro = texture2D(uMacro, w / uMacroSize).r;
  float macro2 = texture2D(uMacro, w / (uMacroSize * 0.37) + 0.5).r;
  vec3 albedo = tile * mix(0.55, 1.25, macro) * mix(0.8, 1.15, macro2);
  albedo = mix(albedo, albedo * vec3(1.05, 0.85, 0.7), 1.0 - smoothstep(0.3, 0.6, macro));
  vec3 n = vec3(0.0, 1.0, 0.0);
  vec3 col = albedo * (moonLight(n) + sunLight(vWorldPos) + lanternLight(vWorldPos, n) + beaconLight(vWorldPos));
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}`;

const MIST_SIZE = 180;
const MIST_REPEAT = 8;
const DAWN_PALE = '#3a4668'; // the first paling of the east, still cool
const DAWN_ROSE = '#d0607a'; // the glow on the horizon as it warms
const DAWN_GOLD = '#ff7a22'; // and as the sun nears: amber once the tone mapping has had it
const DAWN_SUN = '#ff9a3a'; // the glow around the sun itself
const MIST_DAY = '#f0d2b0';
const _c = new Color();

export class World {
  constructor(scene, cfg, lightU) {
    this.cfg = cfg;
    const rng = seededRandom(20261204);

    this.moonDir = new Vector3();
    this.setDirection(this.moonDir, cfg.moonAzimuth, cfg.moonElevation);
    this.lightDir = new Vector3();
    this.setDirection(this.lightDir, cfg.moonAzimuth, cfg.moonLightElevation);
    this.milkyDir = new Vector3(0.75, 0.45, -0.5).normalize();
    this.east = new Vector3(); // where the sun comes up: a flat unit vector
    this.setDirection(this.east, cfg.dawnAzimuth, 0);
    this.sunDir = new Vector3(0, -1, 0);
    this.dawn = 0; // 0 night to 1 day, see setNight

    this.horizonBase = new Color(cfg.skyHorizon);
    this.flashColor = new Color('#56607e');
    scene.fog = new Fog(new Color(cfg.skyHorizon), cfg.fogNear, cfg.fogFar);
    scene.background = scene.fog.color;
    this.fog = scene.fog;

    // Everything celestial sits in one group that follows the camera across the ground.
    this.sky = new Group();
    scene.add(this.sky);

    this.skyMat = new ShaderMaterial({
      uniforms: {
        uZenith: { value: new Color(cfg.skyZenith) },
        uHorizon: { value: scene.fog.color },
        uMoonDir: { value: this.moonDir },
        uMoonGlow: { value: new Color(cfg.moonGlowColor) },
        uBand: { value: new Color(cfg.horizonBand) },
        uBandStrength: { value: cfg.horizonBandStrength },
        uMilkyDir: { value: this.milkyDir },
        uMilky: { value: cfg.milkyWay },
        uLightning: { value: 0 },
        uLightningDir: { value: new Vector3(0, 0, 1) },
        uEast: { value: this.east },
        uDawnGlow: { value: new Color(0, 0, 0) },
        uSunDir: { value: this.sunDir },
        uSunGlow: { value: new Color(0, 0, 0) },
        uSunDisc: { value: 0 },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new Mesh(new SphereGeometry(900, 32, 16), this.skyMat);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    this.sky.add(dome);

    const moonPos = this.moonDir.clone().multiplyScalar(cfg.moonDistance);
    // transparent only so that the moon can fade at dawn; at night its opacity is 1
    this.moonMat = new MeshBasicMaterial({ map: moonTexture(256, rng), fog: false, transparent: true });
    this.moonMat.color.set(cfg.moonColor).multiplyScalar(cfg.moonIntensity);
    const moon = new Mesh(new CircleGeometry(cfg.moonRadius, 48), this.moonMat);
    moon.position.copy(moonPos);
    moon.lookAt(0, 0, 0);
    this.sky.add(moon);

    this.haloMat = new SpriteMaterial({
      map: radialSprite(128, 2.6),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      fog: false,
      opacity: 0.8,
    });
    this.haloMat.color.set(cfg.moonGlowColor).multiplyScalar(1.8);
    const halo = new Sprite(this.haloMat);
    halo.position.copy(moonPos);
    halo.scale.setScalar(cfg.moonRadius * 9);
    this.sky.add(halo);

    this.sky.add(this.buildStars(cfg.starCount, rng));

    // Ground: one big plane centred on the player; the shader reads world positions, so it
    // can sit anywhere without the texture swimming.
    this.macro = new TileNoise(256, cfg.groundMacro, rng, [[3, 0.5], [6, 0.3], [12, 0.2]]);
    this.groundMat = new ShaderMaterial({
      uniforms: UniformsUtils.merge([UniformsLib.fog, {
        uTile: { value: null },
        uMacro: { value: null },
        uTileSize: { value: cfg.groundTile },
        uMacroSize: { value: cfg.groundMacro },
      }, lightU]),
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      fog: true,
    });
    // merge clones the light uniforms; point them back at the shared objects
    for (const k of Object.keys(lightU)) this.groundMat.uniforms[k] = lightU[k];
    this.groundMat.uniforms.uTile.value = groundTexture(512, rng);
    this.groundMat.uniforms.uMacro.value = this.macro.texture();
    this.ground = new Mesh(new PlaneGeometry(cfg.groundSize, cfg.groundSize), this.groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.frustumCulled = false;
    scene.add(this.ground);

    // Two layers of low mist, lit like the ground so the lantern warms them.
    const mistTex = mistTexture(512, rng);
    mistTex.repeat.set(MIST_REPEAT, MIST_REPEAT);
    this.mist = [];
    for (let k = 0; k < 2; k++) {
      const tex = k === 0 ? mistTex : mistTex.clone();
      const mat = new MeshLambertMaterial({
        map: tex,
        color: new Color(cfg.mistColor),
        transparent: true,
        opacity: cfg.mistOpacity,
        depthWrite: false,
      });
      const plane = new Mesh(new PlaneGeometry(MIST_SIZE, MIST_SIZE), mat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = 0.3 + k * 0.5;
      plane.renderOrder = 5;
      plane.frustumCulled = false;
      scene.add(plane);
      this.mist.push(plane);
    }

    this.moonLight = new DirectionalLight(new Color(cfg.moonLightColor), cfg.moonLightIntensity);
    this.moonLight.position.copy(this.lightDir).multiplyScalar(100);
    scene.add(this.moonLight);
    this.hemi = new HemisphereLight(new Color(cfg.ambientColor), new Color(0x000000), cfg.ambientIntensity);
    scene.add(this.hemi);

    // dry lightning
    this.flash = 0;
    this.nextStrike = this.strikeGap();
    this.restrike = 0;
  }

  // A unit vector from azimuth (degrees from +Z toward +X) and elevation (degrees up).
  setDirection(out, azimuthDeg, elevationDeg) {
    const az = (azimuthDeg * Math.PI) / 180;
    const el = (elevationDeg * Math.PI) / 180;
    return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  }

  // Stars over the whole dome, nearly half of them crowded along the Milky Way.
  buildStars(count, rng) {
    const pos = new Float32Array(count * 3);
    const data = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const n = this.milkyDir;
    const a = new Vector3(0, 1, 0).cross(n).normalize();
    const b = new Vector3().crossVectors(n, a).normalize();
    const d = new Vector3();
    for (let i = 0; i < count; i++) {
      if (i < count * 0.45) {
        const th = rng() * Math.PI * 2;
        const off = (rng() + rng() + rng() - 1.5) * 0.11;
        d.copy(a).multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th)).addScaledVector(n, off).normalize();
        if (d.y < 0.02) d.y = 0.02 + rng() * 0.05;
      } else {
        const y = 0.02 + 0.98 * rng();
        const r = Math.sqrt(1 - y * y);
        const th = rng() * Math.PI * 2;
        d.set(r * Math.cos(th), y, r * Math.sin(th));
      }
      pos[i * 3] = d.x * 700;
      pos[i * 3 + 1] = d.y * 700;
      pos[i * 3 + 2] = d.z * 700;
      const bright = Math.pow(rng(), 6);
      data[i * 3] = 1.3 + bright * 3.2; // size in pixels
      data[i * 3 + 1] = (0.45 + Math.pow(rng(), 3) * 1.6) * smoothstep(0.0, 0.06, d.y); // brightness
      data[i * 3 + 2] = rng() * 6.283; // twinkle phase
      const t = rng();
      if (t < 0.25) {
        col[i * 3] = 1.0; col[i * 3 + 1] = 0.9; col[i * 3 + 2] = 0.78;
      } else if (t < 0.6) {
        col[i * 3] = 0.8; col[i * 3 + 1] = 0.87; col[i * 3 + 2] = 1.0;
      } else {
        col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 1.0;
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('aData', new Float32BufferAttribute(data, 3));
    geo.setAttribute('aColor', new Float32BufferAttribute(col, 3));
    this.starMat = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uFade: { value: 1 } },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      fog: false,
    });
    const stars = new Points(geo, this.starMat);
    stars.frustumCulled = false;
    return stars;
  }

  setPixelRatio(pr) {
    this.starMat.uniforms.uPixelRatio.value = pr;
  }

  strikeGap() {
    const cfg = this.cfg;
    return cfg.lightningMinGap + Math.random() * Math.max(0, cfg.lightningMaxGap - cfg.lightningMinGap);
  }

  update(dt, time, cameraPos, playerPos) {
    const cfg = this.cfg;
    this.sky.position.set(cameraPos.x, 0, cameraPos.z);
    this.starMat.uniforms.uTime.value = time;
    this.ground.position.x = playerPos.x;
    this.ground.position.z = playerPos.z;
    for (let k = 0; k < 2; k++) {
      const plane = this.mist[k];
      plane.position.x = playerPos.x;
      plane.position.z = playerPos.z;
      // Compensate the plane's travel so the mist stays put in the world, then drift it slowly.
      const drift = (time * cfg.mistSpeed * (k === 0 ? 1 : -0.7)) / MIST_SIZE;
      const tex = plane.material.map;
      tex.offset.x = (playerPos.x / MIST_SIZE) * MIST_REPEAT + drift * MIST_REPEAT;
      tex.offset.y = (-playerPos.z / MIST_SIZE) * MIST_REPEAT + drift * 0.6 * MIST_REPEAT;
    }

    // Dry lightning: a flash on the horizon every so often, sometimes a double. Not at sunrise.
    if (cfg.lightning > 0 && this.dawn < 0.25) {
      this.nextStrike -= dt;
      if (this.nextStrike <= 0) {
        this.strike();
        this.nextStrike = this.strikeGap();
        this.restrike = Math.random() < 0.6 ? 0.07 + Math.random() * 0.08 : 0;
      }
      if (this.restrike > 0) {
        this.restrike -= dt;
        if (this.restrike <= 0) this.flash = Math.max(this.flash, 0.7);
      }
    }
    if (this.flash > 0.002) {
      this.flash *= Math.exp(-dt * 22);
      this.skyMat.uniforms.uLightning.value = this.flash;
      this.fog.color.copy(this.horizonBase).lerp(this.flashColor, this.flash * 0.35);
    } else if (this.flash > 0) {
      this.flash = 0;
      this.skyMat.uniforms.uLightning.value = 0;
      this.fog.color.copy(this.horizonBase);
    }
  }

  // The state of the sky and its lights, all of it from three numbers and the config, so the
  // night can always be had back exactly: cloud over the moon and thicker mist (the Swell, as
  // multiples of the config values) and the dawn, 0 night to 1 day. As the dawn comes the
  // horizon and the fog warm through rose to amber, the east glows and the sun climbs over it,
  // the stars, the Milky Way and the moon fade, the moon's light turns into the sun's, the
  // ambient rises and the mist thins.
  setNight(moonScale, mistScale, dawn = 0) {
    const cfg = this.cfg;
    const d = clamp(dawn, 0, 1);
    this.dawn = d;
    const rose = smoothstep(0.04, 0.55, d);
    const amber = smoothstep(0.5, 1, d);
    const day = smoothstep(0.15, 1, d); // the same curve the shared light uniforms use (shade.js)
    this.horizonBase.set(cfg.skyHorizon).lerp(_c.set(cfg.dawnRose), rose).lerp(_c.set(cfg.dawnAmber), amber);
    if (this.flash <= 0.002) this.fog.color.copy(this.horizonBase);
    const u = this.skyMat.uniforms;
    u.uZenith.value.set(cfg.skyZenith).lerp(_c.set(cfg.dawnZenith), day);
    u.uBandStrength.value = cfg.horizonBandStrength * (1 - day);
    u.uMilky.value = cfg.milkyWay * (1 - smoothstep(0.1, 0.6, d));
    u.uMoonGlow.value.set(cfg.moonGlowColor).multiplyScalar(1 - day);
    u.uDawnGlow.value.set(DAWN_PALE).lerp(_c.set(DAWN_ROSE), smoothstep(0.1, 0.5, d)).lerp(_c.set(DAWN_GOLD), amber)
      .multiplyScalar(d > 0 ? Math.pow(d, 0.7) * 0.7 : 0);
    const up = smoothstep(0.25, 1, d); // the sun climbs from under the horizon to just clear of it
    this.setDirection(this.sunDir, cfg.dawnAzimuth, lerp(-6, 3, up));
    u.uSunGlow.value.set(DAWN_SUN).multiplyScalar(up * 0.8);
    u.uSunDisc.value = 6 * smoothstep(0.3, 0.7, d);
    this.starMat.uniforms.uFade.value = 1 - smoothstep(0.08, 0.7, d);
    this.moonMat.opacity = 1 - 0.92 * day;
    this.haloMat.opacity = 0.8 * (1 - day);
    this.moonLight.color.set(cfg.moonLightColor).lerp(_c.set(cfg.dawnSunColor), day);
    this.moonLight.intensity = lerp(cfg.moonLightIntensity * moonScale, cfg.dawnSunIntensity, day);
    this.hemi.color.set(cfg.ambientColor).lerp(_c.set(cfg.dawnAmbientColor), day);
    this.hemi.intensity = lerp(cfg.ambientIntensity, cfg.dawnAmbientIntensity, day);
    const mist = Math.min(1, cfg.mistOpacity * mistScale) * (1 - 0.75 * day);
    for (const plane of this.mist) {
      plane.material.opacity = mist;
      plane.material.color.set(cfg.mistColor).lerp(_c.set(MIST_DAY), day);
    }
  }

  // A flash of dry lightning: somewhere on the horizon, or toward dir (a flat unit vector).
  strike(dir) {
    this.flash = 1;
    if (dir) {
      this.skyMat.uniforms.uLightningDir.value.set(dir.x, 0, dir.z);
      return;
    }
    const a = Math.random() * Math.PI * 2;
    this.skyMat.uniforms.uLightningDir.value.set(Math.sin(a), 0, Math.cos(a));
  }

  applyTunables(scene) {
    const cfg = this.cfg;
    scene.fog.near = cfg.fogNear;
    scene.fog.far = cfg.fogFar;
    this.horizonBase.set(cfg.skyHorizon);
    scene.fog.color.copy(this.horizonBase);
    this.setDirection(this.moonDir, cfg.moonAzimuth, cfg.moonElevation);
    this.setDirection(this.lightDir, cfg.moonAzimuth, cfg.moonLightElevation);
    this.setDirection(this.east, cfg.dawnAzimuth, 0);
    this.moonLight.position.copy(this.lightDir).multiplyScalar(100);
    const u = this.skyMat.uniforms;
    u.uZenith.value.set(cfg.skyZenith);
    u.uMoonGlow.value.set(cfg.moonGlowColor);
    u.uBand.value.set(cfg.horizonBand);
    u.uBandStrength.value = cfg.horizonBandStrength;
    u.uMilky.value = cfg.milkyWay;
    this.groundMat.uniforms.uTileSize.value = cfg.groundTile;
    this.groundMat.uniforms.uMacroSize.value = cfg.groundMacro;
    this.moonMat.color.set(cfg.moonColor).multiplyScalar(cfg.moonIntensity);
    this.moonLight.color.set(cfg.moonLightColor);
    this.moonLight.intensity = cfg.moonLightIntensity;
    this.hemi.color.set(cfg.ambientColor);
    this.hemi.intensity = cfg.ambientIntensity;
    for (const plane of this.mist) {
      plane.material.opacity = cfg.mistOpacity;
      plane.material.color.set(cfg.mistColor);
    }
  }
}
