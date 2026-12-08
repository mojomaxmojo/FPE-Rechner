/**
 * Local persistence for decrypted relay data (recipes, manual ingredients).
 *
 * After a successful fetch from the relay, the decrypted data is stored in
 * localStorage. On the next app start it is shown immediately from the cache
 * and refreshed from the relay in the background.
 */

export function loadRelayCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveRelayCache<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Storage full or unavailable — ignore.
  }
}

export const RELAY_CACHE_KEYS = {
  recipes: "fpe:relay-cache:recipes",
  ingredients: "fpe:relay-cache:ingredients",
} as const;
