import { coloursIn } from '../compare/colours';
import type { AdditiveIndex } from '../data/index';
import type { Additive } from '../data/types';
import { DEFAULT_PROFILE } from '../analysis/profile';
import { entriesOf, explain } from '../explain/explain';
import { findAdditives } from '../matcher/matcher';
import { nutritionFacts, type PackDetails } from '../nutrition/facts';
import type { NutritionReading } from '../nutrition/types';
import { findItems, ingredientItems, type Hit, type IngredientItem, type WordSearch } from './ingredients';
import { CLAIMS, CLAIM_IDS, type ClaimId } from './rules';

export * from './rules';

/**
 * Claim check: the claim on the front of a pack, set beside FSSAI's rule and what the label prints.
 * It describes the label and never the brand. Where there is no rule, or a label cannot show what the rule
 * needs, the answer is "cannot tell". Every statement in `rules.ts` carries the regulation's exact words.
 */

/** "No artificial colours, flavours or preservatives": a claim about additives, never an ingredient. */
const LEFT_OUT = (() => {
  const kind = String.raw`(?:added\s+|artificial\s+|synthetic\s+)*(?:colou?r(?:ing)?s?|flavou?r(?:ing)?s?|preservatives?|msg|monosodium\s+glutamate)\b`;
  return new RegExp(
    String.raw`\b(?:no|without|zero|free\s+(?:from|of))\s+${kind}(?:\s*(?:,|&|\band\b|\bor\b)+\s*(?:no\s+)?${kind})*`,
    'gi',
  );
})();

/** The claims whose words appear in this text, in the order of `CLAIM_IDS`. */
export function detectClaims(text: string): ClaimId[] {
  const phrases = text.match(LEFT_OUT) ?? [];
  const leftOut = (word: RegExp) => phrases.some((p) => word.test(p));
  return CLAIM_IDS.filter(
    (id) =>
      CLAIMS[id].pattern?.test(text) ||
      (id === 'no-preservatives' && leftOut(/preservative/i)) ||
      (id === 'no-artificial-colours' && leftOut(/colou?r/i)) ||
      (id === 'no-artificial-flavours' && leftOut(/(?:artificial|synthetic).*flavou?r/i)) ||
      (id === 'no-msg' && leftOut(/msg|glutamate/i)),
  );
}

const ordinal = (n: number) => {
  const tens = n % 100;
  const suffix =
    tens >= 11 && tens <= 13 ? 'th' : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');
  return `${n}${suffix}`;
};

const FLAVOUR = String.raw`\bflavou?r(?:s|ings?)?\b|\bessences?\b|\baromas?\b|\bcolou?r(?:s|ings?)?\b`;
const search = (words: RegExp, notIn: string, evenIn?: RegExp): WordSearch => ({
  words,
  notIn: new RegExp(notIn, 'i'),
  evenIn,
});

const SUGARS = search(
  /\b(?:(?<!(?:sorbitol|maltitol|polydextrose)\s)syrups?|liquid glucose|malt extract|concentrated (?:\w+ )*juice|juice concentrate|(?:dried fruit|date) paste|sweetened|sugars?(?!\s+(?:alcohol|substitute|replacer))|sucrose|glucose|fructose|dextrose|maltose|lactose|honey|jaggery|molasses|jams?|jell(?:y|ies))\b/i,
  FLAVOUR,
  /\b(?:sugars?|syrups?|sucrose|glucose|fructose|dextrose|maltose|lactose)\b/i,
);
const GRAINS = search(
  /\b(?:oats?|ragi|jowar|sorghum|bajra|millets?|maize|corn|barley|rye|rice|quinoa|amaranth|buckwheat)\b/i,
  // Starch, oil and syrup are made from a grain, but are not the grain.
  `${FLAVOUR}|starch|\\boils?\\b|syrup|dextrin|dextrose|glucose|sugar|sweetener|\\bfats?\\b`,
);
const FRUITS = search(
  /\b(?:fruits?|mango(?:e?s)?|apples?(?!\s+cider)|oranges?|grapes?|bananas?|(?:straw|blue|rasp|cran|black|goose|mul)?berr(?:y|ies)|pineapples?|guavas?|lemons?(?!\s*grass)|limes?|pomegranates?|papayas?|li(?:tchi|chi)s?|lychees?|peach(?:es)?|pears?|cherr(?:y|ies)|apricots?|figs?|dates|date\s+(?:paste|syrup|pur[eé]e|powder)|raisins?|sultanas?|prunes?|plums?|kiwis?|jackfruits?|blackcurrants?|(?:water)?melons?|amla|kokum|tamarind|passion)\b/i,
  `${FLAVOUR}|\\bflavou?red\\b`,
  /\b(?:pulp|pur[eé]e|juice)\b/i,
);
const FATS = search(
  /\b(?:palm\s*olein|palmolein|oils?|(?<!\b(?:low|non|reduced|zero|no|full)[\s-])fats?(?![\s-]*free)|ghee|(?<!\b(?:peanut|nut|almond)\s)butter(?!\s*(?:milk|scotch))|margarine|shortening|vanaspati)\b/i,
  FLAVOUR,
);
const NATURAL_SUGARS = /contains\s+naturally\s+occurring\s+sugars?/i;

