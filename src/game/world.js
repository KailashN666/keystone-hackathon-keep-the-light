import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Color, DirectionalLight, Float32BufferAttribute,
  Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points,
  ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { groundTexture, mistTexture, moonTexture, radialSprite, seededRandom, smoothstep } from './util.js';

// Sky dome: indigo zenith falling to the fog colour at the horizon, with a haze around the moon.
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
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(h, 0.6));
  float m = max(dot(d, uMoonDir), 0.0);
  float glow = pow(m, 90.0) * 1.2 + pow(m, 10.0) * 0.3;
  col += uMoonGlow * glow * smoothstep(-0.03, 0.06, d.y);
  gl_FragColor = vec4(col, 1.0);
}`;

const STAR_VERT = /* glsl */ `
attribute vec3 aData;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float tw = 0.78 + 0.22 * sin(uTime * (0.7 + aData.z * 0.4) + aData.z * 10.0);
  vColor = aColor;
  vAlpha = aData.y * tw;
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

const MIST_SIZE = 180;
const MIST_REPEAT = 6;

export class World {
  constructor(scene, cfg) {
    this.cfg = cfg;
    const rng = seededRandom(20261204);

    this.moonDir = new Vector3();
    this.setDirection(this.moonDir, cfg.moonAzimuth, cfg.moonElevation);

    scene.fog = new Fog(new Color(cfg.skyHorizon), cfg.fogNear, cfg.fogFar);
    scene.background = scene.fog.color;

    // Everything celestial sits in one group that follows the camera across the ground.
    this.sky = new Group();
    scene.add(this.sky);

    this.skyMat = new ShaderMaterial({
      uniforms: {
        uZenith: { value: new Color(cfg.skyZenith) },
        uHorizon: { value: new Color(cfg.skyHorizon) },
        uMoonDir: { value: this.moonDir },
        uMoonGlow: { value: new Color(cfg.moonGlowColor) },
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
    this.moonMat = new MeshBasicMaterial({ map: moonTexture(256, rng), fog: false });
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

    // Ground: one big plane that follows the player in whole texture tiles.
    const groundTex = groundTexture(512, rng);
    groundTex.repeat.set(cfg.groundSize / cfg.groundTile, cfg.groundSize / cfg.groundTile);
    this.ground = new Mesh(new PlaneGeometry(cfg.groundSize, cfg.groundSize), new MeshLambertMaterial({ map: groundTex }));
    this.ground.rotation.x = -Math.PI / 2;
    scene.add(this.ground);

    // Two layers of low mist, lit like the ground so the lantern warms them.
    const mistTex = mistTexture(256, rng);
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
      plane.position.y = 0.35 + k * 0.55;
      plane.renderOrder = 5;
      plane.frustumCulled = false;
      scene.add(plane);
      this.mist.push(plane);
    }

    this.moonLight = new DirectionalLight(new Color(cfg.moonLightColor), cfg.moonLightIntensity);
    this.setDirection(this.moonLight.position, cfg.moonAzimuth, cfg.moonLightElevation).multiplyScalar(100);
    scene.add(this.moonLight);
    this.hemi = new HemisphereLight(new Color(cfg.ambientColor), new Color(0x000000), cfg.ambientIntensity);
    scene.add(this.hemi);
  }

  // A unit vector from azimuth (degrees from +Z toward +X) and elevation (degrees up).
  setDirection(out, azimuthDeg, elevationDeg) {
    const az = (azimuthDeg * Math.PI) / 180;
    const el = (elevationDeg * Math.PI) / 180;
    return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  }

  buildStars(count, rng) {
    const pos = new Float32Array(count * 3);
    const data = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const y = 0.02 + 0.98 * rng();
      const r = Math.sqrt(1 - y * y);
      const th = rng() * Math.PI * 2;
      pos[i * 3] = r * Math.cos(th) * 700;
      pos[i * 3 + 1] = y * 700;
      pos[i * 3 + 2] = r * Math.sin(th) * 700;
      data[i * 3] = 0.9 + Math.pow(rng(), 6) * 2.4; // size in pixels
      data[i * 3 + 1] = (0.3 + Math.pow(rng(), 3) * 1.4) * smoothstep(0.0, 0.2, y); // brightness, fading at the horizon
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
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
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

  update(time, cameraPos, playerPos) {
    const cfg = this.cfg;
    this.sky.position.set(cameraPos.x, 0, cameraPos.z);
    this.starMat.uniforms.uTime.value = time;
    this.ground.position.x = Math.round(playerPos.x / cfg.groundTile) * cfg.groundTile;
    this.ground.position.z = Math.round(playerPos.z / cfg.groundTile) * cfg.groundTile;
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
  }

  applyTunables(scene) {
    const cfg = this.cfg;
    scene.fog.near = cfg.fogNear;
    scene.fog.far = cfg.fogFar;
    scene.fog.color.set(cfg.skyHorizon);
    this.skyMat.uniforms.uHorizon.value.set(cfg.skyHorizon);
    this.skyMat.uniforms.uZenith.value.set(cfg.skyZenith);
    this.skyMat.uniforms.uMoonGlow.value.set(cfg.moonGlowColor);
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
