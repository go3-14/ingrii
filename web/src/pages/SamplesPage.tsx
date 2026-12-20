import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../state/context';
import { SAMPLES } from '../state/samples';
import { BackIcon } from '../ui/icons';

export function SamplesPage() {
  const { setScan } = useApp();
  const navigate = useNavigate();
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate('/')} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">Try an example</h1>
      <p className="note">These labels are made up, to show how the app works. They are not real products.</p>
      <div className="rows">
        {SAMPLES.map((s) => (
          <button
            key={s.title}
            className="row"
            onClick={() => {
              setScan(s);
              navigate('/results');
            }}
          >
            <span className="grow">
              <span className="name">{s.title}</span>
              <span className="sub">{s.text}</span>
            </span>
          </button>
        ))}
      </div>
      <Link to="/learn" className="btn ghost">
        Learn to read a label
      </Link>
    </div>
  );
}
