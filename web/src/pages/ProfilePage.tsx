import { Link } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { ALLERGENS } from '../analysis/flags';
import { ALLERGEN_IDS, type AllergenId } from '../analysis/profile';
import { searchAdditives } from '../data/search';
import { useApp } from '../state/context';
import { CloseIcon } from '../ui/icons';

export function ProfilePage() {
  const { profile, setProfile, index } = useApp();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const suggestions = useMemo(() => (index && query.trim() ? searchAdditives(index, query, 6) : []), [index, query]);

  const toggleHalal = () => setProfile((p) => ({ ...p, diet: { ...p.diet, halal: !p.diet.halal } }));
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

  return (
    <div className="page">
      <h1 className="title">Your profile</h1>

      <section>
        <h2 className="h2" style={{ marginBottom: 8 }}>
          Diet
        </h2>
        <div className="card">
          <button className="switch" role="switch" aria-checked={profile.diet.halal} onClick={toggleHalal}>
            <span>
              Halal<small>Flags additives the data marks not halal or doubtful</small>
            </span>
            <span className="track" />
          </button>
          <button className="switch" role="switch" aria-checked="false" disabled>
            <span>
              Vegetarian<small>Needs the next data update</small>
            </span>
            <span className="track" />
          </button>
          <button className="switch" role="switch" aria-checked="false" disabled>
            <span>
              Vegan<small>Needs the next data update</small>
            </span>
            <span className="track" />
          </button>
          {profile.diet.halal && (
            <div className="kv">
              <span>Halal rulings from</span>
              <span>Legacy data (unverified)</span>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="h2" style={{ marginBottom: 8 }}>
          Additives I avoid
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

      <div className="card">
        <div className="kv">
          <span>Language</span>
          <span>English</span>
        </div>
        <div className="kv">
          <span>Additive data</span>
          <span>
            {index?.india ? `${index.india.additives.length} from FSSAI · ${index.india.dataVersion}` : 'Loading…'}
          </span>
        </div>
      </div>
      <p className="note">
        Your profile stays on this phone. No account needed. <Link to="/privacy">Privacy</Link>
      </p>
    </div>
  );
}
