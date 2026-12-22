import { useMemo } from 'react';
import { CLAIMS, CLAIM_SOURCES, checkClaim, type ClaimAnswer, type ClaimId } from '../claims/claims';
import type { AdditiveIndex } from '../data/index';
import type { CurrentScan } from '../state/context';
import { ClaimPicker } from './ClaimPicker';

const ANSWER: Record<ClaimAnswer, { text: string; tone: 'check' | 'none' }> = {
  agrees: { text: 'Label agrees', tone: 'none' },
  mismatch: { text: 'Label does not match', tone: 'check' },
  'cannot-tell': { text: 'Cannot tell from the label', tone: 'none' },
};

function ClaimCard({ id, scan, index }: { id: ClaimId; scan: CurrentScan; index: AdditiveIndex }) {
  const rule = CLAIMS[id];
  const finding = useMemo(() => checkClaim(id, scan, index), [id, scan, index]);
  const answer = ANSWER[finding.answer];
  return (
    <article className="card claimbox">
      <h3>“{rule.name}”</h3>
      <span className={`tag ${answer.tone}`}>{answer.text}</span>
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
        <details className="claimrule">
          <summary>FSSAI’s rule</summary>
          {rule.statements.map((s) => (
            <div key={s.ref + s.text}>
              <p>{s.text}</p>
              <p className="note">
                “{s.evidence}” {s.ref},{' '}
                <a href={CLAIM_SOURCES[s.source].url} target="_blank" rel="noopener noreferrer">
                  {CLAIM_SOURCES[s.source].title}
                </a>
                , checked {CLAIM_SOURCES[s.source].checked}.
                {CLAIM_SOURCES[s.source].note ? ` ${CLAIM_SOURCES[s.source].note}` : ''}
              </p>
            </div>
          ))}
        </details>
      )}
      {finding.limits.map((l) => (
        <p key={l} className="note">
          {l}
        </p>
      ))}
    </article>
  );
}

/** One card for each claim the person ticked, with the label's own facts and the rule. */
export function ClaimCheck({
  scan,
  index,
  onChange,
}: {
  scan: CurrentScan;
  index: AdditiveIndex;
  onChange: (claims: ClaimId[]) => void;
}) {
  const picked = scan.claims ?? [];
  return (
    <section aria-label="Claims on the front of the pack" className="claimcheck">
      {picked.map((id) => (
        <ClaimCard key={id} id={id} scan={scan} index={index} />
      ))}
      {picked.length > 0 && (
        <p className="note">
          Each answer compares the claim with the text and numbers you confirmed, and nothing else. The wording is a
          draft that nobody has reviewed yet.
        </p>
      )}
      <h2 className="h2 hue-coral">What does the front say?</h2>
      <p className="note">Tick the words printed on the front of the pack.</p>
      <ClaimPicker picked={picked} onChange={onChange} />
    </section>
  );
}
