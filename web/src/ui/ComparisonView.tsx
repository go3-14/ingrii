import type { Comparison, NamedAdditive } from '../compare/types';
import { formatGrams } from '../compare/compare';
import { US_COLOURS_SOURCE } from '../data/usColours';

export interface Side {
  title: string;
  /** "India, checked 2026-12-19". */
  subtitle?: string;
}

const amount = (n: number | null) => (n === null ? 'Not listed' : formatGrams(n));

function Colours({ list, names, unmatched }: { list: NamedAdditive[]; names: string[]; unmatched: boolean }) {
  if (list.length === 0 && names.length === 0) {
    return (
      <span className="cmp-missing">
        {unmatched ? 'The label mentions colour, but we could not match it' : 'None found in our data'}
      </span>
    );
  }
  return (
    <>
      {list.map((c) => (
        <span key={c.code} className="cmp-line">
          {c.code} {c.name}
        </span>
      ))}
      {names.map((n) => (
        <span key={n} className="cmp-line">
          {n} <span className="cmp-missing">(named on the label, not in our data)</span>
        </span>
      ))}
    </>
  );
}

/** Two packs side by side, per 100 g or ml. States what differs and never says which is better. */
export function ComparisonView({ a, b, result }: { a: Side; b: Side; result: Comparison }) {
  const { mainIngredient: main } = result;
  return (
    <div className="cmp">
      {result.warnings.map((w) => (
        <p key={w} className="cmp-warning">
          {w}
        </p>
      ))}
      <div className="cmp-grid cmp-head" role="row">
        <span />
        {[a, b].map((s) => (
          <span key={s.title} role="columnheader">
            <strong>{s.title}</strong>
            {s.subtitle && <small>{s.subtitle}</small>}
          </span>
        ))}
      </div>

      <h2 className="h2">Per 100 g or 100 ml, biggest difference first</h2>
      <div className="cmp-table" role="table" aria-label="Nutrition per 100 g or ml">
        {result.rows.map((r) => (
          <div key={r.key} className="cmp-grid" role="row">
            <span className="cmp-label" role="rowheader">
              {r.label}
              {r.same && <small className="cmp-same">Same</small>}
            </span>
            <span role="cell" className={r.a === null ? 'cmp-missing' : ''}>
              {amount(r.a)}
            </span>
            <span role="cell" className={r.b === null ? 'cmp-missing' : ''}>
              {amount(r.b)}
            </span>
          </div>
        ))}
      </div>

      <h2 className="h2">Ingredients</h2>
      <div className="cmp-table">
        <div className="cmp-grid" role="row">
          <span className="cmp-label" role="rowheader">
            First ingredient
            {main.same !== null && (
              <small className={main.same ? 'cmp-same' : 'cmp-diff'}>{main.same ? 'Same' : 'Differs'}</small>
            )}
          </span>
          <span role="cell" className={main.a ? '' : 'cmp-missing'}>
            {main.a ?? 'Not listed'}
          </span>
          <span role="cell" className={main.b ? '' : 'cmp-missing'}>
            {main.b ?? 'Not listed'}
          </span>
        </div>
        <div className="cmp-grid" role="row">
          <span className="cmp-label" role="rowheader">
            Colours
          </span>
          <span role="cell">
            <Colours list={result.colours.a} names={result.colourNames.a} unmatched={result.colourUnmatched.a} />
          </span>
          <span role="cell">
            <Colours list={result.colours.b} names={result.colourNames.b} unmatched={result.colourUnmatched.b} />
          </span>
        </div>
      </div>
      <p className="note">
        Amounts are worked out from what each label prints. “Same” means within 0.1 g, or within 0.01 g for salt. “Not
        listed” means the label or reading did not give it, not that it is zero. Colours are those in our additive data
        and those the label names as colours, so a colour that neither names may be missing. US names such as “Yellow 6”
        are matched using{' '}
        <a href={US_COLOURS_SOURCE.url} target="_blank" rel="noopener noreferrer">
          the US FDA’s list
        </a>
        . This shows what differs. It does not say that one pack is better, cheaper or of lower quality: a label cannot
        show that.
      </p>
    </div>
  );
}
