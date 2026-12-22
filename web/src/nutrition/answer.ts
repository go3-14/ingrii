import { nutritionFacts, sharesOf, spoonsOf, type PackDetails } from './facts';
import { DAILY } from './limits';
import { amountsIn, formatAmount, formatShare, formatSpoons, type Portion } from './summary';
import type { NutritionReading } from './types';

/** The one thing to know about the amount a person will eat, in words. States amounts, never a verdict. */
export interface PlainAnswer {
  title: string;
  /** The amount, what it is for, and how it compares with a day. */
  lines: string[];
  /** Up to two more, such as "Salt: 1.9 g, 39% of an adult's day". */
  also: string[];
  /** Of sugar, salt and saturated fat, the ones we have no number for. */
  missing: string[];
}

/** At or above this part of a day, something else is worth a line of its own. Our choice, shown nowhere. */
const WORTH_A_LINE = 0.1;
/** Below this part of a day for all of them, no single one leads. The number is in the sentence itself. */
const LITTLE = 0.05;

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const list = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

export function plainAnswer(reading: NutritionReading, pack: PackDetails, wanted?: Portion): PlainAnswer | null {
  const facts = nutritionFacts(reading, pack);
  const chosen = amountsIn(reading, pack, facts, wanted);
  if (!chosen) return null;
  const { scope, amounts, portion } = chosen;
  const fatIn100 = facts.per100.fat;
  const eaten = portion !== '100';
  const spoons = spoonsOf(amounts);
  const shares = sharesOf(amounts);

  /** Compared with FSSAI's daily amount for an adult. Not said for 100 g, which nobody said is eaten. */
  const day = (share: number | null, of: string) => {
    if (!eaten || share === null) return null;
    const percent = Math.round(share * 100);
    return percent > 100
      ? `More than the daily amount of ${of} for an adult (${percent}%).`
      : `${percent === 0 && share > 0 ? 'Under 1' : percent}% of the daily amount of ${of} for an adult.`;
  };

  const { sugars, addedSugars, salt, saturatedFat, transFat } = amounts;
  const sugar = sugars ?? addedSugars;
  const sugarName = sugars === null ? 'added sugar' : 'sugar';
  const items = [
    sugar !== null && {
      name: sugarName,
      amount: sugar,
      spoon: formatSpoons(sugars === null ? spoonsOf({ ...amounts, sugars: addedSugars }).sugars! : spoons.sugars!),
      share: shares.addedSugars,
      // Only for ordering: total sugar has no daily amount, so it is never shown as a share.
      weight: sugar / DAILY.addedSugars,
      day:
        addedSugars === 0 && sugar > 0
          ? 'The label lists no added sugar, so this comes with the ingredients.'
          : addedSugars === null
            ? 'The label does not say how much of it was added.'
            : day(shares.addedSugars, 'added sugar'),
    },
    salt !== null && {
      name: 'salt',
      amount: salt,
      spoon: formatSpoons(spoons.salt!),
      share: shares.sodium,
      weight: shares.sodium!,
      day: day(shares.sodium, 'salt'),
    },
    saturatedFat !== null && {
      name: 'saturated fat',
      amount: saturatedFat,
      spoon: null,
      share: shares.saturatedFat,
      weight: shares.saturatedFat!,
      day: day(shares.saturatedFat, 'saturated fat'),
    },
    transFat !== null && {
      name: 'trans fat',
      amount: transFat,
      spoon: null,
      share: shares.transFat,
      weight: shares.transFat!,
      day: day(shares.transFat, 'trans fat'),
    },
  ]
    .filter((x) => x !== false)
    .sort((a, b) => b.weight - a.weight);
  const missing = [
    ...(sugar === null ? ['sugar'] : []),
    ...(salt === null ? ['salt'] : []),
    // FSSAI lets a pack leave it out when the food has 0.5% fat or less (Regulation 5(3)(b)(ii)(C)).
    ...(saturatedFat === null && !(fatIn100 !== null && fatIn100 <= 0.5) ? ['saturated fat'] : []),
  ];
  if (!items.length) return null;

  const [top, ...rest] = items;
  if (top.weight < LITTLE && (eaten || top.weight === 0)) {
    // Total sugar is this low, so added sugar is too: it is part of it.
    const names = list(items.map((i) => (i.name === 'sugar' && top.weight > 0 ? 'added sugar' : i.name)));
    return {
      ...(top.weight === 0
        ? { title: `0 g of ${names}`, lines: [`By the label, in ${scope}.`] }
        : { title: 'Under 5% of an adult’s day', lines: [`For ${names}, in ${scope}.`] }),
      also: [],
      missing,
    };
  }
  const amount = formatAmount(top.amount, 'g');
  const isSugar = top.name === sugarName;
  // A spoon of sugar is easy to picture. A quarter spoon of salt sounds like nothing when it is a third of a day,
  // so for everything else the part of a day comes first.
  const percent = !isSugar && eaten && top.share !== null ? Math.round(top.share * 100) : null;
  const spoon = top.spoon ? `, ${top.spoon}` : '';
  return {
    ...(percent !== null
      ? {
          title:
            percent > 100 ? `More than an adult’s daily ${top.name}` : `${percent}% of an adult’s daily ${top.name}`,
          lines: [
            `${capital(amount)} in ${scope}${spoon}.`,
            ...(percent > 100 ? [`That is ${percent}% of FSSAI’s daily amount.`] : []),
          ],
        }
      : isSugar && top.spoon
        ? {
            title: `${capital(top.spoon)} of ${top.name}`,
            lines: [`${amount} in ${scope}.`, ...(top.day ? [top.day] : [])],
          }
        : { title: `${amount} of ${top.name}`, lines: [`In ${scope}${spoon}.`] }),
    also: rest
      .filter((i) => i.weight >= WORTH_A_LINE)
      .slice(0, 2)
      .map((i) => {
        const share = eaten && i.share ? formatShare(i.share) : null;
        const what = share && i.name === 'sugar' ? `added sugar is ${share}` : share;
        return `${capital(i.name)}: ${[formatAmount(i.amount, 'g'), i.spoon, what].filter(Boolean).join(', ')}`;
      }),
    missing,
  };
}
