import { useEffect, useRef, useState } from 'react';
import { usePlay } from '../play-world';
import { play, setMuted } from '../sound';
import { useGame } from '../store';
import { Headphones } from './Headphones';
import { PauseIcon, ViewIcon } from './icons';
import { look } from './look';
import { VIEW_LABELS, VIEWS } from '../scene/views';
import { fansOf, nextReward, rankAt, RANKS, starCount } from '../career';
import { tipsOf } from '../purse';

/** Same place on the street and in a battle, so it can be found without looking (U2, U4). */
export const PauseButton = () => (
  <button className="hud-pause" aria-label="Pause" onClick={() => useGame.getState().setPaused(true)}>
    <PauseIcon />
  </button>
);

/** Global navigation: everything that isn't playing is one tap away from here. */
export function PauseMenu({ fighting, busking, visiting, end, onLeave, onHome, onChangeLook }: { /** Who you are battling. */ fighting?: string; /** Whose corner you are busking on. */ busking?: string; /** The place you are in. */ visiting?: string; /** Everyone is beaten: the stars you have, and what the next level asks for. */ end?: { stars: number; needed: number }; onLeave: () => void; onHome?: () => void; onChangeLook?: () => void }) {
  const { player, world } = usePlay();
  const muted = useGame((s) => s.muted);
  const view = useGame((s) => s.view);
  const wireless = useGame((s) => !!s.wireless?.on);
  const [phones, setPhones] = useState(false);
  const career = useGame();
  const fans = fansOf(career);
  const stars = starCount(career);
  const tips = tipsOf(career);
  const next = nextReward(fans);
  const card = useRef<HTMLDivElement>(null);
  const resume = () => useGame.getState().setPaused(false);
  useEffect(() => {
    play('open');
    // Not on a phone keyboard-less focus ring: `:focus-visible` decides that.
    card.current?.querySelector('button')?.focus();
    return () => play('close');
  }, []);
  if (phones)
    return (
      <div className="pause" role="dialog" aria-modal="true" aria-label="Wireless headphones">
        <Headphones onBack={() => setPhones(false)} />
      </div>
    );
  return (
    <div className="pause" role="dialog" aria-modal="true" aria-label="Paused" onClick={(e) => e.target === e.currentTarget && resume()}>
      <div className="pause-card" ref={card}>
        <h2>Paused</h2>
        <p>
          {player.name}, {fighting ? `battling ${fighting}` : busking ? `street performing with ${busking}` : visiting ? visiting : world.name}
          <br />
          <b>{RANKS[rankAt(fans)]!.name}</b>, {fans} {fans === 1 ? 'fan' : 'fans'}, {stars} {stars === 1 ? 'star' : 'stars'}, {tips} {tips === 1 ? 'tip' : 'tips'}
          {next && (
            <>
              <br />
              Next at {next.fans} fans: {next.name}
            </>
          )}
          {end && (
            <>
              <br />
              {end.stars < end.needed ? `The next neighbourhood opens at ${end.needed} stars.` : 'The next neighbourhood is still being built.'}
            </>
          )}
        </p>
        <button className="bb-big primary" onClick={resume}>
          Resume
        </button>
        {fighting && (
          <button
            className="bb-big"
            onClick={() => {
              resume();
              onLeave();
            }}
          >
            Leave the battle
          </button>
        )}
        {busking && (
          <button
            className="bb-big"
            onClick={() => {
              resume();
              useGame.getState().setBusking(null);
            }}
          >
            Stop performing
          </button>
        )}
        {!fighting && !busking && !visiting && (
          <div className="pause-views" role="group" aria-label="View">
            {VIEWS.map((v) => (
              <button
                key={v}
                aria-pressed={v === view}
                onClick={() => {
                  // Straight back to the street, to see it.
                  resume();
                  if (v !== view) look(v);
                }}
              >
                <ViewIcon view={v} />
                {VIEW_LABELS[v]}
              </button>
            ))}
          </div>
        )}
        {onChangeLook && !fighting && !busking && !visiting && (
          <button className="bb-big" onClick={onChangeLook}>
            Your look and drums
          </button>
        )}
        <button className="bb-big" aria-pressed={!muted} onClick={() => setMuted(!muted)}>
          {muted ? 'Turn sound on' : 'Turn sound off'}
        </button>
        <button className="bb-big" onClick={() => setPhones(true)}>
          Wireless headphones: {wireless ? 'on' : 'off'}
        </button>
        {onHome && (
          <button className="bb-big" onClick={onHome}>
            Home screen
          </button>
        )}
        {onHome && <small>{fighting ? 'Your wins are saved. This battle starts over next time.' : 'Your game is saved.'}</small>}
      </div>
    </div>
  );
}
