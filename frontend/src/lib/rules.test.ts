import { describe, expect, it } from 'vitest';
import { reviewedLabel, RULES, ruleById } from './rules';

describe('rules registry', () => {
  it('gives every rule a source and a reviewed month', () => {
    for (const r of RULES) {
      expect(r.source.length).toBeGreaterThan(10);
      expect(r.reviewed).toMatch(/^\d{4}-\d{2}$/);
    }
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
  });
  it('labels the review date and finds rules by id', () => {
    expect(reviewedLabel('2026-12')).toBe('Dec 2026');
    expect(ruleById('lender')?.name).toBe('How a lender sees you');
    expect(ruleById('nope')).toBeUndefined();
  });
});
