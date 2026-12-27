export interface MacroPer100g {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface ComputedMacros {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/**
 * Converts a food library item's serving values into per-100g macro rates.
 * Falls back to treating `servingSize` as grams (default 100g if invalid/zero).
 */
export function derivePer100gFromFoodItem(item: {
  servingSize: number | string;
  calories: number | string;
  proteinG: number | string;
  carbsG: number | string;
  fatG: number | string;
}): MacroPer100g {
  const baseGrams = Number(item.servingSize);
  const divisor = Number.isFinite(baseGrams) && baseGrams > 0 ? baseGrams : 100;
  const factor = 100 / divisor;
  return {
    calories: round2(Number(item.calories || 0) * factor),
    proteinG: round2(Number(item.proteinG || 0) * factor),
    carbsG: round2(Number(item.carbsG || 0) * factor),
    fatG: round2(Number(item.fatG || 0) * factor),
  };
}

/**
 * Calculates calories and macronutrients for a given weight in grams from a per-100g basis.
 */
export function calculateMacrosForGrams(
  grams: number,
  per100g: MacroPer100g
): ComputedMacros {
  const safeGrams = Number.isFinite(grams) && grams > 0 ? grams : 0;
  const ratio = safeGrams / 100;
  return {
    calories: Math.round(per100g.calories * ratio * 10) / 10,
    proteinG: Math.round(per100g.proteinG * ratio * 10) / 10,
    carbsG: Math.round(per100g.carbsG * ratio * 10) / 10,
    fatG: Math.round(per100g.fatG * ratio * 10) / 10,
  };
}

function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}
