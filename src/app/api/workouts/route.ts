import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { workoutSession, workoutSet } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import {
  dateStringSchema,
  getTodayIsoDate,
  workoutSetCreateSchema,
} from "@/lib/validators/tracking";
import {
  evaluateSetAgainstHistory,
  normalizeExerciseKey,
  recordSessionInHistory,
  type ExercisePrHistory,
} from "@/lib/pr";

export async function GET(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const rawDate = req.nextUrl.searchParams.get("date") ?? getTodayIsoDate();
  const dateParsed = dateStringSchema.safeParse(rawDate);
  if (!dateParsed.success) {
    return NextResponse.json(
      { error: "Invalid date format. Use YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const [sessionRow] = await db
    .select()
    .from(workoutSession)
    .where(
      and(
        eq(workoutSession.userId, authResult.session.user.id),
        eq(workoutSession.loggedDate, dateParsed.data)
      )
    )
    .limit(1);

  if (!sessionRow) {
    return NextResponse.json({
      date: dateParsed.data,
      session: null,
      sets: [],
    });
  }

  const sets = await db
    .select()
    .from(workoutSet)
    .where(
      and(
        eq(workoutSet.workoutSessionId, sessionRow.id),
        eq(workoutSet.userId, authResult.session.user.id)
      )
    )
    .orderBy(asc(workoutSet.createdAt), asc(workoutSet.setNumber));

  return NextResponse.json({
    date: dateParsed.data,
    session: sessionRow,
    sets,
  });
}

export async function POST(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = workoutSetCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid workout set entry.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const userId = authResult.session.user.id;

  // Find or create the workout session for this user + date
  let [sessionRow] = await db
    .select()
    .from(workoutSession)
    .where(
      and(
        eq(workoutSession.userId, userId),
        eq(workoutSession.loggedDate, d.loggedDate)
      )
    )
    .limit(1);

  if (!sessionRow) {
    [sessionRow] = await db
      .insert(workoutSession)
      .values({
        userId,
        loggedDate: d.loggedDate,
        title: d.sessionTitle || "Workout",
      })
      .returning();
  }

  // Auto-increment setNumber for this exercise within the session if omitted
  let setNumber = d.setNumber;
  if (!setNumber) {
    const [countRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(workoutSet)
      .where(
        and(
          eq(workoutSet.workoutSessionId, sessionRow.id),
          eq(workoutSet.userId, userId),
          eq(workoutSet.exerciseName, d.exerciseName)
        )
      );
    setNumber = (countRow?.total ?? 0) + 1;
  }

  // Check prior workouts (< loggedDate) for this exercise to detect a Personal Record (PR)
  const priorSets = await db
    .select({
      exerciseName: workoutSet.exerciseName,
      weightKg: workoutSet.weightKg,
      reps: workoutSet.reps,
    })
    .from(workoutSet)
    .innerJoin(
      workoutSession,
      eq(workoutSet.workoutSessionId, workoutSession.id)
    )
    .where(
      and(
        eq(workoutSet.userId, userId),
        ilike(workoutSet.exerciseName, d.exerciseName.trim()),
        lt(workoutSession.loggedDate, d.loggedDate)
      )
    );

  let isPR = false;
  let prReason: string | null = null;

  if (priorSets.length > 0) {
    const historyMap = new Map<string, ExercisePrHistory>();
    recordSessionInHistory(
      historyMap,
      priorSets.map((ps) => ({
        exerciseName: ps.exerciseName,
        reps: ps.reps,
        weightKg: Number(ps.weightKg),
      }))
    );
    const detected = evaluateSetAgainstHistory(
      {
        exerciseName: d.exerciseName,
        reps: d.reps,
        weightKg: Number(d.weightKg),
      },
      historyMap.get(normalizeExerciseKey(d.exerciseName))
    );
    if (detected) {
      isPR = true;
      prReason = detected.label;
    }
  }

  const [created] = await db
    .insert(workoutSet)
    .values({
      workoutSessionId: sessionRow.id,
      userId,
      exerciseId: d.exerciseId || null,
      exerciseName: d.exerciseName,
      setNumber: Math.round(setNumber),
      reps: d.reps,
      weightKg: String(d.weightKg),
      rpe: d.rpe !== null ? String(d.rpe) : null,
      notes: d.notes || null,
    })
    .returning();

  return NextResponse.json(
    { session: sessionRow, set: { ...created, isPR, prReason } },
    { status: 201 }
  );
}
