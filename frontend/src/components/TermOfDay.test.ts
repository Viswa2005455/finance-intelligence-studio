import { describe, expect, it } from 'vitest';
import { GLOSSARY } from '../lib/glossary';
import { termForDay } from './TermOfDay';

describe('term of the day', () => {
  it('is the same all day and changes the next day', () => {
    const a = termForDay(new Date(2026, 11, 3, 8));
    expect(termForDay(new Date(2026, 11, 3, 22))).toEqual(a);
    expect(termForDay(new Date(2026, 11, 4, 8))[0]).not.toBe(a[0]);
    expect(GLOSSARY[a[0]]).toBe(a[1]);
  });
});
