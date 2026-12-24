import { z } from "zod";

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
  gender: z.string().trim().max(40).optional().nullable(),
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
  activityLevel: z.string().trim().max(40).optional().nullable(),
  goal: z.string().trim().max(60).optional().nullable(),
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
  medicalNotes: z.string().trim().max(2000).optional().nullable(),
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
  foodName: z.string().trim().min(1, "Food name is required.").max(200),
  servings: positiveNumber.default(1),
  calories: nonNegativeNumber,
  proteinG: nonNegativeNumber.default(0),
  carbsG: nonNegativeNumber.default(0),
  fatG: nonNegativeNumber.default(0),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const workoutSetCreateSchema = z.object({
  loggedDate: dateStringSchema,
  sessionTitle: z.string().trim().max(120).optional().nullable(),
  exerciseId: z.string().uuid().optional().nullable(),
  exerciseName: z.string().trim().min(1, "Exercise name is required.").max(200),
  setNumber: positiveNumber.optional(),
  reps: z.preprocess(
    (val) => (typeof val === "string" ? Number(val) : val),
    z.number().int().min(1, "Reps must be at least 1.").max(1000)
  ),
  weightKg: nonNegativeNumber.default(0),
  rpe: optionalNumber.refine((v) => v === null || (v >= 1 && v <= 10), {
    message: "RPE must be between 1 and 10.",
  }),
  notes: z.string().trim().max(500).optional().nullable(),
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
