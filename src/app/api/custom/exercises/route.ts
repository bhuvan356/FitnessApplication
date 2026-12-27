import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { exercise } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { exerciseSchema } from "@/lib/validators/library";

export async function POST(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = exerciseSchema.safeParse({
    ...body,
    muscleGroup: body?.muscleGroup || "Custom",
    isActive: true,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid custom exercise details.",
        details: parsed.error.flatten(),
      },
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
      isActive: true,
      createdByUserId: authResult.session.user.id,
    })
    .returning();

  return NextResponse.json({ item: created }, { status: 201 });
}
