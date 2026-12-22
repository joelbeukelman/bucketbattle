/**
 * Look settings shared by game and studio that no environment owns. Sun, sky, fog, camera and
 * surface colours are data: see `EnvironmentDef` and assets/data/environments.
 */
export const LIGHTING = {
  /** Soft front fill for close-ups (studio, later the battle stage) so faces read like the concept sheets. */
  portraitFill: { color: '#fff1e0', intensity: 1.3, position: [0.6, 1.6, 4] as const },
} as const;

export type QualityTier = 'clean' | 'mood' | 'full';
/** W7 / F6: every effect steps down by tier; the look stays the same game. */
export const QUALITY: Record<QualityTier, { dpr: number; shadow: number; post: boolean; msaa: number; clouds: number; particles: number }> = {
  clean: { dpr: 1, shadow: 1024, post: false, msaa: 0, clouds: 0, particles: 0.5 },
  mood: { dpr: 1.5, shadow: 2048, post: true, msaa: 2, clouds: 1, particles: 1 },
  full: { dpr: 2, shadow: 2048, post: true, msaa: 4, clouds: 1, particles: 1 },
};
