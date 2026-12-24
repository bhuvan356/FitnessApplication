import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { exerciseSchema, isValidUuid } from "@/lib/validators/library";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid exercise ID." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = exerciseSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid exercise data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const updates: Partial<typeof exercise.$inferInsert> = {};

  if (d.name !== undefined) updates.name = d.name;
  if (d.muscleGroup !== undefined) updates.muscleGroup = d.muscleGroup;
  if (d.secondaryMuscles !== undefined) {
    updates.secondaryMuscles = d.secondaryMuscles || null;
  }
  if (d.equipment !== undefined) updates.equipment = d.equipment || null;
  if (d.instructions !== undefined) {
    updates.instructions = d.instructions || null;
  }
  if (d.isActive !== undefined) updates.isActive = d.isActive;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided." },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(exercise)
    .set(updates)
    .where(eq(exercise.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
  }

  return NextResponse.json({ item: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const adminResult = await getAdminApiSession();
  if (!adminResult.session) {
    return NextResponse.json(
      { error: adminResult.error },
      { status: adminResult.status }
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid exercise ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(exercise)
    .where(eq(exercise.id, id))
    .returning({ id: exercise.id });

  if (!deleted) {
    return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
