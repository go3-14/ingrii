import { UNCHECKED, wordChecked } from '../data/reviews';
import { WORD_SOURCES, type IngredientWord } from '../data/words';

/** Plain explanations of the words found on a label, each with its source. */
export function WordFacts({ words }: { words: IngredientWord[] }) {
  return (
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
  );
}
