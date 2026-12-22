import { create } from 'zustand';
import type { Rendition } from '@bb/schema';
import type { Pose } from '@bb/characters';

export type View = Rendition | 'both';

interface State {
  pose: Pose;
  view: View;
  turntable: boolean;
  refMode: 'side' | 'overlay' | 'off';
  refOpacity: number;
  /** Which environment lights the model. */
  light: string;
  set: (p: Partial<Omit<State, 'set'>>) => void;
}

/** How characters are being looked at; shared by all of them, so switching character keeps the view. */
export const useView = create<State>((set) => ({
  pose: 'apose',
  view: 'hero',
  turntable: false,
  refMode: 'side',
  refOpacity: 0.45,
  light: 'env.city.day',
  set: (p) => set(p),
}));
