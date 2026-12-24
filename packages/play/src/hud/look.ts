import { useGame } from '../store';
import { VIEW_NAMES, type View } from '../scene/views';

/** Look at the street another way, and say how to look around there. */
export function look(view: View) {
  const g = useGame.getState();
  g.setView(view);
  const how = matchMedia('(pointer: coarse)').matches ? 'Two fingers' : 'Right-drag';
  g.showToast(`${VIEW_NAMES[view]}. ${how} to ${view === 'city' ? 'slide the view' : 'look around'}`);
}
