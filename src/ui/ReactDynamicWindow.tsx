import {
  type ForwardedRef,
  type ReactElement,
  type Ref,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
} from 'react';

import { useReactDynamicWindow } from '../hooks';
import { useSequenceData } from '../hooks/composition';
import { REACT_DYNAMIC_WINDOW } from '../lib/constants';
import { getItemStyle } from '../lib/helpers';
import { renderChildren } from '../lib/utils';
import { styles } from '../styles';
import {
  type ReactDynamicWindowHandle,
  type ReactDynamicWindowProps,
  createBufferSize,
  createItemHeight,
  createThreshold,
  createTotalItems,
} from '../types';
import { WindowItem } from './components/WindowItem';

function ReactDynamicWindowComponent<T>(
  {
    className,
    data,
    itemHeight = REACT_DYNAMIC_WINDOW.DEFAULT_ITEM_HEIGHT,
    bufferSize = REACT_DYNAMIC_WINDOW.DEFAULT_BUFFER_SIZE,
    threshold = REACT_DYNAMIC_WINDOW.DEFAULT_THRESHOLD,
    hasLatestData,
    controls,
    onLoadMore,
    onLoadLatest,
    children,
  }: ReactDynamicWindowProps<T>,
  ref: ForwardedRef<ReactDynamicWindowHandle>,
) {
  const visualizedOptions = {
    totalItems: createTotalItems(data.length),
    itemHeight: createItemHeight(itemHeight),
    bufferSize: createBufferSize(bufferSize),
    threshold: createThreshold(threshold),
    hasLatestData,
    onLoadMore,
    onLoadLatest,
  };
  const reactDynamicWindow = useReactDynamicWindow(visualizedOptions);
  const visibleData = useSequenceData(
    data,
    reactDynamicWindow.visibleRange.start,
    reactDynamicWindow.visibleRange.end,
  );

  const { scrollToTop } = reactDynamicWindow;

  useImperativeHandle(ref, () => ({ scrollToTop }), [scrollToTop]);

  // Legacy `controls` API: wrap the caller's scrollToTop exactly once per
  // controls object and restore it on cleanup, so wrappers never pile up.
  useEffect(() => {
    if (!controls?.scrollToTop) return;

    const originalScrollToTop = controls.scrollToTop;
    controls.scrollToTop = (options) => () => {
      originalScrollToTop(options)();
      scrollToTop(options);
    };

    return () => {
      controls.scrollToTop = originalScrollToTop;
    };
  }, [controls, scrollToTop]);

  const getListStyle = useCallback(
    () => ({
      ...styles.list,
      height: reactDynamicWindow.totalHeight,
    }),
    [reactDynamicWindow.totalHeight],
  );

  return (
    <div
      ref={reactDynamicWindow.containerRef}
      style={styles.container}
      onScroll={reactDynamicWindow.handleScroll}
    >
      <ul style={getListStyle()}>
        {visibleData.map((item, index) => {
          const actualIndex = reactDynamicWindow.visibleRange.start + index;

          return (
            <WindowItem
              key={`item-${item.sequence}`}
              className={className}
              offset={getItemStyle(
                reactDynamicWindow.getItemOffset(actualIndex),
                itemHeight,
              )}
              order={item.sequence}
              data={item}
              isExpanded={reactDynamicWindow.isItemExpanded(actualIndex)}
              updateItemHeight={reactDynamicWindow.updateItemHeight}
              toggleItemExpanded={reactDynamicWindow.toggleItemExpanded}
            >
              {(props) => renderChildren(children, props)}
            </WindowItem>
          );
        })}
      </ul>
    </div>
  );
}

// forwardRef/memo erase the generic parameter; restore it for callers.
export const ReactDynamicWindow = memo(
  forwardRef(ReactDynamicWindowComponent),
) as <T>(
  props: ReactDynamicWindowProps<T> & { ref?: Ref<ReactDynamicWindowHandle> },
) => ReactElement;
