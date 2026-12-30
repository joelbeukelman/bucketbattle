import type { PlayWorld } from '../play-world';
import { streetGroove } from '@bb/audio';
import { CURB_HEIGHT, PAD } from '@bb/world';
import { rankAt, fansOf } from '../career';
import { audio } from '../sound';
import { live, useGame } from '../store';
import { stageSpot, type StageSpot } from '../battle/stage-layout';
import { cityUniforms, WAKES } from './city-material';
import { cornerOf, crowdAt, FOLLOWERS, inFront, spareSpots, wakeOf, type Corner } from './corner';
import { type People, type Stance } from './people';
import { armsFor, extraFor, gait, handsFull, petFor } from './extras';
import type { Pets, PetStance } from './pets';
import { leadOf, loungersOf, roundsOf, stepStreet, walkersOf, type Lounger, type Walker } from './street-life';

/**
 * Everyone who came to listen (ADR-0009). The street and the battle stage are two canvases showing one place, so the people live here,
 * outside both, and each canvas only draws them. They come after a win, move to the same beat you hear, and make room for you.
 */
interface Fan extends Stance {
  corner: number;
  /** A dog sitting at their feet, for some. */
  pet: PetStance | null;
  /** Which place on the corner, and so when they turn up. */
  place: number;
  home: [number, number];
  /** 0 to 1 as they arrive. */
  here: number;
  mood: number;
}
interface Follower extends Stance {
  mood: number;
  here: number;
}

/** Life-size next to the drummers, who are drawn larger on the street. */
const SIZE = 1.32;
/** Past this they are too small to see. */
const FAR = 52;
/** Metres between followers on your trail. */
const GAP = 1.3;
const TRAIL = 40;

const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const still = { y: CURB_HEIGHT, scale: 0, armL: 0, armR: 0, legs: 0 };

export const crowd = {
  play: null as PlayWorld | null,
  corners: [] as Corner[],
  fans: [] as Fan[],
  followers: [] as Follower[],
  /** How far each corner has woken up, easing to where it should be. */
  wake: [] as number[],
  trail: [] as { x: number; z: number }[],
  /** People on the pavements, with their dogs, and animals by the doors (street-life.ts). */
  walkers: [] as Walker[],
  loungers: [] as Lounger[],
  /** The battle being played: its beat, or null in between, and whether you won it. */
  battle: null as { corner: number; beats: number | null; cheer: boolean } | null,
  last: 0,
};

const heightAt = (play: PlayWorld, x: number, z: number) =>
  CURB_HEIGHT + (play.layout.blocks.some((b) => b.lots.some(({ kind, rect: r }) => kind === 'open' && x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d)) ? PAD : 0);

const tiersOf = (play: PlayWorld) => play.world.tiers.length;
const wanted = (play: PlayWorld) => play.encounters.map((e) => wakeOf(e, tiersOf(play), useGame.getState().won));

