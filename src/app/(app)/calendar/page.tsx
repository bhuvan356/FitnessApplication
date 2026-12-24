import { Suspense } from "react";
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "@/db";
import { foodLog, workoutSession } from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import { CalendarHistory } from "@/components/calendar-history";

async function CalendarContent() {
  const session = await requireSession("/login");
  const now = new Date();
  const year = now.getFullYear();
  const monthNum = now.getMonth() + 1;
  const monthKey = `${year}-${String(monthNum).padStart(2, "0")}`;
  const lastDay = new Date(year, monthNum, 0).getDate();
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${String(lastDay).padStart(2, "0")}`;

  const [foodRows, workoutRows] = await Promise.all([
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
  ]);

  const dietDates = Array.from(new Set(foodRows.map((r) => r.loggedDate))).sort();
  const workoutDates = Array.from(
    new Set(workoutRows.map((r) => r.loggedDate))
  ).sort();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Calendar</h1>
        <p className="mt-1 text-muted-foreground">
          Review your workout and diet logs across past dates.
        </p>
      </div>

      <CalendarHistory
        initialMonth={monthKey}
        initialDietDates={dietDates}
        initialWorkoutDates={workoutDates}
      />
    </div>
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <CalendarContent />
    </Suspense>
  );
}
