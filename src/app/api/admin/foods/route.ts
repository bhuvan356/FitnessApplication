import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { getAdminApiSession } from "@/lib/auth-guards";
import { foodItemSchema } from "@/lib/validators/library";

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
    .from(foodItem)
    .orderBy(asc(foodItem.name));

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
