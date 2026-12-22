import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { jobsOf } from '../data/index';
import { searchAdditives } from '../data/search';
import { WORDS } from '../data/words';
import { LESSONS } from '../lessons/lessons';
import { useApp } from '../state/context';
import { IngredientPanel } from '../ui/IngredientPanel';
import { SearchIcon } from '../ui/icons';

interface Item {
  id: string;
  code: string | null;
  name: string;
  sub: string;
}
const SHOWN = 12;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Look up any ingredient by name, everyday name or code, or read a short lesson. */
export function ExplorePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { index, dataError } = useApp();
  const [query, setQuery] = useState('');
  const [job, setJob] = useState('');
  const [all, setAll] = useState(false);
  const q = query.trim();

  // Foods and additives in one list. Those with a description come first, as they have the most to read.
  const jobs = useMemo(
    () => [...new Set(WORDS.map((w) => capital(w.kind))), ...Object.keys(index?.india?.jobs ?? {})],
    [index],
  );
  const items = useMemo((): Item[] => {
    if (!index) return [];
    const needle = q.toLowerCase();
    const words = WORDS.filter((w) => w.term.toLowerCase().includes(needle)).map((w) => ({
      id: w.id,
      code: null,
      name: w.term,
      sub: capital(w.kind),
    }));
    const found = q
      ? searchAdditives(index, q)
      : index.all
          .filter((a) => a.india && index.byCode.get(a.code) === a)
          .sort((a, b) => Number(!a.india?.about) - Number(!b.india?.about));
    const additives = found.map((a) => ({ id: a.code, code: a.code, name: a.name, sub: jobsOf(a) }));
    const list = [...words, ...additives];
    return job && !q ? list.filter((i) => i.sub.split(', ').includes(job)) : list;
  }, [index, q, job]);
  const shown = all ? items : items.slice(0, SHOWN);

  return (
    <div className={`page wide${id ? ' has-panel' : ''}`}>
      <h1 className="title">Explore</h1>
      <label className="search">
        <SearchIcon size={20} />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAll(false);
          }}
          placeholder="Name or code: 319, baking soda"
          aria-label="Search ingredients"
        />
      </label>
      <div className="cols">
        <section className="stack" aria-label="Ingredients">
          {!q && (
            <label className="pick">
              <span>Show by what it is or does</span>
              <select
                value={job}
                onChange={(e) => {
                  setJob(e.target.value);
                  setAll(false);
                }}
              >
                <option value="">Everything</option>
                {jobs.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!index && <p className="empty">{dataError ?? 'Loading ingredients…'}</p>}
          {index && items.length === 0 && (
            <p className="empty card">Nothing found for “{q}”. Try another spelling, or the number on the pack.</p>
          )}
          {shown.map((i) => (
            <Link key={i.id} to={`/explore/${i.id}`} replace={Boolean(id)} className="row slim">
              {i.code && <span className="code">{i.code}</span>}
              <span className="grow">
                <span className="name">{i.name}</span>
                {i.sub && <span className="sub">{i.sub}</span>}
              </span>
            </Link>
          ))}
          {items.length > shown.length && (
            <button className="btn ghost" onClick={() => setAll(true)}>
              Show all {items.length}
            </button>
          )}
        </section>
        {id ? (
          <IngredientPanel id={id} onClose={() => navigate('/explore', { replace: true })} />
        ) : (
          <section className="stack" aria-label="Lessons">
            <h2 className="h2">Learn to read a label</h2>
            <p className="note">Each lesson rests on FSSAI’s rules. The wording is a draft, not reviewed yet.</p>
            <Link to="/lessons/sample" className="row slim">
              <span className="grow">
                <span className="name">Tap through a sample pack</span>
                <span className="sub">Made up. Tap any line to see what it means.</span>
              </span>
            </Link>
            {LESSONS.filter((l) => l.status === 'draft').map((l) => (
              <Link key={l.id} to={`/lessons/${l.id}`} className="row slim">
                <span className="grow">
                  <span className="name">{l.title}</span>
                  <span className="sub">About {l.minutes} minutes</span>
                </span>
              </Link>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
