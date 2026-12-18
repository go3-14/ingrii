export interface Product {
  barcode: string;
  name: string | null;
  brand: string | null;
  ingredientsText: string | null;
}

const BARCODE = /^\d{8,14}$/;
const API = 'https://world.openfoodfacts.org/api/v2/product';

/**
 * Looks a barcode up on Open Food Facts. Only the barcode is sent. Returns null when the product
 * is not in their database; throws on network or server errors so the UI can say "offline".
 */
export async function lookupBarcode(barcode: string, fetchFn: typeof fetch = fetch): Promise<Product | null> {
  if (!BARCODE.test(barcode)) throw new Error('Not a valid barcode');
  const res = await fetchFn(`${API}/${barcode}?fields=product_name,brands,ingredients_text`);
  if (!res.ok) throw new Error(`Product lookup failed (${res.status})`);
  const body = (await res.json()) as { status?: number; product?: Record<string, unknown> };
  if (body.status !== 1 || !body.product) return null;
  const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
  return {
    barcode,
    name: str(body.product.product_name),
    brand: str(body.product.brands),
    ingredientsText: str(body.product.ingredients_text),
  };
}
