import { describe, expect, it } from 'vitest';
import { highlights } from './highlights';

describe('a ticked claim that the label does not match', () => {
  it('is one of the points, gives its reason and opens the claims section', () => {
    const [point] = highlights([], [], null, [{ name: 'Whole wheat or atta', why: 'Maida comes first.' }]);
    expect(point).toMatchObject({
      title: 'The label does not match “Whole wheat or atta”',
      why: 'Maida comes first.',
      section: 'claims',
      tone: 'check',
    });
  });
});
