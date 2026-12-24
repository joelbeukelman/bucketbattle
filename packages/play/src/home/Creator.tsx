import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import type { CharacterDef } from '@bb/schema';
import { type Piece, addOn, BEARDS, canWear, COLOR_NAMES, dye, EXTRAS, FACES, faceOf, figureOf, FIGURES, HAIR_COLORS, MAX_EXTRAS, NAME_LENGTH, OUTFITS, outfitOf, ownColors, PALETTES, paletteOf, setFace, setFigure, setOutfit, setPalette, showsSocks, SKINS, swapPiece, WARDROBE, wear, wearing } from '@bb/characters';
import { BackIcon, DiceIcon } from '../hud/icons';
import { play } from '../sound';
import { locked } from '../career';
import type { Area } from './crop';
import { DrumsTab } from './DrumsTab';
import type { Reaction } from './FrontStage';
import { Thumb } from './thumbs';

type Tab = 'outfit' | 'body' | 'face' | 'hair' | 'extras' | 'drums';
const TABS: { id: Tab; label: string; shot: Area }[] = [
  { id: 'outfit', label: 'Outfit', shot: 'all' },
  { id: 'body', label: 'Body', shot: 'all' },
  { id: 'face', label: 'Face', shot: 'head' },
  { id: 'hair', label: 'Hair', shot: 'head' },
  { id: 'extras', label: 'Extras', shot: 'upper' },
  { id: 'drums', label: 'Drums', shot: 'all' },
];
export const shotOf = (tab: Tab): Area => TABS.find((t) => t.id === tab)!.shot;
export type { Tab };

/** Off comes whatever hides the thing being chosen; it is back on the next tab. */
export function bare(look: CharacterDef, tab: Tab): CharacterDef {
  if (tab !== 'hair' && tab !== 'face') return look;
  const shown = { ...look, accessories: look.accessories.filter((a) => a.kind !== 'sunglasses') };
  return tab === 'hair' ? { ...shown, hat: { ...look.hat, kind: 'none' } } : shown;
}

interface Props {
  look: CharacterDef;
  tab: Tab;
  onTab: (tab: Tab) => void;
  onChange: (look: CharacterDef, reaction?: Reaction) => void;
  /** A new random look. */
  roll: () => CharacterDef;
  onBack: () => void;
  /** The way out, in the words of wherever you came from. */
  done: string;
  onDone: () => void;
  /** Keep the character without starting a game. */
  onKeep?: () => void;
  /** Fans you have to spend on looks: what they open isn't locked. */
  fans: number;
  /** The drums of the game being played; without one there are none to choose for. */
  kit?: Pick<ComponentProps<typeof DrumsTab>, 'gear' | 'onGear' | 'purse' | 'onPurse' | 'drums'>;
}

