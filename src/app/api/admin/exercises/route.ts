import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { exerciseSchema } from "@/lib/validators/library";

export async function GET() {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const items = await db
    .select()
    .from(exercise)
    .orderBy(asc(exercise.name));

  return NextResponse.json({ items });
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
