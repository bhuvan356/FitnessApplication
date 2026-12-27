import { Suspense } from "react";
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { bodyWeightLog, foodLog, workoutSession } from "@/db/schema";
import { requireMember } from "@/lib/auth-guards";
import { CalendarHistory } from "@/components/calendar-history";
import { Skeleton } from "@/components/ui/skeleton";

async function CalendarContent() {
  const { session } = await requireMember("/payments");
  const now = new Date();
  const year = now.getFullYear();
  const monthNum = now.getMonth() + 1;
  const monthKey = `${year}-${String(monthNum).padStart(2, "0")}`;
  const lastDay = new Date(year, monthNum, 0).getDate();
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${String(lastDay).padStart(2, "0")}`;

  const [foodRows, workoutRows, weightRows] = await Promise.all([
    db
      .select({ loggedDate: foodLog.loggedDate })
      .from(foodLog)
      .where(
        and(
          eq(foodLog.userId, session.user.id),
          gte(foodLog.loggedDate, startDate),
          lte(foodLog.loggedDate, endDate)
        )
      ),
    db
      .select({ loggedDate: workoutSession.loggedDate })
      .from(workoutSession)
      .where(
        and(
          eq(workoutSession.userId, session.user.id),
          gte(workoutSession.loggedDate, startDate),
          lte(workoutSession.loggedDate, endDate)
        )
      ),
    db
      .select({ loggedDate: bodyWeightLog.loggedDate })
      .from(bodyWeightLog)
      .where(
        and(
          eq(bodyWeightLog.userId, session.user.id),
          gte(bodyWeightLog.loggedDate, startDate),
          lte(bodyWeightLog.loggedDate, endDate)
        )
      ),
  ]);

  const dietDates = Array.from(new Set(foodRows.map((r) => r.loggedDate))).sort();
  const workoutDates = Array.from(
    new Set(workoutRows.map((r) => r.loggedDate))
  ).sort();
  const weightDates = Array.from(
    new Set(weightRows.map((r) => r.loggedDate))
  ).sort();

  return (
    <div className="content-handoff space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold tracking-tight">
          Calendar
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review your workouts, nutrition, and weigh-ins across every day of the
          month.
        </p>
      </div>

      <CalendarHistory
        initialMonth={monthKey}
        initialDietDates={dietDates}
        initialWorkoutDates={workoutDates}
        initialWeightDates={weightDates}
      />
    </div>
  );
}

function CalendarSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-48" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

export default function CalendarPage() {
  return (
    <Suspense fallback={<CalendarSkeleton />}>
      <CalendarContent />
    </Suspense>
  );
}
