import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { foodItem } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { foodItemSchema } from "@/lib/validators/library";

export async function POST(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = foodItemSchema.safeParse({
    ...body,
    servingSize: body?.servingSize ?? 1,
    servingUnit: body?.servingUnit || "serving",
    category: body?.category || "Custom",
    isActive: true,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid custom food details.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const [created] = await db
    .insert(foodItem)
    .values({
      name: d.name,
      brand: d.brand || null,
      servingSize: String(d.servingSize),
      servingUnit: d.servingUnit,
      calories: String(d.calories),
      proteinG: String(d.proteinG),
      carbsG: String(d.carbsG),
      fatG: String(d.fatG),
      fiberG: String(d.fiberG),
      category: d.category || "Custom",
      isActive: true,
      createdByUserId: authResult.session.user.id,
    })
    .returning();

  return NextResponse.json({ item: created }, { status: 201 });
}
