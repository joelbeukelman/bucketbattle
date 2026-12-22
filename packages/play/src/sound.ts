import { StreetAudio } from '@bb/audio';

/** One street mixer per page. Silent until `unlock()`, so editors that show the city stay quiet. */
export const audio = new StreetAudio();
