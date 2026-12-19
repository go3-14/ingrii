import type { PackDetails } from '../nutrition/facts';
import { NUTRIENTS, emptyValues, type Nutrient, type NutritionReading } from '../nutrition/types';

export interface Product {
  barcode: string;
  name: string | null;
  brand: string | null;
  ingredientsText: string | null;
  /** Written by volunteers, so the person checks it against the pack. `null` when nothing is listed. */
  nutrition: NutritionReading | null;
  pack: PackDetails;
}

const BARCODE = /^\d{8,14}$/;
const API = 'https://world.openfoodfacts.org/api/v2/product';

const FIELDS = [
  'product_name',
  'brands',
  'ingredients_text',
  'nutriments',
  'product_quantity',
  'product_quantity_unit',
  'serving_quantity',
  'serving_quantity_unit',
].join(',');

const NUTRIMENT: Record<Nutrient, string> = {
  energy: 'energy-kcal',
  protein: 'proteins',
  carbohydrate: 'carbohydrates',
  sugars: 'sugars',
  addedSugars: 'added-sugars',
  fat: 'fat',
  saturatedFat: 'saturated-fat',
  transFat: 'trans-fat',
  sodium: 'sodium',
};

const num = (v: unknown): number | null => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
};

function readNutrition(product: Record<string, unknown>): Pick<Product, 'nutrition' | 'pack'> {
  const raw = (
    typeof product.nutriments === 'object' && product.nutriments !== null ? product.nutriments : {}
  ) as Record<string, unknown>;
  const values = emptyValues();
  for (const n of NUTRIENTS) {
    const value = num(raw[`${NUTRIMENT[n]}_100g`]);
    // They give sodium in grams. Rounding removes leftovers such as 676.9999.
    if (value !== null) values[n] = Math.round(value * (n === 'sodium' ? 1000 : 1) * 1000) / 1000;
  }
  const units = [product.product_quantity_unit, product.serving_quantity_unit];
  const unit = units.includes('ml') ? 'ml' : 'g';
  const size = (amount: unknown, u: unknown) => (u === unit ? num(amount) || null : null);
  return {
    // They call it "_100g" for drinks too.
    nutrition: NUTRIENTS.some((n) => values[n] !== null) ? { basis: unit === 'ml' ? '100ml' : '100g', values } : null,
    pack: {
      packSize: size(product.product_quantity, product.product_quantity_unit),
      servingSize: size(product.serving_quantity, product.serving_quantity_unit),
    },
  };
}

/**
 * Looks a barcode up on Open Food Facts. Only the barcode is sent. Returns null when the product
 * is not in their database; throws on network or server errors so the UI can say "offline".
 */
export async function lookupBarcode(barcode: string, fetchFn: typeof fetch = fetch): Promise<Product | null> {
  if (!BARCODE.test(barcode)) throw new Error('Not a valid barcode');
  const res = await fetchFn(`${API}/${barcode}?fields=${FIELDS}`);
  if (!res.ok) throw new Error(`Product lookup failed (${res.status})`);
  const body = (await res.json()) as { status?: number; product?: Record<string, unknown> };
  if (body.status !== 1 || !body.product) return null;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
  return {
    barcode,
    name: str(body.product.product_name),
    brand: str(body.product.brands),
    ingredientsText: str(body.product.ingredients_text),
    ...readNutrition(body.product),
  };
}
