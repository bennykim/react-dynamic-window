import { act } from '@testing-library/react';

export type ScrollMetrics = {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
};

/** Lets real timers run inside `act` so effects and state updates flush. */
export const wait = (ms: number) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

/** Fakes the scroll metrics jsdom does not compute. */
export const mockScrollMetrics = (
  element: HTMLElement,
  metrics: Partial<ScrollMetrics>,
) => {
  Object.entries(metrics).forEach(([key, value]) => {
    Object.defineProperty(element, key, { configurable: true, value });
  });
};
