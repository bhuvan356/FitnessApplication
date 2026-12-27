import { NextResponse } from "next/server";
import { desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import {
  assignedDiet,
  assignedWorkout,
  bodyWeightLog,
  foodLog,
  healthProfile,
  message,
  subscription,
  trainerClient,
  user,
  workoutSession,
  workoutSet,
} from "@/db/schema";
import { getFreshServerSession } from "@/lib/auth-guards";
import { checkAccountExportRateLimit } from "@/lib/privacy";

export async function GET() {
  const session = await getFreshServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const limitCheck = checkAccountExportRateLimit(userId);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: `Too many export requests. Please try again in ${limitCheck.retryAfterSeconds} seconds.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limitCheck.retryAfterSeconds),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  const [
    [accountRow],
    [profileRow],
    workoutSessions,
    workoutSets,
    foodLogs,
    bodyWeightLogs,
    assignedWorkouts,
    assignedDiets,
    trainerLinks,
    messages,
    [subscriptionRow],
  ] = await Promise.all([
    // Strictly exclude passwords, 2FA secrets, backup codes, and internal ban metadata
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
        privacyConsentAcceptedAt: user.privacyConsentAcceptedAt,
        privacyConsentVersion: user.privacyConsentVersion,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(eq(user.id, userId))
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
        updatedAt: healthProfile.updatedAt,
      })
      .from(healthProfile)
      .where(eq(healthProfile.userId, userId))
      .limit(1),
    db
      .select({
        id: workoutSession.id,
        loggedDate: workoutSession.loggedDate,
        title: workoutSession.title,
        durationMinutes: workoutSession.durationMinutes,
        notes: workoutSession.notes,
        createdAt: workoutSession.createdAt,
      })
      .from(workoutSession)
      .where(eq(workoutSession.userId, userId))
      .orderBy(desc(workoutSession.loggedDate), desc(workoutSession.createdAt)),
    db
      .select({
        id: workoutSet.id,
        workoutSessionId: workoutSet.workoutSessionId,
        exerciseName: workoutSet.exerciseName,
        setNumber: workoutSet.setNumber,
        reps: workoutSet.reps,
        weightKg: workoutSet.weightKg,
        rpe: workoutSet.rpe,
        notes: workoutSet.notes,
        createdAt: workoutSet.createdAt,
      })
      .from(workoutSet)
      .where(eq(workoutSet.userId, userId))
      .orderBy(desc(workoutSet.createdAt)),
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
        createdAt: foodLog.createdAt,
      })
      .from(foodLog)
      .where(eq(foodLog.userId, userId))
      .orderBy(desc(foodLog.loggedDate), desc(foodLog.createdAt)),
    db
      .select({
        id: bodyWeightLog.id,
        loggedDate: bodyWeightLog.loggedDate,
        weightKg: bodyWeightLog.weightKg,
        notes: bodyWeightLog.notes,
        createdAt: bodyWeightLog.createdAt,
      })
      .from(bodyWeightLog)
      .where(eq(bodyWeightLog.userId, userId))
      .orderBy(desc(bodyWeightLog.loggedDate)),
    db
      .select({
        id: assignedWorkout.id,
        trainerId: assignedWorkout.trainerId,
        clientId: assignedWorkout.clientId,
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
        or(
          eq(assignedWorkout.clientId, userId),
          eq(assignedWorkout.trainerId, userId)
        )
      )
      .orderBy(desc(assignedWorkout.createdAt)),
    db
      .select({
        id: assignedDiet.id,
        trainerId: assignedDiet.trainerId,
        clientId: assignedDiet.clientId,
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
        or(
          eq(assignedDiet.clientId, userId),
          eq(assignedDiet.trainerId, userId)
        )
      )
      .orderBy(desc(assignedDiet.createdAt)),
    db
      .select({
        id: trainerClient.id,
        trainerId: trainerClient.trainerId,
        clientId: trainerClient.clientId,
        status: trainerClient.status,
        shareMedicalNotes: trainerClient.shareMedicalNotes,
        shareMedicalNotesUpdatedAt: trainerClient.shareMedicalNotesUpdatedAt,
        invitedAt: trainerClient.invitedAt,
        acceptedAt: trainerClient.acceptedAt,
        revokedAt: trainerClient.revokedAt,
      })
      .from(trainerClient)
      .where(
        or(
          eq(trainerClient.clientId, userId),
          eq(trainerClient.trainerId, userId)
        )
      )
      .orderBy(desc(trainerClient.createdAt)),
    db
      .select({
        id: message.id,
        trainerId: message.trainerId,
        clientId: message.clientId,
        senderUserId: message.senderUserId,
        body: message.body,
        readAt: message.readAt,
        createdAt: message.createdAt,
      })
      .from(message)
      .where(or(eq(message.clientId, userId), eq(message.trainerId, userId)))
      .orderBy(desc(message.createdAt)),
    // Strictly exclude billingTokenEncrypted and provider-internal tokens
    db
      .select({
        status: subscription.status,
        startsAt: subscription.startsAt,
        expiresAt: subscription.expiresAt,
        source: subscription.source,
        planCode: subscription.planCode,
        provider: subscription.provider,
        updatedAt: subscription.updatedAt,
      })
      .from(subscription)
      .where(eq(subscription.userId, userId))
      .limit(1),
  ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    application: "Elev8 Fitness",
    profile: accountRow ?? null,
    healthProfile: profileRow ?? null,
    subscription: subscriptionRow ?? null,
    workouts: {
      sessions: workoutSessions,
      sets: workoutSets,
    },
    foodLogs,
    bodyWeightLogs,
    assignedWorkouts,
    assignedDiets,
    trainerLinks,
    messages,
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="elev8-fitness-data-export-${dateStamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
