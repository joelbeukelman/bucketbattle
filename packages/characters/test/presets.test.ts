import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CharacterDef } from '@bb/schema';
import { addOn, BODY, buildCharacter, EXTRAS, FACES, faceOf, figureOf, FIGURES, MAX_EXTRAS, OUTFITS, outfitOf, ownColors, PALETTES, paletteOf, randomLook, setFace, setFigure, setOutfit, setPalette, swapPiece, wearing, WARDROBE } from '../src';
import { rng } from '../src/geometry';

const pocket = CharacterDef.parse(JSON.parse(readFileSync('assets/data/characters/07-kid.json', 'utf8')));

describe('ready-made choices', () => {
  it('knows which figure, face, outfit and colours a character has', () => {
    for (const f of FIGURES) expect(figureOf(setFigure(pocket, f.id))).toBe(f.id);
    for (const f of FACES) expect(faceOf(setFace(pocket, f.id))).toBe(f.id);
    for (const o of OUTFITS) {
      const on = setOutfit(pocket, o.id);
      expect(outfitOf(on)).toBe(o.id);
      expect(paletteOf(on), o.id).toBeUndefined();
      for (const p of PALETTES) {
        const dyed = setPalette(on, p.id);
        expect(paletteOf(dyed), `${o.id} ${p.id}`).toBe(p.id);
        expect(outfitOf(dyed)).toBe(o.id);
        // The colours stay when the clothes change, and the first ones come back.
        expect(paletteOf(setOutfit(dyed, 'skater'))).toBe(p.id);
        expect(ownColors(dyed)).toEqual(on);
      }
    }
  });

  it('starts Pocket as the classic figure and face', () => {
    expect(figureOf(pocket)).toBe('classic');
    expect(outfitOf(pocket)).toBe('sunny');
  });

  it('uses things that exist, that anyone may wear, inside the limits and the budgets', () => {
    for (const { body } of [...FIGURES, ...FACES])
      for (const [k, v] of Object.entries(body)) {
        const { min, max } = BODY.find((b) => b.key === k)!;
        expect(v, k).toBeGreaterThanOrEqual(min);
        expect(v, k).toBeLessThanOrEqual(max);
      }
    for (const o of OUTFITS) {
      for (const slot of ['hat', 'top', 'bottom', 'socks', 'shoes'] as const) {
        const [id, ...colors] = o[slot];
        const c = WARDROBE[slot].find((c) => c.id === id)!;
        expect(c?.prize, `${o.id} ${id}`).toBeUndefined();
        expect(colors.length, `${o.id} ${id}`).toBe(c.parts.length);
      }
      for (const [id, ...colors] of o.extras) expect(colors.length, `${o.id} ${id}`).toBe(EXTRAS.find((e) => e.id === id)!.parts.length);
      const def = setOutfit(pocket, o.id);
      for (const [rendition, most] of [['hero', 17_000], ['map', 2_650]] as const) {
        const built = buildCharacter(def, rendition);
        expect(built.triangles, `${o.id} ${rendition}`).toBeLessThanOrEqual(most);
        built.dispose();
      }
    }
  });

  it('swaps one garment and leaves the rest', () => {
    const slots = ['top', 'bottom', 'socks', 'shoes'] as const;
    for (const o of OUTFITS)
      for (const slot of slots)
        for (const { id } of WARDROBE[slot]) {
          const def = setOutfit(pocket, o.id);
          const next = swapPiece(def, slot, id);
          const why = `${o.id} ${slot} ${id}`;
          expect(wearing(next, slot).id, why).toBe(id);
          for (const other of slots) if (other !== slot) expect(next[other], why).toEqual(def[other]);
          expect(paletteOf(next), why).toBeUndefined();
          CharacterDef.parse(next);
          // Swapping back gives the outfit exactly as it was. ("No socks" keeps a colour nobody sees.)
          if (wearing(def, slot).parts.length) expect(swapPiece(next, slot, o[slot][0]), why).toEqual(def);
          // In a colour set the new garment joins it, and the first colours can still come back.
          const dyed = swapPiece(setPalette(def, 'ocean'), slot, id);
          expect(paletteOf(dyed), why).toBe('ocean');
          if (wearing(next, slot).parts.length) expect(dyed, why).toEqual(setPalette(next, 'ocean'));
          expect(paletteOf(ownColors(dyed)), why).toBeUndefined();
        }
  });

  it('keeps prizes on through a change of clothes', () => {
    const won = addOn(addOn(pocket, 'hat', 'crown'), 'extra', 'medal');
    const medal = { ...won, accessories: won.accessories.length > MAX_EXTRAS - 1 ? [...won.accessories.slice(0, 2), { kind: 'medal' as const, color: '#efb52a', color2: '#e5573f', size: 1 }] : won.accessories };
    const next = setPalette(setOutfit(medal, 'studio'), 'ocean');
    expect(next.hat).toMatchObject({ kind: 'crown', color: '#efb52a' });
    expect(next.accessories.map((a) => a.kind)).toContain('medal');
    expect(next.accessories.length).toBeLessThanOrEqual(MAX_EXTRAS);
  });

  it('rolls dice out of the same choices', () => {
    for (let i = 0; i < 200; i++) {
      const look = randomLook(pocket, rng(i));
      expect(figureOf(look), `${i}`).toBeTruthy();
      expect(faceOf(look), `${i}`).toBeTruthy();
      expect(outfitOf(look), `${i}`).toBeTruthy();
    }
  });
});
