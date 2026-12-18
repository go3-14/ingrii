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
    });
    expect(f).toHaveBeenCalledWith(expect.stringContaining('/product/3017620422003?fields='));
  });
  it('treats missing or blank fields as null', async () => {
    const f = respond({ status: 1, product: { product_name: '   ' } });
    expect(await lookupBarcode('3017620422003', f)).toMatchObject({ name: null, brand: null, ingredientsText: null });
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
