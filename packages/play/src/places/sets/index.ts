import type { PlaceKind } from '@bb/schema';
import { arcade } from './arcade';
import { bandRoom } from './band-room';
import { barbershop } from './barbershop';
import { corner } from './corner';
import { greenhouse } from './greenhouse';
import type { StopSet } from './kit';
import { laundromat } from './laundromat';
import { neonShop } from './neon-shop';
import { printShop } from './print-shop';
import { shoeRepair } from './shoe-repair';
import { showroom } from './showroom';
import { soupWindow } from './soup-window';
import { theater } from './theater';
import { thriftShop } from './thrift-shop';

/** How each side stop looks. */
export const SETS: Partial<Record<PlaceKind, StopSet>> = {
  'corner-store': corner,
  laundromat,
  barbershop,
  'shoe-repair': shoeRepair,
  'soup-window': soupWindow,
  showroom,
  arcade,
  'thrift-shop': thriftShop,
  'print-shop': printShop,
  'neon-shop': neonShop,
  theater,
  'band-room': bandRoom,
  greenhouse,
};
