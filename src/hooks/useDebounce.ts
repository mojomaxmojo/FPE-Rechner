import { useEffect, useState } from "react";

/**
 * Returns a copy of `value` that lags behind by `delayMs`.
 * Useful to limit API requests while typing.
 */
export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
