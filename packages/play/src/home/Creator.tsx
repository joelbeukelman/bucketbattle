import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import type { CharacterDef } from '@bb/schema';
import { BEARDS, BUILD, canWear, CLOTH_COLORS, COLOR_NAMES, EXTRAS, EYES, FEATURES, HAIR_COLORS, MAX_EXTRAS, MOUTHS, NAME_LENGTH, recolor, reshape, SKINS, toggleExtra, WARDROBE, wear, wearing, type ColorPart, type Slot } from '@bb/characters';
import { BackIcon, DiceIcon } from '../hud/icons';
import { play } from '../sound';
import { locked } from '../career';
import type { Area } from './crop';
import { DrumsTab } from './DrumsTab';
import type { Reaction } from './FrontStage';
import { Thumb } from './thumbs';

type Tab = 'drums' | 'body' | 'face' | 'hair' | 'hat' | 'top' | 'bottom' | 'shoes' | 'extras';
const TABS: { id: Tab; label: string; shot: Area }[] = [
  { id: 'body', label: 'Body', shot: 'all' },
  { id: 'face', label: 'Face', shot: 'head' },
  { id: 'hair', label: 'Hair', shot: 'head' },
  { id: 'hat', label: 'Hat', shot: 'head' },
  { id: 'top', label: 'Top', shot: 'upper' },
  { id: 'bottom', label: 'Legs', shot: 'all' },
  { id: 'shoes', label: 'Shoes', shot: 'feet' },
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

/** How the character takes it. */
const FEELS: Record<Slot, Reaction> = {
  hair: { mood: 'happy' },
  hat: { gesture: 'nod' },
  top: { gesture: 'preen' },
  bottom: { gesture: 'shoes' },
  socks: { gesture: 'shoes' },
  shoes: { gesture: 'shoes' },
};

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
  kit?: Pick<ComponentProps<typeof DrumsTab>, 'gear' | 'onGear' | 'drums'>;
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
          {tab === 'body' ? (
            <BodyTab look={look} onChange={onChange} />
          ) : tab === 'face' ? (
            <FaceTab look={look} onChange={onChange} />
          ) : tab === 'extras' ? (
            <ExtrasTab look={look} fans={fans} onChange={onChange} />
          ) : tab === 'drums' ? (
            kit && <DrumsTab {...kit} fans={fans} />
          ) : (
            <>
              <SlotTab key={tab} slot={tab} look={look} fans={fans} onChange={onChange} />
              {tab === 'bottom' && <SlotTab slot="socks" title="Socks" look={look} fans={fans} onChange={onChange} />}
            </>
          )}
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

/** One row of colours, and which part of the clothes they go on. */
function Colors({ parts, value, colors, onPick }: { parts: ColorPart[]; value: (key: string) => string | undefined; colors: string[]; onPick: (key: string, color: string) => void }) {
  const [key, setKey] = useState<string>('color');
  if (!parts.length) return null;
  const part = parts.find((p) => p.key === key) ?? parts[0]!;
  return (
    <div className="colors">
      {parts.length > 1 && (
        <div className="parts" role="group" aria-label="Part to colour">
          {parts.map((p) => (
            <button key={p.key} aria-pressed={p === part} style={{ '--c': value(p.key) ?? p.start } as CSSProperties} onClick={() => setKey(p.key)}>
              {p.label}
            </button>
          ))}
        </div>
      )}
      <Swatches label={`${part.label} colour`} colors={colors} value={value(part.key)} onPick={(c) => onPick(part.key, c)} />
    </div>
  );
}

const AREA: Record<Slot, Area> = { hair: 'head', hat: 'head', top: 'top', bottom: 'legs', socks: 'feet', shoes: 'feet' };

function SlotTab({ slot, title, look, fans, onChange }: TabProps & { slot: Slot; title?: string; fans: number }) {
  const now = wearing(look, slot);
  // Socks hide in high shoes and long trousers, so they are shown on bare legs.
  const shown = (def: CharacterDef) => (slot === 'socks' ? { ...def, bottom: { ...def.bottom, kind: 'shorts' as const } } : slot === 'hair' ? bare(def, 'hair') : def);
  return (
    <>
      {title && <h3>{title}</h3>}
      <div className="tiles">
        {WARDROBE[slot].map((c) => {
          const next = wear(look, slot, c.id);
          return (
            <Tile
              key={c.id}
              label={c.label}
              needs={locked('wear', c.id, fans)}
              on={c === now}
              onPick={() => {
                play('pick');
                onChange(next, FEELS[slot]);
              }}
            >
              <Thumb def={shown(next)} area={AREA[slot]} />
            </Tile>
          );
        })}
      </div>
      <Colors parts={now.parts} colors={slot === 'hair' ? HAIR_COLORS : CLOTH_COLORS} value={(k) => (look[slot] as Record<string, any>)[k]} onPick={(k, c) => onChange(recolor(look, slot, k, c), { mood: 'happy' })} />
    </>
  );
}

function BodyTab({ look, onChange }: TabProps) {
  return (
    <>
      <h3>Skin</h3>
      <Swatches label="Skin colour" colors={SKINS} value={look.skin} onPick={(skin) => onChange({ ...look, skin }, { mood: 'happy' })} />
      <Sliders of={BUILD} look={look} onChange={onChange} />
    </>
  );
}

function Sliders({ of, look, onChange }: TabProps & { of: typeof BUILD | typeof FEATURES }) {
  return (
    <div className="sliders">
        {of.map(({ key, label, min, max }) => (
          <label key={key}>
            <span>{label}</span>
            <input type="range" min={0} max={100} style={{ '--v': `${((look.body[key] - min) / (max - min)) * 100}%` } as CSSProperties} value={Math.round(((look.body[key] - min) / (max - min)) * 100)} onChange={(e) => onChange(reshape(look, key, +(min + ((max - min) * Number(e.target.value)) / 100).toFixed(3)))} />
          </label>
        ))}
      </div>
  );
}

function FaceTab({ look, onChange }: TabProps) {
  const face = (change: Partial<CharacterDef['face']>): CharacterDef => ({ ...look, face: { ...look.face, ...change } });
  const near = <T,>(all: T[], of: (t: T) => number, value: number) => all.reduce((a, b) => (Math.abs(of(b) - value) < Math.abs(of(a) - value) ? b : a));
  const row = (title: string, options: { id: string; label: string; to: Partial<CharacterDef['face']>; on: boolean }[]) => (
    <>
      <h3>{title}</h3>
      <div className="tiles">
        {options.map((o) => (
          <Tile
            key={o.id}
            label={o.label}
            on={o.on}
            onPick={() => {
              play('pick');
              onChange(face(o.to), { mood: 'surprised' });
            }}
          >
            <Thumb def={bare(face(o.to), 'face')} area="head" />
          </Tile>
        ))}
      </div>
    </>
  );
  const eyes = near(EYES, (e) => e.lids, look.face.lids);
  const mouth = near(MOUTHS, (m) => m.mouth, look.face.mouth);
  return (
    <>
      {row('Eyes', EYES.map((e) => ({ ...e, to: { lids: e.lids }, on: e === eyes })))}
      {row('Mouth', MOUTHS.map((m) => ({ ...m, to: { mouth: m.mouth }, on: m === mouth })))}
      {row('Facial hair', BEARDS.map((b) => ({ ...b, to: { beard: b.beard, goatee: b.goatee }, on: b.beard === look.face.beard && b.goatee === look.face.goatee })))}
      <h3>Eyebrows</h3>
      <Swatches label="Eyebrow colour" colors={HAIR_COLORS} value={look.face.brows} onPick={(brows) => onChange(face({ brows }), { mood: 'curious' })} />
      <h3>Features</h3>
      <Sliders of={FEATURES} look={look} onChange={onChange} />
    </>
  );
}

function ExtrasTab({ look, fans, onChange }: TabProps & { fans: number }) {
  const worn = look.accessories;
  const full = worn.length >= MAX_EXTRAS;
  const [chosen, setChosen] = useState<string | null>(null);
  const open = worn.find((a) => a.kind === chosen) ?? worn.at(-1);
  const extra = EXTRAS.find((e) => e.id === open?.kind);
  return (
    <>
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
                setChosen(e.id);
                onChange(toggleExtra(look, e.id), { gesture: on ? undefined : 'nod' });
              }}
            >
              <Thumb def={{ ...look, accessories: toggleExtra({ ...look, accessories: [] }, e.id).accessories }} area={e.id === 'sunglasses' || e.id === 'earrings' || e.id === 'pencils' ? 'head' : e.id === 'wristbands' ? 'all' : 'top'} />
            </Tile>
          );
        })}
      </div>
      {open && extra && (
        <>
          <h3>{extra.label}</h3>
          <Colors key={extra.id} parts={extra.parts} colors={CLOTH_COLORS} value={(k) => (open as Record<string, any>)[k]} onPick={(k, c) => onChange({ ...look, accessories: worn.map((a) => (a === open ? { ...a, [k]: c } : a)) }, { mood: 'happy' })} />
        </>
      )}
    </>
  );
}
