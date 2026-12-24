import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { foodLog } from "@/db/schema";
import { getAuthenticatedApiSession } from "@/lib/auth-guards";
import {
  dateStringSchema,
  foodLogSchema,
  getTodayIsoDate,
} from "@/lib/validators/tracking";

export async function GET(req: NextRequest) {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const rawDate = req.nextUrl.searchParams.get("date") ?? getTodayIsoDate();
  const dateParsed = dateStringSchema.safeParse(rawDate);
  if (!dateParsed.success) {
    return NextResponse.json(
      { error: "Invalid date format. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const entries = await db
    .select()
    .from(foodLog)
    .where(
      and(
        eq(foodLog.userId, authResult.session.user.id),
        eq(foodLog.loggedDate, dateParsed.data)
      )
    )
    .orderBy(asc(foodLog.createdAt));

  return NextResponse.json({ date: dateParsed.data, entries });
}

export async function POST(req: NextRequest) {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = foodLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid food log entry.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const [created] = await db
    .insert(foodLog)
    .values({
      userId: authResult.session.user.id,
      foodItemId: d.foodItemId || null,
      loggedDate: d.loggedDate,
      mealType: d.mealType,
      foodName: d.foodName,
      servings: String(d.servings),
      calories: String(d.calories),
      proteinG: String(d.proteinG),
      carbsG: String(d.carbsG),
      fatG: String(d.fatG),
      notes: d.notes || null,
    })
    .returning();

  return NextResponse.json({ entry: created }, { status: 201 });
}
