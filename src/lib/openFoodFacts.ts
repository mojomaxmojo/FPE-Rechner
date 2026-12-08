import type { FoodItem, NutrientValues } from "@/types/nutrition";
import {
  OFF_API_BASE_URL,
  OFF_SEARCH_LANGUAGE,
  OFF_SEARCH_PAGE_SIZE,
} from "@/config/openFoodFacts";

const OffProductSchema = {
  code: "string",
  product_name: "string?",
  brands: "string?",
  nutriments: {
    "energy-kcal_100g": "number?",
    "carbohydrates_100g": "number?",
    "fiber_100g": "number?",
    "proteins_100g": "number?",
    "fat_100g": "number?",

    "vitamin-c_100g": "number?",
    "vitamin-d_100g": "number?",
    "potassium_100g": "number?",
    "calcium_100g": "number?",
    "iron_100g": "number?",
    "magnesium_100g": "number?",
    "vitamin-b12_100g": "number?",
    "folates_100g": "number?",
    "sodium_100g": "number?",
  },
} as const;

function getOptionalNumber(
  value: unknown,
): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return undefined;
}

function getRequiredNumber(
  value: unknown,
): number | undefined {
  const num = getOptionalNumber(value);
  return num !== undefined && num >= 0 ? num : undefined;
}

const SEARCH_A_LICIOUS_BASE_URL = "https://search.openfoodfacts.org";

/**
 * Search Open Food Facts via Search-a-licious (relevance-ranked full-text
 * search with localized names, e.g. German).
 *
 * Note: the v2 /api/v2/search endpoint does not support full-text search
 * (search_terms is ignored there); Search-a-licious is the recommended
 * replacement per the OFF API docs.
 */
export async function searchOffProducts(query: string): Promise<unknown[]> {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    return [];
  }

  const url = new URL("/search", SEARCH_A_LICIOUS_BASE_URL);
  url.searchParams.set("q", trimmed);
  url.searchParams.set("langs", "de,en");
  url.searchParams.set("page_size", String(OFF_SEARCH_PAGE_SIZE));
  url.searchParams.set(
    "fields",
    "code,product_name,brands,nutriments",
  );

  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Open Food Facts search failed: ${response.status}`);
  }

  const data = (await response.json()) as { hits?: unknown[] };
  return data.hits ?? [];
}

/**
 * Fetch a single product by EAN/code via the OFF product endpoint.
 */
export async function searchOffProductByEan(ean: string): Promise<FoodItem | null> {
  const normalizedEan = ean.replace(/[\s\-]/g, "");
  if (!/^\d+$/.test(normalizedEan) || normalizedEan.length < 8) {
    return null;
  }

  const url = new URL(`/api/v2/product/${normalizedEan}`, OFF_API_BASE_URL);
  url.searchParams.set(
    "fields",
    "code,product_name,brands,nutriments",
  );

  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Open Food Facts EAN lookup failed: ${response.status}`);
  }

  const data = (await response.json()) as { status?: number; product?: unknown };
  if (data.status !== 1 || !data.product) {
    return null;
  }

  return mapOffProductToFoodItem(data.product);
}

/**
 * Map an Open Food Facts raw product to a FoodItem.
 * Returns null if any of the five required nutrient values is missing.
 */
export function mapOffProductToFoodItem(product: unknown): FoodItem | null {
  if (!product || typeof product !== "object") {
    return null;
  }

  const p = product as Record<string, unknown>;
  const nutriments = (p.nutriments as Record<string, unknown>) ?? {};

  // kcal: prefer energy-kcal_100g; fall back to kJ converted to kcal.
  let kcal = getRequiredNumber(nutriments["energy-kcal_100g"]);
  if (kcal === undefined) {
    const kj = getRequiredNumber(nutriments["energy-kj_100g"]) ?? getRequiredNumber(nutriments["energy_100g"]);
    if (kj !== undefined) {
      kcal = kj / 4.184;
    }
  }

  const nutrientsPer100g: NutrientValues = {
    kcal: kcal ?? 0,
    carbsG: getRequiredNumber(nutriments["carbohydrates_100g"]) ?? 0,
    fiberG: getRequiredNumber(nutriments["fiber_100g"]) ?? 0,
    proteinG: getRequiredNumber(nutriments["proteins_100g"]) ?? 0,
    fatG: getRequiredNumber(nutriments["fat_100g"]) ?? 0,

    vitaminCMg: getOptionalNumber(nutriments["vitamin-c_100g"]),
    vitaminDµg: getOptionalNumber(nutriments["vitamin-d_100g"]),
    potassiumMg: getOptionalNumber(nutriments["potassium_100g"]),
    calciumMg: getOptionalNumber(nutriments["calcium_100g"]),
    ironMg: getOptionalNumber(nutriments["iron_100g"]),
    magnesiumMg: getOptionalNumber(nutriments["magnesium_100g"]),
    vitaminB12µg: getOptionalNumber(nutriments["vitamin-b12_100g"]),
    folateµg: getOptionalNumber(nutriments["folates_100g"]),
    sodiumMg: getOptionalNumber(nutriments["sodium_100g"]),
  };

  // All five required values must be present (>= 0) for FPE calculation.
  if (
    kcal === undefined ||
    getRequiredNumber(nutriments["carbohydrates_100g"]) === undefined ||
    getRequiredNumber(nutriments["fiber_100g"]) === undefined ||
    getRequiredNumber(nutriments["proteins_100g"]) === undefined ||
    getRequiredNumber(nutriments["fat_100g"]) === undefined
  ) {
    return null;
  }

  const name =
    typeof p.product_name === "string" && p.product_name.trim().length > 0
      ? p.product_name.trim()
      : "Unbekanntes Produkt";

  let brand: string | undefined;
  if (Array.isArray(p.brands)) {
    const first = p.brands.find((b) => typeof b === "string" && b.trim().length > 0);
    brand = typeof first === "string" ? first.trim() : undefined;
  } else if (typeof p.brands === "string" && p.brands.trim().length > 0) {
    brand = p.brands.split(",")[0].trim();
  }
  // Remove the language/namespace prefix used by Search-a-licious ("xx:Milbona").
  if (brand) {
    brand = brand.replace(/^xx:/, "");
  }

  const code =
    typeof p.code === "string" && p.code.trim().length > 0
      ? p.code.trim()
      : String(Math.random()).slice(2);

  return {
    id: `off:${code}`,
    name,
    brand,
    nutrientsPer100g,
    source: "off",
  };
}
