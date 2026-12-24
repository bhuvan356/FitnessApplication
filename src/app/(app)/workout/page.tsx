import { Suspense } from "react";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { workoutSession, workoutSet } from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import { WorkoutTracker } from "@/components/workout-tracker";

async function WorkoutContent() {
  const session = await requireSession("/login");
  const today = getTodayIsoDate();

  const [sessionRow] = await db
    .select({ id: workoutSession.id })
    .from(workoutSession)
    .where(
      and(
        eq(workoutSession.userId, session.user.id),
        eq(workoutSession.loggedDate, today)
      )
    )
    .limit(1);

  const sets = sessionRow
    ? await db
        .select({
          id: workoutSet.id,
          exerciseName: workoutSet.exerciseName,
          setNumber: workoutSet.setNumber,
          reps: workoutSet.reps,
          weightKg: workoutSet.weightKg,
          rpe: workoutSet.rpe,
        })
        .from(workoutSet)
        .where(
          and(
            eq(workoutSet.workoutSessionId, sessionRow.id),
            eq(workoutSet.userId, session.user.id)
          )
        )
        .orderBy(asc(workoutSet.createdAt), asc(workoutSet.setNumber))
    : [];

  return <WorkoutTracker initialDate={today} initialSets={sets} />;
}

export default function WorkoutPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <WorkoutContent />
    </Suspense>
  );
}
