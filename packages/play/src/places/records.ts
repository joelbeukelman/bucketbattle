import { RECORDS } from '../radio/stations';
import type { Purse } from '../purse';
import { between, fit, hang, type RoomPlan } from './plan';

/** The purse after buying a record: its station is on your radio from now on. The same purse when you can't. */
export function buyRecord(purse: Purse, id: string, tips: number): Purse {
  const price = RECORDS.find((s) => s.id === id)?.record.price;
  if (!price || purse.records.includes(id) || price > tips) return purse;
  return { ...purse, spent: purse.spent + price, records: [...purse.records, id] };
}

/** The record shop for the free part of a screen: the sleeves over your heads where it is tall, beside you where it is wide. */
export function planRecords(width: number, height: number): RoomPlan {
  const over = hang(RECORDS.length, 3, [0.76, 0.84], -0.76, 2.4);
  const beside = hang(RECORDS.length, 3, [0.92, 0.98], 0.3, 1.52);
  const tall: RoomPlan = { ...over, counter: { x: -0.6, width: 1.25 }, keeper: [-0.62, 0.42], you: [0.66, 1], walls: [-1.6, 1.6], rug: [0, 5.2], view: between(-1.2, 1.2, 0, over.top + 0.1) };
  const wide: RoomPlan = { ...beside, counter: { x: -1.3, width: 1.25 }, keeper: [-1.3, 0.42], you: [-2.4, 1], walls: [-3.5, 3.5], rug: [0.6, 5.2], view: between(-2.9, 2.75, 0, beside.top + 0.1) };
  return fit(width, height, [tall, wide], [
    { ...tall, view: between(-1.2, 1.2, 1, over.top + 0.1) },
    { ...wide, view: between(-0.25, 2.75, 0.9, beside.top + 0.1) },
  ]);
}
