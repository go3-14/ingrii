/**
 * Which explanations a person has checked against their source. Everything else is shown with
 * `UNCHECKED`, so nothing unreviewed appears without a mark (launch rule, #19).
 *
 * To record a check: compare the explanation with the `evidence` in its source, then add an entry here
 * with the exact text you checked and the date. If the text changes later, the entry no longer matches,
 * the line is shown as unchecked again, and `reviews.test.ts` fails until someone checks it again.
 * Who checked it is recorded by git.
 */
export interface Review {
  /** The exact text that was checked. */
  text: string;
  /** When, as YYYY-MM-DD. */
  date: string;
}

/** Additive `about` lines, by code ("E330"). */
export const ABOUT_REVIEWS: Record<string, Review> = {};

/** Ingredient word explanations, by word id ("maida"). */
export const WORD_REVIEWS: Record<string, Review> = {};

export const UNCHECKED = 'Not yet checked by a person.';

const holds = (review: Review | undefined, text: string) => review?.text === text;

export const aboutChecked = (code: string, text: string) => holds(ABOUT_REVIEWS[code], text);
export const wordChecked = (id: string, text: string) => holds(WORD_REVIEWS[id], text);
