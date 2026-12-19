import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { comparePacks } from '../compare/compare';
import { ALL_PAIRS, type ProductPair } from '../compare/pairs';
import type { ComparedPack } from '../compare/types';
import { useApp } from '../state/context';
import { listScans, type SavedScan } from '../state/history';
import { ComparisonView } from '../ui/ComparisonView';
import { BackIcon } from '../ui/icons';

const MATCH_LABEL: Record<ProductPair['match'], string> = {
  same: 'Same product, confirmed',
  closest: 'Closest match, not confirmed as the same product',
};

const fromScan = (s: SavedScan): ComparedPack => ({
  name: s.title || 'Saved scan',
  text: s.text,
  nutrition: s.nutrition ?? null,
  pack: s.pack ?? {},
});

function PairView({ pair }: { pair: ProductPair }) {
  const { index } = useApp();
  const result = useMemo(() => (index ? comparePacks(pair.india, pair.abroad, index) : null), [index, pair]);
  if (!result) return <div className="center">Loading additive data…</div>;
  const side = (p: ProductPair['india']) => ({ title: p.name, subtitle: `${p.country}, checked ${p.checkedOn}` });
  return (
    <>
      <p className="note">
        {pair.example ? 'These packs are made up, to show how the comparison works. ' : ''}
        {MATCH_LABEL[pair.match]}.
      </p>
      <ComparisonView a={side(pair.india)} b={side(pair.abroad)} result={result} />
    </>
  );
}

function ScansPicker() {
  const { index } = useApp();
  const [scans, setScans] = useState<SavedScan[] | null>(null);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  useEffect(() => {
    listScans()
      .then(setScans)
      .catch(() => setScans([]));
  }, []);
  const a = scans?.find((s) => s.id === first);
  const b = scans?.find((s) => s.id === second);
  const result = useMemo(() => (index && a && b ? comparePacks(fromScan(a), fromScan(b), index) : null), [index, a, b]);

  if (scans === null) return <p className="empty">Loading…</p>;
  if (scans.length < 2) {
    return <p className="empty card">Save two scans to history first, then pick them here.</p>;
  }
  const pick = (label: string, value: string, set: (v: string) => void) => (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>
        <option value="">Choose a saved scan</option>
        {scans.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title || 'Saved scan'} ({new Date(s.createdAt).toLocaleDateString()})
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {pick('First pack', first, setFirst)}
      {pick('Second pack', second, setSecond)}
      {a && b && first === second && <p className="note">That is the same scan twice. Choose two different ones.</p>}
      {result && a && b && first !== second && (
        <ComparisonView a={{ title: fromScan(a).name }} b={{ title: fromScan(b).name }} result={result} />
      )}
    </>
  );
}

export function ComparePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const pair = id ? ALL_PAIRS.find((p) => p.id === id) : undefined;
  if (id && !pair) return <Navigate to="/compare" replace />;
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => (id ? navigate('/compare') : navigate(-1))} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">{pair ? 'Compare' : 'Compare packs'}</h1>
      {pair ? (
        <PairView pair={pair} />
      ) : (
        <>
          <h2 className="h2">India and abroad</h2>
          <p className="note">
            No pair has been checked against photos of both packs yet, so only made-up examples are shown.
          </p>
          <div className="rows">
            {ALL_PAIRS.map((p) => (
              <button key={p.id} className="row" onClick={() => navigate(`/compare/${p.id}`)}>
                <span className="grow">
                  <span className="name">{p.india.name.replace(/\s*\([^)]*\)$/, '')}</span>
                  <span className="sub">
                    {p.india.country} and {p.abroad.country}
                    {p.example ? ' · made-up example' : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <h2 className="h2">Two of your saved scans</h2>
          <ScansPicker />
        </>
      )}
    </div>
  );
}
