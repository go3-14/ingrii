import path from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import sharp from 'sharp';
import { createWorker } from 'tesseract.js';
import { z } from 'zod';

const root = path.join(import.meta.dirname, '..');

/**
 * What the app does today: tesseract.js, same language file, same size rule and clean-up as src/ocr/image.ts.
 * Resizing uses sharp instead of a browser canvas, so results can differ slightly from a phone.
 */
export async function createDeviceReader({ enhancePixels, parseNutrition }) {
  const make = () =>
    createWorker('eng', 1, { langPath: path.join(root, 'public/tesseract/lang'), gzip: false, cacheMethod: 'none' });
  const idle = await Promise.all([make(), make(), make()]);
  const all = [...idle];

  async function prepare(file) {
    const { width, height } = (await sharp(file).metadata()).autoOrient;
    const longest = Math.max(width, height);
    const scale = longest > 2200 ? 2200 / longest : longest < 1400 ? Math.min(2, 1400 / longest) : 1;
    const { data, info } = await sharp(file)
      .autoOrient()
      .resize(Math.round(width * scale), Math.round(height * scale))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    enhancePixels(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length));
    return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      .png()
      .toBuffer();
  }

  return {
    parallel: all.length,
    async read(ingredients, nutrition) {
      const worker = idle.pop();
      try {
        const a = (await worker.recognize(await prepare(ingredients))).data.text;
        const b = (await worker.recognize(await prepare(nutrition))).data.text;
        return { ingredientsText: a, nutritionText: b, nutrition: parseNutrition(b) };
      } finally {
        idle.push(worker);
      }
    },
    close: () => Promise.all(all.map((w) => w.terminate())),
  };
}

/** PaddleOCR's smallest model (about 6 MB, downloaded once). It also runs in browsers, so photos can stay on the phone. */
export async function createPaddleReader({ parseNutrition }) {
  const { PaddleOcrService, V6_TINY_MODEL } = await import('ppu-paddle-ocr');
  const service = new PaddleOcrService({ model: V6_TINY_MODEL });
  await service.initialize();
  const readTurned = async (file, degrees) => {
    const upright = await sharp(file).autoOrient().toBuffer();
    const b = await sharp(upright)
      .rotate(degrees)
      .resize(1800, 1800, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer();
    return (await service.recognize(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))).text;
  };
  // People photograph packs sideways. Only when the first try finds too little, turn the photo and keep the best.
  const read = async (file, quality, enough) => {
    let best = { text: '', q: -1 };
    for (const degrees of [0, 90, 270, 180]) {
      const text = await readTurned(file, degrees);
      const q = quality(text);
      if (q > best.q) best = { text, q };
      if (best.q >= enough) break;
    }
    return best.text;
  };
  const valuesFound = (text) => Object.values(parseNutrition(text).values).filter((v) => v !== null).length;
  const FOOD_WORDS = /ingredient|sugar|salt|flour|oil|milk|water|flavour|acidity|emulsifier|colour/gi;
  const foodWords = (text) => new Set((text.match(FOOD_WORDS) ?? []).map((w) => w.toLowerCase())).size;
  return {
    parallel: 1,
    async read(ingredients, nutrition) {
      const ingredientsText = await read(ingredients, foodWords, 3);
      const nutritionText = await read(nutrition, valuesFound, 3);
      return { ingredientsText, nutritionText, nutrition: parseNutrition(nutritionText) };
    },
    close: () => service.destroy(),
  };
}

// US dollars per million tokens: [input, output]. Check against the current price list before quoting costs.
const PRICES = { 'claude-haiku-5-5': [0.1, 0.5], 'claude-opus-5-5': [4, 20] };

const PROMPT = `These are photos of one Indian food pack: first its ingredient list, then its nutrition table.
Copy only what is printed in English. Do not correct, complete or explain anything.
- ingredientsText: the ingredient list exactly as printed, including codes, brackets and percentages. Empty if unreadable.
- basis: what the chosen nutrition column is for. Use the per 100 g or per 100 ml column when there is one.
- values: numbers from that column. Energy in kcal, sodium in mg, the rest in g.
Use null for anything not printed or not clearly readable. Never guess, calculate or use knowledge of the product.`;

export function createAiReader(model, nutrients) {
  if (!PRICES[model]) throw new Error(`no price recorded for ${model}`);
  const client = new Anthropic();
  const Label = z.object({
    ingredientsText: z.string(),
    basis: z.enum(['100g', '100ml', 'serving']).nullable(),
    values: z.object(Object.fromEntries(nutrients.map((n) => [n, z.number().nullable()]))),
  });
  const image = async (file) => ({
    type: 'image',
    source: {
      type: 'base64',
      media_type: 'image/jpeg',
      data: (
        await sharp(file)
          .autoOrient()
          .resize(1568, 1568, { fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 88 })
          .toBuffer()
      ).toString('base64'),
    },
  });
  return {
    parallel: 4,
    async read(ingredients, nutrition) {
      const res = await client.messages.parse({
        model,
        max_tokens: 16000,
        output_config: { effort: 'medium', format: zodOutputFormat(Label) },
        messages: [
          { role: 'user', content: [await image(ingredients), await image(nutrition), { type: 'text', text: PROMPT }] },
        ],
      });
      // No fallback model on purpose: it would mix two models in one score.
      if (!res.parsed_output) throw new Error(`no reading (${res.stop_reason})`);
      const { ingredientsText, basis, values } = res.parsed_output;
      const [input, output] = PRICES[model];
      const costUsd = (res.usage.input_tokens * input + res.usage.output_tokens * output) / 1e6;
      return { ingredientsText, nutrition: { basis, values }, costUsd };
    },
  };
}
