import type { ReactNode } from 'react';
import { UNCHECKED, aboutChecked } from '../data/reviews';
import type { IndiaAdditive, IndiaDataset, SourceKey } from '../data/india';

const UNCLEAR = new Set<string | null>([null, 'plant-or-animal', 'fats-or-oils']);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="h2" style={{ marginBottom: 8 }}>
        {title}
      </h2>
      <div className="card">{children}</div>
    </section>
  );
}

/** Everything we can say about an additive, each part with the document it comes from. */
export function SourcedFacts({ additive: a, data }: { additive: IndiaAdditive; data: IndiaDataset }) {
  const { about, fssai, labelWarnings, seenOnPacks } = a;
  const madeFrom = about?.madeFrom ? data.madeFrom[about.madeFrom] : null;
  const unclear = about !== null && UNCLEAR.has(about.madeFrom);

  const sources = new Map<SourceKey, string[]>();
  const cite = (key: SourceKey, ref?: string) =>
    sources.set(key, [...new Set([...(sources.get(key) ?? []), ...(ref ? [ref] : [])])]);
  if (about) cite(about.source, about.ref);
  if (a.jobs.length || seenOnPacks) cite('packs');
  cite('additives');
  if (unclear) cite(data.vegMark.source, data.vegMark.ref);
  for (const w of labelWarnings) cite(w.source, w.ref);

  return (
    <>
      <section className="prose">
        <h2 className="h2">What it is</h2>
        <p>{about?.text ?? 'We have not written a description from a source yet.'}</p>
        {about && !aboutChecked(a.code, about.text) && <p className="note">{UNCHECKED}</p>}
      </section>

      {a.jobs.length > 0 && (
        <Section title="What it does in food">
          {a.jobs.map((j) => (
            <div key={j} className="fact">
              <b>{j}</b>
              <span>{data.jobs[j]}</span>
            </div>
          ))}
        </Section>
      )}

      {about && (
        <Section title="Made from">
          <div className="fact">
            <span>{madeFrom ?? 'Our source does not say, or it depends on the type.'}</span>
            {unclear && <small>To know if it is vegetarian, look at the mark on the pack. {data.vegMark.text}</small>}
          </div>
        </Section>
      )}

      {labelWarnings.length > 0 && (
        <Section title="What the pack must say">
          {labelWarnings.map((w) => (
            <div key={w.text} className="fact">
              <b>{w.when}</b>
              <span>{w.text}</span>
            </div>
          ))}
        </Section>
      )}

      <Section title="In India">
        <div className="fact">
          <b>Listed by FSSAI for</b>
          <span>
            {[
              ...(fssai.generalUse ? ['Foods in general, with some exceptions'] : []),
              ...fssai.foodGroups.map((g) => data.foodGroups[g]),
            ].join('; ')}
          </span>
          <small>
            At least one food in each group, with limits and conditions. Being listed is not a verdict on health.
          </small>
        </div>
        {seenOnPacks && (
          <div className="fact">
            <b>Seen on packs of</b>
            <span>{seenOnPacks.foods.join(', ')}</span>
            <small>
              {seenOnPacks.count} of the {data.packsChecked} Indian packs we looked at.
            </small>
          </div>
        )}
      </Section>

      <Section title="Sources">
        {[...sources].map(([key, refs]) => (
          <div key={key} className="fact">
            <a href={data.sources[key].url} target="_blank" rel="noopener noreferrer">
              {data.sources[key].title}
            </a>
            <small>
              {refs.length > 0 && `${refs.join('; ')}. `}Checked {data.sources[key].checked}.
            </small>
            {key === about?.source &&
              about.urls?.map((url, i, all) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                  Open the document{all.length > 1 ? ` (${i + 1} of ${all.length})` : ''}
                </a>
              ))}
          </div>
        ))}
      </Section>
    </>
  );
}