/** "Sugar (2nd)", "Mango Pulp 12% in Fruit Filling (2nd)", "Sugar (4th in Tastemaker)". */
function describe({ item, within }: Hit, withPercent: boolean): string {
  const top = within ?? item;
  const share = item.percent !== null ? `${item.percent}%` : 'no percentage printed';
  const notes = [
    top.place && `${ordinal(top.place)}${top.section ? ` in ${top.section}` : ''}`,
    withPercent && !(within && item.percent !== null) && share,
  ].filter(Boolean);
  const name = within
    ? `${item.name}${withPercent && item.percent !== null ? ` ${share}` : ''} in ${within.name}`
    : item.name;
  return notes.length ? `${name} (${notes.join(', ')})` : name;
}

const list = (h: Hit[], withPercent = false) => (h.length ? h.map((x) => describe(x, withPercent)).join(', ') : 'None');

const grams = (n: number | null) => {
  if (n === null) return 'Not listed';
  const shown = Math.round(n * 10) / 10;
  return shown === 0 && n > 0 ? 'under 0.1 g' : `${shown} g`;
};

export interface ClaimInput {
  /** The ingredient list as read or typed. */
  text: string;
  nutrition: NutritionReading | null;
  pack: PackDetails;
  /** Dietary fibre per 100 g or ml, typed from the pack. Many tables leave it out. */
  fibre?: number | null;
}

/**
 * Whether what is printed on the label fits the claim. It compares two things on one pack and nothing more:
 * `mismatch` rests on something the label prints, or on something its ingredient list does not name. The second
 * counts only when we know every ingredient on the list, so a misread or unknown name never becomes a mismatch.
 */
export type ClaimAnswer = 'agrees' | 'mismatch' | 'cannot-tell';

export interface ClaimFinding {
  claim: ClaimId;
  answer: ClaimAnswer;
  headline: string;
  facts: { label: string; value: string }[];
  /** What a label cannot show, or what we do not hold. */
  limits: string[];
}

const WHOLE_WHEAT = search(
  /\b(?:whole[\s-]?(?:grain[\s-]+)?(?:wheat|meal)|atta)\b/i,
  `${FLAVOUR}|resultant|multi[\\s-]?grain`,
);
const REFINED = search(/\b(?:maida|refined\s+wheat\s+flour)\b/i, FLAVOUR);
const PLAIN_WHEAT = search(/(?<!\b(?:whole|refined)[\s-]?)\bwheat\s+flour\b/i, FLAVOUR);
const JUICE = /\bjuices?\b/i;
const FROM_CONCENTRATE = /concentrate|reconstituted/i;

/** Dyes that FSSAI's standards give a chemical dye class, such as monoazo, and Allura red. */
const DYES = new Set(['E102', 'E110', 'E122', 'E124', 'E127', 'E129', 'E132', 'E133', 'E143']);
/** Glutamates, guanylates, inosinates and ribonucleotides: they do the job MSG does. */
const LIKE_MSG = /^E6(?:2[0-9]|3[0-5])$/;

