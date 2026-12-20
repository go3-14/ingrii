import { useMemo, useState } from 'react';
import { Navigate, Outlet, useMatch, useNavigate, Link } from 'react-router-dom';
import { findAllergens, flagAdditive, type FlagLevel } from '../analysis/flags';
import { jobsOf } from '../data/index';
import { UNCHECKED, aboutChecked, wordChecked } from '../data/reviews';
import { WORD_SOURCES, findWords } from '../data/words';
import { detectClaims } from '../claims/claims';
import { LESSONS_SHOWN, lessonsFor, type Lesson } from '../lessons/lessons';
import { findAdditives } from '../matcher/matcher';
import { summarise } from '../nutrition/summary';
import { SOURCE_LABEL, useApp } from '../state/context';
import { pairFor } from '../compare/pairs';
import { saveScan } from '../state/history';
import { reportUrl } from '../report/report';
import { publicSite } from '../share/card';
import { ClaimCheck } from '../ui/ClaimCheck';
import { NutritionSection } from '../ui/NutritionSection';
import { Highlighted } from '../ui/Highlighted';
import { ShareDialog } from '../ui/ShareDialog';
import { Tag } from '../ui/Tag';
import { AlertIcon, BackIcon, CloseIcon, ShareIcon } from '../ui/icons';

const ORDER: Record<FlagLevel, number> = { avoid: 0, check: 1, none: 2 };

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

  const result = useMemo(() => (scan && index ? findAdditives(scan.text, index) : null), [scan, index]);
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
  const words = useMemo(
    () => (scan ? [...new Map(findWords(scan.text).map((m) => [m.word.id, m.word])).values()] : []),
    [scan],
  );

  const lessons = useMemo(
    () =>
      scan
        ? lessonsFor({
            hasText: scan.text.trim().length > 0,
            hasNutrition: Boolean(scan.nutrition),
            hasClaim: detectClaims(scan.text).length > 0,
            perServing: scan.nutrition?.basis === 'serving',
            wordKinds: words.map((w) => w.kind),
          })
        : [],
    [scan, words],
  );

  if (!scan) return <Navigate to="/" replace />;
  if (dataError) return <div className="center">{dataError}</div>;
  if (!index || !result) return <div className="center">Loading additive data…</div>;

  const avoid = rows.filter((r) => r.flag.level === 'avoid').length;
  const check = rows.filter((r) => r.flag.level === 'check').length;
  const flagged = avoid + check;
  const headline =
    rows.length === 0
      ? scan.text
        ? 'No additives found'
        : 'Nutrition facts'
      : flagged > 0
        ? `${flagged} of ${rows.length} additive${rows.length === 1 ? '' : 's'} need a look`
        : `${rows.length} additive${rows.length === 1 ? '' : 's'} found, none flagged for you`;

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
          <h1>{headline}</h1>
          {scan.title !== SOURCE_LABEL[scan.source] && (
            <div style={{ fontSize: 14, color: '#b9cec3' }}>{scan.title}</div>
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

          {scan.text && <h2 className="h2">Additives</h2>}
          {rows.some(({ additive: a }) => a.india?.about && !aboutChecked(a.code, a.india.about.text)) && (
            <p className="note">Short descriptions come from FSSAI, EU and FAO documents. {UNCHECKED}</p>
          )}
          {scan.text && rows.length === 0 && (
            <p className="empty card">
              No known additives were found in this text. Check the text below, or search a code by hand.
            </p>
          )}
          <div className="rows">
            {rows.map(({ additive: a, flag }) => (
              <Link key={a.code} to={`/results/${a.code}`} className="row">
                <span className="code">{a.code}</span>
                <span className="grow">
                  <span className="name">{a.name}</span>
                  <span className="sub">
                    {[a.india ? jobsOf(a) : 'Not checked yet', flag.reasons[0]].filter(Boolean).join(' · ')}
                  </span>
                  {a.india?.about && <span className="say">{a.india.about.text}</span>}
                </span>
                {flag.level !== 'none' && <Tag level={flag.level} />}
              </Link>
            ))}
          </div>

          <ClaimCheck scan={scan} />
          {lessons.length > 0 && (
            <>
              <h2 className="h2">Learn what this label shows</h2>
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
              <h2 className="h2" style={{ marginBottom: 8 }}>
                Other words on this label
              </h2>
              <div className="card">
                {words.map((w) => (
                  <div key={w.id} className="fact">
                    <b>{w.term}</b>
                    <span>{w.text}</span>
                    {!wordChecked(w.id, w.text) && <small>{UNCHECKED}</small>}
                    <small>
                      Source:{' '}
                      <a href={WORD_SOURCES[w.source].url} target="_blank" rel="noopener noreferrer">
                        {WORD_SOURCES[w.source].short}
                      </a>
                      , checked {WORD_SOURCES[w.source].checked}
                    </small>
                  </div>
                ))}
              </div>
            </section>
          )}

          {scan.text && (
            <details className="card">
              <summary>Ingredient text</summary>
              <p className="label-text">
                <Highlighted text={scan.text} matches={result.matches} />
              </p>
            </details>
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
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
