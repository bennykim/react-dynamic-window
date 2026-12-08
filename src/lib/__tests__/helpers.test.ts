import { createOffsets, findFirstIndex } from '../helpers';

describe('createOffsets', () => {
  it('returns prefix sums ending with the total height', () => {
    expect(createOffsets([10, 20, 30])).toEqual([0, 10, 30, 60]);
  });

  it('handles an empty list', () => {
    expect(createOffsets([])).toEqual([0]);
  });
});

describe('findFirstIndex', () => {
  const values = [1, 3, 5, 7, 9];

  it.each([
    [0, 0],
    [1, 0],
    [4, 2],
    [9, 4],
    [10, 5],
  ])('first value >= %i is at %i', (target, expected) => {
    expect(findFirstIndex(values.length, (i) => values[i] >= target)).toBe(
      expected,
    );
  });

  it('returns 0 for an empty range', () => {
    expect(findFirstIndex(0, () => true)).toBe(0);
  });
});
