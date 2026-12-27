import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignedDiet, foodItem, foodLog } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import {
  calculateMacrosForGrams,
  derivePer100gFromFoodItem,
  type MacroPer100g,
} from "@/lib/assigned-nutrition";

const actualDietItemSchema = z.object({
  actualGrams: z.coerce.number().min(0).max(5000),
});

const patchAssignedDietSchema = z.object({
  isCompleted: z.boolean(),
  actualItems: z.array(actualDietItemSchema).max(20).optional(),
});

interface PrescribedDietItem {
  foodItemId?: string | null;
  mealType: "breakfast" | "lunch" | "dinner" | "snacks";
  foodName: string;
  assignedGrams?: number;
  per100g?: MacroPer100g;
  servings?: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

interface ActualDietItemRecord {
  foodItemId?: string | null;
  mealType: "breakfast" | "lunch" | "dinner" | "snacks";
  foodName: string;
  actualGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

const VALID_MEALS = new Set<PrescribedDietItem["mealType"]>([
  "breakfast",
  "lunch",
  "dinner",
  "snacks",
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const userId = authResult.session.user.id;
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = patchAssignedDietSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(assignedDiet)
    .where(and(eq(assignedDiet.id, id), eq(assignedDiet.clientId, userId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "Assigned diet not found." },
      { status: 404 }
    );
  }

  let prescribedItems: PrescribedDietItem[] = [];
  try {
    const raw = JSON.parse(existing.itemsJson);
    if (Array.isArray(raw)) prescribedItems = raw;
  } catch {
    prescribedItems = [];
  }

  let existingLoggedIds: string[] = [];
  if (existing.loggedFoodIdsJson) {
    try {
      const raw = JSON.parse(existing.loggedFoodIdsJson);
      if (Array.isArray(raw)) {
        existingLoggedIds = raw.filter(
          (x): x is string => typeof x === "string"
        );
      }
    } catch {
      existingLoggedIds = [];
    }
  }

  let existingActuals: ActualDietItemRecord[] | null = null;
  if (existing.actualItemsJson) {
    try {
      const raw = JSON.parse(existing.actualItemsJson);
      if (Array.isArray(raw)) existingActuals = raw;
    } catch {
      existingActuals = null;
    }
  }

  // Look up food items server-side when available so macro recalculations are authoritative
  const foodIds = Array.from(
    new Set(
      prescribedItems
        .map((it) => it.foodItemId)
        .filter((fid): fid is string => Boolean(fid))
    )
  );
  const dbFoodPer100g = new Map<string, MacroPer100g>();
  if (foodIds.length > 0) {
    const dbFoods = await db
      .select({
        id: foodItem.id,
        servingSize: foodItem.servingSize,
        calories: foodItem.calories,
        proteinG: foodItem.proteinG,
        carbsG: foodItem.carbsG,
        fatG: foodItem.fatG,
      })
      .from(foodItem)
      .where(inArray(foodItem.id, foodIds));

    for (const f of dbFoods) {
      dbFoodPer100g.set(f.id, derivePer100gFromFoodItem(f));
    }
  }

  // Recompute actual items from actualGrams (keeping assigned itemsJson untouched)
  let nextActuals: ActualDietItemRecord[] | null = existingActuals;
  if (parsed.data.actualItems || (parsed.data.isCompleted && !nextActuals)) {
    nextActuals = prescribedItems.map((item, idx) => {
      const defaultGrams =
        item.assignedGrams && item.assignedGrams > 0
          ? item.assignedGrams
          : Math.round((Number(item.servings || 1) * 100) * 10) / 10;

      const requestedGrams = parsed.data.actualItems?.[idx]?.actualGrams;
      const actualGrams =
        requestedGrams !== undefined && Number.isFinite(requestedGrams)
          ? Math.round(requestedGrams * 10) / 10
          : existingActuals?.[idx]?.actualGrams ?? defaultGrams;

      const per100g: MacroPer100g =
        (item.foodItemId ? dbFoodPer100g.get(item.foodItemId) : undefined) ??
        item.per100g ??
        derivePer100gFromFoodItem({
          servingSize: defaultGrams || 100,
          calories: item.calories,
          proteinG: item.proteinG,
          carbsG: item.carbsG,
          fatG: item.fatG,
        });

      const macros = calculateMacrosForGrams(actualGrams, per100g);

      return {
        foodItemId: item.foodItemId ?? null,
        mealType: VALID_MEALS.has(item.mealType) ? item.mealType : "lunch",
        foodName: item.foodName,
        actualGrams,
        ...macros,
      };
    });
  }

  const targetDate = existing.scheduledDate || getTodayIsoDate();
  let nextLoggedIdsJson: string | null = existing.loggedFoodIdsJson ?? null;

  if (parsed.data.isCompleted) {
    // Replace any existing auto-logged food_log entries so edits never double-count
    if (existingLoggedIds.length > 0) {
      await db
        .delete(foodLog)
        .where(
          and(
            eq(foodLog.userId, userId),
            inArray(foodLog.id, existingLoggedIds)
          )
        );
    }

    if (nextActuals && nextActuals.length > 0) {
      const itemsToLog = nextActuals.filter((it) => it.actualGrams > 0);
      if (itemsToLog.length > 0) {
        const inserted = await db
          .insert(foodLog)
          .values(
            itemsToLog.map((item) => ({
              userId,
              foodItemId: item.foodItemId ?? null,
              loggedDate: targetDate,
              mealType: item.mealType,
              foodName: `${item.foodName} (${item.actualGrams}g)`,
              servings: String(Math.round((item.actualGrams / 100) * 100) / 100),
              calories: String(item.calories),
              proteinG: String(item.proteinG),
              carbsG: String(item.carbsG),
              fatG: String(item.fatG),
            }))
          )
          .returning({ id: foodLog.id });

        nextLoggedIdsJson = JSON.stringify(inserted.map((r) => r.id));
      } else {
        nextLoggedIdsJson = null;
      }
    }
  } else if (!parsed.data.isCompleted && existingLoggedIds.length > 0) {
    // Unmarking completed removes the auto-logged food_log entries cleanly
    await db
      .delete(foodLog)
      .where(
        and(eq(foodLog.userId, userId), inArray(foodLog.id, existingLoggedIds))
      );
    nextLoggedIdsJson = null;
  }

  const [updated] = await db
    .update(assignedDiet)
    .set({
      isCompleted: parsed.data.isCompleted,
      loggedFoodIdsJson: nextLoggedIdsJson,
      actualItemsJson: nextActuals ? JSON.stringify(nextActuals) : null,
    })
    .where(and(eq(assignedDiet.id, id), eq(assignedDiet.clientId, userId)))
    .returning({
      id: assignedDiet.id,
      isCompleted: assignedDiet.isCompleted,
    });

  return NextResponse.json({
    diet: {
      ...updated,
      actualItems: nextActuals,
    },
    loggedDate: targetDate,
  });
}
