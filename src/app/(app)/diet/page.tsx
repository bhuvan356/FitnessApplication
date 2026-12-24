import { Suspense } from "react";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { foodLog, healthProfile } from "@/db/schema";
import { requireSession } from "@/lib/auth-guards";
import { getTodayIsoDate } from "@/lib/validators/tracking";
import { DietTracker } from "@/components/diet-tracker";

async function DietContent() {
  const session = await requireSession("/login");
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
    <DietTracker
      initialDate={today}
      initialEntries={entries}
      targets={targets ?? null}
    />
  );
}

export default function DietPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-muted-foreground">Loading...</p>}
    >
      <DietContent />
    </Suspense>
  );
}
