import { Link } from 'react-router-dom';
import { useMemo, useRef, useState } from 'react';
import { ALLERGENS } from '../analysis/flags';
import { ALLERGEN_IDS, type AllergenId } from '../analysis/profile';
import { searchAdditives } from '../data/search';
import { useApp } from '../state/context';
import { CloseIcon } from '../ui/icons';
import { MAX_FILE, makeBackup, parseBackup } from '../state/backup';
import { saveScan } from '../state/history';
import { useScans } from '../state/useScans';
import { withAddition } from '../state/additions';
import { ScanList } from '../ui/ScanList';
import { YourItem } from '../ui/UnknownItem';
import { REPO } from '../report/report';
import { ThemePicker } from '../ui/ThemePicker';

export function MePage() {
  const { profile, setProfile, additions, setAdditions, index } = useApp();
  const { scans, failed, reload } = useScans();
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const suggestions = useMemo(() => (index && query.trim() ? searchAdditives(index, query, 6) : []), [index, query]);

  const toggleAllergen = (id: AllergenId) =>
    setProfile((p) => ({
      ...p,
      allergens: p.allergens.includes(id) ? p.allergens.filter((a) => a !== id) : [...p.allergens, id],
    }));
  const addAvoid = (code: string) => {
    setProfile((p) => (p.avoid.includes(code) ? p : { ...p, avoid: [...p.avoid, code] }));
    setQuery('');
    setAdding(false);
  };
  const removeAvoid = (code: string) => setProfile((p) => ({ ...p, avoid: p.avoid.filter((c) => c !== code) }));

  function exportAll() {
    const blob = new Blob([JSON.stringify(makeBackup(profile, additions, scans ?? []), null, 1)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ingrii-backup.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage('Your data is in ingrii-backup.json.');
  }
  /** Adds to what is here. Nothing already on the device is removed. */
  async function importAll(chosen: File | undefined) {
    if (!chosen) return;
    const backup = chosen.size <= MAX_FILE ? parseBackup(await chosen.text()) : null;
    if (!backup) return setMessage('That is not an Ingrii backup file.');
    setProfile((p) => ({
      avoid: [...new Set([...p.avoid, ...backup.profile.avoid])],
      allergens: [...new Set([...p.allergens, ...backup.profile.allergens])],
    }));
    setAdditions((l) => backup.additions.reduce(withAddition, l));
    try {
      // Oldest first, so the newest are kept if there are more than fit.
      for (const s of [...backup.scans].sort((a, b) => a.createdAt - b.createdAt)) await saveScan(s);
      setMessage(
        `Added ${backup.scans.length} scan${backup.scans.length === 1 ? '' : 's'}, your lists and your notes.`,
      );
    } catch {
      setMessage('Your lists and notes were added, but this browser blocks saving scans.');
    }
    await reload();
  }

  return (
    <div className="page wide">
      <h1 className="title">Me</h1>
      <div className="cols">
        <div className="colstack">
          <section>
            <h2 className="h2 gap">Saved scans</h2>
            {scans && scans.length > 0 ? (
              <ScanList scans={scans.slice(0, 3)} />
            ) : (
              <p className="empty card">
                {failed ? "Can't open saved scans in this browser." : scans ? 'Nothing saved yet.' : 'Loading…'}
              </p>
            )}
            {scans && scans.length > 0 && (
              <Link className="btn ghost gap-top" to="/me/scans">
                All saved scans
              </Link>
            )}
          </section>

          <section>
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Allergens to flag
            </h2>
            <div className="chips">
              {ALLERGEN_IDS.map((id) => (
                <button
                  key={id}
                  className={`chip${profile.allergens.includes(id) ? ' on' : ''}`}
                  aria-pressed={profile.allergens.includes(id)}
                  onClick={() => toggleAllergen(id)}
                >
                  {ALLERGENS[id].label}
                </button>
              ))}
            </div>
            <p className="note" style={{ marginTop: 8 }}>
              Matched by keyword in the scanned text. Always read the label yourself.
            </p>
          </section>

          <section>
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Additives to flag
            </h2>
            <div className="chips">
              {profile.avoid.map((code) => (
                <button
                  key={code}
                  className="chip avoid"
                  onClick={() => removeAvoid(code)}
                  aria-label={`Remove ${code} from avoid list`}
                >
                  {code} {index?.byCode.get(code)?.name} <CloseIcon size={14} />
                </button>
              ))}
              {!adding && (
                <button className="chip add" onClick={() => setAdding(true)}>
                  + Add
                </button>
              )}
            </div>
            {adding && (
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label className="search">
                  <input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="E-number or name"
                    aria-label="Find an additive to avoid"
                  />
                  <button
                    className="iconbtn"
                    onClick={() => {
                      setAdding(false);
                      setQuery('');
                    }}
                    aria-label="Cancel"
                  >
                    <CloseIcon size={20} />
                  </button>
                </label>
                {suggestions.length > 0 && (
                  <div className="suggest">
                    {suggestions.map((a) => (
                      <button key={a.code} onClick={() => addAvoid(a.code)}>
                        {a.code} · {a.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
        <div className="colstack">
          <section>
            <h2 className="h2 gap">Added by you</h2>
            {additions.length === 0 ? (
              <p className="empty card">When a label has an ingredient we don’t know, you can add your own note.</p>
            ) : (
              <div className="card">
                {additions.map((a) => (
                  <YourItem key={a.name} addition={a} />
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="h2" style={{ marginBottom: 8 }}>
              Theme
            </h2>
            <ThemePicker />
          </section>

          <section className="stack">
            <h2 className="h2">Your data</h2>
            <p className="note">Everything stays on this device. A backup file lets you move it to another one.</p>
            <div className="btnrow">
              <button className="btn ghost" onClick={exportAll} disabled={scans === null}>
                Export
              </button>
              <button className="btn ghost" onClick={() => file.current?.click()}>
                Import
              </button>
            </div>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                void importAll(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {message && (
              <p className="note" role="status">
                {message}
              </p>
            )}
          </section>

          <div className="card">
            <div className="kv">
              <span>Language</span>
              <span>English</span>
            </div>
            <div className="kv">
              <span>Additive data</span>
              <span>
                {index?.india ? `${index.india.additives.length} from FSSAI, ${index.india.dataVersion}` : 'Loading…'}
              </span>
            </div>
          </div>
          <p className="note">
            <Link to="/privacy">Privacy</Link> and{' '}
            <a href={`${REPO}/issues`} target="_blank" rel="noopener noreferrer">
              reported mistakes
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
