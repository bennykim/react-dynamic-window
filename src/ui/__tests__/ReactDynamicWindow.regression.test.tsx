import '@testing-library/jest-dom';
import { act, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';

import { mockScrollMetrics, wait } from '../../test-utils';
import type {
  LoadMoreHandler,
  ReactDynamicWindowControls,
  ReactDynamicWindowHandle,
} from '../../types';
import { ReactDynamicWindow } from '../ReactDynamicWindow';

type Item = { id: number };

const ITEM_HEIGHT = 50;

const createItems = (length: number): Item[] =>
  Array.from({ length }, (_, id) => ({ id }));

const getScroller = (container: HTMLElement) =>
  container.firstChild as HTMLDivElement;

const scrollToBottom = (element: HTMLElement) => {
  mockScrollMetrics(element, {
    scrollTop: 4500,
    clientHeight: 500,
    scrollHeight: 5000,
  });
  fireEvent.scroll(element);
};

/**
 * Behaves like the browser: every observer reports its target once, shortly
 * after `observe()`, even when the size never changes.
 */
class FrameResizeObserver {
  static created = 0;

  constructor(private readonly callback: ResizeObserverCallback) {
    FrameResizeObserver.created += 1;
  }

  observe(target: Element) {
    setTimeout(() => {
      this.callback(
        [{ target } as ResizeObserverEntry],
        this as unknown as ResizeObserver,
      );
    }, 16);
  }

  unobserve() {}
  disconnect() {}
}

describe('ReactDynamicWindow regressions', () => {
  const originalResizeObserver = global.ResizeObserver;

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
      configurable: true,
      value: ITEM_HEIGHT,
    });
  });

  afterEach(() => {
    global.ResizeObserver = originalResizeObserver;
    jest.restoreAllMocks();
  });

  describe('render stability', () => {
    it('settles after measuring items instead of re-rendering forever', async () => {
      global.ResizeObserver = FrameResizeObserver;
      Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
        configurable: true,
        value: 80, // differs from ITEM_HEIGHT so one real update happens
      });

      let renders = 0;
      const { container } = render(
        <ReactDynamicWindow data={createItems(50)} itemHeight={ITEM_HEIGHT}>
          {({ data }) => {
            renders += 1;
            return <div>{data.id}</div>;
          }}
        </ReactDynamicWindow>,
      );

      await wait(100);
      const settled = { renders, observers: FrameResizeObserver.created };

      await wait(200);

      expect(renders).toBe(settled.renders);
      expect(FrameResizeObserver.created).toBe(settled.observers);
      // The measured 80px heights were applied.
      const list = container.querySelector('ul') as HTMLUListElement;
      expect(parseInt(list.style.height, 10)).toBeGreaterThan(50 * ITEM_HEIGHT);
    });
  });

  describe('row memoization', () => {
    it('re-renders only rows entering the range when scrolling', () => {
      const renders = new Map<number, number>();
      const { container } = render(
        <ReactDynamicWindow
          data={createItems(100)}
          itemHeight={ITEM_HEIGHT}
          bufferSize={1}
        >
          {({ data }) => {
            renders.set(data.id, (renders.get(data.id) ?? 0) + 1);
            return <div>{data.id}</div>;
          }}
        </ReactDynamicWindow>,
      );
      const scroller = getScroller(container);

      mockScrollMetrics(scroller, {
        scrollTop: 0,
        clientHeight: 500,
        scrollHeight: 5000,
      });
      fireEvent.scroll(scroller);
      const mountedIds = [...container.querySelectorAll('li')].map((li) =>
        Number(li.textContent),
      );
      const before = new Map(renders);

      act(() => {
        mockScrollMetrics(scroller, { scrollTop: 100 });
        // Bypass the 50ms throttle: advance its clock past the window.
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);
        fireEvent.scroll(scroller);
      });

      const rerendered = mountedIds.filter(
        (id) => renders.get(id) !== before.get(id),
      );
      expect(rerendered).toEqual([]);
      expect(container.querySelectorAll('li')[0]).not.toHaveTextContent(
        String(mountedIds[0]),
      ); // the range did move
    });
  });

  describe('data shrink', () => {
    it('shrinks the list height together with the data', () => {
      const { container, rerender } = render(
        <ReactDynamicWindow data={createItems(100)} itemHeight={ITEM_HEIGHT}>
          {({ data }) => <div>{data.id}</div>}
        </ReactDynamicWindow>,
      );
      const list = container.querySelector('ul') as HTMLUListElement;
      expect(list.style.height).toBe(`${100 * ITEM_HEIGHT}px`);

      rerender(
        <ReactDynamicWindow data={createItems(10)} itemHeight={ITEM_HEIGHT}>
          {({ data }) => <div>{data.id}</div>}
        </ReactDynamicWindow>,
      );

      expect(list.style.height).toBe(`${10 * ITEM_HEIGHT}px`);
    });
  });

  describe('loading lock', () => {
    const renderWithLoadMore = (onLoadMore: LoadMoreHandler) =>
      render(
        <ReactDynamicWindow
          data={createItems(100)}
          itemHeight={ITEM_HEIGHT}
          onLoadMore={onLoadMore}
        >
          {({ data }) => <div>{data.id}</div>}
        </ReactDynamicWindow>,
      );

    it('releases the lock when onLoadMore resolves without adding items', async () => {
      const onLoadMore = jest.fn(() => Promise.resolve());
      const { container } = renderWithLoadMore(onLoadMore);

      scrollToBottom(getScroller(container));
      await wait(100);
      scrollToBottom(getScroller(container));

      expect(onLoadMore).toHaveBeenCalledTimes(2);
    });

    it('releases the lock when onLoadMore rejects', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {});
      const onLoadMore = jest.fn(() => Promise.reject(new Error('offline')));
      const { container } = renderWithLoadMore(onLoadMore);

      scrollToBottom(getScroller(container));
      await wait(100);
      scrollToBottom(getScroller(container));

      expect(onLoadMore).toHaveBeenCalledTimes(2);
      expect(console.error).toHaveBeenCalledWith(
        'Failed to load more data:',
        expect.any(Error),
      );
    });

    it('keeps the lock while onLoadMore is still pending', async () => {
      const onLoadMore = jest.fn(() => new Promise<void>(() => {}));
      const { container } = renderWithLoadMore(onLoadMore);

      scrollToBottom(getScroller(container));
      await wait(100);
      scrollToBottom(getScroller(container));

      expect(onLoadMore).toHaveBeenCalledTimes(1);
    });
  });

  describe('scroll controls', () => {
    it('exposes scrollToTop through a ref', () => {
      const ref = createRef<ReactDynamicWindowHandle>();
      const { container } = render(
        <ReactDynamicWindow ref={ref} data={createItems(10)}>
          {({ data }) => <div>{data.id}</div>}
        </ReactDynamicWindow>,
      );
      const scrollTo = jest.fn();
      getScroller(container).scrollTo = scrollTo;

      act(() => ref.current?.scrollToTop({ behavior: 'smooth' }));

      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    it('wraps legacy controls once, however often it re-renders', () => {
      const onScrollToTop = jest.fn();
      const originalScrollToTop = () => onScrollToTop;
      const controls: ReactDynamicWindowControls = {
        scrollToTop: originalScrollToTop,
      };

      const renderList = () => (
        <ReactDynamicWindow controls={controls} data={createItems(10)}>
          {({ data }) => <div>{data.id}</div>}
        </ReactDynamicWindow>
      );
      const { container, rerender, unmount } = render(renderList());
      for (let i = 0; i < 5; i += 1) rerender(renderList());

      const scrollTo = jest.fn();
      getScroller(container).scrollTo = scrollTo;

      act(() => controls.scrollToTop({ behavior: 'smooth' })());

      expect(onScrollToTop).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledTimes(1);

      unmount();
      expect(controls.scrollToTop).toBe(originalScrollToTop);
    });
  });
});
