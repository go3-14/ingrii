import { Link, useNavigate } from 'react-router-dom';
import { LESSONS } from '../lessons/lessons';
import { BackIcon } from '../ui/icons';

export function LearnPage() {
  const navigate = useNavigate();
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">Learn to read a label</h1>
      <p className="note">
        Short lessons, each resting on FSSAI’s labelling rules. The wording is a draft and has not been reviewed yet.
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
