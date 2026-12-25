import { Suspense } from "react";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { foodLog, healthProfile } from "@/db/schema";
import { requireMember } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import { DietTracker } from "@/components/diet-tracker";
import { Skeleton } from "@/components/ui/skeleton";

async function DietContent() {
  const { session } = await requireMember("/payments");
  const today = getTodayIsoDate();

  const [entries, [targets]] = await Promise.all([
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
      })
      .from(foodLog)
      .where(
        and(eq(foodLog.userId, session.user.id), eq(foodLog.loggedDate, today))
      )
      .orderBy(asc(foodLog.createdAt)),
    db
      .select({
        dailyCalorieTarget: healthProfile.dailyCalorieTarget,
        dailyProteinTargetG: healthProfile.dailyProteinTargetG,
        dailyCarbsTargetG: healthProfile.dailyCarbsTargetG,
        dailyFatTargetG: healthProfile.dailyFatTargetG,
      })
      .from(healthProfile)
      .where(eq(healthProfile.userId, session.user.id))
      .limit(1),
  ]);

  return (
    <div className="content-handoff">
      <DietTracker
        initialDate={today}
        initialEntries={entries}
        targets={targets ?? null}
      />
    </div>
  );
}

function DietSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-48" />
      <div className="grid gap-4 sm:grid-cols-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}

export default function DietPage() {
  return (
    <Suspense fallback={<DietSkeleton />}>
      <DietContent />
    </Suspense>
  );
}
