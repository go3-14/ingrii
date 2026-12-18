import { aliasLookup, type AdditiveIndex } from '../data/index';
import type { Additive } from '../data/types';

export interface Match {
  additive: Additive;
  via: 'code' | 'name';
  /** Offsets into the scanned text, so the UI can highlight the match. */
  start: number;
  end: number;
  text: string;
}

export interface MatchResult {
  /** Every occurrence, in text order. */
  matches: Match[];
  /** Each additive once, in order of first appearance. */
  additives: Additive[];
  /** Prefixed codes ("E9999") that are not in the dataset. Bare numbers are never reported. */
  unknownCodes: string[];
}

// Digits, or the letters OCR commonly confuses with them: O->0, I/l->1.
const NUM = '[0-9OIL]{3,4}';
// Optional sub-code letter ("E150a"). Not a letter that starts a following word.
const SUFFIX = '(?:([a-z])(?![a-z0-9]))?';
// Optional roman-numeral variant ("E160a(ii)"). Ignored: it is the same additive.
const ROMAN = '(?:\\((?:iv|v|i{1,3})\\))?';
const SEP = '(?:,|;|&|/|\\band\\b)';
const UNIT = '(?!\\s*(?:%|(?:mg|kg|g|ml|l|kcal|kj|cal)\\b))';

const PREFIXED = new RegExp(`(?<![a-z0-9])(?:ins|e)[ \\t]*[-\\u2013.]?[ \\t]*(${NUM})${SUFFIX}${ROMAN}(?![0-9])`, 'gi');
// ", 471" or ", E471" straight after a code.
// Groups: 1 = the whole token (for its position), 2 = digits after a prefix, 3 = bare digits, 4 = sub-code letter.
const CONTINUATION = new RegExp(
  `\\s*${SEP}\\s*((?:ins|e)[ \\t]*[-\\u2013.]?[ \\t]*(${NUM})|(\\d{3,4}))${SUFFIX}${ROMAN}(?![0-9])${UNIT}`,
  'iyd',
);
// "(322, 471)" or "(330)": a bracketed group made only of numbers.
const BARE_GROUP = new RegExp(`\\(\\s*(\\d{3,4}[a-z]?(?:\\s*${SEP}\\s*\\d{3,4}[a-z]?)*)\\s*\\)`, 'gi');
const BARE_NUMBER = /\d{3,4}[a-z]?/gi;

const OCR_DIGIT: Record<string, string> = { O: '0', I: '1', L: '1' };
const toDigits = (s: string) => s.replace(/[OIL]/gi, (c) => OCR_DIGIT[c.toUpperCase()]);
const toCode = (digits: string, suffix?: string) => `E${toDigits(digits)}${(suffix ?? '').toLowerCase()}`;

interface Range {
  start: number;
  end: number;
}
const overlaps = (r: Range, taken: Range[]) => taken.some((t) => r.start < t.end && t.start < r.end);

export function findAdditives(text: string, index: AdditiveIndex): MatchResult {
  const matches: Match[] = [];
  const taken: Range[] = [];
  const unknown = new Set<string>();

  const addCode = (code: string, start: number, end: number, prefixed: boolean) => {
    const additive = index.byCode.get(code);
    if (additive) {
      matches.push({ additive, via: 'code', start, end, text: text.slice(start, end) });
      taken.push({ start, end });
    } else if (prefixed) {
      unknown.add(code);
      taken.push({ start, end });
    }
  };

  // 1. Prefixed codes ("E330", "INS 471") and the comma/"and" list that may follow them.
  PREFIXED.lastIndex = 0;
  for (let m = PREFIXED.exec(text); m; m = PREFIXED.exec(text)) {
    // "Ello" is not a code: OCR-lookalike letters are only accepted next to a real digit.
    if (!/\d/.test(m[1])) continue;
    let end = m.index + m[0].length;
    addCode(toCode(m[1], m[2]), m.index, end, true);

    for (;;) {
      CONTINUATION.lastIndex = end;
      const c = CONTINUATION.exec(text);
      if (!c?.indices) break;
      const prefixedDigits = c[2];
      if (prefixedDigits && !/\d/.test(prefixedDigits)) break;
      end = c.index + c[0].length;
      addCode(toCode(prefixedDigits ?? c[3], c[4]), c.indices[1]?.[0] ?? c.index, end, Boolean(prefixedDigits));
    }
    PREFIXED.lastIndex = end;
  }

  // 2. Bare numbers, only inside brackets: "Emulsifier (322, 471)".
  BARE_GROUP.lastIndex = 0;
  for (let g = BARE_GROUP.exec(text); g; g = BARE_GROUP.exec(text)) {
    const groupStart = g.index + g[0].indexOf(g[1]);
    for (const n of g[1].matchAll(BARE_NUMBER)) {
      const start = groupStart + n.index;
      const end = start + n[0].length;
      if (overlaps({ start, end }, taken)) continue;
      addCode(
        toCode(n[0].replace(/[a-z]$/i, ''), /[a-z]$/i.test(n[0]) ? n[0].slice(-1) : undefined),
        start,
        end,
        false,
      );
    }
  }

  // 3. Names ("Citric acid"), outside anything already matched by code.
  if (index.aliasPattern) {
    index.aliasPattern.lastIndex = 0;
    for (const n of text.matchAll(index.aliasPattern)) {
      const range = { start: n.index, end: n.index + n[0].length };
      if (overlaps(range, taken)) continue;
      const additive = aliasLookup(index, n[0]);
      if (additive) matches.push({ additive, via: 'name', ...range, text: n[0] });
    }
  }

  matches.sort((a, b) => a.start - b.start);
  const additives = [...new Map(matches.map((m) => [m.additive.code, m.additive])).values()];
  return { matches, additives, unknownCodes: [...unknown] };
}
