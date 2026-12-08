import { useMemo, useRef } from 'react';

import type { WithSequence } from '../../types';

const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;

/**
 * Slices `data` to `[startIndex, endIndex)` and tags each item with its
 * absolute index as `sequence`. Wrappers are reused while an item keeps its
 * index, so memoized rows do not re-render just because the range moved.
 */
export function useSequenceData<T>(
  data: T[],
  startIndex: number,
  endIndex: number,
): WithSequence<T>[] {
  const cacheRef = useRef(new WeakMap<object, WithSequence<T>>());

  return useMemo(() => {
    const cache = cacheRef.current;

    return data.slice(startIndex, endIndex).map((item, index) => {
      const sequence = startIndex + index;
      const cached = isObject(item) ? cache.get(item) : undefined;
      if (cached?.sequence === sequence) return cached;

      const wrapped = { ...item, sequence };
      if (isObject(item)) cache.set(item, wrapped);
      return wrapped;
    });
  }, [data, startIndex, endIndex]);
}