const ROLE =
  /agent|regulator|colou?r|emulsifier|stabili[sz]er|antioxidant|sweetener|thickener|flavou?r|humectant|improver|conditioner|acidulant|sequest/i;
const ARTIFICIAL_COLOUR = /(?:artificial|synthetic)\s+(?:food\s+)?colou?r(?:s|ings?)?/i;
const ABSENT = /^(?:contains\s+)?(?:no|without|zero)\b|\bfree\s+(?:from|of)\b/i;
const walk = (items: IngredientItem[]): IngredientItem[] => items.flatMap((i) => [i, ...walk(i.inside)]);
const nameOf = (a: Pick<Additive, 'name' | 'code'>) => `${a.name} (${a.code.slice(1)})`;
const unique = (l: string[]) => [...new Set(l)];

/** Which of two ingredients weighs more, by their order. `null` when the label does not show it. */
function heavier(a: Hit, b: Hit): 'first' | 'second' | null {
  // Inside one bracket the order counts there. A flour's own bracket, "Wheat Flour (Atta)", stands for the flour.
  const place = ({ item, within }: Hit) => (within && !/flour/i.test(within.name) ? null : (within ?? item));
  const [x, y] = a.within && a.within === b.within ? [a.item, b.item] : [place(a), place(b)];
  if (!x || !y || x.section !== y.section || x.place === null || y.place === null || x.place === y.place) return null;
  return x.place < y.place ? 'first' : 'second';
}

