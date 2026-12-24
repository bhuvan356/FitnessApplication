import { z } from "zod";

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
  name: z.string().trim().min(1, "Food name is required.").max(200),
  brand: z.string().trim().max(120).optional().nullable(),
  servingSize: numericString.refine((n) => n > 0, {
    message: "Serving size must be greater than 0.",
  }),
  servingUnit: z.string().trim().min(1).max(32).default("g"),
  calories: nonNegativeNumber,
  proteinG: nonNegativeNumber.default(0),
  carbsG: nonNegativeNumber.default(0),
  fatG: nonNegativeNumber.default(0),
  fiberG: nonNegativeNumber.default(0),
  category: z.string().trim().max(80).optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

export type FoodItemInput = z.infer<typeof foodItemSchema>;

export const exerciseSchema = z.object({
  name: z.string().trim().min(1, "Exercise name is required.").max(200),
  muscleGroup: z.string().trim().min(1, "Muscle group is required.").max(80),
  secondaryMuscles: z.string().trim().max(200).optional().nullable(),
  equipment: z.string().trim().max(100).optional().nullable(),
  instructions: z.string().trim().max(2000).optional().nullable(),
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
