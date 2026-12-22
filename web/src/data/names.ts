import type { DataSource } from './india';

/**
 * Other names that labels print for an additive, such as "baking soda" for INS 500(ii). They only help to
 * find it: people see the sourced name from `additives-india.json`. FSSAI's own names and sub-code names are
 * not repeated here, because `buildIndex` reads them from that file.
 *
 * Every name is copied from its source, where it is the title of the entry or listed as a synonym. Leave out
 * a name that could mean something else on a label, such as "gypsum", "alum" or "silica" (the sachet in the pack).
 */
export const NAME_SOURCES = {
  eu: {
    title: 'Commission Regulation (EU) No 231/2012, specifications for food additives, as first published',
    url: 'https://eur-lex.europa.eu/eli/reg/2012/231/oj',
    checked: '2026-12-22',
  },
  us: {
    title: 'US Code of Federal Regulations, title 21, part 184',
    url: 'https://www.ecfr.gov/current/title-21/part-184',
    checked: '2026-12-22',
  },
  maker: {
    title: 'Ajinomoto Group, "What is AJI-NO-MOTO and how is it made?"',
    url: 'https://www.ajinomoto.com/msg/what-is-aji-no-moto-and-how-is-it-made',
    checked: '2026-12-22',
  },
} satisfies Record<string, DataSource>;

export interface OtherNames {
  /** The app's key, as in the dataset. */
  code: string;
  source: keyof typeof NAME_SOURCES;
  /** Written as in the source. Under 5 letters, a name counts only when the label prints it the same way. */
  names: string[];
}

const eu = (code: string, ...names: string[]): OtherNames => ({ code, source: 'eu', names });

export const OTHER_NAMES: OtherNames[] = [
  eu('E120', 'Carmine', 'Carminic acid', 'Cochineal'),
  eu('E122', 'Azorubine'),
  eu('E124', 'Ponceau 4R'),
  eu('E127', 'Erythrosine'),
  eu('E129', 'Allura red'),
  eu('E132', 'Indigotine'),
  eu('E133', 'Brilliant blue'),
  eu('E151', 'Brilliant black BN'),
  eu('E153', 'Vegetable carbon'),
  eu('E160a', 'Beta-carotene', 'Plant carotenes'),
  eu('E160c', 'Paprika extract', 'Capsanthin', 'Capsorubin', 'Paprika oleoresin'),
  eu('E162', 'Beetroot red', 'Betanin'),
  eu('E214', 'Ethylparaben', 'Ethyl p-hydroxybenzoate'),
  eu('E218', 'Methylparaben', 'Methyl p-hydroxybenzoate'),
  eu('E222', 'Sodium bisulphite'),
  eu('E223', 'Sodium metabisulphite', 'Sodium pyrosulphite'),
  eu('E224', 'Potassium pyrosulphite'),
  eu('E227', 'Calcium bisulphite'),
  eu('E228', 'Potassium bisulphite'),
  eu('E235', 'Natamycin', 'Pimaricin'),
  eu('E262', 'Sodium diacetate'),
  eu('E316', 'Sodium isoascorbate'),
  eu('E319', 'TBHQ', 'Tertiary-butylhydroquinone'),
  eu('E320', 'BHA'),
  eu('E321', 'BHT'),
  eu('E331', 'Monosodium citrate', 'Disodium citrate', 'Trisodium citrate'),
  eu('E332', 'Monopotassium citrate', 'Tripotassium citrate'),
  eu('E333', 'Monocalcium citrate', 'Dicalcium citrate'),
  eu('E337', 'Potassium sodium tartrate'),
  eu('E338', 'Orthophosphoric acid'),
  eu('E339', 'Monosodium phosphate', 'Disodium phosphate', 'Trisodium phosphate', 'Disodium orthophosphate'),
  eu('E340', 'Monopotassium phosphate', 'Dipotassium phosphate', 'Tripotassium phosphate'),
  eu('E341', 'Monocalcium phosphate', 'Dicalcium phosphate'),
  eu('E343', 'Monomagnesium phosphate', 'Dimagnesium phosphate'),
  eu('E385', 'Calcium disodium EDTA'),
  eu('E392', 'Extracts of rosemary', 'Extract of rosemary'),
  eu('E406', 'Agar'),
  eu('E407a', 'Processed eucheuma seaweed'),
  eu('E410', 'Locust bean gum', 'Carob bean gum'),
  eu('E413', 'Tragacanth'),
  eu('E414', 'Acacia gum', 'Gum arabic'),
  eu('E416', 'Gum karaya'),
  eu('E420', 'D-sorbitol'),
  eu('E422', 'Glycerin', 'Glycerine'),
  eu('E425', 'Konjac gum', 'Konjac glucomannan'),
  eu('E432', 'Polysorbate 20'),
  eu('E433', 'Polysorbate 80'),
  eu('E434', 'Polysorbate 40'),
  eu('E435', 'Polysorbate 60'),
  eu('E436', 'Polysorbate 65'),
  eu('E440', 'Amidated pectin'),
  eu('E442', 'Ammonium phosphatides'),
  eu('E450', 'Sodium acid pyrophosphate', 'Disodium pyrophosphate', 'Tetrasodium pyrophosphate'),
  eu('E451', 'Sodium tripolyphosphate', 'Pentasodium tripolyphosphate', 'Potassium tripolyphosphate'),
  eu('E460', 'Cellulose gel'),
  eu('E466', 'CMC', 'Sodium CMC', 'Sodium carboxymethyl cellulose', 'Cellulose gum'),
  eu('E471', 'Mono- and diglycerides', 'Glyceryl monostearate', 'GMS'),
  eu('E472a', 'Acetylated mono- and diglycerides', 'Acetic acid esters of mono- and diglycerides'),
  eu('E472b', 'Lactic acid esters of mono- and diglycerides'),
  eu('E472c', 'Citrem', 'Citric acid esters of mono- and diglycerides'),
  eu('E472d', 'Tartaric acid esters of mono- and diglycerides'),
  eu('E472e', 'Diacetyltartaric acid esters of mono- and diglycerides'),
  { code: 'E472e', source: 'us', names: ['DATEM', 'Diacetyl tartaric acid esters of mono- and diglycerides'] },
  eu('E473', 'Sucroesters', 'Sugar esters'),
  eu('E476', 'PGPR', 'Polyglycerol polyricinoleate'),
  eu('E481', 'Sodium stearoyl-2-lactylate'),
  eu('E482', 'Calcium stearoyl-2-lactylate'),
  eu('E500', 'Baking soda', 'Bicarbonate of soda', 'Sodium bicarbonate', 'Sodium acid carbonate'),
  eu('E501', 'Potassium bicarbonate'),
  eu('E503', 'Ammonium bicarbonate'),
  eu('E553', 'Talc'),
  eu('E575', 'Glucono-delta-lactone', 'GDL'),
  eu('E621', 'MSG', 'Monosodium glutamate', 'Sodium glutamate'),
  // A brand name that people in India use for MSG.
  { code: 'E621', source: 'maker', names: ['Aji-no-moto'] },
  eu('E627', 'Disodium guanylate', 'Sodium guanylate'),
  eu('E631', 'Disodium inosinate', 'Sodium inosinate'),
  eu('E635', 'Disodium 5’-ribonucleotide'),
  eu('E900', 'Dimethyl polysiloxane', 'Polydimethyl siloxane'),
  eu('E950', 'Acesulfame K'),
  eu('E1200', 'Polydextrose'),
  eu('E1420', 'Acetylated starch'),
];
