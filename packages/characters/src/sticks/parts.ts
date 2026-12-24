import type { StickShape } from '@bb/schema';

/** What each colour of a shape is on, in the order of `StickLook.colors`. */
export const STICK_PARTS: Record<StickShape, readonly string[]> = {
  plain: ['Wood', 'Tip', 'Print'],
  metal: ['Metal', 'Tip', 'Print'],
  glow: ['Light', 'Tip', 'Print'],
  takeout: ['Lacquer', 'Gold', 'Paper'],
  broom: ['Paint', 'Wood'],
  spoon: ['Wood', 'Sauce', 'Handle end'],
  pencil: ['Paint', 'Rubber', 'Lead'],
  timber: ['Bark', 'Wood', 'Leaves'],
  bundle: ['Wood', 'Tape', 'Bands'],
  whisk: ['Grip', 'Metal', 'Wires'],
  puff: ['Felt', 'Cord', 'Wood'],
  candy: ['Stripe', 'Second stripe', 'Balls'],
  checker: ['Dark squares', 'Light squares', 'Wheel and tip'],
  paint: ['Lowest coat', 'Middle coat', 'Top coat', 'Wood'],
  subway: ['Line', 'Steel', 'Lamps'],
  neon: ['Tube', 'Second tube', 'Grip'],
  pixel: ['Blade', 'Grip', 'Guard'],
  geode: ['Crystal', 'Light crystal', 'Rock'],
  ember: ['Fire', 'Flame', 'Coal'],
  dragon: ['Scales', 'Gold', 'Pole', 'Pearl'],
  constant: ['Body', 'Light', 'Seam'],
  tuesday: ['Wood', 'Red', 'Blue', 'Yellow'],
};
