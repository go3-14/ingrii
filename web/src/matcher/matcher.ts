import { aliasLookup, type AdditiveIndex } from '../data/index';
import type { Additive } from '../data/types';
import { US_COLOURS } from '../data/usColours';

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
  /** Codes ("E9999") that are not in the dataset. Bare numbers are reported only after a class word. */
  unknownCodes: string[];
}

// Digits, or the letters OCR commonly confuses with them: O->0, I/l->1.
const NUM = '[0-9OIL]{3,4}';
// Optional sub-code letter ("E150a"). Not a letter that starts a following word.
// A spaced one ("150 d") only counts when the code clearly ends there.
const SUFFIX = '(?:([a-z])(?![a-z0-9])|[ \\t]([a-f])(?=\\s*(?:[()\\[\\]{},;&]|$)))?';
// Optional roman-numeral variants ("E160a(ii)", "160 a (ii) & (iii)"). Ignored: it is the same additive.
const ROMAN_ONE = '\\s*\\((?:iv|v|i{1,3})\\)';
const ROMAN = `(?:${ROMAN_ONE}(?:\\s*[,;&]${ROMAN_ONE})*)?`;
const SEP = '(?:,|;|&|/|\\band\\b)';
const UNIT = '(?!\\s*(?:%|(?:mg|kg|g|ml|l|kcal|kj|cal)\\b))';

const PREFIXED = new RegExp(`(?<![a-z0-9])(?:ins|e)[ \\t]*[-\\u2013.]?[ \\t]*(${NUM})${SUFFIX}${ROMAN}(?![0-9])`, 'gi');
// ", 471" or ", E471" straight after a code.
// Groups: 1 = the whole token (for its position), 2 = digits after a prefix, 3 = bare digits, 4 and 5 = sub-code letter.
const CONTINUATION = new RegExp(
  `\\s*${SEP}\\s*((?:ins|e)[ \\t]*[-\\u2013.]?[ \\t]*(${NUM})|(\\d{3,4}))${SUFFIX}${ROMAN}(?![0-9])${UNIT}`,
  'iyd',
);
// What labels call the job an additive does. A bare number straight after one of these is a code.
const CLASS =
  '(?:acidity\\s+regulator|acidulant|anti-?\\s*caking\\s+agent|anti-?\\s*foaming\\s+agent|antioxidant|bleaching\\s+agent|bulking\\s+agent|colou?r|dough\\s+conditioner|emulsifier|emulsifying\\s+salt|firming\\s+agent|flavou?r\\s+enhancer|flour\\s+treatment\\s+agent|foaming\\s+agent|gelling\\s+agent|glazing\\s+agent|humectant|improver|leavening\\s+agent|preservative|propellant|raising\\s+agent|sequest(?:e)?rant|stabili[sz]er|sweetener|thickener|thickening\\s+agent)s?';
// One bare code. Groups: digits, sub-code letter, spaced sub-code letter.
const BARE_CODE = `(?<![\\d.])(\\d{3,4})${SUFFIX}${ROMAN}(?![0-9a-z]|\\.\\d)${UNIT}`;
const BARE_LIST = `${BARE_CODE}(?:\\s*${SEP}\\s*${BARE_CODE})*`;
// "(322, 471)", "[503(ii) & 500(ii)]": a bracketed group made only of codes.
const BARE_GROUP = new RegExp(`[(\\[{]\\s*${BARE_LIST}\\s*[)\\]}]`, 'gi');
// "Emulsifiers: 322, 471": codes after a class word, without brackets.
const CLASS_LIST = new RegExp(`(?<![a-z])${CLASS}\\s*[:\\u2013-]?\\s*${BARE_LIST}`, 'gi');
// "Raising agents (INS ??? & 500(ii))": the start of a bracket after a class word, whatever is in it.
const CLASS_BRACKET = new RegExp(
  `(?<![a-z])${CLASS}(?:\\s+of\\s+vegetable\\s+origin)?\\s*[:\\u2013-]?\\s*[(\\[{]`,
  'gi',
);
const ENDS_WITH_CLASS = new RegExp(`(?<![a-z])${CLASS}(?:\\s+of\\s+vegetable\\s+origin)?\\s*[:\\u2013-]?\\s*$`, 'i');
const BARE_NUMBER = new RegExp(BARE_CODE, 'gi');
// US names for colours: "Yellow 6", "FD&C Yellow No. 6". Not "Red 3%" or "Red 3.5".
const US_COLOUR = new RegExp(
  `(?<![a-z0-9])(?:fd\\s*&\\s*c\\s+)?(${[...new Set(US_COLOURS.map((c) => c.name.split(' ')[0]))].join('|')})\\s+(?:no\\.?\\s*|#\\s*)?(\\d{1,2})(?![0-9a-z]|[.,]\\d)${UNIT}`,
  'gi',
);
// "No added MSG", "free from MSG": the label says it is not there.
const ABSENT_BEFORE = /(?:^|[^a-z])(?:no|without|zero|free\s+(?:from|of))\s+(?:(?:added|artificial|any)\s+)*$/i;
const ABSENT_AFTER = /^[\s-]*free(?![a-z])/i;
/** How far to look for the closing bracket, which text readers sometimes miss. */
const MAX_BRACKET = 120;

