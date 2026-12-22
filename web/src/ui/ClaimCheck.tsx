import { useMemo, useState } from 'react';
import {
  CLAIMS,
  CLAIM_IDS,
  CLAIM_SOURCES,
  checkClaim,
  detectClaims,
  type ClaimId,
  type ClaimStatus,
} from '../claims/claims';
import type { CurrentScan } from '../state/context';

const STATUS: Record<ClaimStatus, string> = {
  found: 'On the label',
  'not-found': 'Not found on the label',
  'cannot-tell': 'Can’t tell from a label',
};

/** Pick the claim on the front of the pack and see the rule and the label’s facts side by side. */
export function ClaimCheck({ scan }: { scan: CurrentScan }) {
  const onLabel = useMemo(() => detectClaims(scan.text), [scan.text]);
  const [picked, setPicked] = useState<ClaimId | null>(onLabel[0] ?? null);
  const finding = useMemo(
    () => (picked ? checkClaim(picked, { text: scan.text, nutrition: scan.nutrition, pack: scan.pack }) : null),
    [picked, scan],
  );
  const rule = picked ? CLAIMS[picked] : null;

  return (
    <section aria-label="Check a claim" className="claimcheck">
      <h2 className="h2 hue-coral">Check a claim on the front of the pack</h2>
      <p className="note">Pick the words printed on the front. The label’s own facts appear beside the rule.</p>
      <div className="chips">
        {CLAIM_IDS.map((id) => (
          <button
            key={id}
            className={`chip${picked === id ? ' on' : ''}`}
            aria-pressed={picked === id}
            onClick={() => setPicked(picked === id ? null : id)}
          >
            {CLAIMS[id].name}
            {onLabel.includes(id) ? ' · on this label' : ''}
          </button>
        ))}
      </div>
      {finding && rule && (
        <div className="card claimbox">
          <span className="tag none">{STATUS[finding.status]}</span>
          <p>{finding.headline}</p>
          <dl className="claimfacts">
            {finding.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
          {rule.statements.length > 0 && (
            <>
              <h3 className="h2">What FSSAI’s rules say</h3>
              {rule.statements.map((s) => (
                <div key={s.ref + s.text} className="claimrule">
                  <p>{s.text}</p>
                  <details>
                    <summary>Source</summary>
                    <p className="note">
                      {s.ref}. The regulation says: “{s.evidence}”{' '}
                      <a href={CLAIM_SOURCES[s.source].url} target="_blank" rel="noopener noreferrer">
                        {CLAIM_SOURCES[s.source].title}
                      </a>
                      , checked {CLAIM_SOURCES[s.source].checked}.
                    </p>
                  </details>
                </div>
              ))}
            </>
          )}
          {finding.limits.map((l) => (
            <p key={l} className="note">
              {l}
            </p>
          ))}
          <p className="note">
            This shows facts beside a rule. It does not say whether a claim is right. Draft wording, not yet reviewed.
          </p>
        </div>
      )}
    </section>
  );
}
