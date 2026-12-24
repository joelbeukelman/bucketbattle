import type { EnvironmentDef } from '@bb/schema';
import { LIGHTING } from '@bb/engine';
import { sunOffset } from '@bb/play';

/** A floor in an environment's light, to look at one thing in. */
export function Room({ environment: { light, atmosphere }, floor = 0 }: { environment: EnvironmentDef; floor?: number }) {
  const sun = sunOffset(light, 5);
  return (
    <>
      <color attach="background" args={[atmosphere.color]} />
      <hemisphereLight args={[light.skyColor, light.groundColor, light.fillIntensity]} />
      <directionalLight
        position={[sun.x, sun.y, Math.abs(sun.z) * 1.5]}
        color={light.sunColor}
        intensity={light.sunIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[...LIGHTING.portraitFill.position]} color={LIGHTING.portraitFill.color} intensity={LIGHTING.portraitFill.intensity} />
      <directionalLight position={[3, 2, -3]} color="#bcd0ff" intensity={0.6} />
      {/* The sun's azimuth is kept but pulled round to the front, so faces are lit. */}
      <mesh rotation-x={-Math.PI / 2} position-y={floor} receiveShadow>
        <circleGeometry args={[3, 40]} />
        <meshStandardMaterial color="#bdb8ad" roughness={1} />
      </mesh>
    </>
  );
}
