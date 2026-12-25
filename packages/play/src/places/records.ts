import { RECORDS } from '../radio/stations';
import type { Purse } from '../purse';
import { planShelves } from './plan';

/** The purse after buying a record: its station is on your radio from now on. The same purse when you can't. */
export function buyRecord(purse: Purse, id: string, tips: number): Purse {
  const price = RECORDS.find((s) => s.id === id)?.record.price;
  if (!price || purse.records.includes(id) || price > tips) return purse;
  return { ...purse, spent: purse.spent + price, records: [...purse.records, id] };
}

/** The record shop for the free part of a screen. */
export const planRecords = (width: number, height: number) => planShelves(RECORDS.length, width, height);
