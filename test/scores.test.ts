import { describe, expect, it } from 'vitest';
import { SCORES, scoreWord } from '../lib/scores';

describe('what a score says', () => {
  it('has a different word for each of the ten', () => {
    expect(SCORES).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(new Set(SCORES.map(scoreWord)).size).toBe(10);
    expect(SCORES.every((n) => scoreWord(n))).toBe(true);
  });

  it('matches the line shown before anyone chooses', () => {
    expect(`One is ${scoreWord(1).toLowerCase()}, ten is ${scoreWord(10).toLowerCase()}`).toBe('One is awful, ten is a favourite');
  });

  it('says nothing without a score', () => {
    expect(scoreWord(null)).toBe('');
    expect(scoreWord(11)).toBe('');
  });
});
