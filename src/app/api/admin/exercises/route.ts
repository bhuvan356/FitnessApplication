import { NextRequest, NextResponse } from "next/server";
import { asc, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { exerciseSchema } from "@/lib/validators/library";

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
        ilike(exercise.name, pattern),
        ilike(exercise.muscleGroup, pattern),
        ilike(exercise.equipment, pattern)
      )
    : undefined;

  const [items, [{ total }]] = await Promise.all([
    db
      .select()
      .from(exercise)
      .where(whereClause)
      .orderBy(asc(exercise.name))
      .limit(limit)
      .offset(offset),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(exercise)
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
  const parsed = exerciseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid exercise data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const [created] = await db
    .insert(exercise)
    .values({
      name: d.name,
      muscleGroup: d.muscleGroup,
      secondaryMuscles: d.secondaryMuscles || null,
      equipment: d.equipment || null,
      instructions: d.instructions || null,
      isActive: d.isActive ?? true,
      createdByUserId: adminResult.session.user.id,
    })
    .returning();

  return NextResponse.json({ item: created }, { status: 201 });
}
