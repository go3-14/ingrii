import { useState } from 'react';
import { MAX_NAME, MAX_NOTE, withAddition, withoutAddition, type Addition } from '../state/additions';
import { useApp } from '../state/context';
import { unknownReport } from '../report/report';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** An ingredient we do not know, with room for the person's own note and a way to tell us about it. */
export function UnknownItem({ name }: { name: string }) {
  const { setAdditions } = useApp();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const report = unknownReport(name);
  return (
    <div className="unknown">
      <p>
        <b>{name}</b>
      </p>
      {!open ? (
        <button className="textbtn" onClick={() => setOpen(true)} aria-label={`Add a note about ${name}`}>
          Add a note
        </button>
      ) : (
        <div className="stack">
          <label className="stack">
            <span className="note">Your note</span>
            <textarea
              rows={3}
              autoFocus
              value={note}
              maxLength={MAX_NOTE}
              placeholder="What you found out, and where"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="btnrow">
            <button
              className="btn"
              disabled={!note.trim()}
              onClick={() =>
                setAdditions((l) => withAddition(l, { name: name.slice(0, MAX_NAME), note, date: today() }))
              }
            >
              Save on this device
            </button>
            <button className="btn ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          <details className="tell">
            <summary>Help us add it for everyone</summary>
            <p className="note">
              This opens a public page on GitHub, where you need an account. This is all it fills in, and you can change
              it before sending. Your note, photos and other ingredients are not included.
            </p>
            <pre className="quote">{report.body}</pre>
            <a className="btn ghost" href={report.url} target="_blank" rel="noopener noreferrer">
              Open on GitHub
            </a>
          </details>
        </div>
      )}
    </div>
  );
}

/** Something the person wrote themselves. Always labelled, so it is never taken for our data. */
export function YourItem({ addition: a }: { addition: Addition }) {
  const { setAdditions } = useApp();
  return (
    <div className="unknown">
      <p>
        <b>{a.name}</b>
      </p>
      <p>{a.note}</p>
      <p className="note">Added by you, {a.date}</p>
      <button
        className="textbtn"
        onClick={() => setAdditions((l) => withoutAddition(l, a.name))}
        aria-label={`Delete your note about ${a.name}`}
      >
        Delete
      </button>
    </div>
  );
}
