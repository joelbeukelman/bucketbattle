import { StationDef } from '@bb/schema';
import file from '../../../../assets/data/radio.json';

const urls = import.meta.glob<string>('../../../../assets/radio/*.mp3', { eager: true, query: '?url', import: 'default' });
const songs = (s: StationDef) => s.tracks.flatMap((t) => urls[`../../../../assets/radio/${t.file}.mp3`] ?? []);

/** Every station with at least one song on file, in dial order. None at all: the game has no radio. */
export const stations = StationDef.array()
  .parse(file)
  .filter((s) => songs(s).length)
  .sort((a, b) => a.frequency - b.frequency);

/** The records there are to buy: one station each. */
export const RECORDS = stations.flatMap((s) => (s.record ? [{ ...s, record: s.record }] : []));

/** What your radio gets: the stations it comes with and those you own the record of. */
export const heard = (records: readonly string[]) => stations.filter((s) => !s.record || records.includes(s.id));

/** The station you hear: the one you left it on, or the first when that one isn't yours in this game. Null is off. */
export const tunedTo = (id: string | null, records: readonly string[]) => (id === null ? null : (heard(records).find((s) => s.id === id) ?? heard(records)[0] ?? null));

export const songsOf = (id: string | null) => stations.filter((s) => s.id === id).flatMap(songs);

const SAVE = 'bb-radio-v1';
const OFF = 'off';

/** The station from last time, or the first one. */
export function loadStation(): string | null {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(SAVE);
  } catch {
    // Blocked storage: the first station it is.
  }
  if (saved === OFF) return null;
  return (stations.find((s) => s.id === saved) ?? stations[0])?.id ?? null;
}

export function saveStation(id: string | null) {
  try {
    localStorage.setItem(SAVE, id ?? OFF);
  } catch {
    // The radio still works, it just won't remember.
  }
}
