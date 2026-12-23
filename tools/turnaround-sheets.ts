/** Where each figure stands on its turnaround, in pixels of the original image. */
export interface SheetLayout {
  image: string;
  /** `turn`: degrees the figure is turned to its left. `foot` / `top`: ground line and crown. `crop`: clean backdrop either side. */
  views: { turn: number; x: number; foot: number; top: number; crop: [number, number] }[];
}

export const SHEETS: Record<string, SheetLayout> = {
  '01-rap': {
    image: 'docs/references/images/char-01-rap-turnaround.jpg',
    views: [
      { turn: 0, x: 438, foot: 1382, top: 78, crop: [110, 770] },
      { turn: 35, x: 1058, foot: 1382, top: 76, crop: [800, 1385] },
      { turn: 84, x: 1637, foot: 1382, top: 82, crop: [1390, 1885] },
      { turn: 180, x: 2188, foot: 1382, top: 75, crop: [1905, 2470] },
    ],
  },
};
