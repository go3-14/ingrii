import { useDeferredValue, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { detectClaims } from '../claims/claims';
import { explain } from '../explain/explain';
import { applyAnswer, questionsFor } from '../explain/questions';
import { findProblems } from '../nutrition/checks';
import { fromForm, parseAmount, toForm, type NutritionForm } from '../nutrition/form';
import { NUTRIENT_NAME, NUTRIENT_UNIT, problemText } from '../nutrition/summary';
import { NUTRIENTS, type Nutrient } from '../nutrition/types';
import { SOURCE_LABEL, blankScan, useApp, type CurrentScan } from '../state/context';
import { ClaimPicker } from '../ui/ClaimPicker';
import { DidYouMean } from '../ui/DidYouMean';
import { BackIcon } from '../ui/icons';
import type { ScanState } from './ScanPage';

const INTRO: Record<CurrentScan['source'], string> = {
  label: 'Compare this with your pack and fix anything that is wrong. Leave a box empty if the pack does not list it.',
  barcode:
    'This comes from Open Food Facts, which volunteers write. Compare it with your pack and fix anything that is wrong.',
  typed: 'Copy what the pack says. Leave a box empty if the pack does not list it.',
  sample: 'This is a made-up example. Change anything to see what happens.',
};

const DOUBT = {
  unsure: 'We may have misread this',
  unread: 'On the label, but we could not read it',
  misfit: 'Does not fit with the others',
} as const;

/** The step between reading a label and explaining it: the person confirms what the pack says. */
export function CheckPage() {
  const { draft, setDraft, setScan, index, profile, additions } = useApp();
  const navigate = useNavigate();
  const [start] = useState(() => draft ?? blankScan('typed'));
  const [title, setTitle] = useState(start.title);
  const [text, setText] = useState(start.text);
  const [form, setForm] = useState(() => toForm(start.nutrition, start.pack));
  const [kept, setKept] = useState(start.kept ?? []);
  /** `null` until the person changes it: then we go by the words in the text. */
  const [ticked, setTicked] = useState(start.claims ?? null);
  const [fibre, setFibre] = useState(start.fibre == null ? '' : String(start.fibre));
  const [doubts, setDoubts] = useState(start.doubts ?? { unsure: [], unread: [] });
  const [tried, setTried] = useState(false);

  // Ask only about names that look misread. Typing stays quick because this follows a moment behind.
  const settled = useDeferredValue(text);
  const questions = useMemo(
    () => (index ? questionsFor(explain(settled, index, profile, additions).entries, index, kept) : []),
    [settled, index, profile, additions, kept],
  );

  const claims = ticked ?? detectClaims(settled);
  const fibreAmount = claims.includes('high-fibre') ? parseAmount(fibre) : null;

  const { reading, pack, invalid, needsBasis } = fromForm(form);
  const problems = reading ? findProblems(reading) : [];
  const empty = !text.trim() && !reading;
  const blocker =
    invalid.length || fibreAmount === undefined
      ? 'Use plain numbers only, such as 12.5.'
      : needsBasis
        ? 'Choose what the nutrition values are for.'
        : empty
          ? 'Add the ingredients or the nutrition table first.'
          : null;

  const current = (): CurrentScan => ({
    ...start,
    savedId: undefined,
    title: title.trim() || SOURCE_LABEL[start.source],
    text: text.trim(),
    kept,
    claims: ticked ?? undefined,
    fibre: fibreAmount ?? null,
    nutrition: reading,
    pack,
    doubts,
  });
  /** The person changed a number or said it is right. */
  const settle = (n: Nutrient) =>
    setDoubts((d) => ({ unsure: d.unsure.filter((x) => x !== n), unread: d.unread.filter((x) => x !== n) }));
  // Numbers that do not fit together are marked for as long as they do not fit.
  const misfits = new Set(problems.flatMap((p) => p.nutrients));
  const set = (change: Partial<NutritionForm>) => setForm((f) => ({ ...f, ...change }));

  function addPhoto(add: NonNullable<ScanState['add']>) {
    setDraft({ ...current(), title: title.trim() });
    navigate('/', { state: { add } satisfies ScanState });
  }
  function finish() {
    if (blocker) return setTried(true);
    const scan = { ...current(), claims: ticked ?? detectClaims(text) };
    setDraft(scan);
    setScan(scan);
    navigate('/results/ingredients');
  }

  const unit = form.basis === '100ml' || (form.basis === 'serving' && form.kind === 'drink') ? 'ml' : 'g';
  // After a photo, an empty box may only mean that we missed the number.
  const blank = start.doubts ? 'Not found' : 'Not listed';
  const number = (
    key: (typeof invalid)[number] | 'fibre',
    label: string,
    u: string,
    value: string,
    change: (v: string) => void,
    doubt?: 'unsure' | 'unread' | 'misfit',
  ) => (
    <label key={key} className={`field${doubt ? ' doubt' : ''}`}>
      <span>
        {label} <small>({u})</small>
        {doubt && <small className="why">{DOUBT[doubt]}</small>}
      </span>
      <input
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={doubt === 'unread' ? 'Not read' : blank}
        aria-invalid={key === 'fibre' ? fibreAmount === undefined : invalid.includes(key)}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );

  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">{start.source === 'typed' ? 'Type a label in' : 'Check the reading'}</h1>
      <p className="note">{INTRO[start.source]}</p>

      {start.photos.length > 0 && (
        <div className="photos">
          {start.photos.map((src, i) => (
            <img key={i} src={src} alt={`Your photo ${i + 1} of the label`} />
          ))}
        </div>
      )}

      <section className="stack">
        <label className="h2" htmlFor="ingredients">
          Ingredients
        </label>
        <textarea
          id="ingredients"
          rows={7}
          value={text}
          placeholder="For example: Refined wheat flour (maida), sugar, emulsifier (322)…"
          onChange={(e) => setText(e.target.value)}
        />
        {questions.map((q) => (
          <DidYouMean
            key={q.printed}
            {...q}
            onYes={() => setText((t) => applyAnswer(t, q))}
            onNo={() => setKept((k) => [...k, q.printed])}
          />
        ))}
        <button className="btn ghost" onClick={() => addPhoto('label')}>
          {text ? 'Scan the ingredients again' : 'Scan the ingredients'}
        </button>
      </section>

      <section className="stack">
        <h2 className="h2">Nutrition table</h2>
        <div className="chips" role="group" aria-label="What the values are for">
          {(
            [
              ['100g', 'Per 100 g'],
              ['100ml', 'Per 100 ml'],
              ['serving', 'Per serving'],
            ] as const
          ).map(([basis, label]) => (
            <button
              key={basis}
              className={`chip${form.basis === basis ? ' on' : ''}`}
              aria-pressed={form.basis === basis}
              onClick={() => set({ basis })}
            >
              {label}
            </button>
          ))}
        </div>
        {form.basis === 'serving' && (
          <div className="chips" role="group" aria-label="Food or drink">
            {(['food', 'drink'] as const).map((kind) => (
              <button
                key={kind}
                className={`chip${form.kind === kind ? ' on' : ''}`}
                aria-pressed={form.kind === kind}
                onClick={() => set({ kind })}
              >
                {kind === 'food' ? 'Food' : 'Drink'}
              </button>
            ))}
          </div>
        )}
        <div className="card">
          {NUTRIENTS.map((n) =>
            number(
              n,
              NUTRIENT_NAME[n],
              NUTRIENT_UNIT[n],
              form.values[n],
              (v) => {
                settle(n);
                set({ values: { ...form.values, [n]: v } });
              },
              doubts.unsure.includes(n)
                ? 'unsure'
                : doubts.unread.includes(n)
                  ? 'unread'
                  : misfits.has(n)
                    ? 'misfit'
                    : undefined,
            ),
          )}
        </div>
        {doubts.unsure.length > 0 && (
          <button className="btn ghost" onClick={() => setDoubts((d) => ({ ...d, unsure: [] }))}>
            The marked numbers match my pack
          </button>
        )}
        {problems.map((p) => (
          <p key={p.kind + p.nutrients.join()} className="banner check">
            {problemText(p.kind, p.nutrients)}
          </p>
        ))}
        <button className="btn ghost" onClick={() => addPhoto('nutrition')}>
          {reading ? 'Scan the table again' : 'Scan the table'}
        </button>
      </section>

      <section className="stack">
        <h2 className="h2">What does the front say?</h2>
        <p className="note">Tick the words printed on the front of the pack. We compare them with the label.</p>
        <ClaimPicker picked={claims} onChange={setTicked} />
        {claims.includes('high-fibre') && (
          <div className="card">{number('fibre', `Fibre per 100 ${unit}`, 'g', fibre, setFibre)}</div>
        )}
      </section>

      <section className="stack">
        <h2 className="h2">Pack (optional)</h2>
        <div className="card">
          <label className="field">
            <span>Name</span>
            <input value={title} placeholder="To find it later" onChange={(e) => setTitle(e.target.value)} />
          </label>
          {number('packSize', 'Whole pack', unit, form.packSize, (packSize) => set({ packSize }))}
          {number('servingSize', 'One serving', unit, form.servingSize, (servingSize) => set({ servingSize }))}
        </div>
        <p className="note">The pack size lets us show the sugar and salt in the whole pack.</p>
      </section>

      {tried && blocker && (
        <p className="banner check" role="alert">
          {blocker}
        </p>
      )}
      {questions.length > 0 && (
        <p className="note">
          {questions.length} name{questions.length === 1 ? '' : 's'} left to confirm. You can go on: until you say yes,
          they are shown as not known and flag nothing.
        </p>
      )}
      {doubts.unsure.length + doubts.unread.length > 0 && (
        <p className="note">
          {doubts.unsure.length + doubts.unread.length} nutrition value
          {doubts.unsure.length + doubts.unread.length === 1 ? '' : 's'} left to compare with your pack. You can go on,
          but the results use what is in the boxes.
        </p>
      )}
      <button className="btn" onClick={finish}>
        See what it means
      </button>
      {start.photos.length > 0 && <p className="note">Photos stay on this device and are never saved.</p>}
    </div>
  );
}
