import type { Level } from '../nutrition/facts';
import { DAILY_SOURCE, HIGH_LIMITS_SOURCE } from '../nutrition/limits';
import type { NutritionSummary, SummaryRow } from '../nutrition/summary';
import { TERMS } from '../nutrition/terms';

const LEVEL: Record<Level, string> = { low: 'Low', medium: 'Medium', high: 'High' };

function Line({ row: r }: { row: SummaryRow }) {
  return (
    <>
      <span className="grow">
        <b>{r.name}</b>
        {r.detail && <small>{r.detail}</small>}
      </span>
      {r.level && <span className={`tag ${r.level === 'high' ? 'check' : 'none'}`}>{LEVEL[r.level]}</span>}
      <span className={r.amount ? 'amount' : 'amount missing'}>{r.amount ?? 'Not listed'}</span>
    </>
  );
}

export function NutritionSection({
  summary,
  onPack,
}: {
  summary: NutritionSummary;
  /** How this pack's numbers fit together, for one row. */
  onPack: (key: string) => string[];
}) {
  return (
    <section>
      <h2 className="h2 hue-violet" style={{ marginBottom: 8 }}>
        Nutrition in {summary.scope}
      </h2>
      <p className="note hint">Tap a line to see what it means on this pack.</p>
      <div className="card tint-3">
        {summary.rows.map((r) => {
          const term = TERMS[r.key];
          const lines = onPack(r.key);
          if (!term && !lines.length) {
            return (
              <div key={r.key} className="nutrient">
                <Line row={r} />
              </div>
            );
          }
          return (
            <details key={r.key} className="nutrient-more">
              <summary className="nutrient">
                <Line row={r} />
              </summary>
              <div className="nutrient-why">
                {term && <p>{term.text}</p>}
                {lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
                {term && (
                  <p className="note">
                    FSSAI, {term.ref}: “{term.evidence}”
                  </p>
                )}
              </div>
            </details>
          );
        })}
      </div>
      {summary.problems.map((p) => (
        <p key={p} className="note" style={{ marginTop: 8 }}>
          {p} Values that can't be true are left out.
        </p>
      ))}
      <p className="note" style={{ marginTop: 8 }}>
        High, medium and low use{' '}
        <a href={HIGH_LIMITS_SOURCE.url} target="_blank" rel="noopener noreferrer">
          UK limits
        </a>
        , because India has not set its own yet. “An adult's day” uses{' '}
        <a href={DAILY_SOURCE.url} target="_blank" rel="noopener noreferrer">
          FSSAI's daily amounts
        </a>
        . Salt is worked out from sodium, and teaspoons are rough.
      </p>
    </section>
  );
}