/** A new place, or the same one at a new tier: whoever already stands there stays. */
export function gather(play: PlayWorld) {
  const same = crowd.play?.world.id === play.world.id;
  crowd.play = play;
  crowd.corners = play.encounters.map((e) => cornerOf(play.layout, e));
  if (!same) {
    crowd.wake = wanted(play);
    crowd.trail = [];
    crowd.followers = Array.from({ length: FOLLOWERS }, (_, i) => ({ ...still, x: live.player.x, z: live.player.z, heading: 0, look: extraFor('corner', 911 + i * 5), mood: i / FOLLOWERS, here: 0 }));
    const sources = { layout: play.layout, sidewalk: play.world.sidewalk, keepOut: play.encounters.map((e) => e.at) };
    crowd.walkers = walkersOf(roundsOf(sources), play.world.id.length * 7 + 1);
    crowd.loungers = loungersOf(sources, play.world.id.length);
  }
  const before = crowd.fans;
  crowd.fans = crowd.corners.flatMap(({ x, z, spots }, corner) =>
    spots.slice(0, crowdAt(1)).map((home, place): Fan => {
      const seed = corner * 31 + place * 7 + 3;
      const was = same ? before.find((f) => f.corner === corner && f.place === place) : undefined;
      const here = was?.here ?? (place < crowdAt(crowd.wake[corner]!) ? 1 : 0);
      // Everyone at a corner wears the same outfit for their age and hair: a crowd costs a draw for each body in it.
      const look = extraFor('corner', seed, corner);
      const heading = Math.atan2(x - home[0], z - home[1]);
      // Every third corner has a dog in the crowd, sitting by someone with their hands free.
      const dog = place === 2 && corner % 3 === 0 && !handsFull(look.activity ?? 'watch');
      const y = heightAt(play, ...home);
      const pet = dog ? { x: home[0] + Math.cos(heading) * 0.6, y, z: home[1] - Math.sin(heading) * 0.6, heading, scale: 0, legs: 0, wag: 0, look: 0, pose: 1, pet: petFor('corner', seed) } : null;
      return { ...still, y, corner, place, home, x: home[0], z: home[1], heading, look, pet, mood: (Math.sin(seed * 12.9) + 1) / 2, here };
    }),
  );
}

export function disperse() {
  Object.assign(crowd, { play: null, corners: [], fans: [], followers: [], wake: [], trail: [], walkers: [], loungers: [], battle: null });
  cityUniforms.uBBWake.value.forEach((v) => v.set(0, 0, 0, 0));
}

/** Arms, knees and bounce to `beats`; `mood` 0 to 1 decides who claps, who sways and who really goes for it. */
function dance(s: Stance & { mood: number }, ground: number, beats: number | null, cheer: boolean, t: number) {
  moveTo(s, ground, beats, cheer, t);
  // Whatever is in their hands stays there: they dance with the other arm.
  const activity = s.look.activity;
  if (activity && handsFull(activity)) [s.armL, s.armR, s.elbowL, s.elbowR] = armsFor(activity, s.armL, s.armR, 0, s.elbowL);
}
function moveTo(s: Stance & { mood: number }, ground: number, beats: number | null, cheer: boolean, t: number) {
  s.run = 0;
  if (cheer) {
    const hop = Math.abs(Math.sin(t * 7 + s.mood * 9));
    s.y = ground + hop * 0.22;
    s.armL = -2.6 + Math.sin(t * 11 + s.mood * 5) * 0.35;
    s.armR = -2.6 - Math.sin(t * 11 + s.mood * 5) * 0.35;
    s.elbowL = s.elbowR = 0.25 + hop * 0.2;
    return;
  }
  if (beats === null) {
    s.y = ground;
    s.armL = Math.sin(t * 1.1 + s.mood * 6) * 0.1;
    s.armR = -s.armL;
    s.elbowL = s.elbowR = 0.12;
    return;
  }
  const down = Math.abs(Math.sin(beats * Math.PI));
  s.y = ground + down * (0.03 + s.mood * 0.07);
  if (s.mood > 0.6) {
    // Clapping on two and four, hands meeting in front of the chest.
    const clap = Math.cos(beats * Math.PI);
    s.armL = s.armR = -0.62 + clap * 0.12;
    s.elbowL = s.elbowR = 1.15 - clap * 0.12;
  } else {
    // Swaying, the elbows loose, the hands keeping time.
    s.armL = -0.2 + Math.sin(beats * Math.PI) * 0.32;
    s.armR = -0.2 - Math.sin(beats * Math.PI) * 0.32;
    s.elbowL = s.elbowR = 0.45 + down * 0.25;
  }
}

