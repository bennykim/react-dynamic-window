import { useCallback, useLayoutEffect, useRef, useState } from 'react';

import { ENTRY_TYPE } from '../lib/constants';
import { findItemIndexAt, getInitialVisibleRange } from '../lib/helpers';
import type {
  LoadMoreHandler,
  LoadType,
  Threshold,
  VisibleRange,
} from '../types';
import { useThrottle } from './common';
import { useDataLoader, useItemStates, useViewport } from './internal';

export type UseReactDynamicWindowProps = {
  totalItems: number;
  itemHeight: number;
  bufferSize: number;
  threshold: Threshold;
  hasLatestData?: boolean;
  onLoadMore?: LoadMoreHandler;
  onLoadLatest?: () => Promise<boolean>;
};

type UseReactDynamicWindowReturn = {
  visibleRange: VisibleRange;
  containerRef: React.RefObject<HTMLDivElement>;
  expandedItems: boolean[];
  totalHeight: number;
  itemHeights: number[];
  handleScroll: () => void;
  getItemOffset: (index: number) => number;
  updateItemHeight: (index: number, newHeight: number) => void;
  toggleItemExpanded: (index: number) => void;
  isItemExpanded: (index: number) => boolean;
  scrollToTop: (options?: ScrollToOptions) => void;
};

const isSameRange = (a: VisibleRange, b: VisibleRange) =>
  a.start === b.start && a.end === b.end;

export const useReactDynamicWindow = ({
  totalItems,
  itemHeight,
  bufferSize,
  threshold,
  hasLatestData,
  onLoadMore,
  onLoadLatest,
}: UseReactDynamicWindowProps): UseReactDynamicWindowReturn => {
  const containerRef = useRef<HTMLDivElement>(null);
  const loadTypeRef = useRef<LoadType>(ENTRY_TYPE.PREPEND);

  const [visibleRange, setVisibleRange] = useState<VisibleRange>(() =>
    getInitialVisibleRange(containerRef, itemHeight, bufferSize, totalItems),
  );

  const changeVisibleRange = useCallback((nextRange: VisibleRange) => {
    setVisibleRange((prev) =>
      isSameRange(prev, nextRange) ? prev : nextRange,
    );
  }, []);

  const {
    itemHeights,
    itemOffsets,
    expandedItems,
    totalHeight,
    getItemOffset,
    isItemExpanded,
    updateItemHeight,
    toggleItemExpanded,
    initializeNewItemStates,
  } = useItemStates({
    totalItems,
    itemHeight,
    loadType: loadTypeRef.current,
  });

  const { calculateVisibleRange } = useViewport({
    itemOffsets,
    containerRef,
    bufferSize,
    onVisibleRangeChange: changeVisibleRange,
  });

  // Runs before paint whenever offsets change (measurement, expand/collapse,
  // data shrink) so the anchored scroll position and the rendered rows
  // never disagree for a frame.
  const previousOffsetsRef = useRef(itemOffsets);
  useLayoutEffect(() => {
    const previousOffsets = previousOffsetsRef.current;
    previousOffsetsRef.current = itemOffsets;
    const scrollElement = containerRef.current;

    // Scroll anchoring: items are absolutely positioned, so the browser's
    // overflow-anchor cannot help. When items above the viewport change
    // height, shift scrollTop by the same amount to keep the content in
    // place. Length changes are left to the prepend handling in useDataLoader.
    if (
      scrollElement &&
      scrollElement.scrollTop > 0 &&
      previousOffsets.length === itemOffsets.length
    ) {
      const { scrollTop } = scrollElement;
      const anchorIndex = findItemIndexAt(previousOffsets, scrollTop);
      const shift = itemOffsets[anchorIndex] - previousOffsets[anchorIndex];
      if (shift !== 0) {
        scrollElement.scrollTop = scrollTop + shift;
      }
    }

    calculateVisibleRange();
  }, [itemOffsets, calculateVisibleRange]);

  const { scrollToTop, handleInfiniteScroll } = useDataLoader({
    containerRef,
    totalItems,
    threshold,
    itemHeight,
    hasLatestData,
    loadTypeRef,
    onLoadMore,
    onLoadLatest,
    onItemsInitialize: initializeNewItemStates,
  });

  const handleScrollBase = useCallback(() => {
    calculateVisibleRange();
    handleInfiniteScroll();
  }, [calculateVisibleRange, handleInfiniteScroll]);

  const handleScroll = useThrottle(handleScrollBase, 50);

  return {
    visibleRange,
    containerRef,
    expandedItems,
    totalHeight,
    itemHeights,
    handleScroll,
    getItemOffset,
    updateItemHeight,
    toggleItemExpanded,
    isItemExpanded,
    scrollToTop,
  };
};
