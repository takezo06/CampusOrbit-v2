import { expect, it } from 'vitest';
import { nextRank, rankFor } from './ranks';

it.each([[1, 'Pasahero'], [2, 'Suki'], [4, 'Suki'], [5, 'Barker'], [10, 'Konduktor'], [19, 'Konduktor'], [20, 'Tsuper'], [300, 'Tsuper']])(
  'calls level %i %s', (level, name) => expect(rankFor(level).name).toBe(name));

it('knows which rank comes next', () => {
  expect(nextRank(2)).toEqual({ level: 5, name: 'Barker' });
  expect(nextRank(20)).toBeUndefined();
});
