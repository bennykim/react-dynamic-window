import { REACT_DYNAMIC_WINDOW } from '../lib/constants';

export const createArrayWithValue = <T>(length: number, value: T): T[] =>
  new Array(length).fill(value);

/**
 * Prefix sums of `heights`: `offsets[i]` is the top of item `i`, and the
 * last entry (`offsets[heights.length]`) is the total height.
 */
export const createOffsets = (heights: number[]): number[] => {
  const offsets = new Array<number>(heights.length + 1);
  offsets[0] = 0;
  for (let i = 0; i < heights.length; i++) {
    offsets[i + 1] = offsets[i] + heights[i];
  }
  return offsets;
};

/**
 * Binary search for the first index in `[0, count)` where the monotonic
 * `predicate` holds; returns `count` when it never does.
 */
export const findFirstIndex = (
  count: number,
  predicate: (index: number) => boolean,
): number => {
  let low = 0;
  let high = count;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (predicate(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
};

/** Index of the item covering position `y` (first item ending below it). */
export const findItemIndexAt = (offsets: number[], y: number): number =>
  findFirstIndex(offsets.length - 1, (index) => offsets[index + 1] > y);

export const getItemStyle = (
  offset: number,
  defaultHeight: number = REACT_DYNAMIC_WINDOW.DEFAULT_ITEM_HEIGHT,
) => ({
  position: 'absolute' as const,
  left: 0,
  right: 0,
  top: offset,
  minHeight: `${defaultHeight}px`,
});

export const getInitialVisibleRange = (
  containerRef: React.RefObject<HTMLDivElement>,
  itemHeight: number,
  bufferSize: number,
  totalItems: number,
) => {
  if (typeof window === 'undefined') return REACT_DYNAMIC_WINDOW.INITIAL_RANGE;

  const containerHeight =
    containerRef.current?.clientHeight ?? window.innerHeight;
  const initialVisibleCount = Math.max(
    1,
    Math.ceil(containerHeight / itemHeight),
  );

  return {
    start: 0,
    end: Math.min(initialVisibleCount + bufferSize, totalItems),
  };
};
