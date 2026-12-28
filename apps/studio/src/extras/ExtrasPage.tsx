import { useState } from 'react';
import { BODIES, EXTRAS } from '@bb/play';
import { Check, Section, Segmented } from '@bb/ui';
import { Editor } from '../shared/Editor';
import { environments } from '../shared/docs';
import { href } from '../shared/route';
import { ExtrasView, type Build } from './ExtrasView';

const AGES = [['child', 'Children'], ['teen', 'Teens'], ['adult', 'Grown-ups'], ['elder', 'Elders']] as const;
const DOING: Record<string, string> = {
  watch: 'Stands and listens', phone: 'On their phone', coffee: 'Carries a coffee', shopping: 'Carries shopping', book: 'Reads', ball: 'Holds a ball', balloon: 'Holds a balloon',
  cane: 'Walks with a cane', stroller: 'Pushes a pushchair', skate: 'Rides a skateboard', jog: 'Jogs past', dog: 'Walks a dog',
};
/** The three ways a person can be drawn, nearest first (ADR-0018). */
const BUILDS = [['hero', 'Close up'], ['map', 'Street'], ['simple', 'Far off']] as const;
const WHERE: Record<string, string> = { corner: 'In the crowd at a corner', street: 'Walking the pavements', walk: 'On a lead', stoop: 'Lying by a door' };

/** The library of extras (ADR-0017): everyone and every animal the city is filled with, from `extras.json`. */
export function ExtrasPage({ item }: { item: string }) {
  const envs = environments.useAll();
  const [walk, setWalk] = useState(true);
  const [build, setBuild] = useState<Build>('hero');
  const person = EXTRAS.people.find((p) => p.id === item) ?? null;
  const pet = EXTRAS.pets.find((p) => p.id === item) ?? null;
  const link = (id: string, name: string) => (
    <a key={id} className="btn small" aria-pressed={id === item} href={href('extras', id)}>
      {name}
    </a>
  );
  return (
    <Editor
      notesLabel="About"
      edit={
        <>
          <Section title="Everyone">
            <div className="chips">{link('', 'All of them')}</div>
          </Section>
          {AGES.map(([age, title]) => (
            <Section key={age} title={title}>
              <div className="chips">{EXTRAS.people.filter((p) => p.age === age).map((p) => link(p.id, p.name))}</div>
            </Section>
          ))}
          <Section title="Animals">
            <div className="chips">{EXTRAS.pets.map((p) => link(p.id, p.name))}</div>
          </Section>
        </>
      }
      toolbar={
        <>
          <Segmented label="Drawn" value={build} options={BUILDS} onChange={setBuild} />
          <Check label="Walk" checked={walk} onChange={setWalk} />
        </>
      }
      stage={<ExtrasView kind={person?.id ?? null} pet={pet?.id ?? null} walk={walk} build={build} environment={envs.find((e) => e.id === 'env.city.day') ?? envs[0]!} />}
      notes={
        <div className="note-block">
          {person ? (
            <>
              <h2>{person.name}</h2>
              <p>Five of them, each in their own colours, as the game picks them.</p>
              <dl className="facts">
                <dt>Doing</dt>
                <dd>{DOING[person.activity]}</dd>
                <dt>Wears</dt>
                <dd>{person.wear.length ? person.wear.join(', ') : 'Nothing extra'}</dd>
                <dt>Found</dt>
                <dd>{person.where.map((w) => WHERE[w]).join('; ')}</dd>
                <dt>How often</dt>
                <dd>{person.weight}× as often as a weight of 1</dd>
              </dl>
            </>
          ) : pet ? (
            <>
              <h2>{pet.name}</h2>
              <p>In every coat it comes in.</p>
              <dl className="facts">
                <dt>Found</dt>
                <dd>{pet.where.map((w) => WHERE[w]).join('; ')}</dd>
                <dt>Size</dt>
                <dd>{`${Math.round(pet.length * 100)}% long, ${Math.round(pet.height * 100)}% tall, against a middling dog`}</dd>
              </dl>
            </>
          ) : (
            <>
              <h2>Extras</h2>
              <p>
                {EXTRAS.people.length} kinds of people and {EXTRAS.pets.length} animals, from <code>assets/data/extras.json</code>. Rows go from children at the front to elders at
                the back, with the animals in front of them all.
              </p>
              <p>In the game they fill the crowds at the corners, walk round the blocks with their dogs, and cats lie by the doors. Open the playtest to see them there.</p>
              <p>
                <b>Drawn</b> switches between the three ways people are drawn. Close up they have the shopkeepers' build, {BODIES.length} bodies: two outfits for each of four ages
                and four hairstyles, and running kit for joggers (<code>bodies</code> in the same file). Each person brings their own colours, a second one for prints,
                sleeves, laces and gear included. On the street they have the drummers' build; far off the simple shape. The game picks by how big someone is on screen.
              </p>
              <p>To add a kind or change one, describe it in the chat.</p>
            </>
          )}
        </div>
      }
    />
  );
}
