import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ALLERGENS, findAllergens } from '../analysis/flags';
import { CLAIMS, checkClaim, detectClaims } from '../claims/claims';
import { pairFor } from '../compare/pairs';
import { jobsOf } from '../data/index';
import { UNCHECKED, aboutChecked, wordChecked } from '../data/reviews';
import { findWords } from '../data/words';
import { entriesOf, type Entry } from '../explain/explain';
import { SECTIONS, highlights, type Section } from '../explain/highlights';
import { applyAnswer, questionsFor, type Question } from '../explain/questions';
import { lessonsFor } from '../lessons/lessons';
import { SPRING } from '../motion/config';
import { portionsFor, summarise, type Portion } from '../nutrition/summary';
import { reportUrl } from '../report/report';
import { publicSite } from '../share/card';
import { SOURCE_LABEL, useApp } from '../state/context';
import { saveScan } from '../state/history';
import { useExplained } from '../state/useExplained';
import { ClaimCheck } from '../ui/ClaimCheck';
import { DidYouMean } from '../ui/DidYouMean';
import { Highlighted } from '../ui/Highlighted';
import { IngredientPanel } from '../ui/IngredientPanel';
import { NutritionSection } from '../ui/NutritionSection';
import { ShareDialog } from '../ui/ShareDialog';
import { Trace } from '../ui/Trace';
import { UnknownItem, YourItem } from '../ui/UnknownItem';
import { AlertIcon, BackIcon, ShareIcon } from '../ui/icons';

const SECTION_NAME: Record<Section, string> = {
  ingredients: 'Ingredients',
  nutrition: 'Nutrition',
  claims: 'Claims',
};
const CODE = /^E\d{3,4}[a-z]?$/;

/** What an entry opens in the panel, if anything. */
const panelId = (e: Entry) => (e.kind === 'additive' ? e.additive.code : e.kind === 'word' ? e.word.id : null);
const nameOf = (e: Entry) => (e.kind === 'additive' ? e.additive.name : e.kind === 'word' ? e.word.term : e.printed);
const lineOf = (e: Entry) =>
  e.kind === 'additive'
    ? [e.additive.india ? jobsOf(e.additive) : 'Not checked yet', e.group && `in ${e.group}`].filter(Boolean).join(', ')
    : e.group
      ? `in ${e.group}`
      : '';

