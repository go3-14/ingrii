import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { lessonById } from '../lessons/lessons';
import { SAMPLE_PACK, type PackLine } from '../lessons/samplePack';
import { BackIcon } from '../ui/icons';

const AREA: Record<PackLine['area'], string> = {
  front: 'Front of pack',
  ingredients: 'Ingredients',
  serving: 'Serving',
  nutrition: 'Nutrition information per 100 g',
};
const AREAS = ['front', 'ingredients', 'serving', 'nutrition'] as const;

export function SamplePackPage() {
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>(null);
  const picked = SAMPLE_PACK.lines.find((l) => l.id === open);
  const lesson = picked?.lesson ? lessonById(picked.lesson) : undefined;
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate('/explore')} aria-label="Back to lessons">
        <BackIcon />
      </button>
      <h1 className="title">Sample pack</h1>
      <p className="note">
        {SAMPLE_PACK.name} by {SAMPLE_PACK.brand}. This pack is invented, to practise on. Tap a line to see what it
        means.
      </p>
      <div className="card samplepack">
        {AREAS.map((area) => (
          <section key={area} aria-label={AREA[area]}>
            <h2 className="h2">{AREA[area]}</h2>
            {SAMPLE_PACK.lines
              .filter((l) => l.area === area)
              .map((l) => (
                <button
                  key={l.id}
                  className={`packline${open === l.id ? ' on' : ''}`}
                  aria-pressed={open === l.id}
                  onClick={() => setOpen(open === l.id ? null : l.id)}
                >
                  {l.text}
                </button>
              ))}
          </section>
        ))}
      </div>
      <div className="card lesson" aria-live="polite">
        {picked ? (
          <>
            <p>{picked.note}</p>
            {lesson?.status === 'draft' ? (
              <Link to={`/lessons/${lesson.id}`} className="textbtn">
                Lesson: {lesson.title}
              </Link>
            ) : (
              picked.lesson && <p className="note">Its lesson is not written yet.</p>
            )}
          </>
        ) : (
          <p className="note">Nothing tapped yet.</p>
        )}
      </div>
    </div>
  );
}
