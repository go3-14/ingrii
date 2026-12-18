import { useMemo, useState } from 'react';
import { Navigate, Outlet, useMatch, useNavigate, Link } from 'react-router-dom';
import { findAllergens, flagAdditive, type FlagLevel } from '../analysis/flags';
import { findAdditives } from '../matcher/matcher';
import { useApp } from '../state/context';
import { saveScan } from '../state/history';
import { Highlighted } from '../ui/Highlighted';
import { Tag } from '../ui/Tag';
import { AlertIcon, BackIcon, CloseIcon, ShareIcon } from '../ui/icons';

const ORDER: Record<FlagLevel, number> = { avoid: 0, check: 1, none: 2 };

export function ResultsPage() {
  const { scan, setScan, index, dataError, profile } = useApp();
  const navigate = useNavigate();
  const open = useMatch('/results/:code');
  const [toast, setToast] = useState<string | null>(null);

  const result = useMemo(() => (scan && index ? findAdditives(scan.text, index) : null), [scan, index]);
  const rows = useMemo(
    () =>
      (result?.additives ?? [])
        .map((additive) => ({ additive, flag: flagAdditive(additive, profile) }))
        .sort((a, b) => ORDER[a.flag.level] - ORDER[b.flag.level]),
    [result, profile],
  );
  const allergens = useMemo(() => (scan ? findAllergens(scan.text, profile.allergens) : []), [scan, profile.allergens]);

  if (!scan) return <Navigate to="/" replace />;
  if (dataError) return <div className="center">{dataError}</div>;
  if (!index || !result) return <div className="center">Loading additive data…</div>;

  const avoid = rows.filter((r) => r.flag.level === 'avoid').length;
  const check = rows.filter((r) => r.flag.level === 'check').length;
  const flagged = avoid + check;
  const headline =
    rows.length === 0
      ? 'No additives found'
      : flagged > 0
        ? `${flagged} of ${rows.length} additive${rows.length === 1 ? '' : 's'} need a look`
        : `${rows.length} additive${rows.length === 1 ? '' : 's'} found, none flagged for you`;

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2500);
  };
  async function share() {
    const list = rows.map((r) => `${r.additive.code} ${r.additive.name}`).join(', ') || 'no additives found';
    const text = `Ingrii: ${scan?.title}. ${list}.`;
    try {
      if (navigator.share) await navigator.share({ title: 'Ingrii', text });
      else {
        await navigator.clipboard.writeText(text);
        say('Copied to clipboard');
      }
    } catch {
      /* the user closed the share sheet */
    }
  }
  async function save() {
    if (!scan || scan.savedId) return;
    const id = crypto.randomUUID();
    try {
      await saveScan({ id, createdAt: Date.now(), source: scan.source, title: scan.title, text: scan.text });
      setScan({ ...scan, savedId: id });
      say('Saved to history');
    } catch {
      say("Couldn't save: storage is blocked in this browser");
    }
  }

  return (
    <div className={`split${open ? ' has-detail' : ''}`}>
      <section className="split-list" aria-label="Scan results">
        <div className="head">
          <div className="bar-row">
            <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
              <BackIcon />
            </button>
            <span>{scan.source === 'barcode' ? 'Barcode' : 'Label scan'}</span>
            <button className="iconbtn" onClick={() => void share()} aria-label="Share result">
              <ShareIcon size={22} />
            </button>
          </div>
          <h1>{headline}</h1>
          {scan.source === 'barcode' && <div style={{ fontSize: 14, color: '#b9cec3' }}>{scan.title}</div>}
          {(avoid > 0 || check > 0 || allergens.length > 0) && (
            <div className="chips">
              {avoid > 0 && (
                <span className="tag avoid">
                  <CloseIcon size={14} /> {avoid} on your avoid list or not halal
                </span>
              )}
              {check > 0 && (
                <span className="tag check">
                  <AlertIcon size={14} /> {check} to check
                </span>
              )}
              {allergens.length > 0 && (
                <span className="tag check">
                  <AlertIcon size={14} /> Mentions {allergens.map((a) => a.label.toLowerCase()).join(', ')}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="body">
          {rows.length === 0 && (
            <p className="empty card">
              No known additives were found in this text. Check the text below, or search a code by hand.
            </p>
          )}
          <div className="rows">
            {rows.map(({ additive: a, flag }) => (
              <Link key={a.code} to={`/results/${a.code}`} className="row">
                <span className="code">{a.code}</span>
                <span className="grow">
                  <span className="name">{a.name}</span>
                  <span className="sub">{[a.type, flag.reasons[0]].filter(Boolean).join(' · ')}</span>
                </span>
                <Tag level={flag.level} />
              </Link>
            ))}
          </div>

          {result.unknownCodes.length > 0 && (
            <p className="note">
              Not in our data yet: {result.unknownCodes.join(', ')}. Check the spelling or search for it.
            </p>
          )}
          {allergens.length > 0 && (
            <p className="note">
              Allergen words found on the label: {allergens.map((a) => `${a.label} (“${a.word}”)`).join(', ')}. This is
              a keyword search of the scanned text, so always read the label yourself.
            </p>
          )}

          <details className="card">
            <summary>Text we read</summary>
            <p className="label-text">
              <Highlighted text={scan.text} matches={result.matches} />
            </p>
          </details>
          <p className="note">Information, not medical advice. Tap an additive to see what the data says about it.</p>
        </div>

        <div className="actions">
          <button className="btn" onClick={() => void save()} disabled={Boolean(scan.savedId)}>
            {scan.savedId ? 'Saved to history' : 'Save to history'}
          </button>
        </div>
      </section>

      <section className="split-detail">
        {open ? <Outlet /> : <div className="placeholder">Select an additive to see its details</div>}
      </section>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
