import { useNavigate } from 'react-router-dom';
import { SOURCE_LABEL, useApp } from '../state/context';
import type { SavedScan } from '../state/history';
import { TrashIcon } from './icons';

const when = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

/** Saved scans. Opening one works everything out again with today's data. */
export function ScanList({ scans, onDelete }: { scans: SavedScan[]; onDelete?: (id: string) => void }) {
  const { setScan } = useApp();
  const navigate = useNavigate();
  const open = (s: SavedScan) => {
    setScan({
      source: s.source,
      title: s.title,
      text: s.text,
      nutrition: s.nutrition ?? null,
      pack: s.pack ?? {},
      kept: s.kept,
      claims: s.claims,
      fibre: s.fibre,
      photos: [],
      savedId: s.id,
    });
    navigate('/results/ingredients');
  };
  return (
    <div className="card">
      {scans.map((s) => (
        <div key={s.id} className="scanrow">
          <button onClick={() => open(s)}>
            <b>{s.title}</b>
            <span className="note">
              {when(s.createdAt)}
              {s.title === SOURCE_LABEL[s.source] ? '' : `, ${SOURCE_LABEL[s.source].toLowerCase()}`}
            </span>
          </button>
          {onDelete && (
            <button className="iconbtn" onClick={() => onDelete(s.id)} aria-label={`Delete ${s.title}`}>
              <TrashIcon size={20} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
