import { useCallback } from 'react';

import { findFirstIndex } from '../../lib/helpers';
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

    // First item whose bottom reaches the viewport top.
    const firstVisible = findFirstIndex(
      itemCount,
      (index) => itemOffsets[index + 1] >= scrollTop,
    );
    // First item that starts below the viewport; keep it as a look-ahead.
    const firstBelow = findFirstIndex(
      itemCount,
      (index) => itemOffsets[index] > viewportEnd,
    );
    const end = Math.min(itemCount, firstBelow + 1);

    onVisibleRangeChange({
      start: Math.max(0, Math.min(firstVisible, end) - bufferSize),
      end: Math.min(itemCount, end + bufferSize),
    });
  }, [itemOffsets, bufferSize, containerRef, onVisibleRangeChange]);

  return {
    calculateVisibleRange,
  };
};
