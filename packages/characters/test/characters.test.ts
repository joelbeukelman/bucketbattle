import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { CharacterDef, MusicianDef } from '@bb/schema';
import * as THREE from 'three';
import { applyPose, buildCharacter, computeDims, playSticks } from '../src';
import { stickSize } from '../src/drumming';

const dir = 'assets/data/characters';
const defs = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => CharacterDef.parse(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))));

describe('character data', () => {
  it('has the seven musicians, the three season bosses, one player and everyone who runs a shop', () => {
    expect(defs).toHaveLength(11 + defs.filter((d) => d.role === 'shopkeeper').length);
    expect(defs.filter((d) => d.role === 'shopkeeper').length).toBeGreaterThanOrEqual(3);
    expect(defs.filter((d) => d.role === 'musician')).toHaveLength(10);
    expect(defs.filter((d) => d.role === 'player')).toHaveLength(1);
  });
  it.each(defs.map((d) => [d.id, d]))('%s validates', (_, d) => expect(CharacterDef.safeParse(d).success).toBe(true));
});

describe('buildCharacter', () => {
  it.each(defs.map((d) => [d.id, d]))('%s builds within the hero and map budgets', (_, d) => {
    for (const pose of ['apose', 'drum'] as const) {
      const hero = buildCharacter(d, 'hero', pose);
      expect(hero.triangles).toBeLessThanOrEqual(17000);
      // One skinned mesh per finish + the instrument: a character must cost a handful of draws, not ~100.
      expect(hero.drawCalls).toBeLessThanOrEqual(8);
      expect(hero.height).toBeGreaterThan(1.3);
      const map = buildCharacter(d, 'map', pose);
      expect(map.triangles).toBeLessThanOrEqual(2000);
      expect(map.height).toBeLessThan(hero.height);
    }
  });

  it('is skinned to Mixamo-named bones', () => {
    const { root } = buildCharacter(defs[0]!);
    expect(root.getObjectByName('mixamorigLeftForeArm')).toBeInstanceOf(THREE.Bone);
    let skinned = 0;
    root.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) {
        skinned++;
        expect(o.skeleton.bones.map((b) => b.name)).toContain('mixamorigHead');
      }
    });
    expect(skinned).toBeGreaterThan(0);
  });

  it('spends detail on the battle rendition, not the street one', () => {
    const rap = defs.find((d) => d.id === '01-rap')!;
    const [hero, map] = [buildCharacter(rap), buildCharacter(rap, 'map')];
    expect(hero.triangles).toBeGreaterThan(map.triangles * 2);
  });

  it('poses do not drift over time', () => {
    const { rig } = buildCharacter(defs[1]!, 'hero', 'drum');
    const y0 = rig.Hips.position.y;
    for (let t = 0; t < 5; t += 0.1) applyPose(rig, 'drum', t);
    applyPose(rig, 'drum', 0);
    expect(rig.Hips.position.y).toBeCloseTo(y0);
  });

  const cases = defs.filter((d) => d.instrument.kind !== 'none').flatMap((d) => (['hero', 'map'] as const).map((r) => [d.id, r, d] as const));
  it.each(cases)('%s (%s) lands both sticks on the drum', (_, r, d) => {
    const { rig, root } = buildCharacter(d, r, 'drum');
    const { reach } = stickSize(computeDims(CharacterDef.parse(d), r));
    playSticks(rig, { since: 0, until: 1, next: 1 }, { since: 0, until: 1, next: 1 });
    root.updateMatrixWorld(true);
    // The drum is the only non-skinned mesh; the stick tip must touch something just below it.
    const drum = root.children.filter((o) => o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh));
    for (const side of ['LeftHand', 'RightHand'] as const) {
      const tip = rig[side].localToWorld(new THREE.Vector3(0, -reach, 0));
      const ray = new THREE.Raycaster(tip.clone().setY(tip.y + 0.02), new THREE.Vector3(0, -1, 0), 0, 0.04);
      expect(ray.intersectObjects(drum).length).toBeGreaterThan(0);
    }
  });
});

describe('musician data', () => {
  it('links every encounter to a character that exists', () => {
    const mdir = 'assets/data/musicians';
    const musicians = readdirSync(mdir).map((f) => MusicianDef.parse(JSON.parse(readFileSync(`${mdir}/${f}`, 'utf8'))));
    const world = JSON.parse(readFileSync('assets/data/worlds/level-01.json', 'utf8'));
    for (const e of world.encounters) {
      const m = musicians.find((x) => x.id === e.musicianId);
      expect(defs.map((d) => d.id)).toContain(m?.characterId);
    }
  });
});
