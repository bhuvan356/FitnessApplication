import { Suspense } from "react";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assignedWorkout, user, workoutSession, workoutSet } from "@/db/schema";
import { requireMember } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import { WorkoutTracker } from "@/components/workout-tracker";
import { AssignedWorkoutsPanel } from "@/components/assigned-workouts-panel";
import { Skeleton } from "@/components/ui/skeleton";

async function WorkoutContent() {
  const { session } = await requireMember("/payments");
  const today = getTodayIsoDate();

  // Fetch today's logged sets and trainer-assigned workouts in parallel
  const [sets, assignedRows] = await Promise.all([
    db
      .select({
        id: workoutSet.id,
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
          eq(workoutSession.userId, session.user.id),
          eq(workoutSession.loggedDate, today),
          eq(workoutSet.userId, session.user.id)
        )
      )
      .orderBy(asc(workoutSet.createdAt), asc(workoutSet.setNumber)),
    db
      .select({
        id: assignedWorkout.id,
        title: assignedWorkout.title,
        scheduledDate: assignedWorkout.scheduledDate,
        notes: assignedWorkout.notes,
        exercisesJson: assignedWorkout.exercisesJson,
        actualExercisesJson: assignedWorkout.actualExercisesJson,
        isCompleted: assignedWorkout.isCompleted,
        trainerName: user.name,
      })
      .from(assignedWorkout)
      .innerJoin(user, eq(assignedWorkout.trainerId, user.id))
      .where(eq(assignedWorkout.clientId, session.user.id))
      .orderBy(desc(assignedWorkout.createdAt))
      .limit(20),
  ]);

  const initialAssigned = assignedRows.map((a) => ({
    id: a.id,
    trainerName: a.trainerName,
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
  }));

  return (
    <div className="content-handoff">
      <AssignedWorkoutsPanel initialWorkouts={initialAssigned} />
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
