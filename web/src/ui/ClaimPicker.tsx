import { useState } from 'react';
import { CLAIMS, CLAIM_IDS, type ClaimId } from '../claims/claims';

/** The claims most often printed on Indian packs. The rest are behind "Show all claims". */
const FIRST: ClaimId[] = [
  'whole-wheat',
  'real-fruit',
  'no-added-sugar',
  'no-preservatives',
  'zero-trans-fat',
  'natural',
];

/** "What does the front say?" The person ticks what is printed there. */
export function ClaimPicker({ picked, onChange }: { picked: ClaimId[]; onChange: (next: ClaimId[]) => void }) {
  const [all, setAll] = useState(false);
  const shown = CLAIM_IDS.filter((id) => all || FIRST.includes(id) || picked.includes(id));
  return (
    <>
      <div className="chips" role="group" aria-label="Claims on the front of the pack">
        {shown.map((id) => (
          <button
            key={id}
            className={`chip${picked.includes(id) ? ' on' : ''}`}
            aria-pressed={picked.includes(id)}
            onClick={() => onChange(CLAIM_IDS.filter((x) => (x === id ? !picked.includes(x) : picked.includes(x))))}
          >
            {CLAIMS[id].name}
          </button>
        ))}
      </div>
      {!all && (
        <button className="btn ghost" onClick={() => setAll(true)}>
          Show all claims
        </button>
      )}
    </>
  );
}
