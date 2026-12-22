import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { comparePacks } from '../compare/compare';
import type { ComparedPack } from '../compare/types';
import { useApp } from '../state/context';
import type { SavedScan } from '../state/history';
import { useScans } from '../state/useScans';
import { ComparisonView } from '../ui/ComparisonView';
import { BackIcon } from '../ui/icons';

/** The scan that is open, which may not be saved. */
const OPEN = 'open';

const toPack = (s: Pick<SavedScan, 'title' | 'text' | 'nutrition' | 'pack'>): ComparedPack => ({
  name: s.title || 'Saved scan',
  text: s.text,
  nutrition: s.nutrition ?? null,
  pack: s.pack ?? {},
});

/** Two of the person's own scans side by side. Starts with the open one. */
export function CompareScansPage() {
  const navigate = useNavigate();
  const { index, scan } = useApp();
  const { scans, failed } = useScans();
  const [first, setFirst] = useState(scan ? (scan.savedId ?? OPEN) : '');
  const [second, setSecond] = useState('');

  const options = useMemo(
    () => [
      ...(scan && !scan.savedId ? [{ id: OPEN, label: `${scan.title || 'This pack'} (open now)`, from: scan }] : []),
      ...(scans ?? []).map((s) => ({
        id: s.id,
        label: `${s.title || 'Saved scan'} (${new Date(s.createdAt).toLocaleDateString()})`,
        from: s,
      })),
    ],
    [scan, scans],
  );
  const a = options.find((o) => o.id === first);
  const b = options.find((o) => o.id === second);
  const result = useMemo(
    () => (index && a && b && a !== b ? comparePacks(toPack(a.from), toPack(b.from), index) : null),
    [index, a, b],
  );

  const pick = (label: string, value: string, other: string, set: (v: string) => void) => (
    <label className="pick">
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Choose a pack</option>
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.id === other}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">Compare two packs</h1>
      {scans === null ? (
        <p className="empty">Loading…</p>
      ) : options.length < 2 ? (
        <div className="empty card">
          <p>
            {failed
              ? "Can't open saved scans in this browser."
              : 'You need two packs. Save this one, then scan and save another.'}
          </p>
          <Link className="btn" to="/">
            Scan a pack
          </Link>
        </div>
      ) : (
        <>
          {pick('First pack', first, second, setFirst)}
          {pick('Second pack', second, first, setSecond)}
          {result && a && b && (
            <ComparisonView a={{ title: toPack(a.from).name }} b={{ title: toPack(b.from).name }} result={result} />
          )}
        </>
      )}
    </div>
  );
}
