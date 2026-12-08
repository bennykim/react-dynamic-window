import { useCallback, useEffect, useRef, useState } from 'react';

import { ENTRY_TYPE } from '../lib/constants';
import { getInitialVisibleRange } from '../lib/helpers';
import type { LoadMoreHandler, LoadType, Threshold, VisibleRange } from '../types';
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
  const isLoadingRef = useRef(false);
  const loadTypeRef = useRef<LoadType>(ENTRY_TYPE.PREPEND);

  const [visibleRange, setVisibleRange] = useState<VisibleRange>(() =>
    getInitialVisibleRange(containerRef, itemHeight, bufferSize, totalItems),
  );

  // Both callbacks must keep a stable identity: they flow down to every
  // WindowItem, whose ResizeObserver is re-created whenever they change.
  const forceRender = useCallback(() => {
    setVisibleRange((prev) => ({ ...prev }));
  }, []);

  const changeVisibleRange = useCallback((nextRange: VisibleRange) => {
    setVisibleRange((prev) =>
      isSameRange(prev, nextRange) ? prev : nextRange,
    );
  }, []);

  const {
    itemHeights,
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
    onExpandedChange: forceRender,
  });

  const { calculateVisibleRange } = useViewport({
    itemHeights,
    containerRef,
    bufferSize,
    onVisibleRangeChange: changeVisibleRange,
  });

  // Measured heights changed (resize, expand/collapse, data shrink):
  // the items in view may be different now even without a scroll event.
  useEffect(() => {
    calculateVisibleRange();
  }, [calculateVisibleRange]);

  const { scrollToTop, handleInfiniteScroll } = useDataLoader({
    containerRef,
    totalItems,
    threshold,
    itemHeight,
    hasLatestData,
    isLoadingRef,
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
