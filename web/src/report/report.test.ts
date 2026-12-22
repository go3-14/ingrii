import { describe, expect, it } from 'vitest';
import { REPO, reportUrl, unknownReport } from './report';

const parse = (url: string) => {
  const u = new URL(url);
  return { base: `${u.origin}${u.pathname}`, title: u.searchParams.get('title'), body: u.searchParams.get('body') };
};

describe('reportUrl', () => {
  it('opens a new issue in the repository', () => {
    const r = parse(reportUrl({ kind: 'result', source: 'label', dataVersion: 'v1' }));
    expect(r.base).toBe(`${REPO}/issues/new`);
    expect(r.title).toBe('Mistake in a result');
    expect(r.body).toContain('Result from a label photo');
    expect(r.body).toContain('Data version: v1');
    expect(r.body).toContain('This report is public');
  });

  it('names the additive on an additive page', () => {
    const r = parse(reportUrl({ kind: 'additive', code: 'E330', name: 'Citric acid & more', dataVersion: 'v2' }));
    expect(r.title).toBe('Data error: E330 Citric acid & more');
    expect(r.body).toContain('Additive: E330 Citric acid & more');
  });

  it('names the lesson on a lesson page', () => {
    const r = parse(reportUrl({ kind: 'lesson', id: 'sugar', title: 'Sugar' }));
    expect(r.title).toBe('Mistake in a lesson: Sugar');
  });

  it('fills in one unknown ingredient, exactly as shown to the person, and nothing else', () => {
    const r = unknownReport('  Karawan\n extract & co ');
    expect(r.body).toBe('Unknown ingredient: Karawan extract & co');
    expect(parse(r.url)).toEqual({ base: `${REPO}/issues/new`, title: r.body, body: r.body });
    expect(unknownReport('x'.repeat(500)).body.length).toBeLessThan(100);
  });

  it('sends nothing from the label: a result report is the same for every label', () => {
    const body = parse(reportUrl({ kind: 'result', source: 'typed', dataVersion: 'v1' })).body;
    expect(body).toBe(
      [
        'Result from typed-in text',
        'Data version: v1',
        '',
        'What is wrong:',
        '',
        '',
        '---',
        'This report is public. Please do not paste anything personal (your name, health details or photos of yourself).',
      ].join('\n'),
    );
  });
});
