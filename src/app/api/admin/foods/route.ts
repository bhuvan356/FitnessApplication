import { NextRequest, NextResponse } from "next/server";
import { asc, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { foodItemSchema } from "@/lib/validators/library";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

function escapeIlike(q: string): string {
  return q.replace(/[%_\\]/g, "\\$&");
}

export async function GET(req: NextRequest) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const pageRaw = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const limitRaw = Number.parseInt(
    searchParams.get("limit") ?? String(DEFAULT_LIMIT),
    10
  );
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0
      ? Math.min(limitRaw, MAX_LIMIT)
      : DEFAULT_LIMIT;
  const offset = (page - 1) * limit;

  const pattern = q ? `%${escapeIlike(q)}%` : null;
  const whereClause = pattern
    ? or(
        ilike(foodItem.name, pattern),
        ilike(foodItem.brand, pattern),
        ilike(foodItem.category, pattern)
      )
    : undefined;

  const [items, [{ total }]] = await Promise.all([
    db
      .select()
      .from(foodItem)
      .where(whereClause)
      .orderBy(asc(foodItem.name))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(foodItem)
      .where(whereClause),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return NextResponse.json({ items, total, page, limit, totalPages });
}

export async function POST(req: NextRequest) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = foodItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid food item data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const [created] = await db
    .insert(foodItem)
    .values({
      name: data.name,
      brand: data.brand || null,
      servingSize: String(data.servingSize),
      servingUnit: data.servingUnit,
      calories: String(data.calories),
      proteinG: String(data.proteinG),
      carbsG: String(data.carbsG),
      fatG: String(data.fatG),
      fiberG: String(data.fiberG),
      category: data.category || null,
      isActive: data.isActive ?? true,
      createdByUserId: adminResult.session.user.id,
    })
    .returning();

  return NextResponse.json({ item: created }, { status: 201 });
}
