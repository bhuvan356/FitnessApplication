import { z } from "zod";
import {
  sanitizedOptionalString,
  sanitizedRequiredString,
} from "@/lib/sanitize";

const numericString = z.preprocess((val) => {
  if (typeof val === "number") return val;
  if (typeof val === "string" && val.trim() !== "") return Number(val);
  return undefined;
}, z.number().finite());

const nonNegativeNumber = z.preprocess((val) => {
  if (typeof val === "number") return val;
  if (typeof val === "string" && val.trim() !== "") return Number(val);
  return 0;
}, z.number().finite().min(0));

export const foodItemSchema = z.object({
  name: sanitizedRequiredString(200, "Food name is required."),
  brand: sanitizedOptionalString(120),
  servingSize: numericString.refine((n) => n > 0, {
    message: "Serving size must be greater than 0.",
  }),
  servingUnit: sanitizedRequiredString(32, "Serving unit is required.").default("g"),
  calories: nonNegativeNumber,
  proteinG: nonNegativeNumber.default(0),
  carbsG: nonNegativeNumber.default(0),
  fatG: nonNegativeNumber.default(0),
  fiberG: nonNegativeNumber.default(0),
  category: sanitizedOptionalString(80),
  isActive: z.boolean().optional().default(true),
});

export type FoodItemInput = z.infer<typeof foodItemSchema>;

export const exerciseSchema = z.object({
  name: sanitizedRequiredString(200, "Exercise name is required."),
  muscleGroup: sanitizedRequiredString(80, "Muscle group is required."),
  secondaryMuscles: sanitizedOptionalString(200),
  equipment: sanitizedOptionalString(100),
  instructions: sanitizedOptionalString(2000, { multiline: true }),
  isActive: z.boolean().optional().default(true),
});

export type ExerciseInput = z.infer<typeof exerciseSchema>;

export function escapeLikePattern(input: string): string {
  return input
    .replaceAll("\\", "\\\\")
    .replaceAll("%", "\\%")
    .replaceAll("_", "\\_");
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    id
  );
}
