export interface Mood {
  hemisphere: { sky: string; ground: string; intensity: number };
  sun: { color: string; intensity: number; offset: readonly [number, number, number] };
  background: string;
  exposure: number;
  /** Colour everything drifts to under a cloud shadow or in the distance. */
  shadowTint: string;
  /** Rim/fill colour that keeps characters readable in every light (F2). */
  rim: string;
  bloom: { strength: number; radius: number; threshold: number };
}

/**
 * F1: one preset drives sun, ambient, fog, shadow tint, exposure and bloom together.
 * `clear` is the neutral daylight the studio uses to judge colours; `golden` is the
 * REF-001 look the game ships with.
 */
export const MOODS = {
  clear: {
    hemisphere: { sky: '#dce6f2', ground: '#8c8170', intensity: 1.1 },
    sun: { color: '#ffdcae', intensity: 2.4, offset: [-40, 55, 30] },
    background: '#d9d4ca',
    exposure: 1,
    shadowTint: '#8f9ac4',
    rim: '#fff1d8',
    bloom: { strength: 0.2, radius: 0.5, threshold: 1 },
  },
  golden: {
    hemisphere: { sky: '#a9bdf0', ground: '#9a8478', intensity: 2.5 },
    sun: { color: '#ffd08c', intensity: 4, offset: [-46, 44, 26] },
    background: '#e9d9c4',
    exposure: 1.2,
    shadowTint: '#c4c4e6',
    rim: '#ffd9a0',
    bloom: { strength: 0.35, radius: 0.55, threshold: 1 },
  },
} as const satisfies Record<string, Mood>;
export type MoodId = keyof typeof MOODS;

/** The studio's neutral light. */
export const LIGHTING = MOODS.clear;

export type QualityTier = 'clean' | 'mood' | 'full';
/** W7 / F6: every effect steps down by tier; the look stays the same game. */
export const QUALITY: Record<QualityTier, { dpr: number; shadow: number; post: boolean; msaa: number; clouds: number; particles: number }> = {
  clean: { dpr: 1, shadow: 1024, post: false, msaa: 0, clouds: 0, particles: 0.5 },
  mood: { dpr: 1.5, shadow: 2048, post: true, msaa: 2, clouds: 1, particles: 1 },
  full: { dpr: 2, shadow: 2048, post: true, msaa: 4, clouds: 1, particles: 1 },
};
