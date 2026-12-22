import { Link, useNavigate } from 'react-router-dom';
import { jobsOf } from '../data/index';
import { UNCHECKED, aboutChecked } from '../data/reviews';
import { LESSONS } from '../lessons/lessons';
import { SOURCE_LABEL, useApp } from '../state/context';
import { useScanFacts } from '../state/useScanFacts';
import { BackIcon } from '../ui/icons';
import { WordFacts } from '../ui/WordFacts';

/** What the scan you just made contains, explained. Nothing here is stored: it is read from the current scan. */
function FromYourScan() {
  const { scan, index } = useApp();
  const { result, words } = useScanFacts(scan, index);

  if (!scan) {
    return (
      <p className="note">
        Scan or type a label, and what is in it is explained here. <Link to="/">Scan a label</Link>
      </p>
    );
  }
  if (!result) return <p className="note">Loading additive data…</p>;

  const additives = result.additives;
  const title = scan.title !== SOURCE_LABEL[scan.source] ? scan.title : null;
  return (
    <section>
      <h2 className="h2">What is in your last scan{title ? `: ${title}` : ''}</h2>
      {additives.length === 0 && words.length === 0 && (
        <p className="note">Nothing in this scan needed explaining here.</p>
      )}
      {additives.length > 0 && (
        <>
          {additives.some((a) => a.india?.about && !aboutChecked(a.code, a.india.about.text)) && (
            <p className="note">Short descriptions come from FSSAI, EU and FAO documents. {UNCHECKED}</p>
          )}
          <div className="rows">
            {additives.map((a) => (
              <Link key={a.code} to={`/additive/${a.code}`} className="row">
                <span className="code">{a.code}</span>
                <span className="grow">
                  <span className="name">{a.name}</span>
                  <span className="sub">{a.india ? jobsOf(a) : 'Not checked yet'}</span>
                  {a.india?.about && <span className="say">{a.india.about.text}</span>}
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
      {words.length > 0 && (
        <>
          <h3 className="h2">Other words on the label</h3>
          <WordFacts words={words} />
        </>
      )}
      <Link className="btn ghost" to="/results">
        See the full results
      </Link>
    </section>
  );
}

export function LearnPage() {
  const navigate = useNavigate();
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">Learn</h1>
      <FromYourScan />
      <h2 className="h2">Learn to read a label</h2>
      <p className="note">
        Short lessons, each resting on FSSAI’s rules. The wording is a draft and has not been reviewed yet.
      </p>
      <Link to="/learn/sample" className="row">
        <span className="grow">
          <span className="name">Tap through a sample pack</span>
          <span className="sub">A made-up pack. Tap any line to see what it means.</span>
        </span>
      </Link>
      <h2 className="h2">Lessons</h2>
      <div className="rows">
        {LESSONS.map((l) =>
          l.status === 'draft' ? (
            <Link key={l.id} to={`/learn/${l.id}`} className="row">
              <span className="grow">
                <span className="name">{l.title}</span>
                <span className="sub">
                  {l.summary} · {l.minutes} min
                </span>
              </span>
            </Link>
          ) : (
            <div key={l.id} className="row" aria-disabled="true">
              <span className="grow">
                <span className="name">{l.title}</span>
                <span className="sub">Coming soon: this one needs a source first.</span>
              </span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
