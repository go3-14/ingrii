import type { PackDetails } from './facts';
import { NUTRIENTS, emptyValues, type Nutrient, type NutritionReading } from './types';

/** The nutrition table as text boxes. Blank means not listed. */
export interface NutritionForm {
  basis: NonNullable<NutritionReading['basis']> | '';
  values: Record<Nutrient, string>;
  servingSize: string;
  packSize: string;
  /** Only asked for a per-serving table. */
  kind: 'food' | 'drink';
}

const show = (n: number | null | undefined) => (n == null ? '' : String(n));

export function toForm(reading: NutritionReading | null, pack: PackDetails): NutritionForm {
  const values = reading?.values ?? emptyValues();
  return {
    basis: reading?.basis ?? '',
    values: Object.fromEntries(NUTRIENTS.map((n) => [n, show(values[n])])) as Record<Nutrient, string>,
    servingSize: show(pack.servingSize),
    packSize: show(pack.packSize),
    kind: pack.kind ?? 'food',
  };
}

/** A typed amount: a number, `null` when left blank, or `undefined` when it is not a plain number. */
export function parseAmount(typed: string): number | null | undefined {
  const t = typed.trim();
  if (t === '') return null;
  return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(t) ? Number(t) : undefined;
}

export interface FormResult {
  reading: NutritionReading | null;
  pack: PackDetails;
  /** Boxes that do not hold a plain number. */
  invalid: (Nutrient | 'servingSize' | 'packSize')[];
  /** Values were given without saying what they are for. */
  needsBasis: boolean;
}

export function fromForm(form: NutritionForm): FormResult {
  const invalid: FormResult['invalid'] = [];
  const read = (key: FormResult['invalid'][number], typed: string) => {
    const n = parseAmount(typed);
    if (n === undefined) invalid.push(key);
    return n ?? null;
  };
  const values = emptyValues();
  for (const n of NUTRIENTS) values[n] = read(n, form.values[n]);
  const filled = NUTRIENTS.some((n) => values[n] !== null);
  return {
    reading: filled ? { basis: form.basis || null, values } : null,
    pack: {
      servingSize: read('servingSize', form.servingSize),
      packSize: read('packSize', form.packSize),
      ...(form.basis === 'serving' ? { kind: form.kind } : {}),
    },
    invalid,
    needsBasis: filled && form.basis === '',
  };
}
