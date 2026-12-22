import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { flagAdditive } from '../analysis/flags';
import { jobsOf } from '../data/index';
import { searchAdditives } from '../data/search';
import { findAdditives } from '../matcher/matcher';
import { SOURCE_LABEL, useApp } from '../state/context';
import { clearScans, deleteScan, listScans, type SavedScan } from '../state/history';
import { Tag } from '../ui/Tag';
import { SearchIcon, TrashIcon } from '../ui/icons';

const QUICK = ['E102', 'E471', 'E621', 'Carmine'];
const when = (t: number) =>
  new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function HistoryPage() {
  const { index, profile, setScan } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  const [scans, setScans] = useState<SavedScan[] | null>(null);
  const [error, setError] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listScans()
      .then(setScans)
      .catch(() => {
        setScans([]);
        setError(true);
      });
  }, []);
  useEffect(() => {
    if ((location.state as { focusSearch?: boolean } | null)?.focusSearch) input.current?.focus();
  }, [location.state]);

  const hits = useMemo(() => (index ? searchAdditives(index, query) : []), [index, query]);
  const flagsFor = useMemo(() => {
    const map = new Map<string, number>();
    if (index) {
      for (const s of scans ?? []) {
        const n = findAdditives(s.text, index).additives.filter(
          (a) => flagAdditive(a, profile).level !== 'none',
        ).length;
        map.set(s.id, n);
      }
    }
    return map;
  }, [scans, index, profile]);

  const open = (s: SavedScan) => {
    setScan({
      source: s.source,
      title: s.title,
      text: s.text,
      nutrition: s.nutrition ?? null,
      pack: s.pack ?? {},
      photos: [],
      savedId: s.id,
    });
    navigate('/results');
  };
  const remove = async (id: string) => {
    await deleteScan(id);
    setScans((list) => (list ?? []).filter((s) => s.id !== id));
  };
  const clearAll = async () => {
    if (!confirmClear) return setConfirmClear(true);
    await clearScans();
    setScans([]);
    setConfirmClear(false);
  };

  return (
    <div className="page">
      <h1 className="title">History</h1>
      <label className="search">
        <SearchIcon size={20} />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search E-number or name"
          aria-label="Search additives"
        />
      </label>
      <div className="chips">
        {QUICK.map((q) => (
          <button key={q} className="chip" onClick={() => setQuery(q)}>
            {q}
          </button>
        ))}
      </div>

      {query.trim() ? (
        <section aria-label="Search results" className="rows">
          {!index && <p className="empty">Loading additive data…</p>}
          {index && hits.length === 0 && <p className="empty card">Nothing found for “{query.trim()}”.</p>}
          {hits.map((a) => (
            <Link key={a.code} to={`/additive/${a.code}`} className="row">
              <span className="code">{a.code}</span>
              <span className="grow">
                <span className="name">{a.name}</span>
                <span className="sub">{jobsOf(a)}</span>
              </span>
              <Tag level={flagAdditive(a, profile).level} />
            </Link>
          ))}
        </section>
      ) : (
        <section aria-label="Recent scans" className="rows">
          <h2 className="h2">Recent scans</h2>
          {scans === null && <p className="empty">Loading…</p>}
          {scans?.length === 0 && (
            <p className="empty card">
              {error
                ? "Can't open saved scans in this browser."
                : 'No saved scans yet. Scan or type a label, then tap “Save to history”.'}
            </p>
          )}
          {scans?.map((s) => {
            const n = flagsFor.get(s.id) ?? 0;
            return (
              <div key={s.id} className="row wrap">
                <button className="rowmain" onClick={() => open(s)}>
                  <span className="grow">
                    <span className="name">{s.title}</span>
                    <span className="sub">
                      {SOURCE_LABEL[s.source]} · {when(s.createdAt)}
                    </span>
                  </span>
                  <span className={`tag ${n ? 'check' : 'none'}`}>{n ? `${n} to check` : 'No flags'}</span>
                </button>
                <button className="iconbtn" onClick={() => void remove(s.id)} aria-label={`Delete ${s.title}`}>
                  <TrashIcon size={20} />
                </button>
              </div>
            );
          })}
          {scans && scans.length > 1 && (
            <Link className="btn ghost" to="/compare">
              Compare two packs
            </Link>
          )}
          <p className="note">Saved on this device only. Photos are never saved.</p>
          {scans && scans.length > 0 && (
            <button className="btn ghost" onClick={() => void clearAll()}>
              {confirmClear ? 'Tap again to delete everything' : 'Clear history'}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
