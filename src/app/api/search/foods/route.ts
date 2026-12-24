import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { getAuthenticatedApiSession } from "@/lib/auth-guards";
import { escapeLikePattern } from "@/lib/validators/library";

const MIN_QUERY_LENGTH = 2;
const MAX_RESULTS = 15;

export async function GET(req: NextRequest) {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const rawQuery = req.nextUrl.searchParams.get("q") ?? "";
  const query = rawQuery.trim();

  // Search-only: refuse empty or 1-char queries so users cannot browse the library
  if (query.length < MIN_QUERY_LENGTH) {
    return NextResponse.json({ items: [] });
  }

  const pattern = `%${escapeLikePattern(query)}%`;

  const items = await db
    .select({
      id: foodItem.id,
      name: foodItem.name,
      brand: foodItem.brand,
      servingSize: foodItem.servingSize,
      servingUnit: foodItem.servingUnit,
      calories: foodItem.calories,
      proteinG: foodItem.proteinG,
      carbsG: foodItem.carbsG,
      fatG: foodItem.fatG,
      fiberG: foodItem.fiberG,
      category: foodItem.category,
    })
    .from(foodItem)
    .where(
      and(
        eq(foodItem.isActive, true),
        or(ilike(foodItem.name, pattern), ilike(foodItem.brand, pattern))
      )
    )
    .orderBy(asc(foodItem.name))
    .limit(MAX_RESULTS);

  return NextResponse.json({ items });
}
