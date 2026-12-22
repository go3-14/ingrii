import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { UNCHECKED, wordChecked } from '../data/reviews';
import { WORDS } from '../data/words';
import { lessonById, lessonSources } from '../lessons/lessons';
import { BackIcon } from '../ui/icons';
import { reportUrl } from '../report/report';

export function LessonPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  // Go back to wherever the person came from (results or the lesson list); fall back to the list on a direct link.
  const cameFromInApp = useLocation().key !== 'default';
  const lesson = id ? lessonById(id) : undefined;
  if (!lesson || lesson.status !== 'draft') return <Navigate to="/explore" replace />;
  const words = lesson.wordKind ? WORDS.filter((w) => w.kind === lesson.wordKind) : [];
  return (
    <div className="page">
      <button
        className="iconbtn"
        onClick={() => (cameFromInApp ? navigate(-1) : navigate('/explore'))}
        aria-label="Back"
      >
        <BackIcon />
      </button>
      <h1 className="title">{lesson.title}</h1>
      <p className="note">Draft: the wording has not been reviewed yet. About {lesson.minutes} minutes.</p>
      <div className="card lesson">
        {lesson.points.map((p) => (
          <div key={p.ref + p.text} className="lesson-point">
            <p>{p.text}</p>
            <details>
              <summary>Source</summary>
              <p className="note">
                {p.ref}. The regulation says: “{p.evidence}”
              </p>
            </details>
          </div>
        ))}
      </div>
      {lesson.tryIt && <p className="note">{lesson.tryIt}</p>}
      {words.length > 0 && (
        <div className="rows">
          {words.map((w) => (
            <div key={w.id} className="row wrap">
              <span className="grow">
                <span className="name">{w.term}</span>
                <span className="say">{w.text}</span>
                {!wordChecked(w.id, w.text) && <span className="sub">{UNCHECKED}</span>}
              </span>
            </div>
          ))}
        </div>
      )}
      {lessonSources(lesson).map((s) => (
        <p key={s.url} className="note">
          Source:{' '}
          <a href={s.url} target="_blank" rel="noopener noreferrer">
            {s.title}
          </a>
          , checked {s.checked}. {s.note}
        </p>
      ))}
      <p className="note">
        This is information, not advice.{' '}
        <a
          href={reportUrl({ kind: 'lesson', id: lesson.id, title: lesson.title })}
          target="_blank"
          rel="noopener noreferrer"
        >
          Report a mistake
        </a>
      </p>
      <Link to="/explore" className="btn ghost">
        All lessons
      </Link>
    </div>
  );
}
