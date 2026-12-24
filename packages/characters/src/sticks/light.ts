import type { StickShape } from '@bb/schema';

/** Where the outline turns or the colour changes: height, radius, and the colour from here to the next. As wide as in `shapes.ts`: see `WIDTH`. `flat` is depth against width. */
export type Row = [y: number, r: number, color: string, flat?: number];

const stick = ([wood, end, dark]: readonly string[]): Row[] => [[0, 0.16, end!], [0.24, 0.28, end!], [0.5, 0.18, wood!], [2.7, 0.36, wood!], [6.3, 0.37, dark!], [6.75, 0.37, wood!], [10, 0.34, wood!]];

/**
 * The same pairs from across the street: only the outline and the colours that say which one it is, at most eight rows.
 * Turned with 3 sides on the street and 7 in a battle.
 */
export const LIGHT: Record<StickShape, (colors: readonly [string, string, string, string]) => Row[]> = {
  plain: stick,
  metal: stick,
  glow: stick,
  takeout: ([lacquer, gold, paper]) => [[0, 0.2, lacquer], [5.4, 0.42, paper], [6.5, 0.6, lacquer], [7.6, 0.6, paper], [8.6, 0.46, gold], [9.1, 0.48, lacquer], [10, 0.5, gold]],
  broom: ([paint, wood]) => [[0, 0.42, wood], [3.8, 0.46, paint], [8.7, 0.48, '#c9ccd2'], [10.1, 0.4, '#aeb2bb']],
  spoon: ([wood, sauce, end]) => [[-0.5, 0.3, wood, 0.42], [0.1, 0.95, sauce, 0.42], [0.95, 0.85, wood, 0.42], [2, 0.26, wood], [8, 0.36, end], [10, 0.4, end]],
  pencil: ([paint, rubber, lead]) => [[0, 0.05, lead], [0.5, 0.2, '#efcf9c'], [1.7, 0.5, paint], [8.4, 0.5, '#d6c48a'], [9.2, 0.52, rubber], [10.2, 0.44, rubber]],
  timber: ([bark, wood, leaf]) => [[0, 0.24, wood], [3.3, 0.38, bark], [6.4, 0.5, bark], [6.7, 0.95, leaf], [7.4, 0.48, bark], [9.8, 0.46, wood]],
  bundle: ([wood, tape, second]) => [[0, 0.52, wood], [3, 0.44, second], [3.7, 0.44, wood], [5.4, 0.48, tape], [7.4, 0.5, second], [8, 0.5, tape], [9.9, 0.48, tape]],
  whisk: ([grip, copper, wire]) => [[0.1, 1.65, wire, 0.45], [2.2, 0.8, wire, 0.55], [3.9, 0.32, copper], [4.6, 0.42, grip], [9.5, 0.44, copper], [10, 0.4, copper]],
  puff: ([felt, cord, wood]) => [[0, 0.4, felt], [0.2, 0.82, felt], [0.6, 0.82, felt], [0.8, 0.4, cord], [1.05, 0.26, wood], [7, 0.36, felt], [10, 0.38, cord]],
  candy: ([one, two, ball]) => [[0, 0.34, ball], [0.36, 0.24, one], [2.8, 0.4, two], [4.9, 0.4, one], [7, 0.4, two], [9.3, 0.5, ball], [10.4, 0.36, ball]],
  checker: ([dark, light, accent]) => [[0, 0.28, accent], [2.2, 0.38, dark], [3.8, 0.38, light], [5.4, 0.38, dark], [7, 0.4, '#33343b'], [9.55, 0.62, accent], [9.95, 0.62, accent]],
  paint: ([low, mid, high, wood]) => [[0, 0.28, low], [0.8, 0.2, wood], [3, 0.4, low], [5.4, 0.46, mid], [7.6, 0.46, high], [10, 0.42, high]],
  subway: ([line, steel, lamp]) => [[0, 0.3, steel], [2.6, 0.42, '#f7f3e9'], [6.1, 0.42, line], [7.4, 0.42, lamp], [8.2, 0.42, line], [9.3, 0.44, steel], [10, 0.4, steel]],
  neon: ([tube, second, metal]) => [[0, 0.24, tube], [0.5, 0.46, second], [2.4, 0.46, tube], [4.3, 0.46, second], [6.3, 0.56, metal], [6.8, 0.44, metal], [10, 0.42, second]],
  pixel: ([one, two, accent]) => [[0, 0.28, accent], [0.3, 0.28, one], [5.5, 0.28, accent], [5.5, 0.85, accent], [6, 0.85, accent], [6, 0.4, two], [10, 0.4, two]],
  geode: ([crystal, light, rock]) => [[-0.3, 0, light], [0.7, 0.4, crystal], [2.6, 0.56, crystal], [2.7, 0.42, rock], [9.6, 0.42, crystal], [10.4, 0.2, crystal]],
  ember: ([fire, flame, coal]) => [[0, 0.24, flame], [1.4, 0.26, fire], [2.6, 0.42, coal], [4.2, 0.4, fire], [5, 0.44, coal], [7.2, 0.44, fire], [7.9, 0.5, coal], [10, 0.5, coal]],
  dragon: ([scale, gold, pole, pearl]) => [[0, 0.4, pearl], [0.45, 0.24, pole], [1.1, 0.78, scale], [2.2, 0.62, gold], [2.8, 0.6, scale], [6, 0.44, gold], [7, 0.4, scale], [10, 0.4, gold]],
  constant: ([body, light]) => [[0, 0.26, body], [1, 0.34, light], [1.5, 0.34, body], [8.6, 0.34, light], [9.1, 0.34, body], [10, 0.32, body]],
  tuesday: ([wood, red, blue, yellow]) => [[0, 0.28, yellow], [0.7, 0.3, wood], [2.3, 0.4, red], [4, 0.4, '#7d4b30'], [5.6, 0.42, blue], [7.2, 0.42, '#2fa58c'], [8.6, 0.4, '#cfd3da'], [10, 0.4, red]],
};
/** Lit from inside: brighter than paint, since a character's one material can't glow by itself. */
export const LIT: Partial<Record<StickShape, (color: string, colors: readonly string[]) => boolean>> = {
  glow: () => true,
  neon: (c, [tube, second]) => c === tube || c === second,
  ember: (c, [fire, flame]) => c === fire || c === flame,
};
