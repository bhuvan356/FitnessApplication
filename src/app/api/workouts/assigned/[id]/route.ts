import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignedWorkout, workoutSession, workoutSet } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import { sanitizedOptionalString, sanitizedRequiredString } from "@/lib/sanitize";

const actualExerciseSchema = z.object({
  exerciseId: z.string().uuid().optional().nullable(),
  exerciseName: sanitizedRequiredString(120, "Exercise name is required."),
  sets: z.coerce.number().int().min(1).max(30),
  reps: z.union([z.coerce.number().int().min(1).max(500), sanitizedRequiredString(30)]),
  actualWeightKg: z.coerce.number().min(0).max(1000).optional().nullable(),
  notes: sanitizedOptionalString(200),
});

const patchAssignedWorkoutSchema = z.object({
  isCompleted: z.boolean(),
  actualExercises: z.array(actualExerciseSchema).max(30).optional(),
});

interface PrescribedExercise {
  exerciseId?: string | null;
  exerciseName: string;
  sets: number;
  reps: string;
  targetWeightKg?: number | null;
  notes?: string | null;
}

interface ActualExerciseRecord {
  exerciseId?: string | null;
  exerciseName: string;
  sets: number;
  reps: number;
  actualWeightKg: number | null;
  notes?: string | null;
}

function parseRepsCount(repsValue: string | number): number {
  if (typeof repsValue === "number" && Number.isFinite(repsValue)) {
    return Math.min(500, Math.max(1, Math.round(repsValue)));
  }
  const match = String(repsValue ?? "").match(/\d+/);
  if (!match) return 10;
  const n = Number(match[0]);
  return Number.isFinite(n) && n >= 1 && n <= 500 ? n : 10;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const userId = authResult.session.user.id;
  const { id } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = patchAssignedWorkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(assignedWorkout)
    .where(
      and(eq(assignedWorkout.id, id), eq(assignedWorkout.clientId, userId))
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "Assigned workout not found." },
      { status: 404 }
    );
  }

  let prescribedExercises: PrescribedExercise[] = [];
  try {
    const raw = JSON.parse(existing.exercisesJson);
    if (Array.isArray(raw)) prescribedExercises = raw;
  } catch {
    prescribedExercises = [];
  }

  let existingActuals: ActualExerciseRecord[] | null = null;
  if (existing.actualExercisesJson) {
    try {
      const raw = JSON.parse(existing.actualExercisesJson);
      if (Array.isArray(raw)) existingActuals = raw;
    } catch {
      existingActuals = null;
    }
  }

  // Build normalized actual exercises (kept strictly separate from trainer's exercisesJson)
  let nextActuals: ActualExerciseRecord[] | null = existingActuals;
  if (parsed.data.actualExercises && parsed.data.actualExercises.length > 0) {
    nextActuals = parsed.data.actualExercises.map((ex, idx) => {
      const fallback = prescribedExercises[idx];
      return {
        exerciseId: ex.exerciseId ?? fallback?.exerciseId ?? null,
        exerciseName: ex.exerciseName || fallback?.exerciseName || "Exercise",
        sets: Math.min(20, Math.max(1, Math.round(Number(ex.sets) || 1))),
        reps: parseRepsCount(ex.reps),
        actualWeightKg:
          ex.actualWeightKg !== null &&
          ex.actualWeightKg !== undefined &&
          Number.isFinite(Number(ex.actualWeightKg)) &&
          Number(ex.actualWeightKg) >= 0
            ? Number(ex.actualWeightKg)
            : null,
        notes: ex.notes ?? fallback?.notes ?? null,
      };
    });
  } else if (parsed.data.isCompleted && !nextActuals) {
    nextActuals = prescribedExercises.map((ex) => ({
      exerciseId: ex.exerciseId ?? null,
      exerciseName: ex.exerciseName,
      sets: Math.min(20, Math.max(1, Math.round(Number(ex.sets) || 1))),
      reps: parseRepsCount(ex.reps),
      actualWeightKg:
        ex.targetWeightKg !== null &&
        ex.targetWeightKg !== undefined &&
        Number.isFinite(Number(ex.targetWeightKg)) &&
        Number(ex.targetWeightKg) >= 0
          ? Number(ex.targetWeightKg)
          : null,
      notes: ex.notes ?? null,
    }));
  }

  let nextLoggedSessionId: string | null = existing.loggedSessionId ?? null;
  const targetDate = existing.scheduledDate || getTodayIsoDate();

  if (parsed.data.isCompleted) {
    // Ensure exactly ONE linked workout_session exists (create if missing, otherwise replace its sets)
    if (!nextLoggedSessionId) {
      const [createdSession] = await db
        .insert(workoutSession)
        .values({
          userId,
          loggedDate: targetDate,
          title: existing.title,
          notes: existing.notes
            ? `[Trainer Assigned] ${existing.notes}`
            : "[Trainer Assigned]",
        })
        .returning({ id: workoutSession.id });

      if (createdSession) {
        nextLoggedSessionId = createdSession.id;
      }
    } else {
      // Clear previous auto-logged sets on this linked session so edits never double-count
      await db
        .delete(workoutSet)
        .where(
          and(
            eq(workoutSet.workoutSessionId, nextLoggedSessionId),
            eq(workoutSet.userId, userId)
          )
        );
    }

    if (nextLoggedSessionId && nextActuals && nextActuals.length > 0) {
      const setRows: Array<{
        workoutSessionId: string;
        userId: string;
        exerciseId: string | null;
        exerciseName: string;
        setNumber: number;
        reps: number;
        weightKg: string;
        notes: string | null;
      }> = [];

      for (const ex of nextActuals) {
        const setCount = Math.min(20, Math.max(1, Math.round(ex.sets)));
        const weightStr =
          ex.actualWeightKg !== null && Number.isFinite(ex.actualWeightKg)
            ? String(ex.actualWeightKg)
            : "0";

        for (let s = 1; s <= setCount; s++) {
          setRows.push({
            workoutSessionId: nextLoggedSessionId,
            userId,
            exerciseId: ex.exerciseId ?? null,
            exerciseName: ex.exerciseName,
            setNumber: s,
            reps: ex.reps,
            weightKg: weightStr,
            notes: ex.notes ?? null,
          });
        }
      }

      if (setRows.length > 0) {
        await db.insert(workoutSet).values(setRows);
      }
    }
  } else if (!parsed.data.isCompleted && nextLoggedSessionId) {
    // Unmarking completed removes the auto-logged workout session cleanly
    await db
      .delete(workoutSession)
      .where(
        and(
          eq(workoutSession.id, nextLoggedSessionId),
          eq(workoutSession.userId, userId)
        )
      );
    nextLoggedSessionId = null;
  }

  const [updated] = await db
    .update(assignedWorkout)
    .set({
      isCompleted: parsed.data.isCompleted,
      loggedSessionId: nextLoggedSessionId,
      actualExercisesJson: nextActuals ? JSON.stringify(nextActuals) : null,
    })
    .where(
      and(eq(assignedWorkout.id, id), eq(assignedWorkout.clientId, userId))
    )
    .returning({
      id: assignedWorkout.id,
      isCompleted: assignedWorkout.isCompleted,
      loggedSessionId: assignedWorkout.loggedSessionId,
    });

  return NextResponse.json({
    workout: {
      ...updated,
      actualExercises: nextActuals,
    },
    loggedDate: targetDate,
  });
}
