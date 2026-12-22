/** One side of a pair, copied from photos of the pack. */
export interface PairedPack {
  /** Name on the front of the pack. */
  name: string;
  /** Pack size, when a photo shows it. */
  size: string | null;
  /** Country the pack was made for. */
  country: string;
  /** The ingredient words as printed, without allergen notes. */
  text: string;
  /** Printed lines of the nutrition table that a difference uses, per `per`. */
  table: string[];
  per: '100 g' | '100 ml';
  /** Oldest day the photos used here were uploaded, `YYYY-MM-DD`. The pack may be older. */
  photosFrom: string;
  /** Where the photos are. */
  photos: string;
}

export interface PairSide {
  /** What we tell people. */
  say: string;
  /** The exact words it rests on, from `text` or `table`. `null` when the point is that nothing is listed. */
  printed: string | null;
}

export interface PairDifference {
  topic: string;
  india: PairSide;
  abroad: PairSide;
  /** Ingredients people can read more about: a code or a word id, with the name to show. */
  more: { id: string; name: string }[];
}

/** A rule abroad that may matter. It is never given as the reason for a difference. */
export interface PairRule {
  text: string;
  /** The source's exact words. */
  evidence: string;
  source: { title: string; url: string; checkedOn: string };
}

export interface ProductPair {
  id: string;
  /** Short name for the list. */
  name: string;
  /** Titles a scan may have that mean this product. Compared whole, so other flavours do not match. */
  names: string[];
  /** The main difference, in one sentence that names both countries. */
  headline: string;
  /**
   * Day a person compared every line here with both packs, `YYYY-MM-DD`. `null` is a draft, and is shown as one.
   * Only that person may fill it in. Git records who it was.
   */
  checkedOn: string | null;
  india: PairedPack;
  abroad: PairedPack;
  differences: PairDifference[];
  /** What the two labels have in common. Never empty, so the page does not show one side of the story. */
  alike: string[];
  rules: PairRule[];
  /** What the person checking should look at first. Shown while the pair is a draft. */
  toCheck: string[];
}

const off = (code: string) => `https://world.openfoodfacts.org/product/${code}`;

/**
 * The same food in India and abroad. Read from pack photos on Open Food Facts, not from its typed-in values,
 * which did not match the photos on several packs.
 */