/** Once per frame, whichever canvas asks first. `grow`: the street is in view, so new people may turn up. */
export function stepCrowd(grow: boolean, reduced: boolean) {
  const { play, corners, wake } = crowd;
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - crowd.last);
  if (!play || dt < 0.002) return;
  crowd.last = now;
  const state = useGame.getState();
  const you = live.player;
  if (grow) {
    wanted(play).forEach((to, i) => {
      const step = reduced ? 1 : dt * 0.16;
      wake[i] = wake[i]! < to ? Math.min(to, wake[i]! + step) : to;
    });
  }
  corners.slice(0, WAKES).forEach((c, i) => cityUniforms.uBBWake.value[i]!.set(c.x, c.z, wake[i]!, 0));

  const heard = play.encounters.map((e) => (audio.now() * streetGrooveOf(e).bpm) / 60);
  for (const f of crowd.fans) {
    const comes = f.place < crowdAt(wake[f.corner]!) ? 1 : 0;
    // One after another, not all at once.
    if (f.here !== comes) f.here = reduced ? comes : Math.min(1, Math.max(0, f.here + dt * 1.8 * (comes ? 1 : -1)));
    if (!f.here) {
      f.scale = 0;
      continue;
    }
    const k = f.here;
    f.scale = SIZE * (k >= 1 ? 1 : 1 - (1 - k) ** 3 + Math.sin(k * Math.PI) * 0.12);
    const b = crowd.battle;
    const mine = b?.corner === f.corner ? b : null;
    dance(f, heightOf(f, play), reduced ? null : mine ? mine.beats : heard[f.corner]!, !!mine?.cheer && !reduced, now);
    // Step aside for you.
    const [dx, dz] = [f.home[0] - you.x, f.home[1] - you.z];
    const near = Math.hypot(dx, dz) || 1;
    const push = Math.max(0, 1.5 - near);
    f.x += (f.home[0] + (dx / near) * push - f.x) * Math.min(1, dt * 8);
    f.z += (f.home[1] + (dz / near) * push - f.z) * Math.min(1, dt * 8);
    f.legs = push > 0.05 ? Math.sin(now * 11) * 0.4 : 0;
    if (f.pet) {
      f.pet.scale = f.scale;
      const beat = mine ? mine.beats : heard[f.corner]!;
      f.pet.wag = reduced || beat === null ? 0 : Math.sin(beat * Math.PI * 2) * 0.6;
      f.pet.look = Math.sin(now * 0.4 + f.mood * 7) * 0.5;
    }
  }

  follow(play, state, dt, now, reduced, heard);
  stepStreet(crowd.walkers, crowd.loungers, dt, now, you, reduced);
}
const grooves = new WeakMap<object, ReturnType<typeof streetGroove>>();
const streetGrooveOf = (e: PlayWorld['encounters'][number]) => {
  const lesson = e.battle.lessons.at(-1)!;
  let g = grooves.get(lesson);
  if (!g) grooves.set(lesson, (g = streetGroove(lesson)));
  return g;
};
const heightOf = (f: Fan, play: PlayWorld) => heights.get(f.home) ?? (heights.set(f.home, heightAt(play, ...f.home)), heights.get(f.home)!);
const heights = new WeakMap<object, number>();

