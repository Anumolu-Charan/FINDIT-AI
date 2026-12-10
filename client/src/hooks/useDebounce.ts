import { useEffect, useState } from 'react';

/**
 * Debounces rapidly changing values (such as search queries) to reduce
 * redundant API calls and list re-renders.
 */
export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
