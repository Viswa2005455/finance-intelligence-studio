import { describe, expect, it } from 'vitest';
import { FAQ, MISTAKES, PLANS, searchFaq, yearEnd } from './lifeEvents';

describe('life events and help', () => {
  it('every plan is complete with unique keys', () => {
    expect(new Set(PLANS.map((p) => p.key)).size).toBe(PLANS.length); expect(PLANS.length).toBeGreaterThanOrEqual(12);
    PLANS.forEach((p) => { expect(p.steps.length).toBeGreaterThanOrEqual(4); expect(p.costs.length).toBeGreaterThanOrEqual(3); expect(p.intro.length).toBeGreaterThan(10); });
    expect(yearEnd.length).toBeGreaterThan(5); expect(MISTAKES.length).toBeGreaterThan(3);
  });
  it('searches the FAQ by words', () => {
    expect(searchFaq('')).toHaveLength(FAQ.length); expect(searchFaq('new phone')[0].q).toMatch(/new phone/); expect(searchFaq('zzzz')).toEqual([]); expect(searchFaq('hide amounts').length).toBe(1);
  });
});
