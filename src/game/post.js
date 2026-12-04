import { ACESFilmicToneMapping, SRGBColorSpace, Vector2 } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Runs after OutputPass, so it works in display space: vignette, fine film grain, a little
// chromatic aberration confined to the outer third of the frame and the red pulse on a hit.
const FINISH_SHADER = {
  name: 'FinishShader',
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uVignette: { value: 0.6 },
    uGrain: { value: 0.05 },
    uAberration: { value: 0.003 },
    uDamage: { value: 0 },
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
  float vig = 1.0 - uVignette * smoothstep(0.12, 0.72, r2 * 1.35);
  col *= vig;
  float g = hash(gl_FragCoord.xy + vec2(fract(uTime * 7.31) * 1013.0, fract(uTime * 3.17) * 791.0)) - 0.5;
  col += g * uGrain;
  col += vec3(0.7, 0.03, 0.0) * (uDamage * smoothstep(0.04, 0.55, r2 * 1.6));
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
    u.uVignette.value = cfg.vignette;
    u.uGrain.value = cfg.grain;
    u.uAberration.value = cfg.aberration;
    u.uDamage.value = this.damage * cfg.damagePulse;
    this.bloom.strength = cfg.bloomStrength;
    this.bloom.radius = cfg.bloomRadius;
    this.bloom.threshold = cfg.bloomThreshold;
    this.renderer.toneMappingExposure = cfg.exposure;
  }

  render(dt) {
    this.composer.render(dt);
  }
}
