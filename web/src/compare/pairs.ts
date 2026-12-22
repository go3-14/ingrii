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
  /** Other words on the pack that a difference uses, such as how to make it. */
  also?: string[];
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
  /** Up to 4, the main one first. Empty when the two labels list the same things. */
  differences: PairDifference[];
  /** What the two labels have in common. Never empty, so the page does not show one side of the story. */
  alike: string[];
  rules: PairRule[];
  /** What the person checking should look at first. Shown while the pair is a draft. */
  toCheck: string[];
}

const off = (code: string) => `https://world.openfoodfacts.org/product/${code}`;

const UK_SUGAR_LEVY: PairRule = {
  text: 'In the UK, makers pay a levy on soft drinks with added sugar once they reach 5 g of sugar in 100 ml.',
  evidence: 'it contains at least 5 grams (g) of sugar per 100 millilitres (ml) in its ready to drink or diluted form',
  source: {
    title: 'Check if your drink is liable for the Soft Drinks Industry Levy, GOV.UK',
    url: 'https://www.gov.uk/guidance/check-if-your-drink-is-liable-for-the-soft-drinks-industry-levy',
    checkedOn: '2026-12-23',
  },
};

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
      UK_SUGAR_LEVY,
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
    id: 'coca-cola',
    name: 'Coca-Cola',
    names: ['Coca-Cola', 'Coca-Cola Original Taste', 'Coca Cola', 'Coke'],
    headline: 'Nearly the same. Both list the same colour and acid, and the same amount of sugar.',
    checkedOn: null,
    india: {
      name: 'Coca-Cola Original Taste',
      size: '400 ml',
      country: 'India',
      text: 'CARBONATED WATER, SUGAR, ACIDITY REGULATOR (338), CAFFEINE (8.7 mg/100 g), COLOUR (150d), FLAVOURS (NATURAL FLAVOURING SUBSTANCES).',
      table: ['TOTAL SUGARS 10.6 g'],
      per: '100 ml',
      photosFrom: '2025-09-26',
      photos: off('8901764012600'),
    },
    abroad: {
      name: 'Coca-Cola Original Taste',
      size: '1.5 litres',
      country: 'United Kingdom',
      text: 'Carbonated Water, Sugar, Colour (Caramel E150d), Acid (Phosphoric Acid), Natural Flavourings Including Caffeine.',
      table: ['of which sugars: 10.6g'],
      per: '100 ml',
      photosFrom: '2020-08-06',
      photos: off('5000112585452'),
    },
    differences: [
      {
        topic: 'Caffeine',
        india: { say: '8.7 mg in 100 g', printed: 'CAFFEINE (8.7 mg/100 g)' },
        abroad: { say: 'Listed, with no amount', printed: 'Natural Flavourings Including Caffeine' },
        more: [{ id: 'caffeine', name: 'Caffeine' }],
      },
    ],
    alike: [
      'Sugar is 10.6 g in 100 ml on both.',
      'Both list phosphoric acid (338) and caramel colour (150d).',
      'Water comes first and sugar second on both.',
    ],
    rules: [],
    toCheck: ['The UK photos are from 2020. Find a current UK pack.'],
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
  {
    id: 'sprite',
    name: 'Sprite',
    names: ['Sprite', 'Sprite Lemon-Lime'],
    headline:
      'The India version has more than twice the sugar. The UK version lists two sweeteners, and India lists one.',
    checkedOn: null,
    india: {
      name: 'Sprite',
      size: '250 ml',
      country: 'India',
      text: 'CARBONATED WATER, SUGAR, ACIDITY REGULATORS (330, 331(iii)), PRESERVATIVE (211), SWEETENER (960), FLAVOURS (NATURAL FLAVOURING SUBSTANCES).',
      table: ['TOTAL SUGARS 9.8 g', 'SODIUM 14 mg'],
      per: '100 ml',
      photosFrom: '2026-09-16',
      photos: off('8901764032912'),
    },
    abroad: {
      name: 'Sprite',
      size: '2 litres',
      country: 'United Kingdom',
      text: 'Carbonated Water, Sugar, Acids (Citric Acid, Tartaric Acid), Acidity Regulator (Sodium Citrates), Sweeteners (Acesulfame-K, Aspartame), Natural Lemon And Lime Flavourings. Contains a Source of Phenylalanine.',
      table: ['of which sugars: 4.4g', 'Salt: 0.04g'],
      per: '100 ml',
      photosFrom: '2026-08-15',
      photos: off('5449000004864'),
    },
    differences: [
      {
        topic: 'Sugar',
        india: { say: '9.8 g in 100 ml', printed: 'TOTAL SUGARS 9.8 g' },
        abroad: { say: '4.4 g in 100 ml', printed: 'of which sugars: 4.4g' },
        more: [],
      },
      {
        topic: 'Sweeteners',
        india: { say: 'Steviol glycosides (960)', printed: 'SWEETENER (960)' },
        abroad: { say: 'Acesulfame K and aspartame', printed: 'Sweeteners (Acesulfame-K, Aspartame)' },
        more: [
          { id: 'E960', name: 'Steviol glycosides (960)' },
          { id: 'E951', name: 'Aspartame (951)' },
          { id: 'E950', name: 'Acesulfame K (950)' },
        ],
      },
      {
        topic: 'Preservative',
        india: { say: 'Sodium benzoate (211)', printed: 'PRESERVATIVE (211)' },
        abroad: { say: 'None listed', printed: null },
        more: [{ id: 'E211', name: 'Sodium benzoate (211)' }],
      },
    ],
    alike: [
      'Water comes first and sugar second on both.',
      'Both list citric acid (330) and natural flavourings.',
      'Salt is about the same: 0.04 g in 100 ml.',
    ],
    rules: [UK_SUGAR_LEVY],
    toCheck: ['The UK photos do not show where the bottle was made. Check a bottle bought in the UK.'],
  },
  {
    id: 'quaker-oats',
    name: 'Quaker Rolled Oats',
    names: ['Quaker Rolled Oats', 'Quaker Oats Rolled Oats', 'Rolled Oats Quaker'],
    headline: 'The same. Rolled oats are the only ingredient on both.',
    checkedOn: null,
    india: {
      name: 'Quaker Rolled Oats',
      size: '1 kg',
      country: 'India',
      text: 'ROLLED OATS',
      table: ['TOTAL SUGARS (g) 1.8', 'ADDED SUGARS (g) 0', 'TOTAL DIETARY FIBRE (g) 10', 'SODIUM (mg) 9.5'],
      per: '100 g',
      photosFrom: '2026-05-04',
      photos: off('8901491100106'),
    },
    abroad: {
      name: 'Quaker Rolled Oats',
      size: '1 kg',
      country: 'United Kingdom',
      text: '100% Quaker Rolled Oats.',
      table: ['of which Sugars 1.1 g', 'Fibre 9.0 g', 'Salt 0 g'],
      per: '100 g',
      photosFrom: '2023-09-11',
      photos: off('5000108031826'),
    },
    differences: [],
    alike: [
      'Rolled oats are the only ingredient on both.',
      'Fibre is close: 10 g in India and 9 g in the UK, in 100 g.',
      'Both have under 2 g of sugar in 100 g, and almost no salt.',
    ],
    rules: [],
    toCheck: ['The UK ingredient photo is a little blurred. Read it on a real pack.'],
  },
  {
    id: 'doritos-chilli',
    name: 'Doritos chilli',
    names: ['Doritos Sweet Chilli', 'Doritos Chilli Heatwave'],
    headline: 'The India pack lists palmolein and has more saturated fat. The UK pack lists rapeseed oil.',
    checkedOn: null,
    india: {
      name: 'Doritos Sweet Chilli',
      size: null,
      country: 'India',
      text: 'Corn (79%), Edible Vegetable Oil (Palmolein), *Seasoning (Sugar, Iodised Salt, ~Spices & Condiments, Acidity Regulators (296, 330, 260), Flavour (Natural and Nature Identical Flavouring Substances), Fructose, Flavour Enhancers (631, 627), Tomato Powder, Wheat Maltodextrin, Anticaking Agent (551), Color (160c), Antioxidant (300)).',
      table: ['Total Sugars 6.5 g', 'Saturated Fat 8.7 g', 'Sodium 641 mg'],
      per: '100 g',
      photosFrom: '2024-04-16',
      photos: off('8901491001083'),
    },
    abroad: {
      name: 'Doritos Chilli Heatwave',
      size: null,
      country: 'United Kingdom',
      text: 'Corn (Maize), Rapeseed Oil, Chilli Heatwave Flavour [Sugar, Flavourings, Flavour Enhancers (Monosodium Glutamate, Disodium Guanylate), Potassium Chloride, Hydrolysed Vegetable Protein, Salt, Garlic Powder, Paprika Powder, Onion Powder, Acid (Citric Acid), Cayenne Pepper, Colour (Paprika Extract)], Antioxidants (Rosemary Extract, Ascorbic Acid, Tocopherol Rich Extract, Citric Acid).',
      table: ['of which sugars 4.5g', 'of which saturates 2.0g', 'SALT 1.1g'],
      per: '100 g',
      photosFrom: '2025-09-19',
      photos: off('5000328039138'),
    },
    differences: [
      {
        topic: 'Oil',
        india: { say: 'Palmolein', printed: 'Edible Vegetable Oil (Palmolein)' },
        abroad: { say: 'Rapeseed oil', printed: 'Rapeseed Oil' },
        more: [{ id: 'palmolein', name: 'Palmolein' }],
      },
      {
        topic: 'Saturated fat',
        india: { say: '8.7 g in 100 g', printed: 'Saturated Fat 8.7 g' },
        abroad: { say: '2 g in 100 g', printed: 'of which saturates 2.0g' },
        more: [],
      },
      {
        topic: 'Salt',
        india: { say: '1.6 g in 100 g, worked out from sodium', printed: 'Sodium 641 mg' },
        abroad: { say: '1.1 g in 100 g', printed: 'SALT 1.1g' },
        more: [],
      },
      {
        topic: 'Flavour enhancers',
        india: { say: '631 and 627', printed: 'Flavour Enhancers (631, 627)' },
        abroad: {
          say: 'MSG and disodium guanylate (627)',
          printed: 'Flavour Enhancers (Monosodium Glutamate, Disodium Guanylate)',
        },
        more: [
          { id: 'E621', name: 'MSG (621)' },
          { id: 'E631', name: 'Disodium inosinate (631)' },
          { id: 'E627', name: 'Disodium guanylate (627)' },
        ],
      },
    ],
    alike: [
      'Corn comes first and oil second on both.',
      'Both list disodium guanylate (627), citric acid (330) and ascorbic acid (300).',
    ],
    rules: [],
    toCheck: [
      'These are two different chilli flavours, the closest we found. Some differences may come from the flavour.',
      'The India photos are from 2024, and glare hides part of “Color (160c)”.',
    ],
  },
  {
    id: 'corn-flakes',
    name: 'Kellogg’s Corn Flakes',
    names: [
      'Kelloggs Corn Flakes',
      'Kellogg’s Corn Flakes',
      "Kellogg's Corn Flakes",
      "Kellogg's Corn Flakes Original",
      'Kelloggs Corn Flakes Original',
    ],
    headline: 'Close to the same. India adds an antioxidant, and has a little more sugar.',
    checkedOn: null,
    india: {
      name: 'Kellogg’s Corn Flakes Original',
      size: '900 g',
      country: 'India',
      text: 'CORN GRITS (90%), SUGAR, CEREAL EXTRACT, IODIZED SALT, VITAMINS, ANTIOXIDANT (INS 307b), MINERALS.',
      table: ['TOTAL SUGARS 9.2 g', 'SODIUM 490 mg'],
      per: '100 g',
      photosFrom: '2022-11-27',
      photos: off('8901499008893'),
    },
    abroad: {
      name: 'Kellogg’s Corn Flakes',
      size: null,
      country: 'United Kingdom',
      text: 'Maize, barley malt extract, sugar, salt, niacin, iron, vitamin B6, riboflavin, thiamin, folic acid, vitamin D, vitamin B12.',
      table: ['of which sugars 8.0 g', 'Salt 1.1 g'],
      per: '100 g',
      photosFrom: '2024-11-19',
      photos: off('5059319033501'),
    },
    differences: [
      {
        topic: 'Sugar',
        india: { say: '9.2 g in 100 g', printed: 'TOTAL SUGARS 9.2 g' },
        abroad: { say: '8 g in 100 g', printed: 'of which sugars 8.0 g' },
        more: [],
      },
      {
        topic: 'Second ingredient',
        india: { say: 'Sugar', printed: 'CORN GRITS (90%), SUGAR' },
        abroad: { say: 'Barley malt extract', printed: 'Maize, barley malt extract' },
        more: [{ id: 'malt-extract', name: 'Malt extract' }],
      },
      {
        topic: 'Antioxidant',
        india: { say: 'Tocopherols (307b)', printed: 'ANTIOXIDANT (INS 307b)' },
        abroad: { say: 'None listed', printed: null },
        more: [{ id: 'E307b', name: 'Tocopherols (307b)' }],
      },
    ],
    alike: [
      'Corn is the first ingredient on both.',
      'Both add vitamins and iron.',
      'Salt is close: 1.2 g in India and 1.1 g in the UK, in 100 g.',
    ],
    rules: [],
    toCheck: [
      'The India nutrition photo is from 2022 and the ingredient photo from 2025. They may be from different packs.',
    ],
  },
  {
    id: 'horlicks',
    name: 'Horlicks',
    names: ['Horlicks', 'Horlicks Classic Malt'],
    headline: 'About the same total sugar. The India pack starts with malt, and the UK pack with wheat.',
    checkedOn: null,
    india: {
      name: 'Horlicks',
      size: null,
      country: 'India',
      text: 'Malt (66.7%) [Barley (32%), Wheat Flour (Atta), Wheat, Millet], Milk Solids (14%), Sugar, Wheat Gluten, Minerals, Edible Iodized Salt, Soy Protein Isolate, Acidity Regulators [INS 501(ii), INS 500(ii)], Vitamins.',
      also: ['Take 200 ml of hot or cold, milk or water.'],
      table: ['Total Sugars 46 g', 'Sodium 400 mg'],
      per: '100 g',
      photosFrom: '2024-10-30',
      photos: off('8901030976094'),
    },
    abroad: {
      name: 'Horlicks Instant',
      size: null,
      country: 'United Kingdom',
      text: 'Wheat 33% (Wheat Flour and Malted Wheat), Dried Skimmed Milk, Malted Barley 19%, Dried Whey (Milk), Sugar, Calcium Carbonate, Palm Oil, Anti-caking Agent (E551), Salt, Stabilisers (Guar Gum, E466), Vitamin Mix (Vitamin C, Niacin, Vitamin E, Pantothenic Acid, Vitamin B6, Riboflavin, Thiamin, Folic Acid, Biotin, Vitamin D, Vitamin B12), Ferric Pyrophosphate, Zinc Oxide.',
      also: ['just add water'],
      table: ['of which sugars (46.4g)', 'Salt 1.2g'],
      per: '100 g',
      photosFrom: '2020-07-21',
      photos: off('5060113917676'),
    },
    differences: [
      {
        topic: 'First ingredient',
        india: { say: 'Malt, 66.7%', printed: 'Malt (66.7%)' },
        abroad: { say: 'Wheat, 33%', printed: 'Wheat 33% (Wheat Flour and Malted Wheat)' },
        more: [{ id: 'malt-extract', name: 'Malt extract' }],
      },
      {
        topic: 'How to make it',
        india: { say: 'With milk or water', printed: 'milk or water' },
        abroad: { say: 'With water', printed: 'just add water' },
        more: [],
      },
      {
        topic: 'Milk',
        india: { say: 'Milk solids, 14%', printed: 'Milk Solids (14%)' },
        abroad: {
          say: 'Dried skimmed milk and dried whey',
          printed: 'Dried Skimmed Milk, Malted Barley 19%, Dried Whey (Milk)',
        },
        more: [
          { id: 'milk-solids', name: 'Milk solids' },
          { id: 'whey', name: 'Whey' },
        ],
      },
      {
        topic: 'Palm oil',
        india: { say: 'None listed', printed: null },
        abroad: { say: 'Listed', printed: 'Palm Oil' },
        more: [{ id: 'palm-oil', name: 'Palm oil' }],
      },
    ],
    alike: [
      'Total sugar is almost the same: 46 g in India and 46.4 g in the UK, in 100 g.',
      'Both list barley, wheat, milk and sugar, with added vitamins and minerals.',
    ],
    rules: [],
    toCheck: [
      'The UK pack is the instant kind, made with water. A UK pack made with milk would be a closer match.',
      'The India ingredient photo is blurred, so read “Millet” and the acidity regulators on a real pack.',
      'The UK ingredient photo is from 2020.',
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
      if (
        printed !== null &&
        ![p.text, ...(p.also ?? [])].some((t) => t.includes(printed)) &&
        !p.table.includes(printed)
      ) {
        out.push(`${side}: "${printed}" is not on the label`);
      }
    }
  }
  if (pair.india.country.trim().toLowerCase() === pair.abroad.country.trim().toLowerCase()) {
    out.push('both packs are from the same country');
  }
  if (pair.india.per !== pair.abroad.per) out.push('the tables are not per the same amount');
  if (pair.differences.length > 4) out.push('more than 4 differences');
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