/** Sets a claim beside what the label prints. */
export function checkClaim(claim: ClaimId, input: ClaimInput, index: AdditiveIndex): ClaimFinding {
  const text = input.text.replace(LEFT_OUT, '. ');
  const facts = input.nutrition ? nutritionFacts(input.nutrition, input.pack) : null;
  // "No added preservatives" printed near the list is the claim, not an ingredient.
  const items = ingredientItems(text).filter((i) => !ABSENT.test(i.name));
  const hasText = items.length > 0;
  const drink = input.pack.kind === 'drink' || (!input.pack.kind && input.nutrition?.basis === '100ml');
  const per = drink ? 'per 100 ml' : 'per 100 g';
  const finding = (
    answer: ClaimAnswer,
    headline: string,
    rows: [string, string][],
    limits: string[],
  ): ClaimFinding => ({ claim, answer, headline, facts: rows.map(([label, value]) => ({ label, value })), limits });
  const noList = (row: string, limits: string[] = []) =>
    finding('cannot-tell', 'There is no ingredient list to look at.', [[row, 'Not listed']], limits);
  const INSIDE = 'A label does not always show what is inside each ingredient.';
  // "Mango Flavour" has no entry of its own, but the label says what it is.
  const unknown = entriesOf(explain(text, index, DEFAULT_PROFILE, []).entries, 'unknown')
    .map((e) => e.printed)
    .filter((name) => !/\bflavou?r(?:s|ings?)?\b/i.test(name));
  /** For an answer that rests on not finding something. */
  const notFound = (answer: ClaimAnswer, headline: string, rows: [string, string][], limits: string[]): ClaimFinding =>
    unknown.length
      ? finding(
          'cannot-tell',
          `${headline} But we do not know every ingredient on it.`,
          [...rows, ['Not known to us', unique(unknown).join(', ')]],
          limits,
        )
      : finding(answer, headline, rows, limits);

  /** A claim that is a limit on one number in the nutrition table. */
  const limit = (
    name: string,
    amount: number | null,
    fits: (n: number) => boolean,
    rule: string,
    more: [string, string][] = [],
    limits: string[] = [],
  ) => {
    const rows: [string, string][] = [[`${name} ${per}`, grams(amount)], ['The rule', rule], ...more];
    if (amount === null) {
      return finding('cannot-tell', `No ${name.toLowerCase()} amount ${per} could be worked out.`, rows, limits);
    }
    // Working out an amount per 100 g can leave 0.5 as 0.5000000001.
    const ok = fits(Number(amount.toFixed(6)));
    return finding(
      ok ? 'agrees' : 'mismatch',
      `The amount in the nutrition table is ${ok ? 'within' : 'outside'} FSSAI’s limit for this claim.`,
      rows,
      ['This uses the printed number, which may be rounded.', ...limits],
    );
  };

  switch (claim) {
    case 'whole-wheat': {
      const limits = ['A flour percentage is often not printed. FSSAI’s 75% rule is for bread only.'];
      if (!hasText) return noList('Whole wheat named', limits);
      const whole = findItems(items, WHOLE_WHEAT);
      const refined = findItems(items, REFINED);
      const plain = findItems(items, PLAIN_WHEAT).filter(
        (h) => !whole.some((w) => w.item === h.item || w.within === h.item),
      );
      const rows: [string, string][] = [
        ['Whole wheat named', list(whole, true)],
        ['Refined wheat flour (maida) named', list(refined, true)],
      ];
      if (!whole.length) {
        if (plain.length) {
          return finding(
            'cannot-tell',
            'The label says “wheat flour” without saying whether it is whole wheat or refined.',
            [...rows, ['Wheat flour named', list(plain, true)]],
            limits,
          );
        }
        return notFound(
          'mismatch',
          refined.length
            ? 'The label names refined wheat flour (maida) and no whole wheat.'
            : 'The label names no whole wheat.',
          rows,
          limits,
        );
      }
      if (!refined.length) {
        return notFound('agrees', 'The label names whole wheat and no refined wheat flour (maida).', rows, limits);
      }
      const more = heavier(refined[0], whole[0]);
      if (more === 'first') {
        return finding(
          'mismatch',
          'The label names refined wheat flour (maida) before whole wheat. Ingredients are listed by weight, so there is more maida.',
          rows,
          limits,
        );
      }
      return finding(
        'cannot-tell',
        more === 'second'
          ? 'Whole wheat comes first, but the label also names refined wheat flour (maida).'
          : 'The label names both whole wheat and refined wheat flour (maida), and does not show which there is more of.',
        rows,
        limits,
      );
    }
    case 'multigrain': {
      const limits = ['FSSAI sets a minimum for multigrain bread only. We hold no rule for the word on other foods.'];
      if (!hasText) return noList('Other grains named', limits);
      const grains = findItems(items, GRAINS);
      const rows: [string, string][] = [
        ['First ingredient', items[0].name],
        ['Other grains named', list(grains, true)],
      ];
      if (grains.length) {
        return finding(
          'agrees',
          'The label names grains other than wheat. That alone does not show how much of them there is.',
          rows,
          [
            ...limits,
            'Most packs print no percentage for each ingredient, and a missing percentage does not show that a rule was not met.',
          ],
        );
      }
      return walk(items).some((i) => /\b(?:cereals?|(?:multi[\s-]?)?grains?)\b/i.test(i.name))
        ? finding('cannot-tell', 'The label mentions grains without naming them.', rows, limits)
        : notFound('mismatch', 'The label names no grain other than wheat.', rows, limits);
    }
    case 'no-added-sugar': {
      const statement = NATURAL_SUGARS.test(text);
      const named = findItems(items, SUGARS);
      const added = facts?.per100.addedSugars ?? null;
      const rows: [string, string][] = [
        ['Sugar ingredients named', hasText ? list(named) : 'Not listed'],
        [`Added sugars ${per}`, grams(added)],
      ];
      if (statement) rows.push(['Statement “contains naturally occurring sugars”', 'On the label']);
      const limits = [
        'Our list of sugar words is short, so one we do not know may be missing.',
        'The rule also bars sugars released from starch by enzymes and ingredients that contain sugars. A label cannot show those.',
      ];
      const headline = [
        !hasText
          ? 'There is no ingredient list to look at.'
          : named.length
            ? 'The ingredient list names the sugar ingredients below.'
            : 'We found no sugar ingredient in the list.',
        added === null
          ? 'No added sugars amount is listed.'
          : `The nutrition table lists ${added === 0 ? 'no added sugars' : 'added sugars'}.`,
      ].join(' ');
      if (named.length || (added !== null && added > 0)) return finding('mismatch', headline, rows, limits);
      if (!hasText) return finding('cannot-tell', headline, rows, limits);
      const chocolate = walk(items).filter((i) => /\bchoco/i.test(i.name) && !i.inside.length);
      return chocolate.length
        ? finding(
            'cannot-tell',
            `${headline} But it does not say what is in the ${chocolate[0].name.toLowerCase()}.`,
            rows,
            limits,
          )
        : notFound('agrees', headline, rows, limits);
    }
    case 'sugar-free':
      return limit('Total sugars', facts?.per100.sugars ?? null, (n) => n <= 0.5, 'At most 0.5 g', [
        ['Sugar ingredients named', hasText ? list(findItems(items, SUGARS)) : 'Not listed'],
      ]);
    case 'zero-trans-fat': {
      const named = items.filter((i) => i.place !== null);
      const oil = named.length > 0 && named.every((i) => findItems([i], FATS).length > 0);
      const most = oil ? 1 : 0.2;
      const rule = oil ? 'Less than 1 g, for an oil or fat' : 'Less than 0.2 g';
      const amount = facts?.per100.transFat ?? null;
      // Without a list we cannot see whether it is an oil, which has the higher limit.
      if (!hasText && amount !== null && amount >= 0.2 && amount < 1) {
        return finding(
          'cannot-tell',
          'The amount fits only the limit for oils and fats, and there is no ingredient list to show whether this is one.',
          [
            [`Trans fat ${per}`, grams(amount)],
            ['The rule', 'Less than 0.2 g, or less than 1 g for an oil or fat'],
          ],
          [],
        );
      }
      return limit('Trans fat', amount, (n) => n < most, rule);
    }
    case 'low-fat':
      return limit(
        'Total fat',
        facts?.per100.fat ?? null,
        (n) => n <= (drink ? 1.5 : 3),
        drink ? 'At most 1.5 g' : 'At most 3 g',
      );
    case 'high-fibre': {
      const fibre = input.fibre ?? null;
      const energy = facts?.per100.energy ?? null;
      const enough = drink ? 3 : 6;
      const rule = `At least ${enough} g ${per}, or 3 g per 100 kcal`;
      const perKcal = fibre !== null && energy ? (fibre / energy) * 100 : null;
      const rows: [string, string][] = [
        [`Fibre ${per}`, grams(fibre)],
        ['Fibre per 100 kcal', perKcal === null ? 'Needs the fibre and energy amounts' : grams(perKcal)],
        ['The rule', rule],
      ];
      if (fibre === null) {
        return finding('cannot-tell', `Type the fibre amount ${per} from the pack to compare it.`, rows, []);
      }
      if (fibre >= enough || (perKcal !== null && perKcal >= 3)) {
        return finding('agrees', 'The fibre amount reaches FSSAI’s level for this claim.', rows, []);
      }
      return perKcal === null
        ? finding(
            'cannot-tell',
            'It is below the level by weight. The rule also counts fibre per 100 kcal, which needs the energy amount.',
            rows,
            [],
          )
        : finding('mismatch', 'The fibre amount is below FSSAI’s level for this claim.', rows, []);
    }
    case 'real-fruit': {
      const limits = [
        'Our list of fruit words is short, so a fruit we do not know may be missing.',
        'The percentage rule has exceptions, so a missing percentage does not show that one was required.',
        'The rule for “real” asks the label to explain itself, which we cannot read from the ingredient list.',
      ];
      if (!hasText) return noList('Fruit named', limits);
      const fruit = findItems(items, FRUITS);
      const rows: [string, string][] = [['Fruit named', list(fruit, true)]];
      return fruit.length
        ? finding('agrees', 'The label names fruit. Look at the percentage to see how much.', rows, limits)
        : notFound('mismatch', 'The label names no fruit.', rows, limits);
    }
    case 'fruit-juice': {
      if (!hasText) return noList('Juice named');
      const named = items.filter((i) => i.place !== null);
      const isFruit = (i: IngredientItem) => JUICE.test(i.name) || findItems([i], FRUITS).length > 0;
      const juices = named.filter(isFruit);
      const others = named.filter((i) => !isFruit(i));
      const concentrate = walk(items).filter((i) => FROM_CONCENTRATE.test(i.name) && !/\bnot\b/i.test(i.name));
      const rows: [string, string][] = [
        [
          'Juice or fruit named',
          list(
            juices.map((item) => ({ item, within: null })),
            true,
          ),
        ],
        ['Other ingredients', others.map((i) => i.name).join(', ') || 'None'],
        ['Concentrate or reconstituted', unique(concentrate.map((i) => i.name)).join(', ') || 'Not mentioned'],
      ];
      const limits = ['FSSAI also said that its claims rules have no provision for a “100%” claim at all.'];
      if (concentrate.length) {
        return finding('mismatch', 'The label says there is juice made up from concentrate.', rows, limits);
      }
      if (others.length) {
        return notFound(
          'mismatch',
          juices.length ? 'The label names other ingredients besides juice.' : 'The label names no juice.',
          rows,
          limits,
        );
      }
      return finding('agrees', 'The label names only juice or fruit.', rows, limits);
    }
    case 'no-preservatives': {
      if (!hasText) return noList('Listed as a preservative');
      const all = walk(items);
      const listed = all.filter((i) => /preservative/i.test(i.name));
      const found = findAdditives(text, index).additives;
      const fromLabel = listed.flatMap((i) => {
        // "Preservative (202), antioxidant (300)" can be one item: stop where the next job starts.
        const after = i.full.slice(i.full.search(/preservative/i));
        const next = after.search(ROLE);
        const codes = findAdditives(next === -1 ? after : after.slice(0, next), index).additives.map(nameOf);
        return codes.length ? codes : [i.inside.map((x) => x.name).join(', ') || i.name];
      });
      const named = unique([...fromLabel, ...found.filter((a) => a.india?.jobs.includes('Preservative')).map(nameOf)]);
      // An additive the label gives another job is taken at the label's word, except an antioxidant: it also keeps food.
      const explained = new Set(
        all
          .filter((i) => ROLE.test(i.name) && !/antioxidant/i.test(i.name))
          .flatMap((i) => findAdditives(i.full, index).additives.map((a) => a.code)),
      );
      const unsure = found.filter((a) => !explained.has(a.code)).map(nameOf);
      const rows: [string, string][] = [
        ['Listed as a preservative', named.join(', ') || 'None'],
        ...(unsure.length
          ? [['Antioxidants, and additives with no job printed', unsure.join(', ')] as [string, string]]
          : []),
      ];
      if (named.length) return finding('mismatch', 'The label names a preservative.', rows, []);
      return unsure.length
        ? finding(
            'cannot-tell',
            'Nothing is listed as a preservative, but the label names additives that may do that job.',
            rows,
            [INSIDE],
          )
        : notFound('agrees', 'Nothing is listed as a preservative.', rows, [INSIDE]);
    }
    case 'no-artificial-colours': {
      if (!hasText) return noList('Colours named');
      const { found, named, unmatched } = coloursIn(text, index);
      const dyes = findAdditives(text, index).additives.filter((a) => DYES.has(a.code));
      const all = unique([...found.map(nameOf), ...dyes.map(nameOf), ...named]);
      const rows: [string, string][] = [
        ['Colours named', all.join(', ') || (unmatched ? 'Mentioned, but not named' : 'None')],
      ];
      const limits = [
        'We count as artificial the dyes that FSSAI’s standards give a chemical dye class, such as tartrazine (102), and Allura red (129).',
        INSIDE,
      ];
      const said = walk(items).some((i) => ARTIFICIAL_COLOUR.test(i.full));
      if (dyes.length || said) {
        return finding(
          'mismatch',
          dyes.length
            ? `The label names ${dyes.map(nameOf).join(', ')}, which we count as artificial.`
            : 'The label itself lists an artificial or synthetic colour.',
          rows,
          limits,
        );
      }
      return all.length || unmatched
        ? finding('cannot-tell', 'The label has colours, but does not show whether they are artificial.', rows, limits)
        : notFound('agrees', 'The label names no colour.', rows, limits);
    }
    case 'no-artificial-flavours': {
      if (!hasText) return noList('Flavourings named');
      const flavours = unique(
        walk(items)
          .filter((i) => /\bflavou?r(?:s|ings?|ed)?\b(?!\s+enhancer)/i.test(i.name))
          .map((i) => i.full),
      );
      // "Contains synthetic food colour and natural flavour" can be one item: the colour is not the flavour.
      const all = flavours.join(' ').replace(new RegExp(ARTIFICIAL_COLOUR.source, 'gi'), '');
      const rows: [string, string][] = [['Flavourings named', flavours.join('; ') || 'None']];
      if (/artificial|synthetic/i.test(all))
        return finding('mismatch', 'The label lists artificial flavouring.', rows, [INSIDE]);
      if (!flavours.length) return notFound('agrees', 'The label names no flavouring.', rows, [INSIDE]);
      if (/natur(?:e|al)[\s-]*identical/i.test(all)) {
        return finding(
          'cannot-tell',
          'The label lists nature-identical flavouring. FSSAI keeps that apart from artificial, though it is also made or separated by a chemical process.',
          rows,
          [INSIDE],
        );
      }
      return flavours.every((f) => /\bnatural\b/i.test(f))
        ? finding('agrees', 'The label lists natural flavouring only.', rows, [INSIDE])
        : finding('cannot-tell', 'The label lists flavouring without saying which kind.', rows, [INSIDE]);
    }
    case 'no-msg': {
      if (!hasText) return noList('MSG (621)');
      const found = findAdditives(text, index).additives;
      const msg = found.some((a) => a.code === 'E621');
      const similar = found.filter((a) => a.code !== 'E621' && LIKE_MSG.test(a.code)).map(nameOf);
      const rows: [string, string][] = [
        ['MSG (621)', msg ? 'On the label' : 'Not named'],
        ['Similar flavour enhancers', similar.join(', ') || 'None'],
      ];
      if (msg) return finding('mismatch', 'The label names MSG.', rows, []);
      return similar.length
        ? finding(
            'cannot-tell',
            'MSG is not named, but other flavour enhancers are. The rule does not allow another additive in its place.',
            rows,
            [INSIDE],
          )
        : notFound('agrees', 'The label does not name MSG.', rows, [INSIDE]);
    }
    case 'natural': {
      if (!hasText) return noList('Ingredients');
      const all = walk(items)
        .map((i) => i.full)
        .join(' ');
      const made = unique([
        ...(/artificial|synthetic/i.test(all) ? ['Artificial or synthetic ingredients'] : []),
        ...(/natur(?:e|al)[\s-]*identical/i.test(all) ? ['Nature-identical flavouring'] : []),
        ...findAdditives(text, index)
          .additives.filter((a) => DYES.has(a.code))
          .map(nameOf),
      ]);
      const rows: [string, string][] = [
        ['Ingredients', `${items.length}`],
        ['Artificial or nature-identical', made.join(', ') || 'None that we know of'],
      ];
      const limits = [
        'The word may also be part of a brand name. Then the pack must say that it is only a name (Regulation 4(7)).',
      ];
      if (made.length)
        return finding('mismatch', 'The label names ingredients that the rule for “natural” leaves out.', rows, limits);
      return items.length === 1 && !items[0].inside.length
        ? notFound('agrees', 'The label names a single ingredient.', rows, limits)
        : finding(
            'cannot-tell',
            'A food of several ingredients may only say “made from natural ingredients”, and only if all of them qualify. A label cannot show how each was made.',
            rows,
            limits,
          );
    }
    case 'baked':
      return finding(
        'cannot-tell',
        'There is no rule to set beside “baked”, so here are the facts the label gives about fat.',
        [
          ['Fat or oil ingredients named', hasText ? list(findItems(items, FATS)) : 'Not listed'],
          [`Total fat ${per}`, grams(facts?.per100.fat ?? null)],
        ],
        ['The FSSAI documents we hold give no meaning for “baked”. A label does not show how a food was cooked.'],
      );
    case 'high-protein': {
      const per100 = facts?.per100.protein ?? null;
      const perServing = facts?.perServing.protein ?? null;
      return finding(
        'cannot-tell',
        'The rule counts protein as a share of the recommended daily amount. That amount is not in the documents we hold, so we can’t say whether this meets it.',
        [
          [`Protein ${per}`, grams(per100)],
          [
            'Protein per serving',
            per100 === null ? 'Not listed' : perServing === null ? 'Needs a serving size' : grams(perServing),
          ],
        ],
        ['The daily amount depends on age and sex, and a label does not say who the food is for.'],
      );
    }
  }
}
