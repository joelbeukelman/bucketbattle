import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CharacterDef, type StickLook } from '@bb/schema';
import { BODY, buildCharacter, canWear, EXTRAS, MAX_EXTRAS, randomLook, setFigure, toggleExtra, WARDROBE, wear, wearing, type Slot } from '../src';
import { rng } from '../src/geometry';

const pocket = CharacterDef.parse(JSON.parse(readFileSync('assets/data/characters/07-kid.json', 'utf8')));
const slots = Object.keys(WARDROBE) as Slot[];
/** The sticks with the most to them. */
const DRAGON: StickLook = { shape: 'dragon', colors: ['#1fa36f', '#ffd76a', '#8e1f2f', '#e9fff2'] };
/** Pads on in battle and sticks in hand on the street, so both have to fit the budget too. */
const cost = (def: CharacterDef, rendition: 'hero' | 'map') => {
  const built = buildCharacter({ ...def, instrument: { kind: rendition === 'hero' ? 'bucket-stack' : 'none', color: '#2fc6b8', pair: DRAGON } }, rendition, rendition === 'hero' ? 'drum' : 'idle');
  built.dispose();
  return built;
};

describe('wardrobe', () => {
  it('dresses a character in every choice and can tell what they wear', () => {
    for (const slot of slots)
      for (const c of WARDROBE[slot]) {
        const def = wear(pocket, slot, c.id);
        expect(CharacterDef.safeParse(def).success).toBe(true);
        expect(wearing(def, slot).id).toBe(c.id);
      }
  });

  it('keeps a colour you picked when the new piece has the same part', () => {
    const red = wear({ ...pocket, top: { ...pocket.top, color: '#ff0000' } }, 'top', 'hoodie');
    expect(red.top.color).toBe('#ff0000');
    expect(red.top.color3).toBeUndefined();
  });

  it('takes the pencils out of hair that cannot hold them, and stops at the most extras', () => {
    expect(pocket.accessories.some((a) => a.kind === 'pencils')).toBe(true);
    expect(wear(pocket, 'hat', 'beanie').accessories.some((a) => a.kind === 'pencils')).toBe(false);
    expect(canWear(wear(pocket, 'hair', 'buzz'), 'pencils')).toBe(false);
    let def = pocket;
    for (const e of EXTRAS) if (!def.accessories.some((a) => a.kind === e.id)) def = toggleExtra(def, e.id);
    expect(def.accessories).toHaveLength(MAX_EXTRAS);
  });

  it('stays in budget with the heaviest thing in every slot, on every body', () => {
    // The street allows the cast 2,000 each because many stand on one map. There is only ever one player, so theirs may cost a little more.
    for (const [rendition, most] of [['hero', 16_500], ['map', 2_750]] as const) {
      const tri = (def: CharacterDef) => cost(def, rendition).triangles;
      let heavy: CharacterDef = { ...pocket, accessories: [], face: { ...pocket.face, lids: 0.72, beard: true } };
      // Hair and hat depend on each other, so they are tried in pairs.
      let top = 0;
      let pair = heavy;
      for (const hair of WARDROBE.hair)
        for (const hat of WARDROBE.hat) {
          const def = wear(wear(heavy, 'hair', hair.id), 'hat', hat.id);
          const n = tri(def);
          if (n > top) [top, pair] = [n, def];
        }
      heavy = pair;
      for (const slot of ['top', 'bottom', 'socks', 'shoes'] as const) heavy = WARDROBE[slot].map((c) => wear(heavy, slot, c.id)).sort((a, b) => tri(b) - tri(a))[0]!;
      const extras = EXTRAS.filter((e) => canWear(heavy, e.id)).sort((a, b) => tri(toggleExtra(heavy, b.id)) - tri(toggleExtra(heavy, a.id)));
      for (const e of extras.slice(0, MAX_EXTRAS)) heavy = toggleExtra(heavy, e.id);
      for (const end of ['min', 'max'] as const) {
        const { triangles, drawCalls } = cost({ ...heavy, body: { ...heavy.body, ...Object.fromEntries(BODY.map((b) => [b.key, b[end]])) } }, rendition);
        expect(triangles, `${rendition} ${JSON.stringify(slots.map((s) => heavy[s].kind))} ${heavy.accessories.map((a) => a.kind)}`).toBeLessThanOrEqual(most);
        expect(drawCalls).toBeLessThanOrEqual(8);
      }
    }
  });

  it('can build every choice in the sculpted form, with nothing missing', () => {
    const base = CharacterDef.parse({ ...pocket, form: 'sculpted', accessories: [], hat: { ...pocket.hat, kind: 'none' }, hair: { ...pocket.hair, kind: 'none' } });
    const size = (def: CharacterDef) => {
      const built = cost(def, 'hero');
      built.root.traverse((o) => {
        const p = (o as { geometry?: { attributes: { position?: { array: ArrayLike<number> } } } }).geometry?.attributes.position;
        if (p) expect(Array.from(p.array).every(Number.isFinite), `${def.top.kind} ${def.hat.kind}`).toBe(true);
      });
      expect(built.triangles).toBeLessThanOrEqual(16_500);
      expect(built.drawCalls).toBeLessThanOrEqual(8);
      return built.triangles;
    };
    const bare = size(base);
    for (const slot of slots) for (const c of WARDROBE[slot]) size(wear(base, slot, c.id));
    for (const c of WARDROBE.hat) if (c.kind !== 'none') expect(size(wear(base, 'hat', c.id)), c.id).toBeGreaterThan(bare);
    for (const c of WARDROBE.hair) if (!['none', 'buzz'].includes(c.kind)) expect(size(wear(base, 'hair', c.id)), c.id).toBeGreaterThan(bare);
    for (const e of EXTRAS) expect(size({ ...base, accessories: [{ kind: e.id, color: '#d8a030', size: 1 }] } as CharacterDef), e.id).toBeGreaterThan(bare);
  });

  it('leaves no gap at the waist, whatever is worn together', () => {
    const ray = new THREE.Raycaster();
    const gaps = new Set<string>();
    for (const top of WARDROBE.top)
      for (const bottom of WARDROBE.bottom) {
        const built = buildCharacter(wear(wear({ ...pocket, accessories: [] }, 'top', top.id), 'bottom', bottom.id), 'hero');
        built.root.updateMatrixWorld(true);
        const hips = built.rig.Hips.getWorldPosition(new THREE.Vector3());
        for (let k = -0.005; k < 0.13; k += 0.006) {
          ray.set(new THREE.Vector3(0.003, hips.y + pocket.body.height * k, 3), new THREE.Vector3(0, 0, -1));
          if (!ray.intersectObject(built.root, true).length) gaps.add(`${top.id} + ${bottom.id}`);
        }
        built.dispose();
      }
    expect([...gaps]).toEqual([]);
  });

  it('keeps prizes out of random looks', () => {
    const prizes = [...Object.values(WARDROBE).flat(), ...EXTRAS].filter((c) => c.prize).map((c) => c.kind);
    expect(prizes.length).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) {
      const look = randomLook(pocket, rng(i));
      expect(prizes).not.toContain(look.hat.kind);
      for (const a of look.accessories) expect(prizes).not.toContain(a.kind);
    }
  });

  it('makes random looks that are valid and the same for the same dice', () => {
    for (let i = 0; i < 60; i++) expect(CharacterDef.safeParse(randomLook(pocket, rng(i))).success).toBe(true);
    expect(randomLook(pocket, rng(4))).toEqual(randomLook(pocket, rng(4)));
  });

  it('gives every random character something to be remembered for, inside the sliders', () => {
    for (let i = 0; i < 200; i++) {
      const look = randomLook(pocket, rng(i));
      const pushed = BODY.filter(({ key, min, max }) => {
        expect(look.body[key], key).toBeGreaterThanOrEqual(min);
        expect(look.body[key], key).toBeLessThanOrEqual(max);
        return Math.abs(look.body[key] / (key === 'height' ? 1.52 : 1) - 1) > 0.11;
      });
      expect(pushed.length, `${i}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('only puts hands in pockets that are there', () => {
    for (let i = 0; i < 200; i++) {
      const look = randomLook(pocket, rng(i));
      if (look.stance === 'pockets') expect(['bomber', 'colorblock-jacket']).toContain(look.top.kind);
    }
    expect(wear({ ...wear(pocket, 'top', 'bomber'), stance: 'pockets' }, 'top', 'tee').stance).toBe('loose');
  });

  it('gives new characters the proportions of Pocket, and lets the sliders reach the street too', () => {
    const look = randomLook(pocket, rng(2));
    expect(look.form).toBe('sculpted');
    expect(look.measured).toEqual(pocket.measured);
    const wide = setFigure(pocket, 'sturdy');
    expect({ ...wide.body, ...wide.street }.build).toBe(1.4);
    expect(wide.street!.earScale).toBe(pocket.street!.earScale);
    expect(CharacterDef.safeParse(wide).success).toBe(true);
  });
});
