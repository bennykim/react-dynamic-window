import { useCallback, useEffect, useRef } from 'react';

type Throttle = (...args: unknown[]) => void;

/**
 * Leading + trailing throttle. The trailing call always runs the latest
 * `callback`, and a pending call is cancelled on unmount.
 */
export const useThrottle = <T extends Throttle>(
  callback: T,
  delay: number,
): ((...args: Parameters<T>) => void) => {
  const callbackRef = useRef(callback);
  const lastRunRef = useRef(0);
  const timeoutIdRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => () => clearTimeout(timeoutIdRef.current), []);

  return useCallback(
    (...args: Parameters<T>) => {
      const elapsed = Date.now() - lastRunRef.current;
      clearTimeout(timeoutIdRef.current);

      if (elapsed >= delay) {
        lastRunRef.current = Date.now();
        callbackRef.current(...args);
        return;
      }

      timeoutIdRef.current = setTimeout(() => {
        lastRunRef.current = Date.now();
        callbackRef.current(...args);
      }, delay - elapsed);
    },
    [delay],
  );
};