export function ResultsPage() {
  const { section: param = '' } = useParams();
  const [search, setSearch] = useSearchParams();
  const { scan, setScan, setDraft, index, dataError, profile } = useApp();
  const navigate = useNavigate();
  const section = SECTIONS.find((s) => s === param);
  const item = search.get('item');
  /** When the share picture was asked for. */
  const [sharing, setSharing] = useState<Date | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [portion, setPortion] = useState<Portion | undefined>(undefined);
  /** A word that was tapped, the additive it names, and the card the line is drawn to. */
  const [trace, setTrace] = useState<{ code: string; from: HTMLElement; to: HTMLElement } | null>(null);
  const endTrace = useCallback(() => setTrace(null), []);

  const explained = useExplained(scan);
  const entries = useMemo(() => explained?.entries ?? [], [explained]);
  const allergens = useMemo(() => (scan ? findAllergens(scan.text, profile.allergens) : []), [scan, profile.allergens]);
  const pair = useMemo(() => (scan ? pairFor(scan.title) : undefined), [scan]);
  // The points at the top are for what a person is likeliest to eat, whatever portion is picked below.
  const overall = useMemo(() => (scan?.nutrition ? summarise(scan.nutrition, scan.pack) : null), [scan]);
  const nutrition = useMemo(
    () => (scan?.nutrition ? summarise(scan.nutrition, scan.pack, portion) : null),
    [scan, portion],
  );
  const portions = useMemo(() => (scan?.nutrition ? portionsFor(scan.nutrition, scan.pack) : []), [scan]);
  const mismatches = useMemo(
    () =>
      index && scan
        ? (scan.claims ?? [])
            .map((id) => checkClaim(id, scan, index))
            .filter((f) => f.answer === 'mismatch')
            .map((f) => ({ name: CLAIMS[f.claim].name, why: f.headline }))
        : [],
    [index, scan],
  );
  const points = useMemo(
    () => highlights(entries, allergens, overall, mismatches),
    [entries, allergens, overall, mismatches],
  );
  const questions = useMemo(
    () => (index && scan ? questionsFor(entries, index, scan.kept ?? []) : []),
    [entries, index, scan],
  );
  const lessons = useMemo(
    () =>
      scan
        ? lessonsFor({
            hasText: scan.text.trim().length > 0,
            hasNutrition: Boolean(scan.nutrition),
            hasClaim: Boolean(scan.claims?.length) || detectClaims(scan.text).length > 0,
            perServing: scan.nutrition?.basis === 'serving',
            wordKinds: findWords(scan.text).map((m) => m.word.kind),
          })
        : [],
    [scan],
  );

  // The page glow follows the person's own list while this page is open.
  const mood = points.some((p) => p.tone === 'avoid') ? 'avoid' : 'none';
  useEffect(() => {
    document.documentElement.dataset.mood = mood;
    return () => {
      delete document.documentElement.dataset.mood;
    };
  }, [mood]);

  if (!scan) return <Navigate to="/" replace />;
  // An old link to an additive inside the results: "/results/E322".
  if (CODE.test(param)) return <Navigate to={`/results/ingredients?item=${param}`} replace />;
  if (!section) return <Navigate to="/results/ingredients" replace />;
  if (dataError) return <div className="center">{dataError}</div>;
  if (!index || !explained) return <div className="center">Loading additive data…</div>;

  const say = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2500);
  };
  const open = (id: string) => setSearch({ item: id });
  const close = () => setSearch({}, { replace: true });
  function edit() {
    setDraft(scan);
    navigate('/check');
  }
  function answer(q: Question, yes: boolean) {
    if (!scan) return;
    setScan({
      ...scan,
      savedId: undefined,
      ...(yes ? { text: applyAnswer(scan.text, q) } : { kept: [...(scan.kept ?? []), q.printed] }),
    });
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
        kept: scan.kept,
        claims: scan.claims,
        fibre: scan.fibre,
      });
      setScan({ ...scan, savedId: id });
      say('Saved');
    } catch {
      say("Couldn't save: storage is blocked in this browser");
    }
  }
  /** Draw a line from a tapped word to its additive's card, and bring the card into view. */
  function pick(code: string, from: HTMLElement) {
    const to = document.getElementById(`add-${code}`);
    // The card is not on screen in the other sections, so the panel opens instead.
    if (!to) return open(code);
    const r = to.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 90) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      to.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    }
    setTrace({ code, from, to });
  }

  const row = (e: Entry, opts: { id?: boolean; why?: string } = {}) => {
    const id = panelId(e);
    const code = e.kind === 'additive' ? e.additive.code : null;
    const body = (
      <>
        {code && <span className="code">{code}</span>}
        <span className="grow">
          <span className="name">{nameOf(e)}</span>
          {(opts.why ?? lineOf(e)) && <span className="sub">{opts.why ?? lineOf(e)}</span>}
        </span>
        {e.percent !== null && <span className="note">{e.percent}%</span>}
      </>
    );
    const avoided = e.kind === 'additive' && e.flag.level === 'avoid';
    if (!id) {
      return (
        <div key={e.key} className="row slim">
          {body}
        </div>
      );
    }
    return (
      <motion.button
        key={e.key}
        id={opts.id && code ? `add-${code}` : undefined}
        className={`row slim${avoided ? ' lvl-avoid' : ''}${opts.id && trace?.code === code ? ' traced' : ''}`}
        animate={opts.id && trace?.code === code ? { y: -4, scale: 1.02 } : { y: 0, scale: 1 }}
        transition={SPRING.snap}
        onClick={() => open(id)}
      >
        {body}
      </motion.button>
    );
  };

  const additives = entriesOf(entries, 'additive');
  const mine = additives.filter((e) => e.flag.level === 'avoid');
  const others = additives.filter((e) => e.flag.level !== 'avoid');
  const words = entriesOf(entries, 'word');
  const yours = entriesOf(entries, 'yours');
  const asked = new Set(questions.map((q) => q.printed));
  const unknown = entriesOf(entries, 'unknown').filter((e) => !asked.has(e.printed));
  const named = scan.title !== SOURCE_LABEL[scan.source] ? scan.title : '';
  const unchecked =
    additives.some((e) => e.additive.india?.about && !aboutChecked(e.additive.code, e.additive.india.about.text)) ||
    words.some((e) => !wordChecked(e.word.id, e.word.text));
  const lesson = lessons.find((l) =>
    section === 'nutrition'
      ? ['serving-vs-100g', 'salt-vs-sodium'].includes(l.id)
      : section === 'claims'
        ? l.id === 'front-of-pack-claims'
        : ['ingredient-order', 'sugar-names', 'types-of-fat'].includes(l.id),
  );

  const labelText = scan.text && (
    <>
      <div className="card">
        <p className="label-text">
          <Highlighted
            text={scan.text}
            matches={explained.matches.matches}
            onPick={pick}
            active={trace?.code ?? item ?? null}
          />
        </p>
      </div>
      {additives.length > 0 && <p className="note hint">Tap a highlighted word to find its additive.</p>}
    </>
  );

  const ingredients = !scan.text ? (
    <div className="card empty">
      <p>No ingredients yet.</p>
      <button className="btn" onClick={edit}>
        Add the ingredients
      </button>
    </div>
  ) : (
    <>
      {(mine.length > 0 || allergens.length > 0) && (
        <section className="stack">
          <h2 className="h2 mood-avoid">On your list</h2>
          {allergens.map((a) => (
            <div key={a.id} className="row slim lvl-avoid">
              <AlertIcon size={20} />
              <span className="grow">
                <span className="name">{a.label}</span>
                <span className="sub">The label says “{a.word}”</span>
              </span>
            </div>
          ))}
          {mine.map((e) => row(e, { id: true, why: 'On your avoid list' }))}
        </section>
      )}
      {profile.allergens.length > 0 && allergens.length < profile.allergens.length && (
        <p className="note">
          Not found in what we read:{' '}
          {profile.allergens
            .filter((id) => !allergens.some((a) => a.id === id))
            .map((id) => ALLERGENS[id].label.toLowerCase())
            .join(', ')}
          . We may have missed a word, so check the pack.
        </p>
      )}
      {questions.map((q) => (
        <DidYouMean key={q.printed} {...q} onYes={() => answer(q, true)} onNo={() => answer(q, false)} />
      ))}
      {unknown.length > 0 && (
        <section className="stack">
          <h2 className="h2">We don’t know {unknown.length === 1 ? 'this one' : 'these'} yet</h2>
          <div className="card">
            {unknown.map((e) => (
              <UnknownItem key={e.key} name={e.printed} />
            ))}
          </div>
        </section>
      )}
      {yours.length > 0 && (
        <section className="stack">
          <h2 className="h2">Your notes</h2>
          <div className="card">
            {yours.map((e) => (
              <YourItem key={e.key} addition={e.addition} />
            ))}
          </div>
        </section>
      )}
      <section className="stack">
        <h2 className="h2 hue-teal">Additives</h2>
        {additives.length === 0 ? (
          <p className="empty card">
            No known additives in{' '}
            {scan.source === 'label' ? 'this reading, which may have missed some words' : 'this text'}.
          </p>
        ) : (
          others.map((e) => row(e, { id: true }))
        )}
        {others.length === 0 && mine.length > 0 && <p className="note">Only the ones on your list, above.</p>}
      </section>
      {words.length > 0 && (
        <section className="stack">
          <h2 className="h2 hue-coral">Ingredients explained</h2>
          {words.map((e) => row(e))}
        </section>
      )}
      <details className="card fold">
        <summary>{entries.length === 1 ? 'The one item' : `All ${entries.length} items`} in label order</summary>
        <ol className="order">
          {entries.map((e) => (
            <li key={e.key}>
              {panelId(e) ? (
                <button className="textbtn" onClick={() => open(panelId(e)!)}>
                  {nameOf(e)}
                </button>
              ) : (
                nameOf(e)
              )}
              <span className="note">
                {[
                  e.percent === null ? '' : `${e.percent}%`,
                  e.group ? `in ${e.group}` : '',
                  e.kind === 'food' ? 'everyday food' : e.kind === 'unknown' ? 'not known yet' : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </li>
          ))}
        </ol>
      </details>
      {unchecked && <p className="note">Short descriptions come from FSSAI, EU, US and FAO documents. {UNCHECKED}</p>}
    </>
  );

  return (
    <div className={`results${item ? ' has-panel' : ''}`}>
      <div className="results-top">
        <div className="bar-row">
          <button className="iconbtn" onClick={() => navigate('/')} aria-label="New scan">
            <BackIcon />
          </button>
          <span className="note">{scan.source === 'sample' ? 'Made-up example' : SOURCE_LABEL[scan.source]}</span>
          <button className="iconbtn" onClick={() => setSharing(new Date())} aria-label="Share result">
            <ShareIcon size={22} />
          </button>
        </div>
        <h1 className="title">{named || 'What is in it'}</h1>
        {points.length > 0 && (
          <div className="points">
            {points.map((p) => (
              <Link key={p.id} to={`/results/${p.section}`} replace className={`point tone-${p.tone}`}>
                <b>{p.title}</b>
                <span>{p.why}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="results-cols">
        <div className="label-col">{labelText || <p className="note">No ingredient text in this scan.</p>}</div>
        {item && <IngredientPanel id={item} onClose={close} />}
        <div className="section-col">
          <nav className="seg" aria-label="Results sections">
            {SECTIONS.map((s) => (
              <Link key={s} to={`/results/${s}`} replace aria-current={s === section ? 'page' : undefined}>
                {SECTION_NAME[s]}
              </Link>
            ))}
          </nav>
          {section === 'ingredients' && (
            <>
              {scan.text && (
                <details className="card fold phone-only">
                  <summary>The label as we read it</summary>
                  {labelText}
                </details>
              )}
              {ingredients}
            </>
          )}
          {section === 'nutrition' &&
            (nutrition ? (
              <>
                {portions.length > 1 && (
                  <div className="stack">
                    <h2 className="h2">How much will you eat?</h2>
                    <div className="chips" role="group" aria-label="Portion">
                      {portions.map((p) => {
                        const on = (portion ?? portions[0]) === p;
                        return (
                          <button
                            key={p}
                            className={`chip${on ? ' on' : ''}`}
                            aria-pressed={on}
                            onClick={() => setPortion(p)}
                          >
                            {p === 'pack' ? 'Whole pack' : p === 'serving' ? 'One serving' : 'Per 100'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <NutritionSection summary={nutrition} />
                <p className="note">Daily amounts are for an average adult, not a child.</p>
              </>
            ) : (
              <div className="card empty">
                <p>No nutrition table yet. Add it to see the sugar, salt and fat.</p>
                <button className="btn" onClick={edit}>
                  Add the nutrition table
                </button>
              </div>
            ))}
          {section === 'claims' && (
            <ClaimCheck
              scan={scan}
              index={index}
              onChange={(claims) => setScan({ ...scan, savedId: undefined, claims })}
            />
          )}

          {lesson && (
            <Link to={`/lessons/${lesson.id}`} className="row slim">
              <span className="grow">
                <span className="name">{lesson.title}</span>
                <span className="sub">Lesson, about {lesson.minutes} minutes</span>
              </span>
            </Link>
          )}
          {pair && (
            <Link className="row slim" to={`/abroad/${pair.id}`}>
              <span className="grow">
                <span className="name">Sold abroad too</span>
                <span className="sub">See how the label differs in the {pair.abroad.country}</span>
              </span>
            </Link>
          )}
          <Link className="row slim" to="/compare/scans">
            <span className="grow">
              <span className="name">Compare with another pack</span>
              <span className="sub">Side by side with one you saved</span>
            </span>
          </Link>
          <div className="btnrow">
            <button className="btn ghost" onClick={edit}>
              Edit
            </button>
            <button className="btn" onClick={() => void save()} disabled={Boolean(scan.savedId)}>
              {scan.savedId ? 'Saved' : 'Save'}
            </button>
          </div>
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
            Information, not medical advice.{' '}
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
            </a>
          </p>
        </div>
      </div>

      {sharing && (
        <ShareDialog
          onClose={() => setSharing(null)}
          input={{
            name: named || null,
            madeUp: scan.source === 'sample',
            fromOpenFoodFacts: scan.source === 'barcode',
            date: sharing,
            site: publicSite(window.location),
            nutrition: overall,
            // In the order of the label: the order on this page depends on the person's profile.
            additives: scan.text
              ? explained.matches.additives.map((a) => ({ code: a.code, name: a.name, job: jobsOf(a) }))
              : null,
            unknownCodes: explained.matches.unknownCodes,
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
