import {
  type ForwardedRef,
  type ReactElement,
  type Ref,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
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
    getItemKey,
    children,
  }: ReactDynamicWindowProps<T>,
  ref: ForwardedRef<ReactDynamicWindowHandle>,
) {
  // Validate (and warn) once per value change, not on every scroll render.
  const totalItems = useMemo(() => createTotalItems(data.length), [data.length]);
  const validItemHeight = useMemo(
    () => createItemHeight(itemHeight),
    [itemHeight],
  );
  const validBufferSize = useMemo(
    () => createBufferSize(bufferSize),
    [bufferSize],
  );
  const validThreshold = useMemo(() => createThreshold(threshold), [threshold]);

  const reactDynamicWindow = useReactDynamicWindow({
    totalItems,
    itemHeight: validItemHeight,
    bufferSize: validBufferSize,
    threshold: validThreshold,
    hasLatestData,
    onLoadMore,
    onLoadLatest,
  });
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

          const key = getItemKey
            ? getItemKey(data[actualIndex], actualIndex)
            : `item-${item.sequence}`;

          return (
            <WindowItem
              key={key}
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
