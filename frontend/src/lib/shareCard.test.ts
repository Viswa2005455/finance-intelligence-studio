import { describe, expect, it } from 'vitest';
import { wrap } from './shareCard';

// A stand-in for the canvas: every character is 10 pixels wide.
const ctx = { measureText: (t: string) => ({ width: t.length * 10 }) as TextMetrics };

describe('wrap', () => {
  it('breaks text into lines that fit the width', () => {
    expect(wrap(ctx, 'one two three four', 90)).toEqual(['one two', 'three', 'four']);
  });
  it('keeps a single long word on its own line rather than dropping it', () => {
    expect(wrap(ctx, 'supercalifragilistic', 50)).toEqual(['supercalifragilistic']);
  });
  it('handles empty text', () => {
    expect(wrap(ctx, '   ', 100)).toEqual([]);
  });
});