/** The end of the bracket that opened just before `from`, allowing nested ones such as "500(ii)". */
function bracketEnd(text: string, from: number): number {
  const limit = Math.min(text.length, from + MAX_BRACKET);
  let depth = 1;
  for (let i = from; i < limit; i++) {
    if ('([{'.includes(text[i])) depth++;
    else if (')]}'.includes(text[i]) && --depth === 0) return i;
  }
  return limit;
}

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
    // "503(ii)" is sometimes read or printed as "503i": a variant, unless that code really exists.
    if (/i$/.test(code) && !index.byCode.has(code)) code = code.slice(0, -1);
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
    addCode(toCode(m[1], m[2] ?? m[3]), m.index, end, true);

    for (;;) {
      CONTINUATION.lastIndex = end;
      const c = CONTINUATION.exec(text);
      if (!c?.indices) break;
      const prefixedDigits = c[2];
      if (prefixedDigits && !/\d/.test(prefixedDigits)) break;
      end = c.index + c[0].length;
      addCode(toCode(prefixedDigits ?? c[3], c[4] ?? c[5]), c.indices[1]?.[0] ?? c.index, end, Boolean(prefixedDigits));
    }
    PREFIXED.lastIndex = end;
  }

  // 2. Bare numbers, only in an all-number bracket or straight after a class word. Never elsewhere,
  // so "100 g" and "batch 471" are left alone.
  const addBareCodes = (from: number, to: number, reportUnknown: boolean) => {
    for (const n of text.slice(from, to).matchAll(BARE_NUMBER)) {
      const start = from + n.index;
      const end = start + n[0].length;
      if (!overlaps({ start, end }, taken)) addCode(toCode(n[1], n[2] ?? n[3]), start, end, reportUnknown);
    }
  };
  for (const g of text.matchAll(BARE_GROUP)) {
    const afterClass = ENDS_WITH_CLASS.test(text.slice(Math.max(0, g.index - 60), g.index));
    addBareCodes(g.index, g.index + g[0].length, afterClass);
  }
  for (const l of text.matchAll(CLASS_LIST)) addBareCodes(l.index, l.index + l[0].length, true);
  for (const b of text.matchAll(CLASS_BRACKET)) {
    const from = b.index + b[0].length;
    addBareCodes(from, bracketEnd(text, from), false);
  }

  // 3. US colour names, which carry a number but are not codes.
  for (const u of text.matchAll(US_COLOUR)) {
    const name = `${u[1]} ${u[2]}`.toLowerCase();
    const code = US_COLOURS.find((c) => c.name.toLowerCase() === name)?.code;
    const additive = code && index.byCode.get(code);
    const range = { start: u.index, end: u.index + u[0].length };
    if (!additive || overlaps(range, taken)) continue;
    matches.push({ additive, via: 'name', ...range, text: u[0] });
    taken.push(range);
  }

  // 4. Names ("Citric acid"), outside anything already matched by code.
  if (index.aliasPattern) {
    index.aliasPattern.lastIndex = 0;
    for (const n of text.matchAll(index.aliasPattern)) {
      const range = { start: n.index, end: n.index + n[0].length };
      // "Lactic acid cultures" are bacteria, not the acid.
      if (/^\s+(?:cultures?|bacteria)\b/i.test(text.slice(range.end, range.end + 12))) continue;
      // "Marketed by Ajinomoto India" is the company.
      if (/^aji/i.test(n[0]) && /^[\s.]*(?:india|co\b|group|foods?)/i.test(text.slice(range.end, range.end + 12)))
        continue;
      if (overlaps(range, taken)) continue;
      if (ABSENT_AFTER.test(text.slice(range.end, range.end + 8))) continue;
      if (ABSENT_BEFORE.test(text.slice(Math.max(0, range.start - 40), range.start))) continue;
      const additive = aliasLookup(index, n[0]);
      if (additive) matches.push({ additive, via: 'name', ...range, text: n[0] });
    }
  }

  matches.sort((a, b) => a.start - b.start);
  const additives = [...new Map(matches.map((m) => [m.additive.code, m.additive])).values()];
  return { matches, additives, unknownCodes: [...unknown] };
}
