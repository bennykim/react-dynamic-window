import { ENTRY_TYPE } from '../lib/constants';

export * from './bufferSize';
export * from './itemHeight';
export * from './threshold';
export * from './totalItems';

export type VisibleRange = {
  start: number;
  end: number;
};

export type LoadType = (typeof ENTRY_TYPE)[keyof typeof ENTRY_TYPE];

export type WithSequence<T> = T & {
  sequence: number;
};

export type WindowItemChildrenProps<T> = (props: {
  data: T;
  isExpanded: boolean;
  onClick: () => void;
}) => React.ReactNode;

export type WindowItemProps<T> = {
  className?: string;
  style?: React.CSSProperties;
  offset: React.CSSProperties;
  order: number;
  data: T;
  isExpanded: boolean;
  toggleItemExpanded: (index: number) => void;
  updateItemHeight: (index: number, height: number) => void;
  children?: WindowItemChildrenProps<T> | React.ReactNode;
};

/**
 * Called when the user scrolls past `threshold`. Return a promise to let the
 * list release its loading lock once it settles, even if no item was added.
 */
export type LoadMoreHandler = () => void | PromiseLike<unknown>;

export type ReactDynamicWindowHandle = {
  scrollToTop: (options?: ScrollToOptions) => void;
};

/** @deprecated Use a `ref` with {@link ReactDynamicWindowHandle} instead. */
export type ReactDynamicWindowControls = {
  scrollToTop: (props: ScrollToOptions) => () => void;
};

export type ReactDynamicWindowProps<T> = {
  className?: string;
  data: T[];
  itemHeight?: number;
  bufferSize?: number;
  threshold?: number;
  hasLatestData?: boolean;
  /** @deprecated Use a `ref` with {@link ReactDynamicWindowHandle} instead. */
  controls?: ReactDynamicWindowControls;
  onLoadMore?: LoadMoreHandler;
  onLoadLatest?: () => Promise<boolean>;
  /**
   * Stable React key per item. Without it rows are keyed by position, so
   * prepending items re-uses each row's DOM for different data.
   */
  getItemKey?: (item: T, index: number) => React.Key;
  children?: WindowItemChildrenProps<T> | React.ReactNode;
};
