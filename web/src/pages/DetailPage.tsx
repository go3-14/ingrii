import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { flagAdditive } from '../analysis/flags';
import { jobsOf } from '../data/index';
import type { HalalStatus } from '../data/types';
import { useApp } from '../state/context';
import { SourcedFacts } from '../ui/SourcedFacts';
import { AlertIcon, BackIcon } from '../ui/icons';

const HALAL_LABEL: Record<HalalStatus, string> = {
  halal: 'Halal',
  doubtful: 'Halal status doubtful',
  'not-halal': 'Not halal',
};
const REPO = 'https://github.com/go3-14/ingrii';

export function DetailPage() {
  const { code = '' } = useParams();
  const { index, dataError, profile } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/'));

  if (dataError) return <div className="center">{dataError}</div>;
  if (!index) return <div className="center">Loading additive data…</div>;
  const a = index.byCode.get(code);
  if (!a) {
    return (
      <div className="center">
        <p>“{code}” is not in our data.</p>
        <button className="btn ghost" onClick={back}>
          Go back
        </button>
      </div>
    );
  }

  const flag = flagAdditive(a, profile);
  const digits = a.code.slice(1);
  const { india } = a;
  const data = index.india;
  const report =
    `${REPO}/issues/new?title=${encodeURIComponent(`Data error: ${a.code} ${a.name}`)}` +
    `&body=${encodeURIComponent(`Additive: ${a.code} ${a.name}\nDataset version: ${data?.dataVersion ?? index.version}\n\nWhat is wrong:\n`)}`;

  return (
    <article>
      <header className="dhead">
        <button className="iconbtn" onClick={back} aria-label="Back">
          <BackIcon />
        </button>
        <div className="code">{a.code}</div>
        <h1>{a.name}</h1>
        <div style={{ fontSize: 14 }}>
          INS {digits}
          {jobsOf(a) ? ` · ${jobsOf(a)}` : ''}
        </div>
      </header>

      <div className="body">
        {flag.level !== 'none' && (
          <div className={`banner ${flag.level}`}>
            <AlertIcon size={20} />
            <span style={{ flex: 1 }}>{flag.reasons.join(' · ')}</span>
            <Link to="/profile" className="link">
              Edit
            </Link>
          </div>
        )}

        {india && data ? (
          <SourcedFacts additive={india} data={data} />
        ) : (
          <section className="prose">
            <h2 className="h2">What it is</h2>
            <p>We have not checked this additive against a source yet, so we only show its name.</p>
            <p>It was not in the FSSAI list we read. That does not mean it is banned.</p>
          </section>
        )}

        <section>
          <h2 className="h2" style={{ marginBottom: 8 }}>
            Diet
          </h2>
          <div className="card">
            <div className="fact">
              <b>Halal</b>
              <span>{a.halal ? HALAL_LABEL[a.halal] : 'No ruling recorded'}</span>
            </div>
          </div>
          <p className="note" style={{ marginTop: 8 }}>
            Halal rulings differ between certifying bodies. This value comes from unverified legacy data.
          </p>
        </section>

        <p className="note">
          Information, not medical advice.{' '}
          <a href={report} target="_blank" rel="noopener noreferrer">
            Report an error
          </a>
        </p>
      </div>
    </article>
  );
}
