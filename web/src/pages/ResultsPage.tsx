import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, type Variants } from 'motion/react';
import { Navigate, Outlet, useMatch, useNavigate, Link } from 'react-router-dom';
import { findAllergens, flagAdditive, type FlagLevel } from '../analysis/flags';
import { jobsOf } from '../data/index';
import { UNCHECKED, aboutChecked } from '../data/reviews';
import { LESSONS_SHOWN, type Lesson } from '../lessons/lessons';
import { summarise } from '../nutrition/summary';
import { SOURCE_LABEL, useApp } from '../state/context';
import { pairFor } from '../compare/pairs';
import { saveScan } from '../state/history';
import { useScanFacts } from '../state/useScanFacts';
import { reportUrl } from '../report/report';
import { publicSite } from '../share/card';
import { ClaimCheck } from '../ui/ClaimCheck';
import { NutritionSection } from '../ui/NutritionSection';
import { Highlighted } from '../ui/Highlighted';
import { CountUp } from '../ui/CountUp';
import { Trace } from '../ui/Trace';
import { SPRING, STAGGER } from '../motion/config';
import { ShareDialog } from '../ui/ShareDialog';
import { WordFacts } from '../ui/WordFacts';
import { Tag } from '../ui/Tag';
import { AlertIcon, BackIcon, CloseIcon, ShareIcon } from '../ui/icons';

const ORDER: Record<FlagLevel, number> = { avoid: 0, check: 1, none: 2 };

const MotionLink = motion.create(Link);

