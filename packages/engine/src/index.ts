/**
 * Look settings shared by game and studio that no environment owns. Sun, sky, fog, camera and
 * surface colours are data: see `EnvironmentDef` and assets/data/environments.
 */
export const LIGHTING = {
  /** Soft front fill for close-ups (studio, later the battle stage) so faces read like the concept sheets. */
  portraitFill: { color: '#fff1e0', intensity: 1.3, position: [0.6, 1.6, 4] as const },
} as const;
