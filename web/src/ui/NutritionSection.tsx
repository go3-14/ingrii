import type { Level } from '../nutrition/facts';
import { DAILY_SOURCE, HIGH_LIMITS_SOURCE } from '../nutrition/limits';
import type { NutritionSummary } from '../nutrition/summary';

const LEVEL: Record<Level, string> = { low: 'Low', medium: 'Medium', high: 'High' };

export function NutritionSection({ summary }: { summary: NutritionSummary }) {
  return (
    <section>
      <h2 className="h2 hue-violet" style={{ marginBottom: 8 }}>
        Nutrition in {summary.scope}
      </h2>
      <div className="card tint-3">
        {summary.rows.map((r) => (
          <div key={r.key} className="nutrient">
            <span className="grow">
              <b>{r.name}</b>
              {r.detail && <small>{r.detail}</small>}
            </span>
            {r.level && <span className={`tag ${r.level === 'high' ? 'check' : 'none'}`}>{LEVEL[r.level]}</span>}
            <span className={r.amount ? 'amount' : 'amount missing'}>{r.amount ?? 'Not listed'}</span>
          </div>
        ))}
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
