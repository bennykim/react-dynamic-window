import { useCallback, useMemo, useRef, useState } from 'react';

import { ENTRY_TYPE } from '../../lib/constants';
import { createArrayWithValue, createOffsets } from '../../lib/helpers';
import type { LoadType } from '../../types';

type UseItemStatesProps = {
  totalItems: number;
  itemHeight: number;
  loadType: LoadType;
  onExpandedChange: () => void;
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
  onExpandedChange,
}: UseItemStatesProps): UseItemStatesReturn => {
  const expandedItemsRef = useRef<boolean[]>(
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
    (index: number) => expandedItemsRef.current[index],
    [],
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

  const toggleItemExpanded = useCallback(
    (index: number) => {
      expandedItemsRef.current[index] = !expandedItemsRef.current[index];
      onExpandedChange();
    },
    [onExpandedChange],
  );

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
    expandedItemsRef.current = syncLength(expandedItemsRef.current, false);
    /* eslint-disable react-hooks/exhaustive-deps */
    // loadType is excluded from the dependency array since it is only used to determine
    // how to initialize item states and its changes should not trigger callback recreation
  }, [totalItems, itemHeight]);

  return {
    itemHeights,
    itemOffsets,
    expandedItems: expandedItemsRef.current,
    totalHeight,
    getItemOffset,
    isItemExpanded,
    updateItemHeight,
    toggleItemExpanded,
    initializeNewItemStates,
  };
};
