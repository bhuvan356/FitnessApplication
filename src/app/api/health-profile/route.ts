import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { healthProfile } from "@/db/schema";
import { getAuthenticatedApiSession } from "@/lib/auth-guards";
import { healthProfileSchema } from "@/lib/validators/tracking";

export async function GET() {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const [profile] = await db
    .select()
    .from(healthProfile)
    .where(eq(healthProfile.userId, authResult.session.user.id))
    .limit(1);

  return NextResponse.json({ profile: profile ?? null });
}

export async function PUT(req: NextRequest) {
  const authResult = await getAuthenticatedApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = healthProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid health profile data.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const values = {
    userId: authResult.session.user.id,
    age: d.age !== null ? Math.round(d.age) : null,
    gender: d.gender || null,
    heightCm: d.heightCm !== null ? String(d.heightCm) : null,
    currentWeightKg: d.currentWeightKg !== null ? String(d.currentWeightKg) : null,
    targetWeightKg: d.targetWeightKg !== null ? String(d.targetWeightKg) : null,
    activityLevel: d.activityLevel || null,
    goal: d.goal || null,
    dailyCalorieTarget:
      d.dailyCalorieTarget !== null ? Math.round(d.dailyCalorieTarget) : null,
    dailyProteinTargetG:
      d.dailyProteinTargetG !== null ? Math.round(d.dailyProteinTargetG) : null,
    dailyCarbsTargetG:
      d.dailyCarbsTargetG !== null ? Math.round(d.dailyCarbsTargetG) : null,
    dailyFatTargetG:
      d.dailyFatTargetG !== null ? Math.round(d.dailyFatTargetG) : null,
    medicalNotes: d.medicalNotes || null,
  };

  const [saved] = await db
    .insert(healthProfile)
    .values(values)
    .onConflictDoUpdate({
      target: healthProfile.userId,
      set: {
        age: values.age,
        gender: values.gender,
        heightCm: values.heightCm,
        currentWeightKg: values.currentWeightKg,
        targetWeightKg: values.targetWeightKg,
        activityLevel: values.activityLevel,
        goal: values.goal,
        dailyCalorieTarget: values.dailyCalorieTarget,
        dailyProteinTargetG: values.dailyProteinTargetG,
        dailyCarbsTargetG: values.dailyCarbsTargetG,
        dailyFatTargetG: values.dailyFatTargetG,
        medicalNotes: values.medicalNotes,
      },
    })
    .returning();

  return NextResponse.json({ profile: saved });
}
