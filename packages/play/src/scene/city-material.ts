import * as THREE from 'three';

/**
 * One shader patch for every world surface, so effects agree everywhere:
 * - `cutaway` (W11): anything between the camera and the player is dithered away.
 * - `ground`: paving joints or worn asphalt from world position (W6: no texture files).
 * - `sway`: foliage moves in the wind (F4).
 * - drifting cloud shadows (W7, F4), tinted by the mood; strength 0 switches them off.
 * - `wake`: corners whose drummer is beaten get their ground painted (ADR-0009).
 */
/** Corners that can wake up on one map. */
export const WAKES = 8;
export const cityUniforms = {
  uBBPlayer: { value: new THREE.Vector3() },
  uBBCamera: { value: new THREE.Vector3() },
  /** 0 = off, so editors show solid buildings. The game switches it on while mounted. */
  uBBRadius: { value: 0 },
  uBBTime: { value: 0 },
  uBBRoof: { value: new THREE.Color('#77767a') },
  uBBClouds: { value: 0 },
  /** x, z, how far awake from 0 to 1, unused. All zero in the editors. */
  uBBWake: { value: Array.from({ length: WAKES }, () => new THREE.Vector4()) },
  uBBCloudTint: { value: new THREE.Color('#6f7bc0') },
};

/** Metres around the line of sight that are cut away. */
export const CUTAWAY_RADIUS = 4;

export function enableCutaway() {
  cityUniforms.uBBRadius.value = CUTAWAY_RADIUS;
  return () => void (cityUniforms.uBBRadius.value = 0);
}

export interface CityMaterialOptions {
  cutaway?: boolean;
  ground?: 'pavers' | 'asphalt' | 'building';
  sway?: boolean;
}

const CUTAWAY = /* glsl */ `
  {
    vec3 seg = uBBPlayer - uBBCamera;
    float len = length(seg);
    vec3 dir = seg / len;
    float t = dot(vBBWorld - uBBCamera, dir);
    // Only cut what is clearly in front of the player (t < len - radius), so walls
    // just behind or beside the player stay solid.
    if (uBBRadius > 0.0 && t > 0.0 && t < len - uBBRadius) {
      float dist = length(vBBWorld - (uBBCamera + dir * t));
      float checker = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
      if (dist < uBBRadius * 0.65 || (dist < uBBRadius && checker < 1.0)) discard;
    }
  }`;

/** Slabs painted one by one, spreading out from the drummer; on grass, flowers come up. Chalky, so the ground still reads as ground. */
const PAINT = /* glsl */ `
  uniform vec4 uBBWake[${WAKES}];
  vec3 bbPaint(vec3 base, vec2 cell) {
    bool grass = base.g > base.r * 1.05 && base.g > base.b * 1.3;
    float size = grass ? 0.55 : 1.5;
    if (grass) cell *= 1.5 / size;
    vec2 id = floor(cell);
    vec2 mid = (id + 0.5) * size;
    for (int i = 0; i < ${WAKES}; i++) {
      vec4 w = uBBWake[i];
      if (w.z <= 0.0) continue;
      float h = bbHash(id + float(i) * 7.0);
      float reach = 2.5 + w.z * 9.0;
      float d = distance(mid, w.xy) + h * 3.5;
      if (d > reach || bbHash(id + 31.0) > (grass ? 0.3 : 0.62)) continue;
      vec2 f = abs(fract(cell) - 0.5);
      // Turned a quarter, a square is a petal shape.
      float edge = grass ? 1.0 - smoothstep(0.24, 0.3, f.x + f.y) : 1.0 - smoothstep(0.42, 0.46, max(f.x, f.y));
      float pick = bbHash(id + 71.0) * 5.0;
      vec3 c = pick < 1.0 ? vec3(0.78, 0.09, 0.05) : pick < 2.0 ? vec3(0.92, 0.48, 0.02) : pick < 3.0 ? vec3(0.03, 0.56, 0.48) : pick < 4.0 ? vec3(0.2, 0.09, 0.57) : vec3(0.81, 0.08, 0.43);
      return mix(base, c, edge * (grass ? 0.9 : 0.62) * smoothstep(0.0, 1.2, reach - d));
    }
    return base;
  }`;

