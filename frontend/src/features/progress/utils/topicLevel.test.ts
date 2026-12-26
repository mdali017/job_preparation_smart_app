import { describe, expect, it } from 'vitest';
import { topicLevel } from './topicLevel';

describe('topicLevel', () => {
  it.each([
    [4, 4, 'unknown'],
    [5, 5, 'good'],
    [20, 15, 'good'],
    [100, 74, 'middle'],
    [10, 5, 'middle'],
    [100, 49, 'weak'],
    [5, 0, 'weak'],
  ])('%i answers, %i right: %s', (answered, correct, level) => {
    expect(topicLevel({ answered, correct })).toBe(level);
  });
});
