import { useEffect, useRef, type ReactNode } from 'react';
import { jobsOf } from '../data/index';
import type { Additive } from '../data/types';
import { UNCHECKED, wordChecked } from '../data/reviews';
import { WORD_SOURCES, wordById, type IngredientWord } from '../data/words';
import { flagAdditive } from '../analysis/flags';
import { reportUrl } from '../report/report';
import { useApp } from '../state/context';
import { SourcedFacts } from './SourcedFacts';
import { AlertIcon, CloseIcon } from './icons';

function AdditiveFacts({ a }: { a: Additive }) {
  const { index, profile, setProfile } = useApp();
  const avoided = flagAdditive(a, profile).level === 'avoid';
  const data = index?.india;
  const toggle = () =>
    setProfile((p) => ({ ...p, avoid: avoided ? p.avoid.filter((c) => c !== a.code) : [...p.avoid, a.code] }));
  return (
    <>
      {avoided && (
        <p className="banner avoid">
          <AlertIcon size={20} /> On your avoid list
        </p>
      )}
      {a.india && data ? (
        <SourcedFacts additive={a.india} data={data} />
      ) : (
        <section className="prose">
          <h3 className="h2">What it is</h3>
          <p>We have not checked this additive against a source yet, so we only show its name.</p>
          <p>It was not in the FSSAI list we read. That does not mean it is banned.</p>
        </section>
      )}
      <button className="btn ghost" aria-pressed={avoided} onClick={toggle}>
        {avoided ? 'Remove from my avoid list' : 'Add to my avoid list'}
      </button>
      <p className="note">
        Information, not medical advice.{' '}
        <a
          href={reportUrl({
            kind: 'additive',
            code: a.code,
            name: a.name,
            dataVersion: data?.dataVersion ?? index?.version ?? '',
          })}
          target="_blank"
          rel="noopener noreferrer"
        >
          Report a mistake
        </a>
      </p>
    </>
  );
}

function WordPanel({ w }: { w: IngredientWord }) {
  const source = WORD_SOURCES[w.source];
  return (
    <>
      <section className="prose">
        <h3 className="h2">What it is</h3>
        <p>{w.text}</p>
        {!wordChecked(w.id, w.text) && <p className="note">{UNCHECKED}</p>}
      </section>
      <section>
        <h3 className="h2 gap">Source</h3>
        <div className="card">
          <div className="fact">
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {source.title}
            </a>
            <small>
              {w.ref}. Checked {source.checked}.
            </small>
            <span>“{w.evidence}”</span>
          </div>
        </div>
      </section>
    </>
  );
}

/**
 * One ingredient explained. The same panel everywhere: a sheet from the bottom on phones, a column on laptops.
 * `id` is an additive code ("E322") or the id of an explained word ("maida").
 */
export function IngredientPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { index, dataError } = useApp();
  const box = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  // Focus moves in when it opens and back when it closes, and Escape closes it.
  useEffect(() => {
    const before = document.activeElement;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    box.current?.focus({ preventScroll: true });
    box.current?.scrollTo({ top: 0 });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [id]);

  const additive = index?.byCode.get(id);
  const word = wordById(id);
  let title = '';
  let sub = '';
  let body: ReactNode;
  if (additive) {
    title = additive.name;
    sub = [additive.code, jobsOf(additive)].filter(Boolean).join(', ');
    body = <AdditiveFacts a={additive} />;
  } else if (word) {
    title = word.term;
    sub = 'Ingredient';
    body = <WordPanel w={word} />;
  } else if (!index) {
    title = dataError ? 'Could not load' : 'Loading…';
    body = <p>{dataError}</p>;
  } else {
    title = 'Not in our data';
    body = <p>We have nothing on “{id}” yet.</p>;
  }
  return (
    <>
      <button className="scrim" onClick={onClose} aria-label="Close details" tabIndex={-1} />
      <aside className="panel" ref={box} tabIndex={-1} aria-label={title}>
        <header>
          <div>
            <h2>{title}</h2>
            {sub && <p className="note">{sub}</p>}
          </div>
          <button className="iconbtn" onClick={onClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>
        {body}
      </aside>
    </>
  );
}
