import {
  AccessoryKind, BottomKind, HairKind, HatKind, InstrumentKind, ShoeKind, SockKind, TopKind,
  type CharacterDef,
} from '@bb/schema';
import { Check, ColorField, Section, Select, Slider } from '@bb/ui';
import { words } from '../shared/words';

type Slot = 'hair' | 'hat' | 'top' | 'bottom' | 'socks' | 'shoes' | 'instrument';
const KINDS: Record<Slot, readonly string[]> = {
  hair: HairKind.options,
  hat: HatKind.options,
  top: TopKind.options,
  bottom: BottomKind.options,
  socks: SockKind.options,
  shoes: ShoeKind.options,
  instrument: InstrumentKind.options,
};
/** Which color fields each slot uses, with labels people recognize. */
const COLORS: Record<Slot, [string, string][]> = {
  hair: [['color', 'Color']],
  hat: [['color', 'Color'], ['color2', 'Trim / patch'], ['color3', 'Crest']],
  top: [['color', 'Body'], ['color2', 'Secondary'], ['color3', 'Accent'], ['under', 'Layer under']],
  bottom: [['color', 'Color'], ['color2', 'Stripe / rips / camo']],
  socks: [['color', 'Color'], ['color2', 'Stripe 1'], ['color3', 'Stripe 2']],
  shoes: [['color', 'Upper'], ['color2', 'Accent'], ['sole', 'Sole'], ['laces', 'Laces']],
  instrument: [['color', 'Shell'], ['color2', 'Rims / second']],
};
const SLOT_LABEL: Record<Slot, string> = { hair: 'Hair', hat: 'Hat', top: 'Top', bottom: 'Bottom', socks: 'Socks', shoes: 'Shoes', instrument: 'Instrument' };

const BODY: [keyof CharacterDef['body'], string, number, number, number][] = [
  ['height', 'Height (m)', 1.2, 2.1, 0.01],
  ['headScale', 'Head size', 0.7, 1.5, 0.01],
  ['headWidth', 'Head width', 0.7, 1.3, 0.01],
  ['earScale', 'Ear size', 0.5, 2.2, 0.01],
  ['jaw', 'Jaw width', 0.5, 1.4, 0.01],
  ['eyes', 'Eye size', 0.6, 1.4, 0.01],
  ['brows', 'Brow size', 0.4, 2, 0.01],
  ['nose', 'Nose size', 0.5, 2.2, 0.01],
  ['build', 'Limb thickness', 0.6, 1.6, 0.01],
  ['shoulders', 'Shoulder width', 0.7, 1.4, 0.01],
  ['legs', 'Leg length', 0.8, 1.25, 0.01],
  ['neck', 'Neck length', 0.5, 2.2, 0.01],
  ['shoes', 'Shoe size', 0.7, 1.6, 0.01],
];

const two = (v: number) => v.toFixed(2);

export function Controls({ def, update }: { def: CharacterDef; update: (fn: (d: CharacterDef) => void) => void }) {
  return (
    <>
      <Section title="Body">
        {BODY.map(([key, label, min, max, step]) => (
          <Slider key={key} label={label} min={min} max={max} step={step} format={two} value={def.body[key]} onChange={(v) => update((d) => void (d.body[key] = v))} />
        ))}
        <Slider label="Heavy lids" min={0} max={1} step={0.01} format={two} value={def.face.lids} onChange={(v) => update((d) => void (d.face.lids = v))} />
        <Slider label="Lips" min={0.3} max={1.4} step={0.05} format={two} value={def.face.lips} onChange={(v) => update((d) => void (d.face.lips = v))} />
        <Slider label="Mouth, frown to smile" min={-1} max={1} step={0.05} format={two} value={def.face.mouth} onChange={(v) => update((d) => void (d.face.mouth = v))} />
        <div className="swatches">
          <ColorField label="Skin" value={def.skin} onChange={(v) => update((d) => void (d.skin = v))} />
          <ColorField label="Brows" value={def.face.brows} onChange={(v) => update((d) => void (d.face.brows = v))} />
        </div>
        <Check label="Beard" checked={def.face.beard} onChange={(v) => update((d) => void (d.face.beard = v))} />
        <Check label="Goatee" checked={def.face.goatee} onChange={(v) => update((d) => void (d.face.goatee = v))} />
      </Section>

      {(Object.keys(KINDS) as Slot[]).map((slot) => {
        const part = def[slot] as Record<string, string | undefined>;
        const edit = (fn: (p: Record<string, string | undefined>) => void) => update((d) => fn(d[slot] as Record<string, string | undefined>));
        return (
          <Section title={SLOT_LABEL[slot]} key={slot}>
            <Select label="Style" value={part.kind!} options={KINDS[slot].map((k) => [k, words(k)] as const)} onChange={(v) => edit((p) => void (p.kind = v))} />
            {slot === 'bottom' && <Slider label="Shorts length" min={0.5} max={1.4} step={0.01} format={two} value={def.bottom.length} onChange={(v) => update((d) => void (d.bottom.length = v))} />}
            <div className="swatches">
              {COLORS[slot].map(([field, label]) => (
                <ColorField key={field} label={label} value={part[field]} onChange={(v) => edit((p) => void (p[field] = v))} onClear={field === 'color' ? undefined : () => edit((p) => void delete p[field])} />
              ))}
            </div>
          </Section>
        );
      })}

      <Section title="Accessories">
        {AccessoryKind.options.map((kind) => {
          const i = def.accessories.findIndex((a) => a.kind === kind);
          const a = def.accessories[i];
          return (
            <div className="acc" key={kind}>
              <Check
                label={words(kind)}
                checked={!!a}
                onChange={(on) =>
                  update((d) => {
                    if (on) d.accessories.push({ kind, color: kind === 'chain' || kind === 'earrings' ? '#d4a52a' : '#222222', size: 1 });
                    else d.accessories.splice(i, 1);
                  })
                }
              />
              {a && (
                <div className="swatches">
                  <ColorField label="Color" value={a.color} onChange={(v) => update((d) => void (d.accessories[i]!.color = v))} />
                  <ColorField label="Second" value={a.color2} onChange={(v) => update((d) => void (d.accessories[i]!.color2 = v))} onClear={() => update((d) => void delete d.accessories[i]!.color2)} />
                </div>
              )}
              {a && kind === 'chain' && <Slider label="Thickness" min={0.3} max={2} step={0.05} format={two} value={a.size} onChange={(v) => update((d) => void (d.accessories[i]!.size = v))} />}
            </div>
          );
        })}
      </Section>
    </>
  );
}
