/// <reference lib="webworker" />
import { buildCrowdBody } from '@bb/characters';
import type { CharacterDef, Rendition } from '@bb/schema';
import { packBody, type BodyJob } from './folk-pack';

/** Builds the street people's bodies away from the page, so nothing stutters while they are made (ADR-0018). */
self.onmessage = (e: MessageEvent<BodyJob>) => {
  const { key, def, rendition, scale } = e.data;
  try {
    const body = packBody(buildCrowdBody(def as CharacterDef, rendition as Rendition, scale));
    (self as unknown as Worker).postMessage({ key, body }, [body.position.buffer, body.normal.buffer, body.base.buffer, body.w.buffer, body.accent.buffer, body.limb.buffer]);
  } catch (err) {
    (self as unknown as Worker).postMessage({ key, error: String(err) });
  }
};
