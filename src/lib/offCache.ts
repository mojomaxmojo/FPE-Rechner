import type { FoodItem } from "@/types/nutrition";
import { indexName, searchLocal } from "./foodSearchLocal";

/**
 * Local cache of previously found Open Food Facts products.
 * Once a product has been found online, it stays available offline.
 */

const CACHE_KEY = "fpe:off-cache";
const MAX_CACHE_SIZE = 300;

export function getCachedFoods(): FoodItem[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FoodItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addToCache(item: FoodItem): void {
  if (item.source !== "off") return;

  try {
    const items = getCachedFoods();
    const withoutExisting = items.filter((i) => i.id !== item.id);
    const next = [item, ...withoutExisting].slice(0, MAX_CACHE_SIZE);
    localStorage.setItem(CACHE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or unavailable — ignore.
  }
}

/**
 * Search the offline cache with the same local ranking as the staples.
 */
export function searchCache(query: string, limit = 20): FoodItem[] {
  const items = getCachedFoods();
  if (items.length === 0) return [];

  return searchLocal(
    items,
    query,
    (item) => indexName(item.name),
    limit,
    () => 0,
  );
}
