import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignedWorkout } from "@/db/schema";
import {
  getActiveTrainerClientLink,
  getTrainerApiSession,
} from "@/lib/auth-guards";
import {
  sanitizedOptionalString,
  sanitizedRequiredString,
} from "@/lib/sanitize";

const exerciseItemSchema = z.object({
  exerciseId: z.string().uuid().optional().nullable(),
  exerciseName: sanitizedRequiredString(120, "Exercise name is required."),
  sets: z.coerce.number().int().min(1).max(30),
  reps: sanitizedRequiredString(30, "Reps are required."),
  targetWeightKg: z.coerce.number().min(0).max(1000).optional().nullable(),
  notes: sanitizedOptionalString(200),
});

const assignWorkoutSchema = z.object({
  title: sanitizedRequiredString(120, "Workout title is required.", {
    minLength: 2,
  }),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format.")
    .optional()
    .nullable(),
  notes: sanitizedOptionalString(500, { multiline: true }),
  exercises: z
    .array(exerciseItemSchema)
    .min(1, "Add at least one exercise.")
    .max(30),
});

export async function POST(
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

  const link = await getActiveTrainerClientLink(trainerId, clientId);
  if (!link) {
    return NextResponse.json(
      { error: "No active client relationship found for this user." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = assignWorkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workout assignment.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const [created] = await db
    .insert(assignedWorkout)
    .values({
      trainerId,
      clientId,
      title: data.title,
      scheduledDate: data.scheduledDate || null,
      notes: data.notes || null,
      exercisesJson: JSON.stringify(data.exercises),
      isCompleted: false,
    })
    .returning();

  return NextResponse.json(
    {
      workout: {
        id: created.id,
        title: created.title,
        scheduledDate: created.scheduledDate,
        notes: created.notes,
        exercises: data.exercises,
        isCompleted: created.isCompleted,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}

export async function DELETE(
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
  const workoutId = req.nextUrl.searchParams.get("id");

  if (!workoutId) {
    return NextResponse.json(
      { error: "Workout ID is required." },
      { status: 400 }
    );
  }

  const deleted = await db
    .delete(assignedWorkout)
    .where(
      and(
        eq(assignedWorkout.id, workoutId),
        eq(assignedWorkout.trainerId, trainerId),
        eq(assignedWorkout.clientId, clientId)
      )
    )
    .returning({ id: assignedWorkout.id });

  if (deleted.length === 0) {
    return NextResponse.json(
      { error: "Assigned workout not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ deleted: true });
}
