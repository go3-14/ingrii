import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { PAIRS, isChecked, type PairSide, type PairedPack, type ProductPair } from '../compare/pairs';
import { UNCHECKED } from '../data/reviews';
import { BackIcon } from '../ui/icons';

const month = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const day = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
/** "UK" fits a narrow column. */
const short = (country: string) => (country === 'United Kingdom' ? 'UK' : country);

function Side({ country, side }: { country: string; side: PairSide }) {
  return (
    <div className="pair-side">
      <dt>{country}</dt>
      <dd>
        <b>{side.say}</b>
        {side.printed && <q>{side.printed}</q>}
      </dd>
    </div>
  );
}

function Pack({ pack }: { pack: PairedPack }) {
  return (
    <details className="card fold">
      <summary>
        {short(pack.country)}: {pack.name}
        {pack.size && `, ${pack.size}`}
      </summary>
      <p>{pack.text}</p>
      {pack.also && <p>Also printed: {pack.also.join('; ')}</p>}
      <p>
        In {pack.per}: {pack.table.join('; ')}
      </p>
      <p className="note">
        Photos added in {month(pack.photosFrom)} or later. Recipes change, so check your own pack.{' '}
        <a href={pack.photos} target="_blank" rel="noopener noreferrer">
          See the photos on Open Food Facts
        </a>
      </p>
    </details>
  );
}

function PairView({ pair }: { pair: ProductPair }) {
  const { india, abroad } = pair;
  return (
    <>
      <p className="lead">{pair.headline}</p>
      {pair.checkedOn ? (
        <p className="note">Checked against both packs on {day(pair.checkedOn)}.</p>
      ) : (
        <div className="banner check pair-draft">
          <p>
            <b>Draft.</b> {UNCHECKED} We read these labels from photos, so something may be wrong.
          </p>
          <details>
            <summary>What still needs checking</summary>
            <ul>
              {pair.toCheck.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <h2 className="h2">What differs</h2>
      {pair.differences.map((d) => (
        <section key={d.topic} className="card pair-diff" aria-label={d.topic}>
          <h3>{d.topic}</h3>
          <dl>
            <Side country={short(india.country)} side={d.india} />
            <Side country={short(abroad.country)} side={d.abroad} />
          </dl>
          {d.more.length > 0 && (
            <div className="chips">
              {d.more.map((m) => (
                <Link key={m.id} className="chip" to={`/explore/${m.id}`}>
                  {m.name}
                </Link>
              ))}
            </div>
          )}
        </section>
      ))}
      {pair.differences.length === 0 && <p className="card pair-why">Nothing in the ingredients.</p>}

      <h2 className="h2">What is alike</h2>
      <ul className="card pair-list">
        {pair.alike.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>

      {pair.differences.length > 0 && (
        <>
          <h2 className="h2">Why might they differ?</h2>
          <div className="card pair-why">
            {pair.rules.map((r) => (
              <p key={r.text}>
                {r.text}{' '}
                <a href={r.source.url} target="_blank" rel="noopener noreferrer">
                  {r.source.title}
                </a>
              </p>
            ))}
            <p>
              {pair.rules.length > 0
                ? 'These rules may matter, but the labels do not say why the recipes differ.'
                : 'We do not know. The labels do not say, and we have no official source that does.'}
            </p>
          </div>
        </>
      )}

      <h2 className="h2">The labels</h2>
      <Pack pack={india} />
      <Pack pack={abroad} />
      <p className="note">
        This shows what two labels print. It does not say that one is better. “None listed” means the label does not
        name it. Photos are from{' '}
        <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">
          Open Food Facts
        </a>
        , under CC BY-SA.
      </p>
    </>
  );
}

/** The same foods in India and abroad. Works without scanning anything. */
export function AbroadPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const pair = id ? PAIRS.find((p) => p.id === id) : undefined;
  if (id && !pair) return <Navigate to="/abroad" replace />;
  if (pair) {
    return (
      <div className="page pair">
        <button className="iconbtn" onClick={() => navigate('/abroad')} aria-label="All products">
          <BackIcon />
        </button>
        <h1 className="title">{pair.name}</h1>
        <PairView pair={pair} />
      </div>
    );
  }
  return (
    <div className="page">
      <h1 className="title">What we eat vs abroad</h1>
      <p className="lead">The same snack can have a different recipe in another country. See what each label prints.</p>
      <div className="rows">
        {PAIRS.map((p) => (
          <Link key={p.id} className="row pair-row" to={`/abroad/${p.id}`}>
            <span className="grow">
              <span className="name">{p.name}</span>
              <span className="pair-line">{p.headline}</span>
              <span className="sub">
                {short(p.india.country)} and {short(p.abroad.country)}
                {isChecked(p) ? '' : ', draft, not yet checked'}
              </span>
            </span>
          </Link>
        ))}
      </div>
      <p className="note">
        More products are coming. A different recipe is not always a worse one, so we show what differs and what is
        alike.
      </p>
      <Link to="/compare/scans" className="textbtn">
        Compare two packs you scanned
      </Link>
    </div>
  );
}
