/** Where each figure stands on its turnaround, in pixels of the original image. */
export interface SheetLayout {
  image: string;
  /** `turn`: degrees the figure is turned to its left. `foot` / `top`: ground line and highest point. `crop`: clean backdrop either side. */
  views: { turn: number; x: number; foot: number; top: number; crop: [number, number] }[];
}

const art = (id: string) => `docs/references/images/char-${id}-turnaround.jpg`;
export const SHEETS: Record<string, SheetLayout> = {
  // Drawn bareheaded in the front view, so that one always shows the hat as a difference.
  '00-busker': {
    image: art('00-busker'),
    views: [
      { turn: -42, x: 252, foot: 787, top: 30, crop: [60, 420] },
      { turn: 0, x: 580, foot: 787, top: 32, crop: [430, 735] },
      { turn: 42, x: 910, foot: 787, top: 35, crop: [775, 1080] },
      { turn: 152, x: 1210, foot: 787, top: 22, crop: [1070, 1380] },
    ],
  },
  '01-rap': {
    image: art('01-rap'),
    views: [
      { turn: 0, x: 438, foot: 1382, top: 78, crop: [110, 770] },
      { turn: 35, x: 1058, foot: 1382, top: 76, crop: [800, 1385] },
      { turn: 84, x: 1637, foot: 1382, top: 82, crop: [1390, 1885] },
      { turn: 180, x: 2188, foot: 1382, top: 75, crop: [1905, 2470] },
    ],
  },
  '02-metal': {
    image: art('02-metal'),
    views: [
      { turn: -28, x: 408, foot: 797, top: 27, crop: [200, 560] },
      { turn: 0, x: 744, foot: 797, top: 24, crop: [590, 900] },
      { turn: 152, x: 1072, foot: 797, top: 22, crop: [940, 1260] },
    ],
  },
  '03-country': {
    image: art('03-country'),
    views: [
      { turn: 12, x: 268, foot: 783, top: 27, crop: [110, 425] },
      { turn: 0, x: 563, foot: 783, top: 30, crop: [415, 710] },
      { turn: -8, x: 877, foot: 783, top: 28, crop: [730, 1025] },
      { turn: 88, x: 1178, foot: 783, top: 24, crop: [1030, 1345] },
    ],
  },
  '04-jazz': {
    image: art('04-jazz'),
    views: [
      { turn: -8, x: 232, foot: 787, top: 33, crop: [75, 390] },
      { turn: 0, x: 577, foot: 787, top: 36, crop: [410, 720] },
      { turn: 155, x: 900, foot: 787, top: 31, crop: [765, 1060] },
      { turn: 45, x: 1250, foot: 787, top: 43, crop: [1060, 1430] },
    ],
  },
  '05-marching': {
    image: art('05-marching'),
    views: [
      { turn: 35, x: 240, foot: 784, top: 54, crop: [85, 370] },
      { turn: 0, x: 600, foot: 784, top: 44, crop: [480, 710] },
      { turn: 90, x: 912, foot: 784, top: 44, crop: [740, 1050] },
      { turn: 90, x: 1226, foot: 784, top: 46, crop: [1060, 1355] },
    ],
  },
  // The first and last views disagree about the headband, the bag and the sleeves; the two fronts are the ones to match.
  '06-kpop': {
    image: art('06-kpop'),
    views: [
      { turn: -42, x: 232, foot: 783, top: 15, crop: [85, 425] },
      { turn: 0, x: 573, foot: 783, top: 24, crop: [405, 735] },
      { turn: 3, x: 898, foot: 783, top: 15, crop: [735, 1050] },
      { turn: 100, x: 1236, foot: 783, top: 37, crop: [1020, 1375] },
    ],
  },
  '07-kid': {
    image: art('07-kid'),
    views: [
      { turn: 0, x: 243, foot: 785, top: 22, crop: [80, 395] },
      { turn: -35, x: 575, foot: 785, top: 22, crop: [420, 720] },
      { turn: -90, x: 878, foot: 785, top: 17, crop: [745, 1045] },
      { turn: 165, x: 1200, foot: 785, top: 18, crop: [1070, 1360] },
    ],
  },
};
