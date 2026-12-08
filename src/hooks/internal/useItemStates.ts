import { useCallback, useMemo, useState } from 'react';

import { ENTRY_TYPE } from '../../lib/constants';
import { createArrayWithValue, createOffsets } from '../../lib/helpers';
import type { LoadType } from '../../types';

type UseItemStatesProps = {
  totalItems: number;
  itemHeight: number;
  loadType: LoadType;
};

type UseItemStatesReturn = {
  itemHeights: number[];
  /** Prefix sums of `itemHeights` (length + 1 entries). */
  itemOffsets: number[];
  expandedItems: boolean[];
  totalHeight: number;
  getItemOffset: (index: number) => number;
  isItemExpanded: (index: number) => boolean;
  updateItemHeight: (index: number, newHeight: number) => void;
  toggleItemExpanded: (index: number) => void;
  initializeNewItemStates: () => void;
};

export const useItemStates = ({
  totalItems,
  itemHeight,
  loadType,
}: UseItemStatesProps): UseItemStatesReturn => {
  const [expandedItems, setExpandedItems] = useState<boolean[]>(() =>
    createArrayWithValue(totalItems, false),
  );

  const [itemHeights, setItemHeights] = useState<number[]>(() =>
    createArrayWithValue(totalItems, itemHeight),
  );

  const itemOffsets = useMemo(() => createOffsets(itemHeights), [itemHeights]);
  const totalHeight = itemOffsets[itemOffsets.length - 1];

  const getItemOffset = useCallback(
    (index: number) =>
      itemOffsets[Math.min(Math.max(index, 0), itemOffsets.length - 1)],
    [itemOffsets],
  );

  const isItemExpanded = useCallback(
    (index: number) => expandedItems[index] ?? false,
    [expandedItems],
  );

  const updateItemHeight = useCallback((index: number, newHeight: number) => {
    setItemHeights((prev) => {
      // Returning `prev` lets React bail out: an unchanged measurement
      // (e.g. ResizeObserver's initial callback) must not trigger a render.
      if (index >= prev.length || prev[index] === newHeight) {
        return prev;
      }

      const newHeights = [...prev];
      newHeights[index] = newHeight;
      return newHeights;
    });
  }, []);

  const toggleItemExpanded = useCallback((index: number) => {
    setExpandedItems((prev) => {
      if (index >= prev.length) return prev;

      const next = [...prev];
      next[index] = !next[index];
      return next;
    });
  }, []);

  const initializeNewItemStates = useCallback(() => {
    const syncLength = <T>(states: T[], initialState: T): T[] => {
      if (states.length === totalItems) {
        return states;
      }

      // Data shrank (filter, refresh, ...): drop the trailing states so the
      // total height matches the data. Mounted items are re-measured anyway.
      if (states.length > totalItems) {
        return states.slice(0, totalItems);
      }

      const newStates = createArrayWithValue(
        totalItems - states.length,
        initialState,
      );

      return loadType === ENTRY_TYPE.PREPEND
        ? [...newStates, ...states]
        : [...states, ...newStates];
    };

    setItemHeights((currentHeights) => syncLength(currentHeights, itemHeight));
    setExpandedItems((currentExpanded) => syncLength(currentExpanded, false));
    // loadType only decides where new states go; it must not recreate the callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalItems, itemHeight]);

  return {
    itemHeights,
    itemOffsets,
    expandedItems,
    totalHeight,
    getItemOffset,
    isItemExpanded,
    updateItemHeight,
    toggleItemExpanded,
    initializeNewItemStates,
  };
};
