import { z } from "zod";
import {
  sanitizedOptionalString,
  sanitizedRequiredString,
} from "@/lib/sanitize";

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

export const monthStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}$/, "Month must be in YYYY-MM format.");

const optionalNumber = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "string") {
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}, z.number().nullable());

const nonNegativeNumber = z.preprocess((val) => {
  if (typeof val === "number") return val;
  if (typeof val === "string" && val.trim() !== "") return Number(val);
  return 0;
}, z.number().finite().min(0));

const positiveNumber = z.preprocess((val) => {
  if (typeof val === "number") return val;
  if (typeof val === "string" && val.trim() !== "") return Number(val);
  return undefined;
}, z.number().finite().positive());

export const healthProfileSchema = z.object({
  age: optionalNumber.refine((v) => v === null || (v >= 10 && v <= 120), {
    message: "Age must be between 10 and 120.",
  }),
  gender: sanitizedOptionalString(40),
  heightCm: optionalNumber.refine((v) => v === null || (v > 0 && v <= 300), {
    message: "Height must be between 1 and 300 cm.",
  }),
  currentWeightKg: optionalNumber.refine(
    (v) => v === null || (v > 0 && v <= 500),
    { message: "Weight must be between 1 and 500 kg." }
  ),
  targetWeightKg: optionalNumber.refine(
    (v) => v === null || (v > 0 && v <= 500),
    { message: "Target weight must be between 1 and 500 kg." }
  ),
  activityLevel: sanitizedOptionalString(40),
  goal: sanitizedOptionalString(60),
  dailyCalorieTarget: optionalNumber.refine(
    (v) => v === null || (v >= 500 && v <= 15000),
    { message: "Calorie target must be between 500 and 15,000." }
  ),
  dailyProteinTargetG: optionalNumber.refine(
    (v) => v === null || (v >= 0 && v <= 1000),
    { message: "Protein target must be between 0 and 1,000 g." }
  ),
  dailyCarbsTargetG: optionalNumber.refine(
    (v) => v === null || (v >= 0 && v <= 2000),
    { message: "Carbs target must be between 0 and 2,000 g." }
  ),
  dailyFatTargetG: optionalNumber.refine(
    (v) => v === null || (v >= 0 && v <= 1000),
    { message: "Fat target must be between 0 and 1,000 g." }
  ),
  medicalNotes: sanitizedOptionalString(2000, { multiline: true }),
});

export const mealTypeSchema = z.enum([
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
]);

export const foodLogSchema = z.object({
  loggedDate: dateStringSchema,
  mealType: mealTypeSchema,
  foodItemId: z.string().uuid().optional().nullable(),
  foodName: sanitizedRequiredString(200, "Food name is required."),
  servings: positiveNumber.default(1),
  calories: nonNegativeNumber,
  proteinG: nonNegativeNumber.default(0),
  carbsG: nonNegativeNumber.default(0),
  fatG: nonNegativeNumber.default(0),
  notes: sanitizedOptionalString(500, { multiline: true }),
});

export const workoutSetCreateSchema = z.object({
  loggedDate: dateStringSchema,
  sessionTitle: sanitizedOptionalString(120),
  exerciseId: z.string().uuid().optional().nullable(),
  exerciseName: sanitizedRequiredString(200, "Exercise name is required."),
  setNumber: positiveNumber.optional(),
  reps: z.preprocess(
    (val) => (typeof val === "string" ? Number(val) : val),
    z.number().int().min(1, "Reps must be at least 1.").max(1000)
  ),
  weightKg: nonNegativeNumber.default(0),
  rpe: optionalNumber.refine((v) => v === null || (v >= 1 && v <= 10), {
    message: "RPE must be between 1 and 10.",
  }),
  notes: sanitizedOptionalString(500, { multiline: true }),
});

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getPastIsoDates(days: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(today);
    dt.setDate(today.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${d}`);
  }
  return dates;
}
