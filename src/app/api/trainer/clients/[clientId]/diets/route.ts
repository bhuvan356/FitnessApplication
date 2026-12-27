import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignedDiet, foodItem } from "@/db/schema";
import {
  getActiveTrainerClientLink,
  getTrainerApiSession,
} from "@/lib/auth-guards";
import {
  sanitizedOptionalString,
  sanitizedRequiredString,
} from "@/lib/sanitize";
import {
  calculateMacrosForGrams,
  derivePer100gFromFoodItem,
  type MacroPer100g,
} from "@/lib/assigned-nutrition";

const dietItemSchema = z.object({
  foodItemId: z.string().uuid().optional().nullable(),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snacks"]),
  foodName: sanitizedRequiredString(160, "Food name is required."),
  assignedGrams: z.coerce.number().min(1).max(5000),
  per100g: z
    .object({
      calories: z.coerce.number().min(0).max(2000),
      proteinG: z.coerce.number().min(0).max(100),
      carbsG: z.coerce.number().min(0).max(100),
      fatG: z.coerce.number().min(0).max(100),
    })
    .optional(),
  calories: z.coerce.number().min(0).max(5000).optional(),
  proteinG: z.coerce.number().min(0).max(500).optional(),
  carbsG: z.coerce.number().min(0).max(1000).optional(),
  fatG: z.coerce.number().min(0).max(500).optional(),
});

const assignDietSchema = z.object({
  title: sanitizedRequiredString(120, "Diet plan title is required.", {
    minLength: 2,
  }),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  notes: sanitizedOptionalString(500, { multiline: true }),
  items: z.array(dietItemSchema).min(1).max(20),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const authResult = await getTrainerApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error, code: authResult.code },
      { status: authResult.status }
    );
  }

  const trainerId = authResult.session.user.id;
  const { clientId } = await context.params;

  const link = await getActiveTrainerClientLink(trainerId, clientId);
  if (!link) {
    return NextResponse.json(
      { error: "You can only assign diets to active clients." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = assignDietSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid diet plan.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Look up any referenced food library items server-side for authoritative macro rates
  const foodIds = Array.from(
    new Set(
      parsed.data.items
        .map((it) => it.foodItemId)
        .filter((id): id is string => Boolean(id))
    )
  );
  const dbFoodMap = new Map<string, MacroPer100g & { name: string }>();
  if (foodIds.length > 0) {
    const dbFoods = await db
      .select({
        id: foodItem.id,
        name: foodItem.name,
        servingSize: foodItem.servingSize,
        calories: foodItem.calories,
        proteinG: foodItem.proteinG,
        carbsG: foodItem.carbsG,
        fatG: foodItem.fatG,
      })
      .from(foodItem)
      .where(and(eq(foodItem.isActive, true), inArray(foodItem.id, foodIds)));

    for (const f of dbFoods) {
      dbFoodMap.set(f.id, {
        name: f.name,
        ...derivePer100gFromFoodItem(f),
      });
    }
  }

  const normalizedItems = parsed.data.items.map((it) => {
    const dbFood = it.foodItemId ? dbFoodMap.get(it.foodItemId) : undefined;
    const per100g: MacroPer100g = dbFood
      ? {
          calories: dbFood.calories,
          proteinG: dbFood.proteinG,
          carbsG: dbFood.carbsG,
          fatG: dbFood.fatG,
        }
      : it.per100g
        ? it.per100g
        : derivePer100gFromFoodItem({
            servingSize: it.assignedGrams,
            calories: it.calories ?? 0,
            proteinG: it.proteinG ?? 0,
            carbsG: it.carbsG ?? 0,
            fatG: it.fatG ?? 0,
          });

    const macros = calculateMacrosForGrams(it.assignedGrams, per100g);

    return {
      foodItemId: it.foodItemId ?? null,
      mealType: it.mealType,
      foodName: dbFood ? dbFood.name : it.foodName,
      assignedGrams: Math.round(it.assignedGrams * 10) / 10,
      per100g,
      servings: Math.round((it.assignedGrams / 100) * 100) / 100,
      ...macros,
    };
  });

  const [created] = await db
    .insert(assignedDiet)
    .values({
      trainerId,
      clientId,
      title: parsed.data.title,
      scheduledDate: parsed.data.scheduledDate || null,
      notes: parsed.data.notes || null,
      itemsJson: JSON.stringify(normalizedItems),
    })
    .returning();

  return NextResponse.json(
    {
      assignedDiet: {
        id: created.id,
        title: created.title,
        scheduledDate: created.scheduledDate,
        notes: created.notes,
        items: normalizedItems,
        actualItems: null,
        isCompleted: created.isCompleted,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const authResult = await getTrainerApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error, code: authResult.code },
      { status: authResult.status }
    );
  }

  const trainerId = authResult.session.user.id;
  const { clientId } = await context.params;
  const dietId = req.nextUrl.searchParams.get("id");
  if (!dietId) {
    return NextResponse.json({ error: "Missing diet id." }, { status: 400 });
  }

  await db
    .delete(assignedDiet)
    .where(
      and(
        eq(assignedDiet.id, dietId),
        eq(assignedDiet.trainerId, trainerId),
        eq(assignedDiet.clientId, clientId)
      )
    );

  return NextResponse.json({ deleted: true });
}
