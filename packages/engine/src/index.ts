/**
 * Shared look settings for game and studio, so what the studio shows is what ships
 * (character-studio skill). W4: warm key light, cool sky fill.
 */
export const LIGHTING = {
  hemisphere: { sky: '#dce6f2', ground: '#8c8170', intensity: 1.1 },
  sun: { color: '#ffdcae', intensity: 2.4, offset: [-40, 55, 30] as const },
  /** Soft front fill for close-ups (studio, later the battle stage) so faces read like the concept sheets. */
  portraitFill: { color: '#fff1e0', intensity: 1.3, position: [0.6, 1.6, 4] as const },
  background: '#d9d4ca',
} as const;