function LessonRows({ lessons }: { lessons: Lesson[] }) {
  return (
    <div className="rows">
      {lessons.map((l) => (
        <Link key={l.id} to={`/learn/${l.id}`} className="row">
          <span className="grow">
            <span className="name">{l.title}</span>
            <span className="sub">{l.summary}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

export function ResultsPage() {
  const { scan, setScan, setDraft, index, dataError, profile } = useApp();
  const navigate = useNavigate();
  const open = useMatch('/results/:code');
  /** When the share picture was asked for. */
  const [sharing, setSharing] = useState<Date | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** A word that was tapped, the additive it names, and the card the line is drawn to. */
  const [trace, setTrace] = useState<{ code: string; from: HTMLElement; to: HTMLElement } | null>(null);
  const [openedAt] = useState(() => Date.now());
  const endTrace = useCallback(() => setTrace(null), []);

  const { result, words, lessons } = useScanFacts(scan, index);
  const rows = useMemo(
    () =>
      (result?.additives ?? [])
        .map((additive) => ({ additive, flag: flagAdditive(additive, profile) }))
        .sort((a, b) => ORDER[a.flag.level] - ORDER[b.flag.level]),
    [result, profile],
  );
  const allergens = useMemo(() => (scan ? findAllergens(scan.text, profile.allergens) : []), [scan, profile.allergens]);

  const pair = useMemo(() => (scan ? pairFor(scan.title) : undefined), [scan]);
  const nutrition = useMemo(() => (scan?.nutrition ? summarise(scan.nutrition, scan.pack) : null), [scan]);

  // The page glow follows the verdict's mood while this page is open.
  const pageMood: FlagLevel = rows.some((r) => r.flag.level === 'avoid')
    ? 'avoid'
    : rows.some((r) => r.flag.level === 'check')
      ? 'check'
      : 'none';
  useEffect(() => {
    document.documentElement.dataset.mood = pageMood;
    return () => {
      delete document.documentElement.dataset.mood;
    };
  }, [pageMood]);

  if (!scan) return <Navigate to="/" replace />;
  if (dataError) return <div className="center">{dataError}</div>;
  if (!index || !result) return <div className="center">Loading additive data…</div>;

  const avoid = rows.filter((r) => r.flag.level === 'avoid').length;
  const check = rows.filter((r) => r.flag.level === 'check').length;
  const flagged = avoid + check;
  const plural = rows.length === 1 ? '' : 's';
  // The number is split from the rest so it can count up. Together they are the same sentence as before.
  const count = rows.length === 0 ? null : flagged > 0 ? flagged : rows.length;
  const tail =
    rows.length === 0
      ? scan.text
        ? scan.source === 'label'
          ? 'No additives recognised in this reading'
          : 'No additives found'
        : 'Nutrition facts'
      : flagged > 0
        ? ` of ${rows.length} additive${plural} need a look`
        : ` additive${plural} found, none flagged for you`;
  const headline = `${count ?? ''}${tail}`;
  const mood: FlagLevel = avoid > 0 ? 'avoid' : check > 0 ? 'check' : 'none';

  /** Draw a line from a tapped word to its additive's card, and bring the card into view. */
  function pick(code: string, from: HTMLElement) {
    const to = document.getElementById(`add-${code}`);
    if (!to) return;
    const r = to.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 90) {
      to.scrollIntoView({
        block: 'center',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
    setTrace({ code, from, to });
  }

  const rowVariants: Variants = {
    hidden: { opacity: 0, y: 22, scale: 0.97 },
    // Only the first arrival is staggered; changing back from a lift is immediate.
    show: (i: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { ...SPRING.pop, delay: Date.now() - openedAt < 1500 ? i * STAGGER : 0 },
    }),
    lift: { opacity: 1, y: -5, scale: 1.02, transition: SPRING.snap },
  };

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2500);
  };
  function edit() {
    setDraft(scan);
    navigate('/check');
  }
  async function save() {
    if (!scan || scan.savedId) return;
    const id = crypto.randomUUID();
    try {
      await saveScan({
        id,
        createdAt: Date.now(),
        source: scan.source,
        title: scan.title,
        text: scan.text,
        nutrition: scan.nutrition,
        pack: scan.pack,
      });
      setScan({ ...scan, savedId: id });
      say('Saved to history');
    } catch {
      say("Couldn't save: storage is blocked in this browser");
    }
  }

  return (
    <div className={`split${open ? ' has-detail' : ''}`}>
      <section className="split-list" aria-label="Scan results">
        <div className="head">
          <div className="bar-row">
            <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
              <BackIcon />
            </button>
            <span>{scan.source === 'sample' ? 'Made-up example' : SOURCE_LABEL[scan.source]}</span>
            <button className="iconbtn" onClick={() => setSharing(new Date())} aria-label="Share result">
              <ShareIcon size={22} />
            </button>
          </div>
          <h1 className={`verdict lvl-${mood}`} aria-label={headline}>
            {count !== null && (
              <span className="verdict-n" aria-hidden="true">
                <CountUp to={count} />
              </span>
            )}
            <span className="verdict-t" aria-hidden="true">
              {count !== null ? tail.trimStart() : tail}
            </span>
          </h1>
          {scan.title !== SOURCE_LABEL[scan.source] && (
            <div style={{ fontSize: 14, color: 'var(--muted)' }}>{scan.title}</div>
          )}
          {(avoid > 0 || check > 0 || allergens.length > 0) && (
            <div className="chips">
              {avoid > 0 && (
                <span className="tag avoid">
                  <CloseIcon size={14} /> {avoid} on your avoid list or not halal
                </span>
              )}
              {check > 0 && (
                <span className="tag check">
                  <AlertIcon size={14} /> {check} to check
                </span>
              )}
              {allergens.length > 0 && (
                <span className="tag check">
                  <AlertIcon size={14} /> Mentions {allergens.map((a) => a.label.toLowerCase()).join(', ')}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="body">
          {scan.text && (
            <section>
              <h2 className="h2 hue-teal" style={{ marginBottom: 8 }}>
                Ingredient text
              </h2>
              <div className="card">
                <p className="label-text">
                  <Highlighted text={scan.text} matches={result.matches} onPick={pick} active={trace?.code ?? null} />
                </p>
              </div>
              {result.matches.length > 0 && <p className="note hint">Tap a highlighted word to find its additive.</p>}
            </section>
          )}

          {scan.text && <h2 className={`h2 mood-${mood}`}>Additives</h2>}
          {rows.some(({ additive: a }) => a.india?.about && !aboutChecked(a.code, a.india.about.text)) && (
            <p className="note">Short descriptions come from FSSAI, EU and FAO documents. {UNCHECKED}</p>
          )}
          {scan.text && rows.length === 0 && (
            <p className="empty card">
              {scan.source === 'label'
                ? 'No known additives were recognised in this reading, which may have missed or misread some words. Check the text below, or search a code by hand.'
                : 'No known additives were found in this text. Check the text below, or search a code by hand.'}
            </p>
          )}
          <div className="rows">
            {rows.map(({ additive: a, flag }, i) => (
              <MotionLink
                key={a.code}
                id={`add-${a.code}`}
                to={`/results/${a.code}`}
                className={`row lvl-${flag.level}${trace?.code === a.code ? ' traced' : ''}`}
                variants={rowVariants}
                custom={Math.min(i, 8)}
                initial="hidden"
                animate={trace?.code === a.code ? 'lift' : 'show'}
              >
                <span className="code">{a.code}</span>
                <span className="grow">
                  <span className="name">{a.name}</span>
                  <span className="sub">
                    {[a.india ? jobsOf(a) : 'Not checked yet', flag.reasons[0]].filter(Boolean).join(' · ')}
                  </span>
                  {a.india?.about && <span className="say">{a.india.about.text}</span>}
                </span>
                {flag.level !== 'none' && <Tag level={flag.level} />}
              </MotionLink>
            ))}
          </div>

          {nutrition && <NutritionSection summary={nutrition} />}
          {!nutrition && (
            <p className="note">
              No nutrition table yet.{' '}
              <button className="textbtn" onClick={edit}>
                Add it
              </button>{' '}
              to see the sugar, salt and fat.
            </p>
          )}

          <ClaimCheck scan={scan} />
          {lessons.length > 0 && (
            <>
              <h2 className="h2 hue-violet">Learn what this label shows</h2>
              <LessonRows lessons={lessons.slice(0, LESSONS_SHOWN)} />
              {lessons.length > LESSONS_SHOWN && (
                <details className="morelessons">
                  <summary>More lessons for this label ({lessons.length - LESSONS_SHOWN})</summary>
                  <LessonRows lessons={lessons.slice(LESSONS_SHOWN)} />
                </details>
              )}
            </>
          )}
          {pair && (
            <Link className="btn ghost" to={`/compare/${pair.id}`}>
              See how this pack differs in {pair.india.country === 'India' ? pair.abroad.country : pair.india.country}
            </Link>
          )}
          {result.unknownCodes.length > 0 && (
            <p className="note">
              Not in our data yet: {result.unknownCodes.join(', ')}. Check the spelling or search for it.
            </p>
          )}
          {allergens.length > 0 && (
            <p className="note">
              Allergen words found on the label: {allergens.map((a) => `${a.label} (“${a.word}”)`).join(', ')}. This is
              a keyword search of the scanned text, so always read the label yourself.
            </p>
          )}

          {words.length > 0 && (
            <section>
              <h2 className="h2 hue-coral" style={{ marginBottom: 8 }}>
                Other words on this label
              </h2>
              <WordFacts words={words} />
            </section>
          )}

          {scan.source === 'barcode' && (
            <p className="note">
              Product details from{' '}
              <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">
                Open Food Facts
              </a>
              , written by volunteers and shared under the{' '}
              <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">
                Open Database License
              </a>
              .
            </p>
          )}
          <p className="note">
            Information, not medical advice. Tap an additive to see more and its sources.{' '}
            <a
              href={reportUrl({
                kind: 'result',
                source: scan.source,
                dataVersion: index.india?.dataVersion ?? index.version,
              })}
              target="_blank"
              rel="noopener noreferrer"
            >
              Report a mistake
            </a>{' '}
            · <Link to="/privacy">Privacy</Link>
          </p>
        </div>

        <div className="actions">
          <button className="btn ghost" onClick={edit}>
            Edit the reading
          </button>
          <button className="btn" onClick={() => void save()} disabled={Boolean(scan.savedId)}>
            {scan.savedId ? 'Saved to history' : 'Save to history'}
          </button>
        </div>
      </section>

      <section className="split-detail">
        {open ? <Outlet /> : <div className="placeholder">Select an additive to see its details</div>}
      </section>
      {sharing && (
        <ShareDialog
          onClose={() => setSharing(null)}
          input={{
            name: scan.title && scan.title !== SOURCE_LABEL[scan.source] ? scan.title : null,
            madeUp: scan.source === 'sample',
            fromOpenFoodFacts: scan.source === 'barcode',
            date: sharing,
            site: publicSite(window.location),
            nutrition,
            // In the order of the label: the order on this page depends on the person's profile.
            additives: scan.text ? result.additives.map((a) => ({ code: a.code, name: a.name, job: jobsOf(a) })) : null,
            unknownCodes: result.unknownCodes,
          }}
        />
      )}
      {trace && <Trace key={trace.code} from={trace.from} to={trace.to} onDone={endTrace} />}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
