import { Suspense } from "react";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { workoutSession, workoutSet } from "@/db/schema";
import { requireMember } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import { WorkoutTracker } from "@/components/workout-tracker";
import { Skeleton } from "@/components/ui/skeleton";

async function WorkoutContent() {
  const { session } = await requireMember("/payments");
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

  return (
    <div className="content-handoff">
      <WorkoutTracker initialDate={today} initialSets={sets} />
    </div>
  );
}

function WorkoutSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={<WorkoutSkeleton />}>
      <WorkoutContent />
    </Suspense>
  );
}
