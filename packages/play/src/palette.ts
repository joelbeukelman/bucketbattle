import type { BlockTheme, OpenFeature } from '@bb/schema';
import type { FacadePiece } from '@bb/world';

/** People are drawn larger than life in the city so they win the squint test on a phone (W2, user decision). */
export const PEOPLE_SCALE = 2;

/**
 * kit.nyc palette v1. Values follow W1 (dark asphalt, light pads),
 * W2 (only musicians are saturated), W10 (roofs darker than walls so roofs read).
 * Street, roof, paint and foliage colours live in the EnvironmentDef; what stays here is per-theme and
 * moves into the kit.nyc CityKitDef when real art lands.
 */
export const palette = {
  trunk: '#6b5444',
  player: '#2fc6b8',
  musician: '#ff7a1a',
  curb: '#d9c8a4',
  accent: '#ffd23f',
  boss: '#e63946',
  beaten: '#8d8a86',
  /** A door you can go in by. */
  door: '#fff1d6',
} as const;

/** Brick and render families per theme; the lot's seed picks one, so neighbours differ (W3). */
const walls: Record<BlockTheme, string[]> = {
  home: ['#c9785a', '#d9a066', '#b5654f'],
  houses: ['#c98a66', '#b8604d', '#d9b183', '#8f9c94', '#c77f5e'],
  apartments: ['#a9543f', '#bb7350', '#8c5a4c', '#c99a6b'],
  shops: ['#c56f4e', '#d8a765', '#9fb0a4', '#b65d4a', '#d3bf9d'],
  school: ['#bb6146'],
  towers: ['#8d93a6', '#a39a94', '#7f8ba0'],
  park: ['#c9c6bf'],
  garden: ['#c9c6bf'],
  court: ['#c9c6bf'],
  skate: ['#c9c6bf'],
  plaza: ['#c9c6bf'],
};
const pick = <T,>(list: readonly T[], v: number) => list[Math.min(list.length - 1, Math.floor(v * list.length))]!;
export const wallColor = (theme: BlockTheme, v: number) => pick(walls[theme], v);

const signs = ['#27566b', '#8c2f3b', '#2f5d46', '#d08a2c', '#4a3b6b', '#30343f'];
const doors = ['#2f5d6b', '#7a2e2e', '#38513c', '#3a3550'];
const awnings = ['#c8443a', '#2f7a72', '#d99a2b', '#3d5f9a', '#7d4a86', '#3f7a4c'];

/** Colour of a facade box. `lit` and shop glass glow; see `glow`. */
export function facadeColor(p: FacadePiece & { theme: BlockTheme }): string {
  switch (p.tone) {
    case 'wall': return wallColor(p.theme, p.v);
    case 'trim': return pick(['#e2cfae', '#d8c3a5', '#cbb8a4'], p.v);
    case 'base': return '#8b7b74';
    case 'frame': return pick(['#5b4a4c', '#e6dac4', '#4b5560'], (p.v * 7) % 1);
    case 'glass': return pick(['#3a4c74', '#42587f', '#34446a', '#4e6a90'], p.v);
    case 'lit': return pick(['#ffc56b', '#ffb054', '#ffd992'], p.v);
    case 'shopglass': return pick(['#ffc877', '#ffd595', '#ffbb66'], p.v);
    case 'sign': return pick(signs, p.v);
    case 'awning': return pick(awnings, p.v);
    case 'awning2': return '#f0e4cc';
    case 'door': return pick(doors, p.v);
    case 'metal': return '#a9aab2';
    case 'iron': return '#3a3642';
    case 'planter': return '#8a5a42';
    case 'leaf': return pick(['#6d8f4a', '#d06a7c', '#86a052', '#e0a23e'], p.v);
  }
}
export const glowing = (p: FacadePiece) => p.tone === 'lit' || p.tone === 'shopglass';

export const carPaint = ['#d9a13a', '#8fa3b5', '#b5493c', '#e6dcc8', '#4f6f73', '#5b5f78'];

export const openGround: Record<OpenFeature, string> = {
  park: '#86a058',
  garden: '#92a65a',
  court: '#4f8a78',
  skate: '#a89f98',
  plaza: '#cdb898',
  yard: '#cdb898',
};

export const landmarkSign: Record<string, string> = {
  school: '#2f4b7c',
  'vinyl-shop': '#c2185b',
  'music-store': '#6a1b9a',
  'corner-store': '#1f7a4f',
  laundromat: '#1f7f86',
  barbershop: '#a8323c',
  'shoe-repair': '#2f4d3a',
  'soup-window': '#c25a1e',
  showroom: '#4f7d9c',
  arcade: '#4a2f8a',
  'thrift-shop': '#b5722a',
  'print-shop': '#26303f',
  'neon-shop': '#a02a78',
  theater: '#8a1f2c',
  home: '#3d6b4f',
};
