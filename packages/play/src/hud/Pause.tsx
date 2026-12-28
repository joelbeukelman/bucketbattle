import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { usePlay } from '../play-world';
import { play, setMuted } from '../sound';
import { useGame } from '../store';
import { Headphones } from './Headphones';
import { FansIcon, HeadphonesIcon, PauseIcon, SoundIcon, StarIcon, TipsIcon, ViewIcon } from './icons';
import { look } from './look';
import { VIEW_LABELS, VIEWS } from '../scene/views';
import { carrying, fansOf, nextReward, rankAt, RANKS, REWARDS, starCount, sticksOf } from '../career';
import { tipsOf } from '../purse';
import { StickThumb, Thumb, ThumbStudio } from '../home/thumbs';

/** Same place on the street and in a battle, so it can be found without looking (U2, U4). */
export const PauseButton = () => (
  <button className="hud-pause" aria-label="Pause" onClick={() => useGame.getState().setPaused(true)}>
    <PauseIcon />
  </button>
);

/** Where the creator opens: your look, or your drums and what you have won for them. */
export type Dressing = 'look' | 'drums';

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/**
 * Global navigation: everything that isn't playing is one tap away from here (ADR-0025).
 * You first, as a picture with your rank and the next reward, with the way to your look and your drums right on it;
 * then how you see the street and the two settings; Resume last, under the thumb (U2).
 */
export function PauseMenu({ fighting, busking, visiting, end, onLeave, onHome, onChangeLook }: { /** Who you are battling. */ fighting?: string; /** Whose corner you are busking on. */ busking?: string; /** The place you are in. */ visiting?: string; /** Everyone is beaten: the stars you have, and what the next level asks for. */ end?: { stars: number; needed: number }; onLeave: () => void; onHome?: () => void; onChangeLook?: (to: Dressing) => void }) {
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
  const mine = REWARDS.filter((r) => r.fans <= fans);
  const from = mine.at(-1)?.fans ?? 0;
  const sticks = sticksOf(career.gear, career.purse);
  const onStreet = !fighting && !busking && !visiting;
  const dress = onStreet ? onChangeLook : undefined;
  const card = useRef<HTMLDivElement>(null);
  const resume = () => useGame.getState().setPaused(false);
  useEffect(() => {
    play('open');
    // Not on a phone keyboard-less focus ring: `:focus-visible` decides that.
    card.current?.querySelector<HTMLElement>('.bb-big.primary')?.focus({ preventScroll: true });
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
      <ThumbStudio>
        <div className="pause-card" ref={card}>
          <header className="pause-head">
            <h2>Paused</h2>
            <p>{fighting ? `Battling ${fighting}` : busking ? `Street performing with ${busking}` : visiting ? visiting : world.name}</p>
          </header>

          <section className="pause-me" aria-label="You">
            <div className="pause-id">
              <div className="pause-face">
                <Thumb def={carrying(player, sticks)} area="upper" />
              </div>
              <div className="pause-who">
                <b>{player.name}</b>
                <span>{RANKS[rankAt(fans)]!.name}</span>
                <ul className="pause-stats">
                  <li aria-label={count(fans, 'fan')}>
                    <FansIcon />
                    {fans}
                  </li>
                  <li aria-label={count(stars, 'star')}>
                    <StarIcon />
                    {stars}
                  </li>
                  <li aria-label={count(tips, 'tip')}>
                    <TipsIcon />
                    {tips}
                  </li>
                </ul>
              </div>
            </div>
            <div className="pause-next">
              {next ? (
                <>
                  <span>
                    Next at {next.fans} fans: <b>{next.name}</b>
                  </span>
                  <span className="pause-bar" role="progressbar" aria-label={`Fans towards ${next.name}`} aria-valuemin={from} aria-valuemax={next.fans} aria-valuenow={fans}>
                    <i style={{ '--p': (fans - from) / (next.fans - from) } as CSSProperties} />
                  </span>
                </>
              ) : (
                <span>Every reward is yours.</span>
              )}
            </div>
            {dress && (
              <div className="pause-dress">
                <button onClick={() => dress('look')}>
                  <Thumb def={player} area="head" />
                  <span>Change your look</span>
                </button>
                <button onClick={() => dress('drums')}>
                  <StickThumb look={sticks} />
                  <span>
                    Drums and upgrades
                    <small>{`${mine.length} of ${REWARDS.length} won`}</small>
                  </span>
                </button>
              </div>
            )}
            {onChangeLook && !onStreet && <p className="pause-later">Change your look and drums back on the street.</p>}
            {end && <p className="pause-later">{end.stars < end.needed ? `The next neighbourhood opens at ${end.needed} stars.` : 'The next neighbourhood is still being built.'}</p>}
          </section>

          {onStreet && (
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
          <div className="pause-settings" role="group" aria-label="Settings">
            <button aria-pressed={!muted} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => setMuted(!muted)}>
              <SoundIcon muted={muted} />
              <span>Sound {muted ? 'off' : 'on'}</span>
            </button>
            <button aria-label={`Wireless headphones: ${wireless ? 'on' : 'off'}`} onClick={() => setPhones(true)}>
              <HeadphonesIcon />
              <span>Wireless {wireless ? 'on' : 'off'}</span>
            </button>
          </div>

          <div className="pause-go">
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
            <button className="bb-big primary" onClick={resume}>
              Resume
            </button>
            {onHome && (
              <button className="bb-big" onClick={onHome}>
                Home screen
              </button>
            )}
            {onHome && <small>{fighting ? 'Your wins are saved. This battle starts over next time.' : 'Your game is saved.'}</small>}
          </div>
        </div>
      </ThumbStudio>
    </div>
  );
}