export const PAIRS: ProductPair[] = [
  {
    id: 'fanta-orange',
    name: 'Fanta Orange',
    names: ['Fanta', 'Fanta Orange', 'Fanta Orange Flavour'],
    headline: 'The UK version lists orange juice. The India version lists a colour and flavours, and no juice.',
    checkedOn: null,
    india: {
      name: 'Fanta, Added Orange Flavour',
      size: '750 ml',
      country: 'India',
      text: 'CARBONATED WATER, SUGAR, ACIDITY REGULATOR (330), STABILIZERS (414, 445), PRESERVATIVE (211), COLOUR (110), FLAVOURS (NATURAL & NATURE-IDENTICAL FLAVORING SUBSTANCES).',
      table: ['TOTAL SUGARS 13.7 g', 'SODIUM 22.3 mg'],
      per: '100 ml',
      photosFrom: '2023-04-17',
      photos: off('8901764022272'),
    },
    abroad: {
      name: 'Fanta Orange',
      size: '330 ml',
      country: 'United Kingdom',
      text: 'Carbonated Water, Sugar, Orange Juice From Concentrate (3.7%), Citrus Fruit From Concentrate (1.3%), Acids (Citric Acid, Malic Acid), Vegetable Extracts (Carrot, Pumpkin), Sweeteners (Acesulfame K, Sucralose), Preservative (Potassium Sorbate), Acidity Regulator (Sodium Citrates), Stabiliser (Guar Gum), Natural Orange Flavourings With Other Natural Flavourings, Antioxidant (Ascorbic Acid).',
      table: ['of which sugars: 4.5g', 'Salt: 0g'],
      per: '100 ml',
      photosFrom: '2022-05-13',
      photos: off('5000112552119'),
    },
    differences: [
      {
        topic: 'Orange juice',
        india: { say: 'None listed', printed: null },
        abroad: { say: '3.7% orange juice', printed: 'Orange Juice From Concentrate (3.7%)' },
        more: [],
      },
      {
        topic: 'Colour',
        india: { say: 'Colour 110, sunset yellow', printed: 'COLOUR (110)' },
        abroad: {
          say: 'No colour named. It lists carrot and pumpkin extracts.',
          printed: 'Vegetable Extracts (Carrot, Pumpkin)',
        },
        more: [{ id: 'E110', name: 'Sunset yellow (110)' }],
      },
      {
        topic: 'Sugar',
        india: { say: '13.7 g in 100 ml', printed: 'TOTAL SUGARS 13.7 g' },
        abroad: { say: '4.5 g in 100 ml', printed: 'of which sugars: 4.5g' },
        more: [],
      },
      {
        topic: 'Sweeteners',
        india: { say: 'None listed', printed: null },
        abroad: { say: 'Two, as well as sugar', printed: 'Sweeteners (Acesulfame K, Sucralose)' },
        more: [],
      },
    ],
    alike: [
      'Carbonated water comes first and sugar second on both.',
      'Both have a preservative and a stabiliser, though not the same ones.',
    ],
    rules: [
      {
        text: 'In the UK, makers pay a levy on soft drinks with added sugar once they reach 5 g of sugar in 100 ml.',
        evidence:
          'it contains at least 5 grams (g) of sugar per 100 millilitres (ml) in its ready to drink or diluted form',
        source: {
          title: 'Check if your drink is liable for the Soft Drinks Industry Levy, GOV.UK',
          url: 'https://www.gov.uk/guidance/check-if-your-drink-is-liable-for-the-soft-drinks-industry-levy',
          checkedOn: '2026-12-23',
        },
      },
      {
        text: 'In the UK, food and drink with sunset yellow must print this: “May have an adverse effect on activity and attention in children”.',
        evidence: 'Food and drink containing any of these six colours must carry a warning on the packaging.',
        source: {
          title: 'Food additives, Food Standards Agency',
          url: 'https://www.gov.uk/government/publications/food-additives/food-additives',
          checkedOn: '2026-12-23',
        },
      },
    ],
    toCheck: [
      'The UK photos are from 2022, and a newer UK bottle seems to have a changed recipe. Find a current UK pack.',
      'The India photos are from 2023. A 2025 photo of the 2 litre bottle shows the same ingredients.',
    ],
  },
  {
    id: 'kitkat',
    name: 'KitKat',
    names: ['KitKat', 'Kit Kat', 'Nestle KitKat', 'Nestle Kit Kat', 'Nestlé KitKat'],
    headline: 'The UK pack calls it milk chocolate and lists cocoa butter. The India pack calls it a coated wafer.',
    checkedOn: null,
    india: {
      name: 'KitKat',
      size: '22.1 g',
      country: 'India',
      text: 'Coated Wafer. Sugar, Milk solids (16.2%), Fractionated vegetable fat, Hydrogenated vegetable fats, Refined Wheat flour (Maida), Cocoa solids (4.5%), Emulsifier (Soya lecithin), Yeast, Raising agent (500(ii)), Artificial (Vanilla) flavouring substance, Iodised salt, Flour treatment agent (516) and Nature identical flavouring substance.',
      table: ['Total Sugars (g) 35.1', 'Saturated Fat (g) (not more than) 24.5', 'Sodium (mg) 97.4'],
      per: '100 g',
      photosFrom: '2025-04-02',
      photos: off('8901058015171'),
    },
    abroad: {
      name: 'KitKat, four fingers',
      size: '41.5 g',
      country: 'United Kingdom',
      text: 'Four crispy wafer fingers covered with milk chocolate (66%). sugar, WHEAT flour (WHEAT flour, calcium, niacin, iron, folic acid, thiamin), whole MILK powder, cocoa mass, cocoa butter, vegetable fats (palm, shea, palm kernel, sal), whey powder product (MILK), skimmed MILK powder, emulsifier (lecithins), yeast, raising agent (sodium bicarbonate), glucose syrup, butterfat (MILK), whey powder (MILK), natural flavourings.',
      table: ['of which: sugars 49.6g', 'of which: saturates 13.8g', 'Salt 0.22g'],
      per: '100 g',
      photosFrom: '2026-03-07',
      photos: off('7613035220126'),
    },
    differences: [
      {
        topic: 'What the pack calls it',
        india: { say: 'Coated wafer', printed: 'Coated Wafer' },
        abroad: { say: 'Wafer covered with milk chocolate', printed: 'covered with milk chocolate (66%)' },
        more: [],
      },
      {
        topic: 'Fats',
        india: {
          say: 'Fractionated and hydrogenated vegetable fats',
          printed: 'Fractionated vegetable fat, Hydrogenated vegetable fats',
        },
        abroad: {
          say: 'Cocoa butter, then palm, shea, palm kernel and sal fats',
          printed: 'cocoa butter, vegetable fats (palm, shea, palm kernel, sal)',
        },
        more: [
          { id: 'hydrogenated-fat', name: 'Hydrogenated fat' },
          { id: 'fractionated-fat', name: 'Fractionated fat' },
          { id: 'cocoa-butter', name: 'Cocoa butter' },
        ],
      },
      {
        topic: 'Flavourings',
        india: { say: 'Artificial vanilla and nature identical', printed: 'Artificial (Vanilla) flavouring substance' },
        abroad: { say: 'Natural', printed: 'natural flavourings' },
        more: [
          { id: 'artificial-flavour', name: 'Artificial flavour' },
          { id: 'nature-identical-flavour', name: 'Nature identical flavour' },
        ],
      },
      {
        topic: 'Sugar',
        india: { say: '35.1 g in 100 g', printed: 'Total Sugars (g) 35.1' },
        abroad: { say: '49.6 g in 100 g', printed: 'of which: sugars 49.6g' },
        more: [],
      },
    ],
    alike: [
      'Sugar is the first ingredient on both.',
      'Both use lecithin as the emulsifier, and sodium bicarbonate (500) to make the wafer rise.',
      'Salt is about the same: 0.24 g in India and 0.22 g in the UK, in 100 g.',
    ],
    rules: [],
    toCheck: [
      'The India ingredient photo is blurred. Read “Cocoa solids (4.5%)”, “500(ii)” and the flavouring words on a real pack.',
      'The India pack gives saturated fat as “not more than” 24.5 g. That is a limit, not an amount, so we do not compare it.',
    ],
  },
  {
    id: 'lays-salted',
    name: 'Lay’s Classic Salted and Walkers Ready Salted',
    names: ['Lay’s Classic Salted', "Lay's Classic Salted", 'Lays Classic Salted', 'Walkers Ready Salted'],
    headline: 'The India pack lists palmolein and rice bran oil. The UK pack lists sunflower and rapeseed oil.',
    checkedOn: null,
    india: {
      name: 'Lay’s Classic Salted',
      size: '35 g',
      country: 'India',
      text: 'Potato, Edible Vegetable Oil (Palmolein, Rice Bran Oil), Iodised Salt (0.9%).',
      table: ['Total Sugars 0.6 g', 'Total Fat 35.1 g', 'Saturated Fat 13.2 g', 'Sodium 500 mg'],
      per: '100 g',
      photosFrom: '2025-06-09',
      photos: off('8901491503013'),
    },
    abroad: {
      name: 'Walkers Ready Salted',
      size: null,
      country: 'United Kingdom',
      text: 'Potatoes, Vegetable Oils (Sunflower, Rapeseed, in varying proportions), Salt, Antioxidants (Rosemary Extract, Ascorbic Acid, Tocopherol Rich Extract, Citric Acid).',
      table: ['of which Sugars 0.4g', 'Fat 31g', 'of which Saturates 2.5g', 'Salt 1.3g'],
      per: '100 g',
      photosFrom: '2025-07-24',
      photos: off('5000328036588'),
    },
    differences: [
      {
        topic: 'Oil',
        india: { say: 'Palmolein and rice bran oil', printed: 'Edible Vegetable Oil (Palmolein, Rice Bran Oil)' },
        abroad: {
          say: 'Sunflower and rapeseed oil',
          printed: 'Vegetable Oils (Sunflower, Rapeseed, in varying proportions)',
        },
        more: [{ id: 'palmolein', name: 'Palmolein' }],
      },
      {
        topic: 'Saturated fat',
        india: { say: '13.2 g in 100 g', printed: 'Saturated Fat 13.2 g' },
        abroad: { say: '2.5 g in 100 g', printed: 'of which Saturates 2.5g' },
        more: [],
      },
      {
        topic: 'Antioxidants',
        india: { say: 'None listed', printed: null },
        abroad: {
          say: 'Four, including rosemary extract',
          printed: 'Antioxidants (Rosemary Extract, Ascorbic Acid, Tocopherol Rich Extract, Citric Acid)',
        },
        more: [],
      },
    ],
    alike: [
      'Both are potato, oil and salt, in that order.',
      'Salt is about the same: 1.25 g in India and 1.3 g in the UK, in 100 g.',
      'Both have less than 1 g of sugar in 100 g.',
    ],
    rules: [],
    toCheck: [
      'Glare hides the second oil on the India photo. “Rice Bran” comes from the text typed in by a volunteer.',
      'We picked Walkers as the closest UK pack. We have no source that says it is the same product.',
    ],
  },
];

