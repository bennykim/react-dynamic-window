import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { ENTRY_TYPE } from '../../lib/constants';
import type { LoadMoreHandler, LoadType, Threshold } from '../../types';

type UseDataLoaderProps = {
  containerRef: React.RefObject<HTMLDivElement>;
  totalItems: number;
  threshold: Threshold;
  itemHeight: number;
  hasLatestData?: boolean;
  loadTypeRef: React.MutableRefObject<LoadType>;
  onLoadMore?: LoadMoreHandler;
  onLoadLatest?: () => Promise<boolean>;
  onItemsInitialize: () => void;
};

type UseDataLoaderReturn = {
  scrollToTop: (options?: ScrollToOptions) => void;
  handleInfiniteScroll: () => void;
};

export const useDataLoader = ({
  containerRef,
  totalItems,
  threshold,
  itemHeight,
  hasLatestData,
  loadTypeRef,
  onLoadMore,
  onLoadLatest,
  onItemsInitialize,
}: UseDataLoaderProps): UseDataLoaderReturn => {
  const previousTotalRef = useRef(totalItems);
  const scrollTopRef = useRef(0);
  const isManualScrollRef = useRef(false);
  const isLoadingRef = useRef(false);
  const loadIdRef = useRef(0);

  // Every load takes a token and only the newest token may release the lock,
  // so a late settle can never unlock a different load still in flight.
  const beginLoad = useCallback(
    (loadType: LoadType) => {
      loadTypeRef.current = loadType;
      isLoadingRef.current = true;
      loadIdRef.current += 1;
      return loadIdRef.current;
    },
    [loadTypeRef],
  );

  const endLoad = useCallback((loadId: number) => {
    if (loadIdRef.current === loadId) {
      isLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    return () => {
      isManualScrollRef.current = false;
    };
  }, [totalItems]);

  useLayoutEffect(() => {
    const handlePrependScroll = () => {
      const scrollElement = containerRef.current;
      if (!scrollElement) return;

      const currentScrollTop = scrollElement.scrollTop;
      const newItemsCount = totalItems - previousTotalRef.current;
      const heightDiff = newItemsCount * itemHeight;

      scrollElement.scrollTop = currentScrollTop + heightDiff;
    };

    const isPrependScroll =
      loadTypeRef.current === ENTRY_TYPE.PREPEND &&
      previousTotalRef.current < totalItems &&
      !isManualScrollRef.current;
    if (isPrependScroll) {
      handlePrependScroll();
    }

    onItemsInitialize();
    previousTotalRef.current = totalItems;
    // New data arrived: whatever load is current has done its job.
    endLoad(loadIdRef.current);
  }, [
    totalItems,
    itemHeight,
    containerRef,
    onItemsInitialize,
    loadTypeRef,
    endLoad,
  ]);

  const loadLatest = useCallback(async () => {
    if (!onLoadLatest) return;

    const loadId = beginLoad(ENTRY_TYPE.PREPEND);
    try {
      const hasMoreData = await onLoadLatest();
      if (!hasMoreData) {
        endLoad(loadId);
      }
    } catch (error) {
      console.error('Failed to load latest data:', error);
      endLoad(loadId);
    }
  }, [onLoadLatest, beginLoad, endLoad]);

  const loadMore = useCallback(() => {
    if (!onLoadMore) return;

    const loadId = beginLoad(ENTRY_TYPE.APPEND);
    const result = onLoadMore();

    // A sync handler keeps the lock until `totalItems` changes. A promise
    // also releases it once settled, so a load that adds nothing (end of
    // list, failed request) cannot block every later load.
    if (!isPromiseLike(result)) return;

    Promise.resolve(result)
      .catch((error: unknown) => {
        console.error('Failed to load more data:', error);
      })
      // Defer past React's commit of any data set inside the handler.
      .then(() => setTimeout(() => endLoad(loadId), 0));
  }, [onLoadMore, beginLoad, endLoad]);

  // `hasLatestData` semantics (kept for backward compatibility):
  // - reaching the top auto-loads only on an explicit `true`;
  // - scrolling up loads unless it is explicitly `false`.
  useEffect(() => {
    const scrollElement = containerRef.current;
    if (!scrollElement || isLoadingRef.current || !hasLatestData) return;

    if (scrollElement.scrollTop === 0) {
      loadLatest();
    }
  }, [containerRef, hasLatestData, loadLatest]);

  const handleInfiniteScroll = useCallback(() => {
    const scrollElement = containerRef.current;
    if (!scrollElement || isLoadingRef.current) return;

    const { scrollTop, clientHeight, scrollHeight } = scrollElement;
    const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;
    const bottomScrollPercentage = Math.round(scrollPercentage * 100) / 100;

    const isScrollingUp = scrollTop < scrollTopRef.current;
    scrollTopRef.current = scrollTop;

    if (onLoadMore && bottomScrollPercentage >= threshold) {
      loadMore();
      return;
    }

    if (
      hasLatestData !== false &&
      isScrollingUp &&
      scrollTop / scrollHeight < 1 - threshold
    ) {
      loadLatest();
    }
  }, [
    containerRef,
    threshold,
    hasLatestData,
    onLoadMore,
    loadMore,
    loadLatest,
  ]);

  const scrollToTop = useCallback(
    (options?: ScrollToOptions) => {
      const scrollElement = containerRef.current;
      if (scrollElement) {
        isManualScrollRef.current = true;
        scrollElement.scrollTo({
          top: 0,
          behavior: 'auto',
          ...options,
        });
      }
    },
    [containerRef],
  );

  return {
    scrollToTop,
    handleInfiniteScroll,
  };
};

const isPromiseLike = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as PromiseLike<unknown> | undefined)?.then === 'function';