const GROUND = {
  pavers: /* glsl */ `
    if (vBBNormal.y > 0.5) {
      vec2 cell = vBBWorld.xz / 1.5;
      vec2 f = abs(fract(cell) - 0.5);
      float w = fwidth(cell.x) + fwidth(cell.y);
      float joint = smoothstep(0.485 - w, 0.485 + w, max(f.x, f.y));
      diffuseColor.rgb *= 1.0 - joint * 0.22;
      diffuseColor.rgb *= 0.94 + bbHash(floor(cell)) * 0.1;
      diffuseColor.rgb = bbPaint(diffuseColor.rgb, cell);
    }`,
  asphalt: /* glsl */ `
    {
      float n = bbNoise(vBBWorld.xz * 0.16) * 0.6 + bbNoise(vBBWorld.xz * 0.6) * 0.4;
      diffuseColor.rgb *= 0.84 + n * 0.32;
      // Raised yards and courts, not the road.
      if (vBBWorld.y > 0.05) diffuseColor.rgb = bbPaint(diffuseColor.rgb, vBBWorld.xz / 1.5);
    }`,
  building: /* glsl */ `
    if (vBBNormal.y > 0.5) {
      // Tar and gravel: only a hint of the wall colour carries up to the roof (W10).
      diffuseColor.rgb = mix(uBBRoof, diffuseColor.rgb, 0.22) * (0.82 + bbNoise(vBBWorld.xz * 0.45) * 0.36);
    } else {
      // A scatter of odd bricks, not a full brick texture (W6).
      vec2 uv = vec2(abs(vBBNormal.x) > 0.5 ? vBBWorld.z : vBBWorld.x, vBBWorld.y) / vec2(0.62, 0.24);
      uv.x += mod(floor(uv.y), 2.0) * 0.5;
      float h = bbHash(floor(uv) + 17.0);
      vec2 e = abs(fract(uv) - 0.5);
      float inside = step(e.x, 0.45) * step(e.y, 0.4);
      diffuseColor.rgb *= 1.0 + inside * (step(0.88, h) * -0.17 + step(h, 0.07) * 0.2);
    }`,
};

export function applyCity<T extends THREE.Material>(material: T, opts: CityMaterialOptions = {}): T {
  const { cutaway = false, ground, sway = false } = opts;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cityUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBBWorld;\nvarying vec3 vBBNormal;\nuniform float uBBTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        ${
          sway
            ? `{
          vec3 origin = vec3(0.0);
          #ifdef USE_INSTANCING
            origin = instanceMatrix[3].xyz;
          #endif
          float bend = position.y * position.y * 0.012;
          float ph = origin.x * 0.35 + origin.z * 0.21;
          transformed.x += (sin(uBBTime * 1.3 + ph) + 0.4 * sin(uBBTime * 3.1 + ph * 2.0 + position.y)) * bend;
          transformed.z += cos(uBBTime * 1.1 + ph) * bend * 0.6;
        }`
            : ''
        }`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 bbWorld = vec4(transformed, 1.0);
        vec3 bbN = normal;
        #ifdef USE_INSTANCING
          bbWorld = instanceMatrix * bbWorld;
          bbN = mat3(instanceMatrix) * bbN;
        #endif
        vBBWorld = (modelMatrix * bbWorld).xyz;
        vBBNormal = normalize(mat3(modelMatrix) * bbN);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBBWorld;
        varying vec3 vBBNormal;
        uniform vec3 uBBPlayer;
        uniform vec3 uBBCamera;
        uniform float uBBRadius;
        uniform float uBBTime;
        uniform float uBBClouds;
        uniform vec3 uBBCloudTint;
        uniform vec3 uBBRoof;
        float bbHash(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }
        ${ground === 'pavers' || ground === 'asphalt' ? PAINT : ''}
        float bbNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(bbHash(i), bbHash(i + vec2(1.0, 0.0)), f.x), mix(bbHash(i + vec2(0.0, 1.0)), bbHash(i + vec2(1.0)), f.x), f.y);
        }`,
      )
      .replace('void main() {', `void main() {${cutaway ? CUTAWAY : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${ground ? GROUND[ground] : ''}`)
      .replace(
        '#include <opaque_fragment>',
        `if (uBBClouds > 0.0) {
          vec2 cp = vBBWorld.xz * 0.022 + vec2(uBBTime * 0.035, -uBBTime * 0.018);
          float c = bbNoise(cp) * 0.7 + bbNoise(cp * 2.3) * 0.3;
          outgoingLight *= mix(vec3(1.0), uBBCloudTint, smoothstep(0.62, 0.76, c) * uBBClouds);
        }
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `bb-city:${cutaway}:${ground}:${sway}`;
  return material;
}

const rim = { value: new THREE.Color() };

/**
 * Character materials are shared by every canvas, and a renderer stays in memory for as long as a material it drew
 * lives. So each canvas wears its own copies. Returns their disposer.
 */
export function ownMaterials(root: THREE.Object3D, tweak?: (m: THREE.Material) => void) {
  const copies = new Map<THREE.Material, THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const shared = o.material as THREE.Material;
    let m = copies.get(shared);
    if (!m) {
      m = shared.clone();
      tweak?.(m);
      copies.set(shared, m);
    }
    o.material = m;
  });
  return () => copies.forEach((m) => m.dispose());
}

/** F2: warm rim plus a little self-light so people read in shade, without a real light each. Returns a disposer. */
export function applyHeroLight(root: THREE.Object3D, rimColor: string) {
  rim.value.set(rimColor);
  return ownMaterials(root, (m) => {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uBBRim = rim;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uBBRim;')
        .replace(
          '#include <opaque_fragment>',
          `float bbRim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.5);
          outgoingLight += diffuseColor.rgb * 0.4 + uBBRim * bbRim * 0.3;
          #include <opaque_fragment>`,
        );
    };
    m.customProgramCacheKey = () => 'bb-hero';
  });
}