export const isChecked = (p: ProductPair) => p.checkedOn !== null;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What is missing or unsupported in a pair. Empty when it is complete. Used by the data test. */
export function pairProblems(pair: ProductPair): string[] {
  const out: string[] = [];
  const sides = [
    ['india', pair.india],
    ['abroad', pair.abroad],
  ] as const;
  for (const [side, p] of sides) {
    if (!p.name.trim()) out.push(`${side}: no name`);
    if (!p.country.trim()) out.push(`${side}: no country`);
    if (!p.text.trim()) out.push(`${side}: no ingredients`);
    if (!DAY.test(p.photosFrom)) out.push(`${side}: no photo date`);
    if (!p.photos.startsWith('https://')) out.push(`${side}: photo link is not https`);
    for (const d of pair.differences) {
      const { printed } = d[side];
      if (printed !== null && !p.text.includes(printed) && !p.table.includes(printed)) {
        out.push(`${side}: "${printed}" is not on the label`);
      }
    }
  }
  if (pair.india.country.trim().toLowerCase() === pair.abroad.country.trim().toLowerCase()) {
    out.push('both packs are from the same country');
  }
  if (pair.india.per !== pair.abroad.per) out.push('the tables are not per the same amount');
  if (pair.differences.length < 2 || pair.differences.length > 4) out.push('needs 2 to 4 differences');
  if (pair.alike.length === 0) out.push('nothing in common is listed');
  if (pair.checkedOn !== null && !DAY.test(pair.checkedOn)) out.push('the check has no date');
  for (const r of pair.rules) {
    if (!r.evidence.trim() || !r.source.url.startsWith('https://') || !DAY.test(r.source.checkedOn)) {
      out.push(`rule without a source: ${r.text}`);
    }
  }
  return out;
}

const key = (s: string) =>
  s
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The pair a scanned or typed pack belongs to, by its whole name. "Fanta Apple" is not "Fanta". */
export function pairFor(title: string, pairs: ProductPair[] = PAIRS): ProductPair | undefined {
  const wanted = key(title);
  return wanted ? pairs.find((p) => p.names.some((n) => key(n) === wanted)) : undefined;
}
