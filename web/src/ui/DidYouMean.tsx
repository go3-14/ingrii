import type { Suggestion } from '../matcher/near';

/** Asks about a name that looks misread. Nothing changes until the person answers. */
export function DidYouMean({
  printed,
  suggestion,
  onYes,
  onNo,
}: {
  printed: string;
  suggestion: Suggestion;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="card ask">
      <p>
        We read “{printed}”. Did you mean{' '}
        <b>
          {suggestion.name}
          {suggestion.code ? ` (${suggestion.code.slice(1)})` : ''}
        </b>
        ?
      </p>
      <div className="btnrow">
        <button className="btn" onClick={onYes}>
          Yes
        </button>
        <button className="btn ghost" onClick={onNo}>
          No, keep it
        </button>
      </div>
    </div>
  );
}
