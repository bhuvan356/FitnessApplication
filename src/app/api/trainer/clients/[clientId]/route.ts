import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  assignedDiet,
  assignedWorkout,
  bodyWeightLog,
  foodLog,
  healthProfile,
  subscriptionAuditLog,
  trainerClient,
  user,
  workoutSession,
  workoutSet,
} from "@/db/schema";
import {
  getActiveTrainerClientLink,
  getTrainerApiSession,
} from "@/lib/auth-guards";

const ALLOWED_DAYS = new Set([7, 14, 30, 90]);

function getPastIsoDate(daysAgo: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const authResult = await getTrainerApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error, code: authResult.code },
      { status: authResult.status }
    );
  }

  const trainerId = authResult.session.user.id;
  const { clientId } = await context.params;

  // Strict T03/T04/T05 check: trainer must have an active, client-accepted link
  const link = await getActiveTrainerClientLink(trainerId, clientId);
  if (!link) {
    return NextResponse.json(
      { error: "No active client relationship found for this user." },
      { status: 403 }
    );
  }

  const rawDays = Number(req.nextUrl.searchParams.get("days") ?? "30");
  const days = ALLOWED_DAYS.has(rawDays) ? rawDays : 30;
  const startDate = getPastIsoDate(days - 1);

  const [
    [clientRow],
    [profileRow],
    sessions,
    sets,
    dietRows,
    weightRows,
    assignedRows,
    assignedDietRows,
  ] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, email: user.email })
      .from(user)
      .where(eq(user.id, clientId))
      .limit(1),
    db
      .select({
        age: healthProfile.age,
        gender: healthProfile.gender,
        heightCm: healthProfile.heightCm,
        currentWeightKg: healthProfile.currentWeightKg,
        targetWeightKg: healthProfile.targetWeightKg,
        activityLevel: healthProfile.activityLevel,
        goal: healthProfile.goal,
        dailyCalorieTarget: healthProfile.dailyCalorieTarget,
        dailyProteinTargetG: healthProfile.dailyProteinTargetG,
        dailyCarbsTargetG: healthProfile.dailyCarbsTargetG,
        dailyFatTargetG: healthProfile.dailyFatTargetG,
        medicalNotes: healthProfile.medicalNotes,
      })
      .from(healthProfile)
      .where(eq(healthProfile.userId, clientId))
      .limit(1),
    db
      .select({
        id: workoutSession.id,
        loggedDate: workoutSession.loggedDate,
        title: workoutSession.title,
        durationMinutes: workoutSession.durationMinutes,
        notes: workoutSession.notes,
      })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, clientId),
          gte(workoutSession.loggedDate, startDate)
        )
      )
      .orderBy(desc(workoutSession.loggedDate)),
    db
      .select({
        id: workoutSet.id,
        workoutSessionId: workoutSet.workoutSessionId,
        loggedDate: workoutSession.loggedDate,
        exerciseName: workoutSet.exerciseName,
        setNumber: workoutSet.setNumber,
        reps: workoutSet.reps,
        weightKg: workoutSet.weightKg,
        rpe: workoutSet.rpe,
      })
      .from(workoutSet)
      .innerJoin(
        workoutSession,
        eq(workoutSet.workoutSessionId, workoutSession.id)
      )
      .where(
        and(
          eq(workoutSet.userId, clientId),
          gte(workoutSession.loggedDate, startDate)
        )
      )
      .orderBy(asc(workoutSession.loggedDate), asc(workoutSet.setNumber)),
    db
      .select({
        id: foodLog.id,
        loggedDate: foodLog.loggedDate,
        mealType: foodLog.mealType,
        foodName: foodLog.foodName,
        servings: foodLog.servings,
        calories: foodLog.calories,
        proteinG: foodLog.proteinG,
        carbsG: foodLog.carbsG,
        fatG: foodLog.fatG,
      })
      .from(foodLog)
      .where(
        and(eq(foodLog.userId, clientId), gte(foodLog.loggedDate, startDate))
      )
      .orderBy(desc(foodLog.loggedDate), asc(foodLog.createdAt)),
    db
      .select({
        id: bodyWeightLog.id,
        loggedDate: bodyWeightLog.loggedDate,
        weightKg: bodyWeightLog.weightKg,
      })
      .from(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, clientId),
          gte(bodyWeightLog.loggedDate, startDate)
        )
      )
      .orderBy(asc(bodyWeightLog.loggedDate)),
    db
      .select({
        id: assignedWorkout.id,
        title: assignedWorkout.title,
        scheduledDate: assignedWorkout.scheduledDate,
        notes: assignedWorkout.notes,
        exercisesJson: assignedWorkout.exercisesJson,
        actualExercisesJson: assignedWorkout.actualExercisesJson,
        isCompleted: assignedWorkout.isCompleted,
        createdAt: assignedWorkout.createdAt,
      })
      .from(assignedWorkout)
      .where(
        and(
          eq(assignedWorkout.trainerId, trainerId),
          eq(assignedWorkout.clientId, clientId)
        )
      )
      .orderBy(desc(assignedWorkout.createdAt)),
    db
      .select({
        id: assignedDiet.id,
        title: assignedDiet.title,
        scheduledDate: assignedDiet.scheduledDate,
        notes: assignedDiet.notes,
        itemsJson: assignedDiet.itemsJson,
        actualItemsJson: assignedDiet.actualItemsJson,
        isCompleted: assignedDiet.isCompleted,
        createdAt: assignedDiet.createdAt,
      })
      .from(assignedDiet)
      .where(
        and(
          eq(assignedDiet.trainerId, trainerId),
          eq(assignedDiet.clientId, clientId)
        )
      )
      .orderBy(desc(assignedDiet.createdAt)),
  ]);

  if (!clientRow) {
    return NextResponse.json({ error: "Client not found." }, { status: 404 });
  }

  // Group sets by session for Workout 1, 2, 3, 4... display & aggregate daily volume
  const setsBySession = new Map<string, typeof sets>();
  const volumeByDate = new Map<string, number>();

  for (const s of sets) {
    const arr = setsBySession.get(s.workoutSessionId) ?? [];
    arr.push(s);
    setsBySession.set(s.workoutSessionId, arr);

    const vol = Number(s.reps) * Number(s.weightKg || 0);
    volumeByDate.set(s.loggedDate, (volumeByDate.get(s.loggedDate) ?? 0) + vol);
  }

  const workouts = sessions.map((sess) => {
    const sessSets = setsBySession.get(sess.id) ?? [];
    const totalVolumeKg = Math.round(
      sessSets.reduce(
        (acc, s) => acc + Number(s.reps) * Number(s.weightKg || 0),
        0
      )
    );
    return {
      ...sess,
      totalVolumeKg,
      sets: sessSets.map((s) => ({
        id: s.id,
        exerciseName: s.exerciseName,
        setNumber: s.setNumber,
        reps: s.reps,
        weightKg: Number(s.weightKg),
        rpe: s.rpe ? Number(s.rpe) : null,
      })),
    };
  });

  // Group diet logs by date (Diet 1, 2, 3, 4...)
  const dietByDate = new Map<
    string,
    {
      loggedDate: string;
      totalCalories: number;
      totalProteinG: number;
      totalCarbsG: number;
      totalFatG: number;
      items: Array<{
        id: string;
        mealType: string;
        foodName: string;
        servings: number;
        calories: number;
        proteinG: number;
        carbsG: number;
        fatG: number;
      }>;
    }
  >();

  for (const d of dietRows) {
    const entry = dietByDate.get(d.loggedDate) ?? {
      loggedDate: d.loggedDate,
      totalCalories: 0,
      totalProteinG: 0,
      totalCarbsG: 0,
      totalFatG: 0,
      items: [],
    };
    const cal = Number(d.calories);
    const prot = Number(d.proteinG);
    const carbs = Number(d.carbsG);
    const fat = Number(d.fatG);
    entry.totalCalories += cal;
    entry.totalProteinG += prot;
    entry.totalCarbsG += carbs;
    entry.totalFatG += fat;
    entry.items.push({
      id: d.id,
      mealType: d.mealType,
      foodName: d.foodName,
      servings: Number(d.servings),
      calories: Math.round(cal),
      proteinG: Number(prot.toFixed(1)),
      carbsG: Number(carbs.toFixed(1)),
      fatG: Number(fat.toFixed(1)),
    });
    dietByDate.set(d.loggedDate, entry);
  }

  const diets = Array.from(dietByDate.values()).map((d) => ({
    ...d,
    totalCalories: Math.round(d.totalCalories),
    totalProteinG: Number(d.totalProteinG.toFixed(1)),
    totalCarbsG: Number(d.totalCarbsG.toFixed(1)),
    totalFatG: Number(d.totalFatG.toFixed(1)),
  }));

  // Build continuous date series for workout volume & bodyweight plots
  const weightByDate = new Map<string, number>();
  for (const w of weightRows) {
    weightByDate.set(w.loggedDate, Number(w.weightKg));
  }

  const volumeSeries: Array<{ date: string; label: string; volumeKg: number }> =
    [];
  const weightSeries: Array<{
    date: string;
    label: string;
    weightKg: number | null;
  }> = [];

  for (let i = days - 1; i >= 0; i--) {
    const iso = getPastIsoDate(i);
    const label = new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    volumeSeries.push({
      date: iso,
      label,
      volumeKg: Math.round(volumeByDate.get(iso) ?? 0),
    });
    weightSeries.push({
      date: iso,
      label,
      weightKg: weightByDate.has(iso) ? weightByDate.get(iso)! : null,
    });
  }

  // Strictly strip medicalNotes server-side unless client explicitly opted in
  const safeProfile = profileRow
    ? {
        age: profileRow.age,
        gender: profileRow.gender,
        heightCm: profileRow.heightCm ? Number(profileRow.heightCm) : null,
        currentWeightKg: profileRow.currentWeightKg
          ? Number(profileRow.currentWeightKg)
          : null,
        targetWeightKg: profileRow.targetWeightKg
          ? Number(profileRow.targetWeightKg)
          : null,
        activityLevel: profileRow.activityLevel,
        goal: profileRow.goal,
        dailyCalorieTarget: profileRow.dailyCalorieTarget,
        dailyProteinTargetG: profileRow.dailyProteinTargetG,
        dailyCarbsTargetG: profileRow.dailyCarbsTargetG,
        dailyFatTargetG: profileRow.dailyFatTargetG,
        medicalNotes: link.shareMedicalNotes ? profileRow.medicalNotes : null,
      }
    : null;

  return NextResponse.json({
    days,
    client: {
      id: clientRow.id,
      name: clientRow.name,
      email: clientRow.email,
      shareMedicalNotes: link.shareMedicalNotes,
      acceptedAt: link.acceptedAt?.toISOString() ?? null,
    },
    profile: safeProfile,
    workouts,
    diets,
    assignedWorkouts: assignedRows.map((a) => ({
      id: a.id,
      title: a.title,
      scheduledDate: a.scheduledDate,
      notes: a.notes,
      exercises: (() => {
        try {
          return JSON.parse(a.exercisesJson);
        } catch {
          return [];
        }
      })(),
      actualExercises: (() => {
        if (!a.actualExercisesJson) return null;
        try {
          return JSON.parse(a.actualExercisesJson);
        } catch {
          return null;
        }
      })(),
      isCompleted: a.isCompleted,
      createdAt: a.createdAt.toISOString(),
    })),
    assignedDiets: assignedDietRows.map((d) => ({
      id: d.id,
      title: d.title,
      scheduledDate: d.scheduledDate,
      notes: d.notes,
      items: (() => {
        try {
          return JSON.parse(d.itemsJson);
        } catch {
          return [];
        }
      })(),
      actualItems: (() => {
        if (!d.actualItemsJson) return null;
        try {
          return JSON.parse(d.actualItemsJson);
        } catch {
          return null;
        }
      })(),
      isCompleted: d.isCompleted,
      createdAt: d.createdAt.toISOString(),
    })),
    volumeSeries,
    weightSeries,
  });
}

const patchClientLinkSchema = z.object({
  action: z.enum(["revoke"]),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ clientId: string }> }
) {
  const authResult = await getTrainerApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error, code: authResult.code },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = patchClientLinkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  const trainer = authResult.session.user;
  const { clientId } = await context.params;

  const [existing] = await db
    .select({ id: trainerClient.id, status: trainerClient.status })
    .from(trainerClient)
    .where(
      and(
        eq(trainerClient.trainerId, trainer.id),
        eq(trainerClient.clientId, clientId)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "Client link not found." },
      { status: 404 }
    );
  }

  const now = new Date();
  await db
    .update(trainerClient)
    .set({
      status: "revoked",
      shareMedicalNotes: false,
      revokedAt: now,
      revokedByUserId: trainer.id,
    })
    .where(eq(trainerClient.id, existing.id));

  await db.insert(subscriptionAuditLog).values({
    targetUserId: clientId,
    actorUserId: trainer.id,
    actorLabel: trainer.email,
    action: "trainer_revoke_client",
    oldValue: JSON.stringify({ status: existing.status }),
    newValue: JSON.stringify({ status: "revoked" }),
    note: "Trainer ended coaching relationship.",
  });

  return NextResponse.json({ revoked: true });
}
