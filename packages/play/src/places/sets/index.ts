import type { PlaceKind } from '@bb/schema';
import { barbershop } from './barbershop';
import { corner } from './corner';
import type { StopSet } from './kit';
import { laundromat } from './laundromat';
import { shoeRepair } from './shoe-repair';
import { showroom } from './showroom';
import { soupWindow } from './soup-window';

/** How each side stop looks. */
export const SETS: Partial<Record<PlaceKind, StopSet>> = {
  'corner-store': corner,
  laundromat,
  barbershop,
  'shoe-repair': shoeRepair,
  'soup-window': soupWindow,
  showroom,
};