export function Creator({ look, tab, onTab, onChange, roll, onBack, done, onDone, onKeep, fans, kit }: Props) {
  const tabsHere = TABS.filter((t) => t.id !== 'drums' || kit);
  const tabs = useRef<HTMLDivElement>(null);
  const name = look.name.trim();
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = tabs.current!.querySelector<HTMLElement>('[aria-selected=true]')!;
    tabs.current!.scrollTo({ left: on.offsetLeft - tabs.current!.clientWidth / 2 + on.clientWidth / 2, behavior: 'smooth' });
    body.current!.scrollTop = 0;
  }, [tab]);
  const move = (by: number) => {
    const next = tabsHere[(tabsHere.findIndex((t) => t.id === tab) + by + tabsHere.length) % tabsHere.length]!;
    onTab(next.id);
    requestAnimationFrame(() => tabs.current?.querySelector<HTMLElement>('[aria-selected=true]')?.focus());
  };
  return (
    <>
      <header className="creator-top">
        <button className="round" onClick={onBack} aria-label="Back">
          <BackIcon />
        </button>
        <label className="creator-name">
          <span>Name</span>
          <input value={look.name} maxLength={NAME_LENGTH} autoComplete="off" spellCheck={false} enterKeyHint="done" onChange={(e) => onChange({ ...look, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-invalid={!name} />
        </label>
        <button
          className="round dice"
          onClick={() => {
            play('shake');
            // Your name is yours; only the look is rolled.
            onChange({ ...roll(), name: look.name }, { gesture: 'cheer' });
          }}
          aria-label="Surprise me"
        >
          <DiceIcon />
        </button>
      </header>

      <section className="creator-panel" aria-label="Change your character">
        <div className="creator-tabs" role="tablist" ref={tabs} onKeyDown={(e) => (e.key === 'ArrowRight' ? move(1) : e.key === 'ArrowLeft' && move(-1))}>
          {tabsHere.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-controls="creator-body"
              aria-selected={t.id === tab}
              tabIndex={t.id === tab ? 0 : -1}
              onClick={() => {
                if (t.id !== tab) play('pick');
                onTab(t.id);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="creator-body" id="creator-body" role="tabpanel" aria-labelledby={`tab-${tab}`} ref={body}>
          {tab === 'outfit' && <OutfitTab look={look} onChange={onChange} />}
          {tab === 'body' && <BodyTab look={look} onChange={onChange} />}
          {tab === 'face' && <FaceTab look={look} onChange={onChange} />}
          {tab === 'hair' && <HairTab look={look} onChange={onChange} />}
          {tab === 'extras' && <ExtrasTab look={look} fans={fans} onChange={onChange} />}
          {tab === 'drums' && kit && <DrumsTab {...kit} fans={fans} />}
        </div>
        <footer className="creator-done">
          <button className="bb-big primary" disabled={!name} onClick={onDone}>
            {name ? done : 'Give them a name first'}
          </button>
          {onKeep && (
            <button className="bb-plain" disabled={!name} onClick={onKeep}>
              Save for later
            </button>
          )}
        </footer>
      </section>
    </>
  );
}

type TabProps = Pick<Props, 'look' | 'onChange'>;

/** `needs`: the fans it takes, for something not won yet. You can see it, not have it. */
export function Tile({ on, label, disabled, needs = 0, onPick, children }: { on: boolean; label: string; disabled?: boolean; needs?: number; onPick: () => void; children: ReactNode }) {
  // Something already worn can always be kept.
  const shut = needs > 0 && !on;
  return (
    <button className={`tile ${shut ? 'shut' : ''}`} aria-pressed={on} disabled={disabled || shut} onClick={onPick}>
      {children}
      <span>{label}</span>
      {shut && <em>{needs} fans</em>}
    </button>
  );
}

function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string | undefined; onPick: (color: string) => void }) {
  // A colour from the cast's own clothes isn't in the palette: show it first, so the picked one is always there.
  const all = value && !colors.includes(value) ? [value, ...colors] : colors;
  return (
    <div className="swatches" role="group" aria-label={label}>
      {all.map((c) => (
        <button
          key={c}
          aria-pressed={c === value}
          aria-label={COLOR_NAMES[c] ?? 'As it came'}
          style={{ '--c': c } as CSSProperties}
          onClick={() => {
            play('color');
            onPick(c);
          }}
        />
      ))}
    </div>
  );
}

/** One of a row of ready-made choices, each shown on your own character. */
function Choices({ title, of, on, to, area, onPick }: { title?: string; of: { id: string; label: string }[]; on: string | undefined; to: (id: string) => CharacterDef; area: Area; onPick: (look: CharacterDef) => void }) {
  return (
    <>
      {title && <h3>{title}</h3>}
      <div className="tiles">
        {of.map(({ id, label }) => {
          const next = to(id);
          return (
            <Tile
              key={id}
              label={label}
              on={id === on}
              onPick={() => {
                play('pick');
                onPick(next);
              }}
            >
              <Thumb def={next} area={area} />
            </Tile>
          );
        })}
      </div>
    </>
  );
}

const PIECES: { slot: Piece; label: string; area: Area }[] = [
  { slot: 'top', label: 'Top', area: 'top' },
  { slot: 'bottom', label: 'Legs', area: 'legs' },
  { slot: 'socks', label: 'Socks', area: 'feet' },
  { slot: 'shoes', label: 'Shoes', area: 'feet' },
];
function OutfitTab({ look, onChange }: TabProps) {
  const outfit = outfitOf(look);
  const palette = paletteOf(look);
  const own = palette ? ownColors(look) : look;
  const pieces = PIECES.filter((p) => p.slot !== 'socks' || showsSocks(look));
  const [open, setOpen] = useState<Piece>();
  const piece = pieces.find((p) => p.slot === open);
  const paint = (next: CharacterDef) => {
    play('color');
    onChange(next, { mood: 'happy' });
  };
  return (
    <>
      <Choices of={OUTFITS} on={outfit} to={(id) => setOutfit(look, id)} area="all" onPick={(next) => onChange(next, { gesture: 'preen' })} />
      <h3>Colours</h3>
      <div className="parts palettes" role="group" aria-label="Outfit colours">
        <button aria-pressed={!palette} onClick={() => paint(own)} style={{ '--c': bands([own.top.color, own.bottom.color, own.shoes.color]) } as CSSProperties}>
          Original
        </button>
        {PALETTES.map((p) => (
          <button key={p.id} aria-pressed={p.id === palette} onClick={() => paint(setPalette(look, p.id))} style={{ '--c': bands([p.main, p.second, p.pop]) } as CSSProperties}>
            {p.label}
          </button>
        ))}
      </div>
      <h3>Swap one piece</h3>
      <div className="parts pieces">
        {pieces.map(({ slot, label }) => (
          <button
            key={slot}
            aria-expanded={slot === piece?.slot}
            onClick={(e) => {
              play('pick');
              setOpen(slot === piece?.slot ? undefined : slot);
              // The garments open below the buttons, which can be under the edge on a phone.
              const row = e.currentTarget.parentElement!;
              requestAnimationFrame(() => row.scrollIntoView({ block: 'start', behavior: 'smooth' }));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {piece && <Choices of={WARDROBE[piece.slot]} on={wearing(look, piece.slot).id} to={(id) => swapPiece(look, piece.slot, id)} area={piece.area} onPick={(next) => onChange(next, { gesture: 'preen' })} />}
    </>
  );
}
export const bands = ([a, b, c]: string[]) => `linear-gradient(120deg, ${a} 40%, ${b} 40% 70%, ${c} 70%)`;

function BodyTab({ look, onChange }: TabProps) {
  return (
    <>
      <h3>Skin</h3>
      <Swatches label="Skin colour" colors={SKINS} value={look.skin} onPick={(skin) => onChange({ ...look, skin }, { mood: 'happy' })} />
      <Choices title="Build" of={FIGURES} on={figureOf(look)} to={(id) => setFigure(look, id)} area="all" onPick={(next) => onChange(next, { gesture: 'preen' })} />
    </>
  );
}

function FaceTab({ look, onChange }: TabProps) {
  const shown = bare(look, 'face');
  const beard = BEARDS.find((b) => b.beard === look.face.beard && b.goatee === look.face.goatee);
  const face = (def: CharacterDef, id: string) => ((b) => ({ ...def, face: { ...def.face, beard: b.beard, goatee: b.goatee } }))(BEARDS.find((b) => b.id === id)!);
  // The pictures go without shades; what is worn stays on.
  const keep = (next: CharacterDef) => onChange({ ...next, accessories: look.accessories }, { mood: 'surprised' });
  return (
    <>
      <Choices of={FACES} on={faceOf(look)} to={(id) => setFace(shown, id)} area="head" onPick={keep} />
      <Choices title="Facial hair" of={BEARDS} on={beard?.id} to={(id) => face(shown, id)} area="head" onPick={keep} />
    </>
  );
}

function HairTab({ look, onChange }: TabProps) {
  const shown = bare(look, 'hair');
  return (
    <>
      <Choices of={WARDROBE.hair} on={wearing(look, 'hair').id} to={(id) => wear(shown, 'hair', id)} area="head" onPick={(next) => onChange(wear(look, 'hair', wearing(next, 'hair').id), { mood: 'happy' })} />
      <h3>Colour</h3>
      <Swatches label="Hair colour" colors={HAIR_COLORS} value={look.hair.color} onPick={(c) => onChange(dye(look, c), { mood: 'happy' })} />
    </>
  );
}

const HEADWEAR = ['sunglasses', 'earrings', 'pencils'];
function ExtrasTab({ look, fans, onChange }: TabProps & { fans: number }) {
  const worn = look.accessories;
  const full = worn.length >= MAX_EXTRAS;
  const hat = wearing(look, 'hat').id;
  return (
    <>
      <h3>Hat</h3>
      <div className="tiles">
        {WARDROBE.hat.map(({ id, label }) => {
          const next = addOn(look, 'hat', id);
          return (
            <Tile
              key={id}
              label={label}
              needs={locked('wear', id, fans)}
              on={id === hat}
              onPick={() => {
                play('pick');
                onChange(next, { gesture: 'nod' });
              }}
            >
              <Thumb def={next} area="head" />
            </Tile>
          );
        })}
      </div>
      <h3>Add-ons</h3>
      <p className="note">{full ? `That’s all ${MAX_EXTRAS}. Take one off to swap it.` : `Pick up to ${MAX_EXTRAS}.`}</p>
      <div className="tiles">
        {EXTRAS.map((e) => {
          const on = worn.some((a) => a.kind === e.id);
          const can = canWear(look, e.id);
          return (
            <Tile
              key={e.id}
              label={can ? e.label : `${e.label} (needs big hair)`}
              on={on}
              needs={locked('wear', e.id, fans)}
              disabled={!on && (full || !can)}
              onPick={() => {
                play(on ? 'back' : 'pick');
                onChange(addOn(look, 'extra', e.id), { gesture: on ? undefined : 'nod' });
              }}
            >
              <Thumb def={addOn({ ...look, accessories: [] }, 'extra', e.id)} area={HEADWEAR.includes(e.id) ? 'head' : e.id === 'wristbands' ? 'all' : 'upper'} />
            </Tile>
          );
        })}
      </div>
    </>
  );
}
