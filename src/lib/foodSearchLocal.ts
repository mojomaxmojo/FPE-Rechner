/**
 * Local food search with word-based ranking, inspired by JugglucoNG's
 * FoodSearch.kt (https://github.com/ctqvva/JugglucoNG, GPL-3.0).
 *
 * Ranking (lower is better):
 *   0 — the whole name equals the query
 *   1 — the name starts with the query
 *   2 — every query word starts one of the name's words
 *   3 — a query word is found only inside a name word
 *
 * Matching is accent- and case-insensitive (ß→ss, é→e, …).
 */

export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/œ/g, "oe")
    .replace(/ü/g, "u")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function words(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 0);
}

export interface IndexedName {
  folded: string;
  words: string[];
}

export function indexName(name: string): IndexedName {
  const folded = fold(name);
  return {
    folded,
    words: folded.split(/[^a-z0-9]+/).filter((word) => word.length > 0),
  };
}

export function rank(
  name: IndexedName,
  queryWords: string[],
  foldedQuery: string,
): number | null {
  if (queryWords.length === 0) return null;

  let inside = false;
  for (const word of queryWords) {
    if (name.words.some((nameWord) => nameWord.startsWith(word))) {
      // Matches at the start of a name word — best case, keep going.
    } else if (name.folded.includes(word)) {
      inside = true;
    } else {
      return null;
    }
  }

  const joinedWords = name.words.join(" ");
  if (joinedWords === foldedQuery) return 0;
  if (joinedWords.startsWith(foldedQuery)) return 1;
  if (!inside) return 2;
  return 3;
}

/**
 * Search a list of named items. Returns the best `limit` matches, best first;
 * shorter names win a tie.
 */
export function searchLocal<T>(
  items: T[],
  query: string,
  name: (item: T) => IndexedName,
  limit: number,
  preference: (item: T) => number = () => 0,
): T[] {
  const queryWords = words(query);
  if (queryWords.length === 0) return [];

  const foldedQuery = queryWords.join(" ");

  return items
    .map((item) => {
      const indexed = name(item);
      const r = rank(indexed, queryWords, foldedQuery);
      return r === null ? null : { item, r, indexed };
    })
    .filter((entry): entry is { item: T; r: number; indexed: IndexedName } => entry !== null)
    .sort((a, b) => {
      if (a.r !== b.r) return a.r - b.r;
      const prefDiff = preference(b.item) - preference(a.item);
      if (prefDiff !== 0) return prefDiff;
      if (a.indexed.folded.length !== b.indexed.folded.length) {
        return a.indexed.folded.length - b.indexed.folded.length;
      }
      return a.indexed.folded.localeCompare(b.indexed.folded);
    })
    .slice(0, limit)
    .map((entry) => entry.item);
}
