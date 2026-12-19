import { describe, expect, it, vi } from 'vitest';
import { lookupBarcode } from './lookup';

const respond = (body: unknown, ok = true, status = 200) =>
  vi.fn(async () => ({ ok, status, json: async () => body }) as Response) as unknown as typeof fetch;

describe('lookupBarcode', () => {
  it('returns the product fields it needs', async () => {
    const f = respond({
      status: 1,
      product: { product_name: ' Nutella ', brands: 'Ferrero', ingredients_text: 'sugar, lecithins' },
    });
    expect(await lookupBarcode('3017620422003', f)).toEqual({
      barcode: '3017620422003',
      name: 'Nutella',
      brand: 'Ferrero',
      ingredientsText: 'sugar, lecithins',
      nutrition: null,
      pack: { packSize: null, servingSize: null },
    });
    expect(f).toHaveBeenCalledWith(expect.stringContaining('/product/3017620422003?fields='));
  });
  it('treats missing or blank fields as null', async () => {
    const f = respond({ status: 1, product: { product_name: '   ' } });
    expect(await lookupBarcode('3017620422003', f)).toMatchObject({ name: null, brand: null, ingredientsText: null });
  });
  it('reads the nutrition table, with sodium in mg and gaps left blank', async () => {
    const f = respond({
      status: 1,
      product: {
        nutriments: {
          'energy-kcal_100g': 531,
          sodium_100g: 0.677,
          sugars_100g: '1.6',
          fat_100g: -3,
          sugars_serving: 9,
        },
        serving_quantity: 30.5,
        serving_quantity_unit: 'g',
        product_quantity: 0,
        product_quantity_unit: 'g',
      },
    });
    const p = await lookupBarcode('8901491503020', f);
    expect(p?.nutrition).toMatchObject({
      basis: '100g',
      values: { energy: 531, sodium: 677, sugars: 1.6, fat: null, protein: null },
    });
    expect(p?.pack).toEqual({ packSize: null, servingSize: 30.5 });
  });
  it('uses 100 ml for a drink', async () => {
    const f = respond({
      status: 1,
      product: { nutriments: { sugars_100g: 9.8 }, serving_quantity: 200, serving_quantity_unit: 'ml' },
    });
    expect(await lookupBarcode('8901764032912', f)).toMatchObject({
      nutrition: { basis: '100ml' },
      pack: { servingSize: 200 },
    });
  });
  it('returns null for an unknown product', async () => {
    expect(await lookupBarcode('3017620422003', respond({ status: 0 }))).toBeNull();
  });
  it('throws on a server error so the UI can report it', async () => {
    await expect(lookupBarcode('3017620422003', respond({}, false, 503))).rejects.toThrow('503');
  });
  it('refuses to send anything that is not a barcode', async () => {
    const f = respond({});
    await expect(lookupBarcode('abc/../x', f)).rejects.toThrow();
    expect(f).not.toHaveBeenCalled();
  });
});
