import { useCallback } from 'react';

import { findFirstIndex, findItemIndexAt } from '../../lib/helpers';
import type { VisibleRange } from '../../types';

type UseViewportProps = {
  /** Prefix sums of item heights (see `createOffsets`). */
  itemOffsets: number[];
  containerRef: React.RefObject<HTMLDivElement>;
  bufferSize: number;
  onVisibleRangeChange: (range: VisibleRange) => void;
};

type UseViewportReturn = {
  calculateVisibleRange: () => void;
};

export const useViewport = ({
  itemOffsets,
  containerRef,
  bufferSize,
  onVisibleRangeChange,
}: UseViewportProps): UseViewportReturn => {
  const calculateVisibleRange = useCallback(() => {
    const scrollElement = containerRef.current;
    if (!scrollElement) return;

    const { scrollTop, clientHeight } = scrollElement;
    const viewportEnd = scrollTop + clientHeight;
    const itemCount = itemOffsets.length - 1;

    const firstVisible = findItemIndexAt(itemOffsets, scrollTop);
    // First item starting below the viewport, rendered as a look-ahead.
    const firstBelow = findFirstIndex(
      itemCount,
      (index) => itemOffsets[index] > viewportEnd,
    );

    onVisibleRangeChange({
      start: Math.max(0, firstVisible - bufferSize),
      end: Math.min(itemCount, firstBelow + 1 + bufferSize),
    });
  }, [itemOffsets, bufferSize, containerRef, onVisibleRangeChange]);

  return {
    calculateVisibleRange,
  };
};
