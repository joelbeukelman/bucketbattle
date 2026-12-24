import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { QUALITY } from '@bb/engine';
import { usePlay } from '../play-world';
import { useGame } from '../store';
import { useQuality } from '../quality';

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/** One bad (NaN/Inf) pixel spreads into big black blocks through bloom, so clean the frame first. */
const Sanitize = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    float ok(float v) { return (v >= 0.0 && v <= 16.0) ? v : (v > 16.0 ? 16.0 : 0.0); }
    void main() { vec3 c = texture2D(tDiffuse, vUv).rgb; gl_FragColor = vec4(ok(c.r), ok(c.g), ok(c.b), 1.0); }`,
};

/** Tilt-shift: only the top and bottom of the frame soften, which makes the street a miniature (W7). */
const TiltShift = {
  uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uMini: { value: 1 } },
  vertexShader,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uMini; varying vec2 vUv;
    void main() {
      float k = smoothstep(0.26, 0.5, abs(vUv.y - 0.5)) * uMini;
      if (k <= 0.0) { gl_FragColor = texture2D(tDiffuse, vUv); return; }
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 2.39996;
        float r = sqrt((float(i) + 0.5) / 12.0) * k * 0.0055;
        sum += texture2D(tDiffuse, vUv + vec2(cos(a) * uTexel.x / uTexel.y, sin(a)) * r).rgb;
      }
      gl_FragColor = vec4(sum / 12.0, 1.0);
    }`,
};

/** W7 miniature stack: sanitize → tilt-shift → bloom on emissives → tone map. Off in the `clean` tier. */
export function Effects() {
  const post = useQuality((s) => QUALITY[s.tier].post);
  return post ? <Composer /> : null;
}

function Composer() {
  const { gl, scene, camera, size, viewport } = useThree();
  const msaa = useQuality((s) => QUALITY[s.tier].msaa);
  const { glow } = usePlay().environment.finish;
  const { composer, tilt, bloom, target } = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: msaa });
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new ShaderPass(Sanitize));
    const tilt = new ShaderPass(TiltShift);
    composer.addPass(tilt);
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0, 0.55, 1);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return { composer, tilt, bloom, target };
  }, [gl, scene, camera, msaa]);

  useEffect(() => {
    composer.setPixelRatio(viewport.dpr);
    composer.setSize(size.width, size.height);
    (tilt.uniforms.uTexel!.value as THREE.Vector2).set(1 / size.width, 1 / size.height);
  }, [composer, tilt, size, viewport.dpr]);
  useEffect(() => () => {
    composer.passes.forEach((p) => p.dispose());
    composer.dispose();
    target.dispose();
  }, [composer, target]);

  useEffect(() => void (bloom.strength = glow), [bloom, glow]);

  // Priority 1 takes over rendering from R3F.
  useFrame((_, dt) => {
    // Only a miniature from above: among the buildings the street is life-size.
    const mini = tilt.uniforms.uMini!;
    mini.value += ((useGame.getState().view === 'city' ? 1 : 0) - mini.value) * (1 - Math.exp(-dt * 5));
    composer.render();
  }, 1);
  return null;
}
