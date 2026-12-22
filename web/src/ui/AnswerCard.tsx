import { useState } from 'react';
import { parseAmount } from '../nutrition/form';
import type { PlainAnswer } from '../nutrition/answer';
import type { Portion } from '../nutrition/summary';

const NAME = { pack: 'Whole pack', serving: 'One serving' } as const;
/** More than this in one go is a typing slip. */
const MOST = 5000;

/** The first thing on the results page: what is in the amount the person will eat. */
export function AnswerCard({
  answer,
  portions,
  portion,
  unit,
  onPortion,
}: {
  answer: PlainAnswer;
  portions: Exclude<Portion, number>[];
  portion: Portion;
  unit: 'g' | 'ml';
  onPortion: (p: Portion) => void;
}) {
  const [own, setOwn] = useState<string | null>(null);
  const amount = own === null ? null : parseAmount(own);
  const wrong = own !== null && own.trim() !== '' && (!amount || amount > MOST);
  function type(text: string) {
    setOwn(text);
    const n = parseAmount(text);
    if (n && n <= MOST) onPortion(n);
  }
  return (
    <section className="card answer" aria-label="In the amount you eat">
      <div aria-live="polite">
        <h2>{answer.title}</h2>
        {answer.lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
        {answer.also.length > 0 && (
          <ul>
            {answer.also.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        {answer.missing.length > 0 && (
          <p className="note">Not counted, because we have no number for it: {answer.missing.join(', ')}.</p>
        )}
      </div>
      <div className="answer-pick">
        <span id="how-much">How much will you eat?</span>
        <div className="chips" role="group" aria-labelledby="how-much">
          {portions.map((p) => {
            const on = own === null && portion === p;
            return (
              <button
                key={p}
                className={`chip${on ? ' on' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  setOwn(null);
                  onPortion(p);
                }}
              >
                {p === '100' ? `100 ${unit}` : NAME[p]}
              </button>
            );
          })}
          {portions.includes('100') && (
            <button
              className={`chip${own !== null ? ' on' : ''}`}
              aria-pressed={own !== null}
              onClick={() => setOwn((o) => o ?? '')}
            >
              Other amount
            </button>
          )}
        </div>
        {own !== null && (
          <label className="own">
            <input
              autoFocus
              inputMode="decimal"
              value={own}
              onChange={(e) => type(e.target.value)}
              aria-invalid={wrong}
              aria-label={`Amount in ${unit}`}
            />
            {unit}
          </label>
        )}
        {wrong && <p className="note">Type a number up to {MOST}, such as 50.</p>}
      </div>
    </section>
  );
}