/** People who come along with you: they walk where you walked, and find a place to watch when you battle. */
function follow(play: PlayWorld, state: ReturnType<typeof useGame.getState>, dt: number, now: number, reduced: boolean, heard: number[]) {
  const { trail, followers, battle } = crowd;
  const you = live.player;
  const head = trail[0];
  // Moved by a tool or a new game: start the trail again, behind you.
  if (!head || Math.hypot(head.x - you.x, head.z - you.z) > 4) {
    trail.length = 0;
    trail.push({ x: you.x, z: you.z });
    for (const f of followers) Object.assign(f, { x: you.x, z: you.z, here: 0 });
  } else if (Math.hypot(head.x - you.x, head.z - you.z) > 0.25) {
    trail.unshift({ x: you.x, z: you.z });
    if (trail.length > TRAIL) trail.pop();
  }
  const many = rankAt(fansOf(state));
  const corner = battle && crowd.corners[battle.corner];
  const free = corner ? spareSpots(corner, crowd.wake[battle.corner]!, stageSpot(play.encounters[battle.corner]!)) : [];
  followers.forEach((f, i) => {
    // Nobody squeezes in where there is no room to watch.
    const spot = free[i];
    const there = i < many && (corner ? !!spot : true);
    let to = spot && { x: spot[0], z: spot[1] };
    if (!to) {
      let left = 2.1 + i * GAP;
      let at: { x: number; z: number } = you;
      for (const p of trail) {
        const d = Math.hypot(p.x - at.x, p.z - at.z);
        if (d >= left && d > 0) {
          // Not in single file: a little to the left, a little to the right.
          const side = (i % 2 ? -0.55 : 0.55) / d;
          to = { x: at.x + ((p.x - at.x) * left) / d + (p.z - at.z) * side, z: at.z + ((p.z - at.z) * left) / d - (p.x - at.x) * side };
          break;
        }
        left -= d;
        at = p;
      }
    }
    // The trail isn't long enough yet: they show up once it is.
    const come = there && !!to ? 1 : 0;
    if (!f.here && to) Object.assign(f, to);
    f.here = reduced ? come : Math.min(1, Math.max(0, f.here + dt * 2.5 * (come ? 1 : -1)));
    f.scale = SIZE * f.here;
    const [dx, dz] = to ? [to.x - f.x, to.z - f.z] : [0, 0];
    const far = Math.hypot(dx, dz);
    const step = Math.min(far, dt * Math.max(3, far * 5));
    if (far > 0.02) {
      f.x += (dx / far) * step;
      f.z += (dz / far) * step;
    }
    const speed = step / dt;
    const face = speed > 0.6 ? Math.atan2(dx, dz) : corner ? Math.atan2(corner.x - f.x, corner.z - f.z) : Math.atan2(you.x - f.x, you.z - f.z);
    f.heading = turnTo(f.heading, face, Math.min(1, dt * 9));
    const ground = play.layout.blocks.some(({ outer: r }) => f.x >= r.x && f.x <= r.x + r.w && f.z >= r.z && f.z <= r.z + r.d) ? heightAt(play, f.x, f.z) : 0;
    if (speed > 0.6) {
      // Catching up at a run, or walking the last few steps.
      const g = gait(speed > 2.2 ? 'jog' : 'watch', now, Math.min(speed, 4), i * 1.7, true, reduced);
      Object.assign(f, { y: ground + g.bob, legs: g.legs, armL: g.arms[0], armR: g.arms[1], elbowL: g.arms[2], elbowR: g.arms[3], run: g.run });
    } else {
      f.legs = 0;
      const nearby = play.encounters.findIndex((e) => e.id === state.nearbyEncounter);
      dance(f, ground, reduced ? null : battle ? battle.beats : nearby < 0 ? null : heard[nearby]!, !!battle?.cheer && !reduced, now);
    }
  });
}

/** Line ends for every lead drawn, three numbers a point. */
export interface Leads {
  set(points: Float32Array, count: number): void;
}
const ends = new Float32Array(6 * 32);

/** `battle`: leave out whoever would stand in front of it. */
export function drawCrowd(people: People, pets?: Pets, leads?: Leads, battle?: StageSpot) {
  people.begin();
  pets?.begin();
  const near = (s: { x: number; z: number }) => Math.hypot(s.x - live.player.x, s.z - live.player.z) < FAR;
  const seen = (s: { x: number; z: number }) => near(s) && !(battle && inFront(battle, s.x, s.z));
  for (const f of crowd.fans)
    if (seen(f)) {
      people.add(f);
      if (f.pet && f.scale > 0.01) pets?.add(f.pet);
    }
  for (const f of crowd.followers) people.add(f);
  let lines = 0;
  for (const w of crowd.walkers) {
    if (!seen(w)) continue;
    people.add(w);
    if (!w.pet) continue;
    pets?.add(w.pet);
    const lead = leadOf(w);
    if (lead && lines < 32) ends.set(lead, 6 * lines++);
  }
  for (const c of crowd.loungers) if (seen(c)) pets?.add(c);
  people.end();
  pets?.end();
  leads?.set(ends, lines * 2);
}
