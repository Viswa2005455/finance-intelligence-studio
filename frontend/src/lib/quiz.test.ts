import { describe, expect, it } from 'vitest';
import { EMPTY_STATS, pickQuiz, QUESTIONS, record, score, TOPICS } from './quiz';

describe('quiz', () => {
  it('every question is well formed with unique ids', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.why.length).toBeGreaterThan(10);
    }
  });
  it('every topic has questions and the correct answers do not all share one position', () => {
    TOPICS.forEach((t) => expect(QUESTIONS.filter((q) => q.topic === t).length).toBeGreaterThanOrEqual(4));
    expect(new Set(QUESTIONS.map((q) => q.answer)).size).toBeGreaterThanOrEqual(3);
  });
  it('checked arithmetic behind the answers', () => {
    expect(72 / 8).toBe(9);
    expect(Math.round(1000 * 1.1 * 1.1)).toBe(1210);
    expect(100000 * 0.12 * 2).toBe(24000);
    expect(Math.round((1.03 ** 12 - 1) * 100)).toBe(43);
    expect(10000 / (50 - 30)).toBe(500);
  });
  it('picking is repeatable per seed, limited to the topic and the count', () => {
    const a = pickQuiz('Basics', 3, 7), b = pickQuiz('Basics', 3, 7);
    expect(a.map((q) => q.id)).toEqual(b.map((q) => q.id));
    expect(a).toHaveLength(3);
    expect(a.every((q) => q.topic === 'Basics')).toBe(true);
    expect(pickQuiz(null, 99, 1)).toHaveLength(QUESTIONS.length);
    expect(pickQuiz('Basics', 3, 1).map((q) => q.id)).not.toEqual(pickQuiz('Basics', 3, 2).map((q) => q.id) );
  });
  it('scores and lists missed questions', () => {
    const qs = pickQuiz('Business', 4, 3);
    const all = score(qs, qs.map((q) => q.answer));
    expect(all).toMatchObject({ correct: 4, pct: 100, level: 'Excellent', missed: [] });
    const none = score(qs, qs.map(() => null));
    expect(none).toMatchObject({ correct: 0, pct: 0, level: 'Worth a revisit' });
    expect(none.missed).toHaveLength(4);
    expect(score([], [])).toMatchObject({ pct: 0, total: 0 });
  });
  it('records best and last per topic', () => {
    let s = record(EMPTY_STATS, 'Basics', 60);
    s = record(s, 'Basics', 40);
    s = record(s, null, 80);
    expect(s.attempts).toBe(3);
    expect(s.best.Basics).toBe(60);
    expect(s.last.Basics).toBe(40);
    expect(s.best.Mixed).toBe(80);
  });
});
