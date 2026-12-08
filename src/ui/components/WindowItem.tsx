import React, { memo, useCallback, useEffect, useRef } from 'react';

import { renderChildren } from '../../lib/utils';
import type { WindowItemProps } from '../../types';

const shallowEqual = <T extends object>(a: T, b: T): boolean => {
  const keys = Object.keys(a) as (keyof T)[];
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.is(a[key], b[key]))
  );
};

// `offset` is a fresh style object every render; compare it by value so rows
// that did not move or change skip rendering.
const arePropsEqual = <T,>(
  { offset: prevOffset, ...prev }: WindowItemProps<T>,
  { offset: nextOffset, ...next }: WindowItemProps<T>,
) => shallowEqual(prevOffset, nextOffset) && shallowEqual(prev, next);

function WindowItemComponent<T>({
  order,
  className,
  style,
  offset,
  data,
  isExpanded,
  updateItemHeight,
  toggleItemExpanded,
  children,
}: WindowItemProps<T>) {
  const listItemRef = useRef<HTMLLIElement>(null);

  const updateHeight = useCallback(() => {
    if (listItemRef.current) {
      const newHeight = listItemRef.current.scrollHeight;
      updateItemHeight(order, newHeight);
    }
  }, [order, updateItemHeight]);

  useEffect(() => {
    const resizeObserver = new ResizeObserver(updateHeight);
    if (listItemRef.current) {
      resizeObserver.observe(listItemRef.current);
    }
    return () => resizeObserver.disconnect();
  }, [updateHeight]);

  const handleItemClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.currentTarget === e.target) {
        toggleItemExpanded(order);
      }
    },
    [order, toggleItemExpanded],
  );

  const handleChildClick = useCallback(() => {
    toggleItemExpanded(order);
  }, [order, toggleItemExpanded]);

  return (
    <li
      ref={listItemRef}
      className={className}
      style={{ ...offset, ...style }}
      onClick={handleItemClick}
    >
      {renderChildren(children, {
        data,
        isExpanded,
        onClick: handleChildClick,
      })}
    </li>
  );
}

export const WindowItem = memo(
  WindowItemComponent,
  arePropsEqual,
) as typeof WindowItemComponent;
