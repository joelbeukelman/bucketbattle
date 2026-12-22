import { create } from 'zustand';
import { MOODS, QUALITY, type MoodId, type QualityTier } from '@bb/engine';

const query = new URLSearchParams(location.search);
const TIERS: QualityTier[] = ['clean', 'mood', 'full'];
const asked = query.get('q') as QualityTier | null;
const askedMood = query.get('mood') as MoodId | null;
const touch = matchMedia('(pointer: coarse)').matches;

/** `?q=clean|mood|full` pins the tier (screenshots, bug reports); otherwise it adapts to the device. */
export const pinned = asked !== null && TIERS.includes(asked);
export const mood = MOODS[askedMood && askedMood in MOODS ? askedMood : 'golden'];

export const useQuality = create<{ tier: QualityTier; scale: number }>(() => ({
  tier: pinned ? asked! : touch ? 'mood' : 'full',
  scale: 1,
}));
export const quality = () => QUALITY[useQuality.getState().tier];

/** F6: lower resolution first, then a tier. Never climbs back, so it can't flicker between looks. */
export function stepDown() {
  const { tier, scale } = useQuality.getState();
  if (scale > 0.7) useQuality.setState({ scale: scale - 0.15 });
  else if (tier !== 'clean') useQuality.setState({ tier: TIERS[TIERS.indexOf(tier) - 1]!, scale: 1 });
}
