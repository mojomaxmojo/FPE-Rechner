import type { FoodItem, NutrientValues } from "@/types/nutrition";
import staplesTsv from "@/data/staples.tsv?raw";
import { indexName, searchLocal } from "./foodSearchLocal";

/**
 * Local staple food database (offline, German names preferred).
 *
 * Source: staples.tsv from JugglucoNG (https://github.com/ctqvva/JugglucoNG,
 * GPL-3.0), based on McCance and Widdowson's The Composition of Foods
 * Integrated Dataset 2021 (CoFID, Public Health England), which contains
 * public sector information licensed under the Open Government Licence v3.0.
 *
 * Columns: key, carbs, protein, fat, fiber, kcal, portions, en, ru, uk, be,
 * pl, de, nl, sv, fr, it, pt, hu, tr, zh, mn, so, es
 */

const DE_INDEX = 12;
const EN_INDEX = 7;

function parseNutrients(
  carbs: string,
  protein: string,
  fat: string,
  fiber: string,
  kcal: string,
): NutrientValues {
  return {
    kcal: Number(kcal.replace(",", ".")) || 0,
    carbsG: Number(carbs.replace(",", ".")) || 0,
    fiberG: Number(fiber.replace(",", ".")) || 0,
    proteinG: Number(protein.replace(",", ".")) || 0,
    fatG: Number(fat.replace(",", ".")) || 0,
  };
}

function parseStaples(tsv: string): FoodItem[] {
  const lines = tsv.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const items: FoodItem[] = [];

  // Skip header line
  for (const line of lines.slice(1)) {
    const columns = line.split("\t");
    if (columns.length < 8) continue;

    const key = columns[0].trim();
    if (key.length === 0) continue;

    const nameDe = columns[DE_INDEX]?.trim() ?? "";
    const nameEn = columns[EN_INDEX]?.trim() ?? "";
    const name = nameDe.length > 0 ? nameDe : nameEn || key;

    items.push({
      id: `staples:${key}`,
      name,
      nutrientsPer100g: parseNutrients(
        columns[1],
        columns[2],
        columns[3],
        columns[4],
        columns[5],
      ),
      source: "staples",
    });
  }

  return items;
}

/** The local staple database, parsed once at module load. */
export const STAPLE_FOODS: FoodItem[] = parseStaples(staplesTsv);

const STAPLE_INDEX = STAPLE_FOODS.map((item) => ({
  item,
  indexed: indexName(item.name),
}));

/**
 * Search the local staple database (offline, German names).
 */
export function searchStaples(query: string, limit = 20): FoodItem[] {
  return searchLocal(
    STAPLE_INDEX,
    query,
    (entry) => entry.indexed,
    limit,
    () => 0,
  ).map((entry) => entry.item);
}
