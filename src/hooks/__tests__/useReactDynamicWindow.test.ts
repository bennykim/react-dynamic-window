import { act, renderHook } from '@testing-library/react';

import { ENTRY_TYPE } from '../../lib/constants';
import { createThreshold } from '../../types';
import {
  useReactDynamicWindow,
  type UseReactDynamicWindowProps,
} from '../index';

describe('useReactDynamicWindow', () => {
  const mockProps: UseReactDynamicWindowProps = {
    totalItems: 100,
    itemHeight: 50,
    bufferSize: 5,
    threshold: createThreshold(0.9),
  };

  beforeEach(() => {
    jest.clearAllMocks();

    global.ResizeObserver = jest.fn().mockImplementation(() => ({
      observe: jest.fn(),
      unobserve: jest.fn(),
      disconnect: jest.fn(),
    }));
  });

  describe('Initialization', () => {
    it('should initialize with correct default values', () => {
      const { result } = renderHook(() => useReactDynamicWindow(mockProps));

      expect(result.current.totalHeight).toBe(
        mockProps.totalItems * mockProps.itemHeight,
      );
      expect(result.current.itemHeights).toHaveLength(mockProps.totalItems);
      expect(result.current.expandedItems).toHaveLength(mockProps.totalItems);
      expect(result.current.expandedItems.every((item) => item === false)).toBe(
        true,
      );
    });
  });

  describe('Item Height Management', () => {
    it('should update item height correctly', () => {
      const { result } = renderHook(() => useReactDynamicWindow(mockProps));
      const newHeight = 100;
      const index = 5;

      act(() => {
        result.current.updateItemHeight(index, newHeight);
      });

      expect(result.current.itemHeights[index]).toBe(newHeight);
      expect(result.current.totalHeight).toBe(
        mockProps.totalItems * mockProps.itemHeight +
          (newHeight - mockProps.itemHeight),
      );
    });

    it('should keep the same heights array when the height is unchanged', () => {
      const { result } = renderHook(() => useReactDynamicWindow(mockProps));
      const before = result.current.itemHeights;

      act(() => {
        result.current.updateItemHeight(0, mockProps.itemHeight);
        result.current.updateItemHeight(mockProps.totalItems + 5, 999);
      });

      expect(result.current.itemHeights).toBe(before);
    });

    it('should keep callback identities stable across renders', () => {
      const { result, rerender } = renderHook(() =>
        useReactDynamicWindow(mockProps),
      );
      const { updateItemHeight, toggleItemExpanded } = result.current;

      act(() => {
        updateItemHeight(0, 120);
        toggleItemExpanded(0);
      });
      rerender();

      expect(result.current.updateItemHeight).toBe(updateItemHeight);
      expect(result.current.toggleItemExpanded).toBe(toggleItemExpanded);
    });

    it('should calculate item offset correctly', () => {
      const { result } = renderHook(() => useReactDynamicWindow(mockProps));

      act(() => {
        result.current.updateItemHeight(0, 100);
        result.current.updateItemHeight(1, 150);
      });

      expect(result.current.getItemOffset(0)).toBe(0);
      expect(result.current.getItemOffset(1)).toBe(100);
      expect(result.current.getItemOffset(2)).toBe(250);
    });
  });

  describe('Item Expansion Management', () => {
    it('should toggle item expansion correctly', () => {
      const { result } = renderHook(() => useReactDynamicWindow(mockProps));
      const index = 3;

      act(() => {
        result.current.toggleItemExpanded(index);
      });

      expect(result.current.isItemExpanded(index)).toBe(true);

      act(() => {
        result.current.toggleItemExpanded(index);
      });

      expect(result.current.isItemExpanded(index)).toBe(false);
    });
  });

  describe('Scroll Handling', () => {
    it('should call onLoadMore when scrolled near bottom', () => {
      const onLoadMore = jest.fn();
      const { result } = renderHook(() =>
        useReactDynamicWindow({ ...mockProps, onLoadMore }),
      );

      Object.defineProperty(result.current.containerRef, 'current', {
        value: {
          scrollTop: 4500,
          clientHeight: 500,
          scrollHeight: 5000,
          dataset: {},
        },
      });

      act(() => {
        result.current.handleScroll();
      });

      expect(onLoadMore).toHaveBeenCalled();
    });

    it('should not call onLoadMore when not near bottom', () => {
      const onLoadMore = jest.fn();
      const { result } = renderHook(() =>
        useReactDynamicWindow({ ...mockProps, onLoadMore }),
      );

      Object.defineProperty(result.current.containerRef, 'current', {
        value: {
          scrollTop: 0,
          clientHeight: 500,
          scrollHeight: 5000,
          dataset: {},
        },
      });

      act(() => {
        result.current.handleScroll();
      });

      expect(onLoadMore).not.toHaveBeenCalled();
    });
  });

  describe('Data Updates', () => {
    it('should handle append updates correctly', () => {
      const { result, rerender } = renderHook(
        (props) => useReactDynamicWindow(props),
        { initialProps: mockProps },
      );

      const newTotalItems = mockProps.totalItems + 10;

      act(() => {
        rerender({
          ...mockProps,
          totalItems: newTotalItems,
        });
      });

      expect(result.current.itemHeights).toHaveLength(newTotalItems);
      expect(result.current.expandedItems).toHaveLength(newTotalItems);
    });

    it('should truncate item states when data shrinks', () => {
      const { result, rerender } = renderHook(
        (props) => useReactDynamicWindow(props),
        { initialProps: mockProps },
      );

      act(() => {
        rerender({ ...mockProps, totalItems: 10 });
      });

      expect(result.current.itemHeights).toHaveLength(10);
      expect(result.current.expandedItems).toHaveLength(10);
      expect(result.current.totalHeight).toBe(10 * mockProps.itemHeight);
    });

    it('should handle prepend updates correctly', () => {
      const prependProps = {
        ...mockProps,
        entryType: ENTRY_TYPE.PREPEND,
      };

      const { result, rerender } = renderHook(
        (props) => useReactDynamicWindow(props),
        { initialProps: prependProps },
      );

      const newTotalItems = prependProps.totalItems + 10;

      Object.defineProperty(result.current.containerRef, 'current', {
        value: {
          scrollTop: 100,
          scrollTo: jest.fn(),
        },
      });

      act(() => {
        rerender({
          ...prependProps,
          totalItems: newTotalItems,
        });
      });

      expect(result.current.itemHeights).toHaveLength(newTotalItems);
      expect(result.current.expandedItems).toHaveLength(newTotalItems);
    });
  });

  describe('Latest Data Loading', () => {
    const createScroller = (scrollTop: number) => ({
      scrollTop,
      clientHeight: 500,
      scrollHeight: 5000,
      scrollTo: jest.fn(),
    });

    it.each([
      [false, 0],
      [undefined, 1], // legacy: no flag means "load when asked"
    ])(
      'should gate scroll-up latest loading on hasLatestData=%s',
      async (hasLatestData, expectedCalls) => {
        const onLoadLatest = jest.fn().mockResolvedValue(false);
        const { result } = renderHook(() =>
          useReactDynamicWindow({ ...mockProps, hasLatestData, onLoadLatest }),
        );
        const scroller = createScroller(400);
        Object.defineProperty(result.current.containerRef, 'current', {
          value: scroller,
        });

        act(() => result.current.handleScroll());
        // Wait out the 50ms throttle, then scroll up into the top 10%.
        await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
        scroller.scrollTop = 100;
        await act(async () => result.current.handleScroll());

        expect(onLoadLatest).toHaveBeenCalledTimes(expectedCalls);
      },
    );

    it('should prepend item states for latest data loaded at the top', async () => {
      const onLoadMore = jest.fn();
      const onLoadLatest = jest.fn().mockResolvedValue(true);
      const props = { ...mockProps, onLoadMore, onLoadLatest };
      const { result, rerender } = renderHook(
        (p: UseReactDynamicWindowProps) => useReactDynamicWindow(p),
        { initialProps: { ...props, hasLatestData: false } },
      );
      const scroller = createScroller(4500);
      Object.defineProperty(result.current.containerRef, 'current', {
        value: scroller,
      });

      act(() => result.current.toggleItemExpanded(0));
      // Load more at the bottom: the last load type becomes APPEND.
      act(() => result.current.handleScroll());
      expect(onLoadMore).toHaveBeenCalledTimes(1);
      act(() => rerender({ ...props, totalItems: 110, hasLatestData: false }));

      // Back at the top, newer items become available and load.
      scroller.scrollTop = 0;
      await act(async () => {
        rerender({ ...props, totalItems: 110, hasLatestData: true });
      });
      expect(onLoadLatest).toHaveBeenCalledTimes(1);
      act(() => rerender({ ...props, totalItems: 113, hasLatestData: true }));

      expect(result.current.isItemExpanded(0)).toBe(false);
      expect(result.current.isItemExpanded(3)).toBe(true);
    });

    it('should not let a settled load-more unlock a pending latest load', async () => {
      const onLoadMore = jest.fn(() => Promise.resolve());
      const onLoadLatest = jest.fn(() => new Promise<boolean>(() => {}));
      const props = { ...mockProps, onLoadMore, onLoadLatest };
      const { result, rerender } = renderHook(
        (p: UseReactDynamicWindowProps) => useReactDynamicWindow(p),
        { initialProps: { ...props, hasLatestData: false } },
      );
      const scroller = createScroller(4500);
      Object.defineProperty(result.current.containerRef, 'current', {
        value: scroller,
      });

      act(() => {
        result.current.handleScroll(); // load more (resolves immediately)
        rerender({ ...props, totalItems: 110, hasLatestData: false });
      });
      scroller.scrollTop = 0;
      act(() => rerender({ ...props, totalItems: 110, hasLatestData: true }));
      expect(onLoadLatest).toHaveBeenCalledTimes(1);

      // Let the load-more release timer run, then ask for latest data again.
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
      act(() => rerender({ ...props, totalItems: 110, hasLatestData: false }));
      act(() => rerender({ ...props, totalItems: 110, hasLatestData: true }));

      expect(onLoadLatest).toHaveBeenCalledTimes(1);
    });
  });

  describe('Scroll To Top', () => {
    it('should handle scrollToTop correctly', () => {
      const { result } = renderHook(() => useReactDynamicWindow(mockProps));
      const scrollToMock = jest.fn();

      Object.defineProperty(result.current.containerRef, 'current', {
        value: {
          scrollTo: scrollToMock,
        },
      });

      act(() => {
        result.current.scrollToTop({ top: 0, behavior: 'smooth' });
      });

      expect(scrollToMock).toHaveBeenCalledWith({
        top: 0,
        behavior: 'smooth',
      });
    });
  });
});
