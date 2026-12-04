import { ACESFilmicToneMapping, SRGBColorSpace, Vector2 } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Runs after OutputPass, so it works in display space: the player's brightness setting, the
// vignette, fine film grain, a little chromatic aberration confined to the outer third of the
// frame, the red pulse on a hit and the slow breathing of the frame's edge at low health, the
// loss of colour while the upgrade cards are up and the white flash of thunder.
const FINISH_SHADER = {
  name: 'FinishShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.6 },
    uGrain: { value: 0.05 },
    uAberration: { value: 0.003 },
    uDamage: { value: 0 },
    uDesat: { value: 0 },
    uFlash: { value: 0 },
    uBrightness: { value: 1 },
    uFear: { value: 0 },
  },
  vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uVignette;
uniform float uGrain;
uniform float uAberration;
uniform float uDamage;
uniform float uDesat;
uniform float uFlash;
uniform float uBrightness;
uniform float uFear;
varying vec2 vUv;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  float edge = smoothstep(0.66, 1.25, length(c) * 2.0); // zero over the inner two thirds
  vec2 off = c * (edge * uAberration * 4.0);
  float cr = texture2D(tDiffuse, vUv + off).r;
  float cg = texture2D(tDiffuse, vUv).g;
  float cb = texture2D(tDiffuse, vUv - off).b;
  vec3 col = vec3(cr, cg, cb);
  col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), uDesat);
  col *= uBrightness; // the brightness setting, before the vignette
  float breath = 0.5 + 0.5 * sin(uTime * 1.9); // fear: the edge of the frame breathes, about once in three seconds
  float vig = 1.0 - (uVignette + uFear * 0.14 * breath) * smoothstep(0.12, 0.72, r2 * 1.35);
  col *= vig;
  float g = hash(gl_FragCoord.xy + vec2(fract(uTime * 7.31) * 1013.0, fract(uTime * 3.17) * 791.0)) - 0.5;
  col += g * uGrain;
  col += vec3(0.7, 0.03, 0.0) * ((uDamage + uFear * (0.05 + 0.09 * breath)) * smoothstep(0.04, 0.55, r2 * 1.6));
  col += vec3(uFlash);
  gl_FragColor = vec4(col, 1.0);
}`,
};

export class Post {
  constructor(renderer, scene, camera, cfg, width, height) {
    this.cfg = cfg;
    this.renderer = renderer;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = cfg.exposure;
    renderer.outputColorSpace = SRGBColorSpace;
    const pr = renderer.getPixelRatio();
    this.composer = new EffectComposer(renderer); // half float target at the drawing buffer size
    this.composer.addPass(new RenderPass(scene, camera));
    // UnrealBloomPass builds its bright and blur targets at half the size it is given.
    this.bloom = new UnrealBloomPass(new Vector2(width * pr, height * pr), cfg.bloomStrength, cfg.bloomRadius, cfg.bloomThreshold);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FINISH_SHADER);
    this.composer.addPass(this.finish);
    this.damage = 0;
    this.desat = 0; // eases toward desatTarget in real time
    this.desatTarget = 0;
    this.flash = 0; // set to 1 for a white frame; gone a few frames later
    this.brightness = 1; // the player's setting, 0.6 to 1.8
    this.fear = 0; // eases toward fearTarget: 1 while health is low
    this.fearTarget = 0;
    this.dawn = 0; // 0 night to 1 day: the vignette opens and the bloom swells as the sun comes up
  }

  setSize(width, height) {
    this.composer.setSize(width, height);
  }

  setPixelRatio(pr) {
    this.composer.setPixelRatio(pr);
  }

  hit() {
    this.damage = 1;
  }

  update(dt, time) {
    const cfg = this.cfg;
    this.damage *= Math.exp(-dt * 4);
    const u = this.finish.uniforms;
    u.uTime.value = time;
    u.uVignette.value = cfg.vignette * (1 - 0.4 * this.dawn);
    u.uBrightness.value = this.brightness;
    this.fear += (this.fearTarget - this.fear) * (1 - Math.exp(-dt * 1.5));
    u.uFear.value = this.fear * cfg.fear;
    u.uGrain.value = cfg.grain;
    u.uAberration.value = cfg.aberration;
    u.uDamage.value = this.damage * cfg.damagePulse;
    this.desat += (this.desatTarget - this.desat) * (1 - Math.exp(-dt * 10));
    u.uDesat.value = this.desat;
    u.uFlash.value = this.flash; // the full flash is drawn once, then a short tail
    this.flash = this.flash > 0.9 ? 0.3 : this.flash * Math.exp(-dt * 18);
    if (this.flash < 0.004) this.flash = 0;
    this.bloom.strength = cfg.bloomStrength * (1 + 0.35 * this.dawn);
    this.bloom.radius = cfg.bloomRadius;
    this.bloom.threshold = cfg.bloomThreshold;
    this.renderer.toneMappingExposure = cfg.exposure;
  }

  render(dt) {
    this.composer.render(dt);
  }
}
