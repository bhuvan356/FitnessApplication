import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { foodItemSchema, isValidUuid } from "@/lib/validators/library";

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
    return NextResponse.json({ error: "Invalid food item ID." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const parsed = foodItemSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid food item data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const updates: Partial<typeof foodItem.$inferInsert> = {};

  if (data.name !== undefined) updates.name = data.name;
  if (data.brand !== undefined) updates.brand = data.brand || null;
  if (data.servingSize !== undefined) updates.servingSize = String(data.servingSize);
  if (data.servingUnit !== undefined) updates.servingUnit = data.servingUnit;
  if (data.calories !== undefined) updates.calories = String(data.calories);
  if (data.proteinG !== undefined) updates.proteinG = String(data.proteinG);
  if (data.carbsG !== undefined) updates.carbsG = String(data.carbsG);
  if (data.fatG !== undefined) updates.fatG = String(data.fatG);
  if (data.fiberG !== undefined) updates.fiberG = String(data.fiberG);
  if (data.category !== undefined) updates.category = data.category || null;
  if (data.isActive !== undefined) updates.isActive = data.isActive;

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided." },
      { status: 400 }
    );
  }

  const [updated] = await db
    .update(foodItem)
    .set(updates)
    .where(eq(foodItem.id, id))
    .returning();

  if (!updated) {
    return NextResponse.json({ error: "Food item not found." }, { status: 404 });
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
    return NextResponse.json({ error: "Invalid food item ID." }, { status: 400 });
  }

  const [deleted] = await db
    .delete(foodItem)
    .where(eq(foodItem.id, id))
    .returning({ id: foodItem.id });

  if (!deleted) {
    return NextResponse.json({ error: "Food item not found." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: deleted.id });
}
