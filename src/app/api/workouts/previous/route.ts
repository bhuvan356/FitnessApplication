import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, lt } from "drizzle-orm";
import { db } from "@/db";
import { workoutSession, workoutSet } from "@/db/schema";
import { getMemberApiSession } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";

export async function GET(req: NextRequest) {
  const authResult = await getMemberApiSession();
  if (!authResult.session) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const exerciseName = req.nextUrl.searchParams.get("exerciseName")?.trim() ?? "";
  if (!exerciseName) {
    return NextResponse.json(
      { error: "exerciseName is required." },
      { status: 400 }
    );
  }

  const beforeDate =
    req.nextUrl.searchParams.get("beforeDate")?.trim() || getTodayIsoDate();

  const priorSets = await db
    .select({
      weightKg: workoutSet.weightKg,
      reps: workoutSet.reps,
      loggedDate: workoutSession.loggedDate,
      createdAt: workoutSet.createdAt,
    })
    .from(workoutSet)
    .innerJoin(
      workoutSession,
      eq(workoutSet.workoutSessionId, workoutSession.id)
    )
    .where(
      and(
        eq(workoutSet.userId, authResult.session.user.id),
        ilike(workoutSet.exerciseName, exerciseName),
        lt(workoutSession.loggedDate, beforeDate)
      )
    )
    .orderBy(desc(workoutSession.loggedDate), desc(workoutSet.createdAt))
    .limit(100);

  if (priorSets.length === 0) {
    return NextResponse.json({
      exerciseName,
      previous: null,
    });
  }

  const last = priorSets[0];
  let bestWeightKg = 0;
  let bestRepsAtMaxWeight = 0;
  let bestVolumeKg = 0;

  for (const s of priorSets) {
    const w = Number(s.weightKg);
    const r = Number(s.reps);
    const vol = w * r;
    if (w > bestWeightKg) {
      bestWeightKg = w;
      bestRepsAtMaxWeight = r;
    } else if (w === bestWeightKg && r > bestRepsAtMaxWeight) {
      bestRepsAtMaxWeight = r;
    }
    if (vol > bestVolumeKg) {
      bestVolumeKg = vol;
    }
  }

  return NextResponse.json({
    exerciseName,
    previous: {
      lastDate: last.loggedDate,
      lastWeightKg: Number(last.weightKg),
      lastReps: Number(last.reps),
      bestWeightKg,
      bestRepsAtMaxWeight,
      bestVolumeKg: Math.round(bestVolumeKg),
    },
  });
}
