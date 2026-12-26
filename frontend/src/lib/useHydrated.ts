import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/**
 * False until the page's code runs. A form sent before that goes the browser's own way:
 * the page reloads with the fields in its address, passwords included.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
